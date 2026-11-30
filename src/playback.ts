import { createContext, useContext } from 'react'
import { createStore, useStore, type StoreApi } from 'zustand'
import { chunkWords, tokenize, type Chunk } from './tokenizer'
import {
	MAX_WPM,
	MIN_WPM,
	type Chapter,
	type ChunkSize,
	type InitialState,
} from './schema'
import {
	loadChapters,
	loadChunkSize,
	loadPositions,
	saveChapters,
	saveChunkSize,
	savePosition,
	saveText,
} from './storage'

const DEFAULT_WPM = 300
export const WPM_STEP = 20

/**
 * Omitted `idx` resumes at the saved position; omitted `wpm` uses the saved
 * wpm only when resuming that way, else the current wpm. Omitted `chapters`
 * uses the chapters saved for this text.
 */
export type OpenReading = Omit<InitialState, 'focusMode'>

interface Doc {
	words: string[]
	delays: number[]
	quoteDepths: number[]
	name: string
	hash: string
	chapters: Chapter[]
}

interface Reading {
	doc: Doc
	idx: number
	wpm: number
	playing: boolean
	chapterTitle: string | null
}

interface Chunking {
	chunkSize: ChunkSize
	chunks: Chunk[]
	/** Word index → index into `chunks`. */
	wordToChunk: Int32Array
}

export interface PlaybackActions {
	/** Returns false when the text has no words. */
	open(input: OpenReading): boolean
	save(): void
	setWpm(wpm: number): void
	faster(): void
	slower(): void
	rewind(): void
	forward(): void
	jumpTo(idx: number): void
	/** On a chapter interstitial, dismisses it and plays. */
	togglePlay(): void
	pause(): void
	dismissChapter(): void
	setChunkSize(size: ChunkSize): void
}

export interface PlaybackState extends Reading, Chunking {
	actions: PlaybackActions
}

export type PlaybackStore = StoreApi<PlaybackState>

const EMPTY_DOC: Doc = {
	words: [],
	delays: [],
	quoteDepths: [],
	name: '',
	hash: '',
	chapters: [],
}

function hashText(words: string[]): string {
	const sample = words.slice(0, 100).join(' ')
	let h = 0
	for (let i = 0; i < sample.length; i++) {
		h = ((h << 5) - h + sample.charCodeAt(i)) | 0
	}
	return 'rsvp_' + (h >>> 0).toString(36)
}

export function defaultName(text: string): string {
	return text.trim().split(/\s+/).slice(0, 5).join(' ') + '…'
}

function prepare(input: OpenReading, currentWpm: number): Reading | null {
	const { words, delays, quoteDepth } = tokenize(input.text)
	if (words.length === 0) return null
	const hash = hashText(words)
	const saved = loadPositions()[hash]
	const chapters = input.chapters || loadChapters(hash)

	const resumeIdx =
		input.idx === undefined && saved && saved.idx > 0 && saved.idx < words.length
			? saved.idx
			: undefined
	const idx = Math.min(input.idx ?? resumeIdx ?? 0, words.length - 1)
	const wpm = input.wpm ?? (resumeIdx !== undefined && saved ? saved.wpm : currentWpm)
	const playing = input.playing ?? false

	const firstChapter =
		idx === 0 && !playing ? chapters.find((ch) => ch.startIdx === 0) : undefined

	return {
		doc: {
			words,
			delays,
			quoteDepths: quoteDepth,
			name: input.name ?? defaultName(input.text),
			hash,
			chapters,
		},
		idx,
		wpm,
		playing,
		chapterTitle: firstChapter ? firstChapter.title : null,
	}
}

function persist(input: OpenReading, r: Reading) {
	savePosition(r.doc.hash, r.doc.name, r.idx, r.wpm, r.doc.words.length)
	saveText(r.doc.hash, input.text)
	if (input.chapters) saveChapters(r.doc.hash, input.chapters)
}

function chunking(doc: Doc, chunkSize: ChunkSize): Chunking {
	const chunks = chunkWords(doc.words, doc.delays, chunkSize)
	const wordToChunk = new Int32Array(doc.words.length)
	for (let ci = 0; ci < chunks.length; ci++) {
		const ch = chunks[ci]
		wordToChunk.fill(ci, ch.startIdx, ch.startIdx + ch.wordCount)
	}
	return { chunkSize, chunks, wordToChunk }
}

const clampWpm = (wpm: number) => Math.min(MAX_WPM, Math.max(MIN_WPM, wpm))
const skipWords = (wpm: number) => Math.max(1, Math.floor((wpm / 60) * 5))

