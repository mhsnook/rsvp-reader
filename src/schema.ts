import { z } from 'zod'

export const CHUNK_SIZES = [1, 2, 3, 5, 8, 12] as const
export const MIN_WPM = 80
export const MAX_WPM = 1000

const WpmSchema = z.number().int().min(MIN_WPM).max(MAX_WPM)
const WordIdxSchema = z.number().int().nonnegative()

export const FontChoiceSchema = z.enum(['mono', 'serif', 'dyslexic'])
export type FontChoice = z.infer<typeof FontChoiceSchema>

export const PaletteSchema = z.enum(['light', 'dark'])
export type Palette = z.infer<typeof PaletteSchema>

export const ChunkSizeSchema = z.literal(CHUNK_SIZES)
export type ChunkSize = z.infer<typeof ChunkSizeSchema>

export const ChapterSchema = z.object({
	title: z.string(),
	startIdx: WordIdxSchema,
})
export type Chapter = z.infer<typeof ChapterSchema>

export const SavedPositionSchema = z.object({
	name: z.string(),
	idx: WordIdxSchema,
	wpm: WpmSchema,
	wordCount: z.number().int().positive(),
	updatedAt: z.number(),
})
export type SavedPosition = z.infer<typeof SavedPositionSchema>

/** Keyed by text hash. */
export const SavedPositionsSchema = z.record(z.string(), SavedPositionSchema)
export type SavedPositions = z.infer<typeof SavedPositionsSchema>

/** Keyed by text hash; the value is the full source text. */
export const SavedTextsSchema = z.record(z.string(), z.string())

/** Keyed by text hash. */
export const SavedChaptersSchema = z.record(z.string(), z.array(ChapterSchema))

/**
 * Every value the app keeps in localStorage. `json` records are stored with
 * JSON.stringify; `text` records are stored as the bare string.
 */
export const savedRecords = {
	positions: {
		key: 'rsvp-reading-positions',
		encoding: 'json',
		schema: SavedPositionsSchema,
	},
	texts: { key: 'rsvp-texts', encoding: 'json', schema: SavedTextsSchema },
	chapters: {
		key: 'rsvp-chapters',
		encoding: 'json',
		schema: SavedChaptersSchema,
	},
	palette: { key: 'rsvp-theme', encoding: 'text', schema: PaletteSchema },
	font: { key: 'rsvp-font', encoding: 'text', schema: FontChoiceSchema },
	chunkSize: {
		key: 'rsvp-chunk-size',
		encoding: 'json',
		schema: ChunkSizeSchema,
	},
} as const

/**
 * Opens the reader straight into a reading, skipping the input screen.
 * Omitted fields fall back to the saved position for this text, then to the
 * defaults (word 0, 300 wpm, paused, not in focus mode).
 */
export const InitialStateSchema = z.object({
	text: z.string().refine((t) => t.trim().length > 0, 'text is empty'),
	name: z.string().optional(),
	idx: WordIdxSchema.optional(),
	wpm: WpmSchema.optional(),
	playing: z.boolean().optional(),
	focusMode: z.boolean().optional(),
	chapters: z.array(ChapterSchema).optional(),
})
export type InitialState = z.infer<typeof InitialStateSchema>
