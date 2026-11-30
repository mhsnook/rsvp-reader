import './index.css'
import { useCallback, useEffect, useState } from 'react'
import {
	InitialStateSchema,
	type Chapter,
	type FontChoice,
	type InitialState,
} from './schema'
import { loadFont, loadPalette, saveFont, savePalette } from './storage'
import { createPlayback, PlaybackProvider, runPlayback } from './playback'
import { FontPicker, PaletteToggle } from './components/buttons'
import { InputScreen } from './screens/InputScreen'
import { ReadScreen } from './screens/ReadScreen'

type Screen = 'input' | 'read'

export interface RSVPReaderProps {
	/**
	 * Open straight into this reading instead of the input screen. Read on the
	 * first render only. Checked against `InitialStateSchema`; an invalid value
	 * is logged and ignored.
	 */
	initial?: InitialState
}

function validInitial(initial: InitialState | undefined): InitialState | undefined {
	if (initial === undefined) return undefined
	const parsed = InitialStateSchema.safeParse(initial)
	if (parsed.success) return parsed.data
	console.warn('RSVPReader: ignoring invalid initial state', parsed.error)
	return undefined
}

export default function RSVPReader({ initial }: RSVPReaderProps) {
	const [{ store, persistInitial }] = useState(() => createPlayback(validInitial(initial)))
	const [palette, setPalette] = useState(loadPalette)
	const [font, setFont] = useState(loadFont)
	const [screen, setScreen] = useState<Screen>(() =>
		store.getState().doc.words.length > 0 ? 'read' : 'input',
	)
	const [focusMode, setFocusMode] = useState(
		() => screen === 'read' && (initial?.focusMode ?? false),
	)

	useEffect(persistInitial, [persistInitial])
	useEffect(() => runPlayback(store), [store])
	useEffect(() => {
		if (screen !== 'read') return
		const id = setInterval(store.getState().actions.save, 3000)
		return () => clearInterval(id)
	}, [screen, store])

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

	const openReading = useCallback(
		(text: string, name: string, chapters?: Chapter[]) => {
			if (store.getState().actions.open({ text, name, chapters })) setScreen('read')
		},
		[store],
	)

	const handleBack = useCallback(() => {
		const { save, pause } = store.getState().actions
		save()
		pause()
		setFocusMode(false)
		setScreen('input')
	}, [store])

	const settings = (
		<>
			<FontPicker font={font} onPick={pickFont} />
			<PaletteToggle palette={palette} onToggle={togglePalette} />
		</>
	)

	return (
		<PlaybackProvider value={store}>
			<div data-palette={palette} className="bg-page">
				{screen === 'input' ? (
					<InputScreen settings={settings} onOpen={openReading} />
				) : (
					<ReadScreen
						font={font}
						focusMode={focusMode}
						setFocusMode={setFocusMode}
						onBack={handleBack}
						settings={settings}
					/>
				)}
			</div>
		</PlaybackProvider>
	)
}
