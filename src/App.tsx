import './index.css'
import { useCallback, useState } from 'react'
import { InitialStateSchema, type ChunkSize, type FontChoice, type InitialState } from './schema'
import {
	loadChunkSize,
	loadFont,
	loadPalette,
	saveChunkSize,
	saveFont,
	savePalette,
} from './storage'
import { defaultName, useAutosave, usePlayback, type OpenReading } from './usePlayback'
import { FontPicker, PaletteToggle } from './components/buttons'
import { InputScreen } from './screens/InputScreen'
import { ReadScreen } from './screens/ReadScreen'
import type { Chapter } from './extractEpubText'

type Screen = 'input' | 'read'

export interface RSVPReaderProps {
	/**
	 * Open straight into this reading instead of the input screen. Read on the
	 * first render only. Checked against `InitialStateSchema`; an invalid value
	 * is logged and ignored.
	 */
	initial?: InitialState
}

function toOpenReading(initial: InitialState | undefined): OpenReading | undefined {
	if (initial === undefined) return undefined
	const parsed = InitialStateSchema.safeParse(initial)
	if (!parsed.success) {
		console.warn('RSVPReader: ignoring invalid initial state', parsed.error)
		return undefined
	}
	const { text, name, ...rest } = parsed.data
	return { text, name: name ?? defaultName(text), ...rest }
}

export default function RSVPReader({ initial }: RSVPReaderProps) {
	const [start] = useState(() => toOpenReading(initial))
	const [palette, setPalette] = useState(loadPalette)
	const [font, setFont] = useState(loadFont)
	const [chunkSize, setChunkSize] = useState(loadChunkSize)
	const playback = usePlayback(chunkSize, start)
	const [screen, setScreen] = useState<Screen>(() =>
		playback.words.length > 0 ? 'read' : 'input',
	)
	const [focusMode, setFocusMode] = useState(
		() => screen === 'read' && (initial?.focusMode ?? false),
	)
	useAutosave(playback, screen === 'read')

	const togglePalette = useCallback(() => {
		setPalette((p) => {
			const next = p === 'dark' ? 'light' : 'dark'
			savePalette(next)
			return next
		})
	}, [])

	const pickFont = useCallback((f: FontChoice) => {
		setFont(f)
		saveFont(f)
	}, [])

	const pickChunkSize = useCallback((n: ChunkSize) => {
		setChunkSize(n)
		saveChunkSize(n)
	}, [])

	const { open, save, pause } = playback

	const openReading = useCallback(
		(text: string, name: string, chapters?: Chapter[]) => {
			if (open({ text, name, chapters })) setScreen('read')
		},
		[open],
	)

	const handleBack = useCallback(() => {
		save()
		pause()
		setFocusMode(false)
		setScreen('input')
	}, [save, pause])

	const settings = (
		<>
			<FontPicker font={font} onPick={pickFont} />
			<PaletteToggle palette={palette} onToggle={togglePalette} />
		</>
	)

	return (
		<div data-palette={palette} className="bg-page">
			{screen === 'input' ? (
				<InputScreen settings={settings} onOpen={openReading} />
			) : (
				<ReadScreen
					playback={playback}
					font={font}
					chunkSize={chunkSize}
					onPickChunkSize={pickChunkSize}
					focusMode={focusMode}
					setFocusMode={setFocusMode}
					onBack={handleBack}
					settings={settings}
				/>
			)}
		</div>
	)
}
