import { z } from 'zod'
import {
	ChapterSchema,
	SavedPositionSchema,
	savedRecords,
	type ChunkSize,
	type FontChoice,
	type Palette,
	type SavedPositions,
} from './schema'
import type { Chapter } from './extractEpubText'

function readRaw(key: string): string | null {
	try {
		return localStorage.getItem(key)
	} catch {
		return null
	}
}

function writeRaw(key: string, value: string) {
	try {
		localStorage.setItem(key, value)
	} catch {
		// Storage full or unavailable: keep reading, just without saving.
	}
}

function readJson(key: string): unknown {
	const raw = readRaw(key)
	if (raw === null) return undefined
	try {
		return JSON.parse(raw)
	} catch {
		return undefined
	}
}

/**
 * Drops entries that fail `entry` instead of discarding the whole record, so
 * one bad entry cannot wipe every other saved text on the next write.
 */
function readEntries<T>(key: string, entry: z.ZodType<T>): Record<string, T> {
	const all = z.record(z.string(), z.unknown()).safeParse(readJson(key))
	if (!all.success) return {}
	const out: Record<string, T> = {}
	for (const [k, v] of Object.entries(all.data)) {
		const parsed = entry.safeParse(v)
		if (parsed.success) out[k] = parsed.data
	}
	return out
}

const { positions, texts, chapters, palette, font, chunkSize } = savedRecords

export function loadPositions(): SavedPositions {
	return readEntries(positions.key, SavedPositionSchema)
}

export function savePosition(
	hash: string,
	name: string,
	idx: number,
	wpm: number,
	wordCount: number,
) {
	const all = loadPositions()
	all[hash] = { name, idx, wpm, wordCount, updatedAt: Date.now() }
	writeRaw(positions.key, JSON.stringify(all))
}

export function loadText(hash: string): string | null {
	return readEntries(texts.key, z.string())[hash] ?? null
}

export function saveText(hash: string, text: string) {
	const all = readEntries(texts.key, z.string())
	all[hash] = text
	writeRaw(texts.key, JSON.stringify(all))
}

export function loadChapters(hash: string): Chapter[] {
	return readEntries(chapters.key, z.array(ChapterSchema))[hash] ?? []
}

export function saveChapters(hash: string, chaps: Chapter[]) {
	if (chaps.length === 0) return
	const all = readEntries(chapters.key, z.array(ChapterSchema))
	all[hash] = chaps
	writeRaw(chapters.key, JSON.stringify(all))
}

export function loadPalette(): Palette {
	const parsed = palette.schema.safeParse(readRaw(palette.key))
	return parsed.success ? parsed.data : 'light'
}

export function savePalette(value: Palette) {
	writeRaw(palette.key, value)
}

export function loadFont(): FontChoice {
	const parsed = font.schema.safeParse(readRaw(font.key))
	return parsed.success ? parsed.data : 'mono'
}

export function saveFont(value: FontChoice) {
	writeRaw(font.key, value)
}

export function loadChunkSize(): ChunkSize {
	const parsed = chunkSize.schema.safeParse(readJson(chunkSize.key))
	return parsed.success ? parsed.data : 1
}

export function saveChunkSize(value: ChunkSize) {
	writeRaw(chunkSize.key, JSON.stringify(value))
}
