import { describe, expect, it } from 'vitest'
import { InitialStateSchema, SavedPositionSchema, savedRecords } from './schema'

describe('InitialStateSchema', () => {
	it('accepts a text alone', () => {
		expect(InitialStateSchema.safeParse({ text: 'hello' }).success).toBe(true)
	})

	it('accepts every field', () => {
		const full = {
			text: 'hello there',
			name: 'Greeting',
			idx: 1,
			wpm: 400,
			playing: true,
			focusMode: true,
			chapters: [{ title: 'One', startIdx: 0 }],
		}
		expect(InitialStateSchema.parse(full)).toEqual(full)
	})

	it.each([
		['blank text', { text: '   ' }],
		['negative idx', { text: 'a', idx: -1 }],
		['fractional idx', { text: 'a', idx: 1.5 }],
		['wpm below range', { text: 'a', wpm: 79 }],
		['wpm above range', { text: 'a', wpm: 1001 }],
		['chapter without title', { text: 'a', chapters: [{ startIdx: 0 }] }],
	])('rejects %s', (_label, value) => {
		expect(InitialStateSchema.safeParse(value).success).toBe(false)
	})
})

describe('saved records', () => {
	it('use the keys the app has always used', () => {
		expect(Object.values(savedRecords).map((r) => r.key).sort()).toEqual([
			'rsvp-chapters',
			'rsvp-chunk-size',
			'rsvp-font',
			'rsvp-reading-positions',
			'rsvp-texts',
			'rsvp-theme',
		])
	})

	it('reject a position with a word count of zero', () => {
		expect(
			SavedPositionSchema.safeParse({ name: 'x', idx: 0, wpm: 300, wordCount: 0, updatedAt: 1 })
				.success,
		).toBe(false)
	})

	it('accept only the chunk sizes the picker offers', () => {
		expect(savedRecords.chunkSize.schema.safeParse(12).success).toBe(true)
		expect(savedRecords.chunkSize.schema.safeParse(4).success).toBe(false)
	})
})