/**
 * One reader's playback state. `initial` opens a reading in the store's first
 * state, so the read screen can render at that word on the first render;
 * call `persistInitial` once mounted to save it.
 */
export function createPlayback(initial?: OpenReading) {
	const first = initial ? prepare(initial, DEFAULT_WPM) : null
	const reading: Reading = first ?? {
		doc: EMPTY_DOC,
		idx: 0,
		wpm: DEFAULT_WPM,
		playing: false,
		chapterTitle: null,
	}

	const store = createStore<PlaybackState>()((set, get) => ({
		...reading,
		...chunking(reading.doc, loadChunkSize()),
		actions: {
			open(input) {
				const r = prepare(input, get().wpm)
				if (!r) return false
				set({ ...r, ...chunking(r.doc, get().chunkSize) })
				persist(input, r)
				return true
			},
			save() {
				const { doc, idx, wpm } = get()
				if (doc.words.length > 0) {
					savePosition(doc.hash, doc.name, idx, wpm, doc.words.length)
				}
			},
			setWpm: (wpm) => set({ wpm: clampWpm(wpm) }),
			faster: () => set({ wpm: clampWpm(get().wpm + WPM_STEP) }),
			slower: () => set({ wpm: clampWpm(get().wpm - WPM_STEP) }),
			rewind() {
				const { idx, wpm } = get()
				set({ idx: Math.max(0, idx - skipWords(wpm)), playing: false })
			},
			forward() {
				const { idx, wpm, doc } = get()
				set({
					idx: Math.min(doc.words.length - 1, idx + skipWords(wpm)),
					playing: false,
				})
			},
			jumpTo(idx) {
				if (Number.isNaN(idx) || idx < 0 || idx >= get().doc.words.length) return
				set({ idx, playing: false })
			},
			togglePlay() {
				const { chapterTitle, playing } = get()
				set(
					chapterTitle !== null
						? { chapterTitle: null, playing: true }
						: { playing: !playing },
				)
			},
			pause: () => set({ playing: false }),
			dismissChapter: () => set({ chapterTitle: null }),
			setChunkSize(size) {
				set(chunking(get().doc, size))
				saveChunkSize(size)
			},
		},
	}))

	const persistInitial = () => {
		if (initial && first) persist(initial, first)
	}
	return { store, persistInitial }
}

/**
 * Advances the reading while `playing`. Any change to playing, idx, wpm or
 * chunking restarts the current chunk's timer. Returns a stop function.
 */
export function runPlayback(store: PlaybackStore): () => void {
	let timer: ReturnType<typeof setTimeout> | undefined

	const schedule = () => {
		clearTimeout(timer)
		const s = store.getState()
		const chunk = s.chunks[s.wordToChunk[s.idx] ?? 0]
		if (!s.playing || !chunk) return
		const next = s.chunks[(s.wordToChunk[s.idx] ?? 0) + 1]

		timer = setTimeout(
			() => {
				if (!next) {
					store.setState({ playing: false, idx: s.doc.words.length - 1 })
					return
				}
				const chapter = s.doc.chapters.find((ch) => ch.startIdx === next.startIdx)
				store.setState(
					chapter
						? { idx: next.startIdx, playing: false, chapterTitle: chapter.title }
						: { idx: next.startIdx },
				)
			},
			(60000 / s.wpm) * chunk.delay,
		)
	}

	const unsubscribe = store.subscribe((s, prev) => {
		if (
			s.playing !== prev.playing ||
			s.idx !== prev.idx ||
			s.wpm !== prev.wpm ||
			s.chunks !== prev.chunks
		) {
			schedule()
		}
	})
	schedule()

	return () => {
		unsubscribe()
		clearTimeout(timer)
	}
}

const PlaybackContext = createContext<PlaybackStore | null>(null)
export const PlaybackProvider = PlaybackContext.Provider

function usePlaybackStore(): PlaybackStore {
	const store = useContext(PlaybackContext)
	if (!store) throw new Error('usePlayback needs a PlaybackProvider')
	return store
}

/**
 * Subscribes to one slice of playback state. The component re-renders only
 * when the selected value changes, so select the narrowest value you need
 * (e.g. a derived percentage rather than `idx`).
 */
export function usePlayback<T>(selector: (s: PlaybackState) => T): T {
	return useStore(usePlaybackStore(), selector)
}

/** The playback actions. Stable for the life of the reader; never re-renders. */
export function usePlaybackActions(): PlaybackActions {
	return usePlaybackStore().getState().actions
}
