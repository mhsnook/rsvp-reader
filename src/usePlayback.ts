import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { chunkWords, tokenize } from './tokenizer'
import type { Chapter } from './extractEpubText'
import { MAX_WPM, MIN_WPM } from './schema'
import {
	loadChapters,
	loadPositions,
	saveChapters,
	savePosition,
	saveText,
} from './storage'

const DEFAULT_WPM = 300
const WPM_STEP = 20

export interface OpenReading {
	text: string
	name: string
	/** Chapters from the importer. Omitted: use the chapters saved for this text. */
	chapters?: Chapter[]
	/** Omitted: resume at the saved position. */
	idx?: number
	/** Omitted: the saved wpm when resuming, else the current wpm. */
	wpm?: number
	playing?: boolean
}

interface Doc {
	words: string[]
	delays: number[]
	quoteDepths: number[]
	name: string
	hash: string
	chapters: Chapter[]
}

interface Prepared {
	doc: Doc
	idx: number
	wpm: number
	playing: boolean
	chapterTitle: string | null
	text: string
	newChapters: Chapter[] | undefined
}

const EMPTY_DOC: Doc = {
	words: [],
	delays: [],
	quoteDepths: [],
	name: '',
	hash: '',
	chapters: [],
}

export function hashText(words: string[]): string {
	const sample = words.slice(0, 100).join(' ')
	let h = 0
	for (let i = 0; i < sample.length; i++) {
		h = ((h << 5) - h + sample.charCodeAt(i)) | 0
	}
	return 'rsvp_' + (h >>> 0).toString(36)
}

/** The name a pasted text gets: its first five words. */
export function defaultName(text: string): string {
	return text.trim().split(/\s+/).slice(0, 5).join(' ') + '…'
}

function prepare(input: OpenReading, currentWpm: number): Prepared | null {
	const { words, delays, quoteDepth } = tokenize(input.text)
	if (words.length === 0) return null
	const hash = hashText(words)
	const saved = loadPositions()[hash]
	const chapters = input.chapters || loadChapters(hash)

	const savedIdx =
		saved && saved.idx > 0 && saved.idx < words.length ? saved.idx : 0
	const idx =
		input.idx !== undefined ? Math.min(input.idx, words.length - 1) : savedIdx
	const wpm = input.wpm ?? (savedIdx > 0 && saved ? saved.wpm : currentWpm)
	const playing = input.playing ?? false

	const firstChapter =
		idx === 0 && !playing ? chapters.find((ch) => ch.startIdx === 0) : undefined

	return {
		doc: { words, delays, quoteDepths: quoteDepth, name: input.name, hash, chapters },
		idx,
		wpm,
		playing,
		chapterTitle: firstChapter ? firstChapter.title : null,
		text: input.text,
		newChapters: input.chapters,
	}
}

function persist(p: Prepared) {
	savePosition(p.doc.hash, p.doc.name, p.idx, p.wpm, p.doc.words.length)
	saveText(p.doc.hash, p.text)
	if (p.newChapters) saveChapters(p.doc.hash, p.newChapters)
}

/**
 * Timing, chunking and position for one reading. `initial` is read on the
 * first render only, so the read screen can render at that word immediately.
 */
