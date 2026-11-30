// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import {
	loadChapters,
	loadChunkSize,
	loadFont,
	loadPalette,
	loadPositions,
	loadTexts,
	saveChapters,
	saveChunkSize,
	saveFont,
	savePalette,
	savePosition,
	saveText,
} from './storage'
import { savedRecords } from './schema'

const position = { name: 'Book', idx: 3, wpm: 300, wordCount: 10, updatedAt: 1 }

beforeEach(() => localStorage.clear())

describe('settings', () => {
	it('fall back to defaults when nothing is saved', () => {
		expect(loadPalette()).toBe('light')
		expect(loadFont()).toBe('mono')
		expect(loadChunkSize()).toBe(1)
	})

	it('round-trip in their stored encodings', () => {
		savePalette('dark')
		saveFont('dyslexic')
		saveChunkSize(5)
		expect(localStorage.getItem('rsvp-theme')).toBe('dark')
		expect(localStorage.getItem('rsvp-font')).toBe('dyslexic')
		expect(localStorage.getItem('rsvp-chunk-size')).toBe('5')
		expect([loadPalette(), loadFont(), loadChunkSize()]).toEqual(['dark', 'dyslexic', 5])
	})

	it('reads chunk sizes saved by the pre-schema app', () => {
		localStorage.setItem('rsvp-chunk-size', '8')
		expect(loadChunkSize()).toBe(8)
	})

	it('fall back on values outside the schema', () => {
		localStorage.setItem('rsvp-theme', 'purple')
		localStorage.setItem('rsvp-font', '"mono"')
		localStorage.setItem('rsvp-chunk-size', '4')
		expect([loadPalette(), loadFont(), loadChunkSize()]).toEqual(['light', 'mono', 1])
	})
})

describe('collections', () => {
	it('return empty on unparseable JSON', () => {
		localStorage.setItem('rsvp-reading-positions', '{oops')
		localStorage.setItem('rsvp-texts', '[1,2]')
		expect(loadPositions()).toEqual({})
		expect(loadTexts()).toEqual({})
	})

	it('drop only the entries that fail, and keep them dropped on the next write', () => {
		localStorage.setItem(
			'rsvp-reading-positions',
			JSON.stringify({ good: position, bad: { ...position, idx: 'x' } }),
		)
		expect(Object.keys(loadPositions())).toEqual(['good'])
		savePosition('new', 'Other', 0, 400, 5)
		const stored = JSON.parse(localStorage.getItem('rsvp-reading-positions')!)
		expect(Object.keys(stored).sort()).toEqual(['good', 'new'])
	})

	it('save texts and chapters by hash', () => {
		saveText('h1', 'some text')
		saveChapters('h1', [{ title: 'One', startIdx: 0 }])
		expect(loadTexts()).toEqual({ h1: 'some text' })
		expect(loadChapters('h1')).toEqual([{ title: 'One', startIdx: 0 }])
		expect(loadChapters('missing')).toEqual([])
	})

	it('do not store an empty chapter list', () => {
		saveChapters('h1', [])
		expect(localStorage.getItem('rsvp-chapters')).toBeNull()
	})

	it('write values their exported schemas accept', () => {
		savePosition('h1', 'Book', 2, 300, 10)
		saveText('h1', 'text')
		saveChapters('h1', [{ title: 'One', startIdx: 0 }])
		for (const rec of [savedRecords.positions, savedRecords.texts, savedRecords.chapters]) {
			const raw = JSON.parse(localStorage.getItem(rec.key)!)
			expect(rec.schema.safeParse(raw).success).toBe(true)
		}
	})
})
