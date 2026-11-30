import { z } from 'zod'
import {
	savedRecords,
	type Chapter,
	type ChunkSize,
	type FontChoice,
	type Palette,
	type SavedPositions,
} from './schema'

const { positions, texts, chapters, palette, font, chunkSize } = savedRecords
type SavedRecord = (typeof savedRecords)[keyof typeof savedRecords]
type Collection = typeof positions | typeof texts | typeof chapters
type Setting = typeof palette | typeof font | typeof chunkSize

function read(rec: SavedRecord): unknown {
	try {
		const raw = localStorage.getItem(rec.key)
		if (raw === null || rec.encoding === 'text') return raw
		return JSON.parse(raw)
	} catch {
		return undefined
	}
}

function write(rec: SavedRecord, value: unknown) {
	try {
		localStorage.setItem(
			rec.key,
			rec.encoding === 'text' ? String(value) : JSON.stringify(value),
		)
	} catch {
		// Storage full or unavailable: keep reading, just without saving.
	}
}

function loadSetting<R extends Setting>(
	rec: R,
	fallback: z.infer<R['schema']>,
): z.infer<R['schema']> {
	const parsed = rec.schema.safeParse(read(rec))
	return parsed.success ? (parsed.data as z.infer<R['schema']>) : fallback
}

/**
 * Drops entries that fail the record's value schema instead of discarding the
 * whole record, so one bad entry cannot wipe every other saved text on the
 * next write.
 */
function loadCollection<R extends Collection>(
	rec: R,
): Record<string, z.infer<R['schema']['valueType']>> {
	const all = z.record(z.string(), z.unknown()).safeParse(read(rec))
	const out: Record<string, z.infer<R['schema']['valueType']>> = {}
	if (!all.success) return out
	for (const [k, v] of Object.entries(all.data)) {
		const parsed = rec.schema.valueType.safeParse(v)
		if (parsed.success) out[k] = parsed.data as z.infer<R['schema']['valueType']>
	}
	return out
}

function saveEntry<R extends Collection>(
	rec: R,
	hash: string,
	value: z.infer<R['schema']['valueType']>,
) {
	const all = loadCollection(rec)
	all[hash] = value
	write(rec, all)
}

export const loadPositions = (): SavedPositions => loadCollection(positions)
export const savePosition = (
	hash: string,
	name: string,
	idx: number,
	wpm: number,
	wordCount: number,
) => saveEntry(positions, hash, { name, idx, wpm, wordCount, updatedAt: Date.now() })

export const loadTexts = (): Record<string, string> => loadCollection(texts)
export const saveText = (hash: string, text: string) => saveEntry(texts, hash, text)

export const loadChapters = (hash: string): Chapter[] =>
	loadCollection(chapters)[hash] ?? []
export const saveChapters = (hash: string, chaps: Chapter[]) => {
	if (chaps.length > 0) saveEntry(chapters, hash, chaps)
}

export const loadPalette = () => loadSetting(palette, 'light')
export const savePalette = (v: Palette) => write(palette, v)
export const loadFont = () => loadSetting(font, 'mono')
export const saveFont = (v: FontChoice) => write(font, v)
export const loadChunkSize = () => loadSetting(chunkSize, 1)
export const saveChunkSize = (v: ChunkSize) => write(chunkSize, v)
