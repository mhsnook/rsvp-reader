// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPlayback, runPlayback, type PlaybackStore } from './playback'
import { loadPositions, loadTexts, savePosition } from './storage'

const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ')

let stop: (() => void) | undefined

beforeEach(() => {
	localStorage.clear()
	vi.useFakeTimers()
})

afterEach(() => {
	stop?.()
	stop = undefined
	vi.useRealTimers()
})

function start(store: PlaybackStore) {
	stop = runPlayback(store)
	return store
}

describe('createPlayback', () => {
	it('starts empty without an initial reading', () => {
		const { store } = createPlayback()
		expect(store.getState().doc.words).toEqual([])
	})

	it('opens the initial reading in its first state', () => {
		const { store } = createPlayback({ text: words(50), idx: 20, wpm: 500 })
		const s = store.getState()
		expect([s.doc.words.length, s.idx, s.wpm, s.playing]).toEqual([50, 20, 500, false])
		expect(s.doc.name).toBe('w0 w1 w2 w3 w4…')
	})

	it('clamps an initial idx past the end to the last word', () => {
		const { store } = createPlayback({ text: words(5), idx: 99 })
		expect(store.getState().idx).toBe(4)
	})

	it('saves the initial reading only when asked', () => {
		const { persistInitial } = createPlayback({ text: words(5), name: 'Five' })
		expect(loadPositions()).toEqual({})
		persistInitial()
		expect(Object.values(loadPositions()).map((p) => p.name)).toEqual(['Five'])
		expect(Object.values(loadTexts())).toEqual([words(5)])
	})

	it('shows the first chapter title when opening at word 0, unless playing', () => {
		const chapters = [{ title: 'One', startIdx: 0 }]
		expect(createPlayback({ text: words(5), chapters }).store.getState().chapterTitle).toBe('One')
		expect(
			createPlayback({ text: words(5), chapters, playing: true }).store.getState().chapterTitle,
		).toBeNull()
	})
})

describe('open', () => {
	it('returns false for text with no words', () => {
		const { store } = createPlayback()
		expect(store.getState().actions.open({ text: '   ', name: 'x' })).toBe(false)
	})

	it('resumes at the saved position and wpm', () => {
		const { store } = createPlayback()
		store.getState().actions.open({ text: words(30), name: 'Book' })
		const hash = Object.keys(loadPositions())[0]
		savePosition(hash, 'Book', 12, 520, 30)
		store.getState().actions.open({ text: words(30), name: 'Book' })
		expect([store.getState().idx, store.getState().wpm]).toEqual([12, 520])
	})

	it('uses the current wpm, not the saved one, when given an explicit idx', () => {
		const { store } = createPlayback()
		store.getState().actions.open({ text: words(30), name: 'Book' })
		const hash = Object.keys(loadPositions())[0]
		savePosition(hash, 'Book', 12, 520, 30)
		store.getState().actions.open({ text: words(30), name: 'Book', idx: 3 })
		expect([store.getState().idx, store.getState().wpm]).toEqual([3, 300])
	})
})

describe('actions', () => {
	it('clamp wpm to the allowed range', () => {
		const { store } = createPlayback({ text: words(5) })
		const a = store.getState().actions
		a.setWpm(5000)
		expect(store.getState().wpm).toBe(1000)
		a.faster()
		expect(store.getState().wpm).toBe(1000)
		a.setWpm(90)
		a.slower()
		expect(store.getState().wpm).toBe(80)
	})

	it('skip five seconds of words and pause', () => {
		const { store } = createPlayback({ text: words(200), idx: 100, wpm: 300, playing: true })
		const a = store.getState().actions
		a.forward()
		expect([store.getState().idx, store.getState().playing]).toEqual([125, false])
		a.rewind()
		a.rewind()
		expect(store.getState().idx).toBe(75)
	})

	it('ignore jumps outside the text', () => {
		const { store } = createPlayback({ text: words(10), idx: 4 })
		const a = store.getState().actions
		a.jumpTo(10)
		a.jumpTo(-1)
		a.jumpTo(Number.NaN)
		expect(store.getState().idx).toBe(4)
		a.jumpTo(9)
		expect(store.getState().idx).toBe(9)
	})

	it('togglePlay dismisses a chapter interstitial and plays', () => {
		const { store } = createPlayback({ text: words(5), chapters: [{ title: 'One', startIdx: 0 }] })
		store.getState().actions.togglePlay()
		expect([store.getState().chapterTitle, store.getState().playing]).toEqual([null, true])
	})

	it('setChunkSize rechunks and saves the setting', () => {
		const { store } = createPlayback({ text: words(12) })
		store.getState().actions.setChunkSize(3)
		expect(store.getState().chunks.length).toBeLessThan(12)
		expect(store.getState().wordToChunk[11]).toBe(store.getState().chunks.length - 1)
		expect(localStorage.getItem('rsvp-chunk-size')).toBe('3')
	})
})

describe('runPlayback', () => {
	it('advances one word per 60000/wpm ms while playing', () => {
		const { store } = createPlayback({ text: words(10), wpm: 600, playing: true })
		start(store)
		vi.advanceTimersByTime(100)
		expect(store.getState().idx).toBe(1)
		vi.advanceTimersByTime(300)
		expect(store.getState().idx).toBe(4)
	})

	it('does nothing while paused', () => {
		const { store } = createPlayback({ text: words(10), wpm: 600 })
		start(store)
		vi.advanceTimersByTime(1000)
		expect(store.getState().idx).toBe(0)
	})

	it('stops on the last word', () => {
		const { store } = createPlayback({ text: words(5), wpm: 600, playing: true })
		start(store)
		vi.advanceTimersByTime(5000)
		expect([store.getState().idx, store.getState().playing]).toEqual([4, false])
	})

	it('pauses on the first word of the next chapter and shows its title', () => {
		const { store } = createPlayback({
			text: words(10),
			wpm: 600,
			playing: true,
			chapters: [{ title: 'Two', startIdx: 3 }],
		})
		start(store)
		vi.advanceTimersByTime(5000)
		const s = store.getState()
		expect([s.idx, s.playing, s.chapterTitle]).toEqual([3, false, 'Two'])
	})

	it('restarts the current word when wpm changes', () => {
		const { store } = createPlayback({ text: words(10), wpm: 600, playing: true })
		start(store)
		vi.advanceTimersByTime(90)
		store.getState().actions.setWpm(300)
		vi.advanceTimersByTime(190)
		expect(store.getState().idx).toBe(0)
		vi.advanceTimersByTime(10)
		expect(store.getState().idx).toBe(1)
	})

	it('runs one timer per call, and none after stop', () => {
		const { store } = createPlayback({ text: words(10), wpm: 600, playing: true })
		start(store)
		vi.advanceTimersByTime(200)
		expect(store.getState().idx).toBe(2)
		stop?.()
		stop = undefined
		vi.advanceTimersByTime(1000)
		expect(store.getState().idx).toBe(2)
	})
})