export function usePlayback(chunkSize: number, initial?: OpenReading) {
	const [start] = useState(() => (initial ? prepare(initial, DEFAULT_WPM) : null))
	const [doc, setDoc] = useState<Doc>(start?.doc ?? EMPTY_DOC)
	const [idx, setIdx] = useState(start?.idx ?? 0)
	const [wpm, setWpmRaw] = useState(start?.wpm ?? DEFAULT_WPM)
	const [playing, setPlaying] = useState(start?.playing ?? false)
	const [chapterTitle, setChapterTitle] = useState<string | null>(
		start?.chapterTitle ?? null,
	)
	const idxRef = useRef(idx)
	const wpmRef = useRef(wpm)
	useEffect(() => {
		idxRef.current = idx
		wpmRef.current = wpm
	}, [idx, wpm])

	useEffect(() => {
		if (start) persist(start)
	}, [start])

	const { words, delays, chapters } = doc

	const setWpm = useCallback((next: number | ((w: number) => number)) => {
		setWpmRaw((w) => {
			const v = typeof next === 'function' ? next(w) : next
			return Math.min(MAX_WPM, Math.max(MIN_WPM, v))
		})
	}, [])
	const faster = useCallback(() => setWpm((w) => w + WPM_STEP), [setWpm])
	const slower = useCallback(() => setWpm((w) => w - WPM_STEP), [setWpm])

	const open = useCallback((input: OpenReading): boolean => {
		const p = prepare(input, wpmRef.current)
		if (!p) return false
		setDoc(p.doc)
		setIdx(p.idx)
		setWpmRaw(p.wpm)
		setPlaying(p.playing)
		setChapterTitle(p.chapterTitle)
		persist(p)
		return true
	}, [])

	const save = useCallback(() => {
		if (!doc.hash || doc.words.length === 0) return
		savePosition(doc.hash, doc.name, idxRef.current, wpmRef.current, doc.words.length)
	}, [doc])

	const skipWords = useCallback(
		() => Math.max(1, Math.floor((wpmRef.current / 60) * 5)),
		[],
	)

	const rewind = useCallback(() => {
		const n = skipWords()
		setIdx((i) => Math.max(0, i - n))
		setPlaying(false)
	}, [skipWords])

	const forward = useCallback(() => {
		const n = skipWords()
		setIdx((i) => Math.min(words.length - 1, i + n))
		setPlaying(false)
	}, [skipWords, words.length])

	const jumpTo = useCallback(
		(n: number) => {
			if (Number.isNaN(n) || n < 0 || n >= words.length) return
			setIdx(n)
			setPlaying(false)
		},
		[words.length],
	)

	/** Play/pause; on a chapter interstitial, dismisses it and plays. */
	const togglePlay = useCallback(() => {
		if (chapterTitle !== null) {
			setChapterTitle(null)
			setPlaying(true)
		} else {
			setPlaying((p) => !p)
		}
	}, [chapterTitle])

	const dismissChapter = useCallback(() => setChapterTitle(null), [])
	const pause = useCallback(() => setPlaying(false), [])

	const chunks = useMemo(
		() => chunkWords(words, delays, chunkSize),
		[words, delays, chunkSize],
	)

	// Word idx → chunk index in `chunks`. Built once per chunking pass.
	const wordToChunk = useMemo(() => {
		const map = new Int32Array(words.length)
		for (let ci = 0; ci < chunks.length; ci++) {
			const ch = chunks[ci]
			for (let w = ch.startIdx; w < ch.startIdx + ch.wordCount; w++) {
				map[w] = ci
			}
		}
		return map
	}, [chunks, words.length])

	const currentChunkIdx = chunks.length > 0 ? (wordToChunk[idx] ?? 0) : 0
	const currentChunk = chunks[currentChunkIdx]

	useEffect(() => {
		if (!playing || chunks.length === 0 || !currentChunk) return

		const nextChunk = chunks[currentChunkIdx + 1]
		const nextIdx = nextChunk ? nextChunk.startIdx : words.length

		// Pause on chapter boundary — next chunk starts a new chapter.
		if (nextChunk) {
			const chapterHit = chapters.find((ch) => ch.startIdx === nextChunk.startIdx)
			if (chapterHit) {
				const id = setTimeout(() => {
					setIdx(nextChunk.startIdx)
					setPlaying(false)
					setChapterTitle(chapterHit.title)
				}, (60000 / wpm) * currentChunk.delay)
				return () => clearTimeout(id)
			}
		}

		const baseMs = 60000 / wpm
		const chunkMs = baseMs * currentChunk.delay
		const id = setTimeout(() => {
			if (nextIdx >= words.length) {
				setPlaying(false)
				setIdx(words.length - 1)
			} else {
				setIdx(nextIdx)
			}
		}, chunkMs)
		return () => clearTimeout(id)
	}, [playing, wpm, words.length, currentChunkIdx, currentChunk, chunks, chapters])

	return {
		...doc,
		idx,
		wpm,
		playing,
		chapterTitle,
		currentChunk,
		open,
		save,
		setWpm,
		faster,
		slower,
		rewind,
		forward,
		jumpTo,
		togglePlay,
		pause,
		dismissChapter,
	}
}

export type Playback = ReturnType<typeof usePlayback>

/** Saves the reading position every few seconds while `active`. */
export function useAutosave(playback: Playback, active: boolean) {
	const { save } = playback
	useEffect(() => {
		if (!active) return
		const id = setInterval(save, 3000)
		return () => clearInterval(id)
	}, [active, save])
}
