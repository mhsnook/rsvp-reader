import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { FONT_CONFIG } from '../fonts'
import { CHUNK_SIZES, MAX_WPM, MIN_WPM, type FontChoice } from '../schema'
import { usePlayback, usePlaybackActions, WPM_STEP } from '../playback'
import { GhostButton, PlayButton } from '../components/buttons'
import { FocusGuides, WordDisplay } from './read/WordDisplay'
import { SentenceNav } from './read/SentenceNav'

type SetFocusMode = (f: boolean | ((f: boolean) => boolean)) => void

const NON_TEXT_INPUTS = new Set(['range', 'checkbox', 'radio', 'button', 'submit'])

/** The wpm slider is an <input> too, and must keep the shortcuts working. */
function isTextEntry(target: EventTarget | null): boolean {
	if (target instanceof HTMLTextAreaElement) return true
	if (target instanceof HTMLInputElement) return !NON_TEXT_INPUTS.has(target.type)
	return target instanceof HTMLElement && target.isContentEditable
}

function useReaderKeys(setFocusMode: SetFocusMode) {
	const a = usePlaybackActions()
	useEffect(() => {
		const actions: Record<string, () => void> = {
			Space: a.togglePlay,
			ArrowLeft: () => {
				a.dismissChapter()
				a.rewind()
			},
			ArrowRight: () => {
				a.dismissChapter()
				a.forward()
			},
			ArrowUp: a.faster,
			ArrowDown: a.slower,
			Escape: () => setFocusMode(false),
			f: () => setFocusMode((f) => !f),
		}
		const handler = (e: globalThis.KeyboardEvent) => {
			if (isTextEntry(e.target)) return
			const action = actions[e.code] ?? actions[e.key.toLowerCase()]
			if (!action) return
			e.preventDefault()
			action()
		}
		window.addEventListener('keydown', handler)
		return () => window.removeEventListener('keydown', handler)
	}, [a, setFocusMode])
}

function PlayToggle() {
	const playing = usePlayback((s) => s.playing)
	return <PlayButton playing={playing} onClick={usePlaybackActions().togglePlay} />
}

function TransportButtons({ onBack }: { onBack: () => void }) {
	const { rewind, forward } = usePlaybackActions()
	return (
		<>
			<GhostButton onClick={onBack} data-testid="back-button">
				← back
			</GhostButton>
			<GhostButton onClick={rewind} data-testid="rewind-button" aria-label="Back 5 seconds">
				↩ 5s
			</GhostButton>
			<PlayToggle />
			<GhostButton onClick={forward} data-testid="forward-button" aria-label="Forward 5 seconds">
				5s ↪
			</GhostButton>
		</>
	)
}

function WpmControl() {
	const wpm = usePlayback((s) => s.wpm)
	const { setWpm } = usePlaybackActions()
	return (
		<div className="flex items-center gap-2.5 flex-1 min-w-[140px] max-w-72">
			<span className="text-xs text-ink-muted whitespace-nowrap">{wpm} wpm</span>
			<input
				type="range"
				min={MIN_WPM}
				max={MAX_WPM}
				step={WPM_STEP}
				value={wpm}
				data-testid="wpm-slider"
				aria-label="Words per minute"
				onChange={(e) => setWpm(Number(e.target.value))}
				className="flex-1 accent-amber-500 h-1"
			/>
		</div>
	)
}

function ChunkSizePicker() {
	const chunkSize = usePlayback((s) => s.chunkSize)
	const { setChunkSize } = usePlaybackActions()
	return (
		<div
			className="flex items-center gap-1 text-ink-muted text-[11px]"
			title="Words per chunk"
			data-testid="chunk-picker"
		>
			<span className="hidden sm:inline mr-1">chunk</span>
			{CHUNK_SIZES.map((n) => (
				<button
					key={n}
					data-key={n}
					aria-pressed={chunkSize === n}
					onClick={() => setChunkSize(n)}
					className={`w-6 h-6 rounded text-[11px] cursor-pointer transition-colors ${
						chunkSize === n
							? 'bg-amber-500 text-white font-bold'
							: 'border-control border text-ink-muted hover:border-control-hover hover:text-control-ink-hover'
					}`}
				>
					{n}
				</button>
			))}
		</div>
	)
}

function MobileJump() {
	const idx = usePlayback((s) => s.idx)
	const total = usePlayback((s) => s.doc.words.length)
	const { jumpTo } = usePlaybackActions()
	return (
		<button
			type="button"
			onClick={() => {
				const input = window.prompt(`Jump to word index (0–${total - 1}):`, String(idx))
				if (input !== null) jumpTo(parseInt(input, 10))
			}}
			data-testid="mobile-jump"
			className="md:hidden text-[11px] text-ink-muted cursor-pointer hover:underline ml-auto"
			title="Tap to jump to index"
		>
			#{idx.toLocaleString()}
		</button>
	)
}

function KeyHints() {
	return (
		<p className="hidden md:block ml-auto text-[11px] text-ink-faint tracking-wide">
			space · pause &nbsp;·&nbsp; ←→ skip &nbsp;·&nbsp; ↑↓ speed &nbsp;·&nbsp; f focus
		</p>
	)
}

function ChapterOverlay({ font }: { font: FontChoice }) {
	const title = usePlayback((s) => s.chapterTitle)
	const { togglePlay } = usePlaybackActions()
	if (title === null) return null
	return (
		<div
			className="fixed inset-0 z-40 flex flex-col items-center justify-center cursor-pointer bg-overlay"
			onClick={togglePlay}
			data-testid="chapter-overlay"
		>
			<p className="text-xs tracking-[0.3em] uppercase text-ink-muted mb-4">
				Chapter
			</p>
			<h2
				className="text-3xl md:text-5xl font-bold text-ink-strong text-center px-8 max-w-lg"
				style={{ fontFamily: FONT_CONFIG[font].family }}
			>
				{title}
			</h2>
			<p className="mt-8 text-sm text-ink-faint">Press Space or tap to continue</p>
		</div>
	)
}

const usePct = () =>
	usePlayback((s) => {
		const total = s.doc.words.length
		return Math.round((total > 1 ? s.idx / (total - 1) : 0) * 100)
	})

function ProgressBar({ vertical }: { vertical: boolean }) {
	const pct = usePct()
	return (
		<div className="bg-track rounded-md h-full flex-1 relative overflow-hidden">
			<div
				className={`absolute top-0 left-0 ${vertical ? 'right-0 transition-[height]' : 'bottom-0 transition-[width]'} duration-400 ease-out`}
				style={{
					[vertical ? 'height' : 'width']: `${pct}%`,
					background: `linear-gradient(to ${vertical ? 'bottom' : 'right'}, rgba(245,158,11,0.12), transparent)`,
					[vertical ? 'borderBottom' : 'borderRight']: '1px solid rgba(245,158,11,0.3)',
				}}
			/>
			<div
				className={`absolute bg-amber-500 duration-400 ease-out ${vertical ? 'left-0 right-0 h-0.5 transition-[top]' : 'top-0 bottom-0 w-0.5 transition-[left]'}`}
				style={{
					[vertical ? 'top' : 'left']: `${pct}%`,
					boxShadow: '0 0 8px rgba(245,158,11,0.5)',
				}}
			/>
		</div>
	)
}

function Pct() {
	return (
		<p className="text-ink font-semibold" data-testid="progress-pct">
			{usePct()}%
		</p>
	)
}

function WordCount({ onClick }: { onClick: (idx: number) => void }) {
	const idx = usePlayback((s) => s.idx)
	const total = usePlayback((s) => s.doc.words.length)
	return (
		<button
			type="button"
			onClick={() => onClick(idx)}
			data-testid="word-count"
			className="cursor-pointer hover:underline"
			title="Click to jump to index"
		>
			{idx.toLocaleString()} / {total.toLocaleString()} words
		</button>
	)
}

function TimeLeft() {
	const wpm = usePlayback((s) => s.wpm)
	const minsLeft = usePlayback((s) => Math.ceil((s.doc.words.length - s.idx) / s.wpm))
	return (
		<p className="hidden md:block" data-testid="time-left">
			~{minsLeft < 1 ? '<1' : minsLeft}m left @ {wpm}wpm
		</p>
	)
}

function ProgressPanel() {
	const [jumpInput, setJumpInput] = useState<string | null>(null)
	const total = usePlayback((s) => s.doc.words.length)
	const { jumpTo } = usePlaybackActions()

	return (
		<div
			data-testid="progress-panel"
			className="
				border-b md:border-b-0 md:border-r border-rule
				px-4 py-2 md:p-5
				flex md:flex-col
				items-center md:items-stretch md:justify-center
				gap-3 md:gap-0
				order-1 md:order-none
				text-center
			"
		>
			<p className="text-[9px] tracking-[0.35em] text-amber-600 uppercase md:mb-5 shrink-0">
				Progress
			</p>
			<div className="flex-1 flex md:hidden h-2 relative">
				<ProgressBar vertical={false} />
			</div>
			<div className="hidden md:flex flex-1 flex-col max-h-80">
				<ProgressBar vertical />
			</div>
			<div className="text-xs text-ink-muted leading-loose md:mt-5 md:h-20 overflow-hidden shrink-0">
				<Pct />
				<div className="hidden md:block">
					{jumpInput !== null ? (
						<form
							onSubmit={(e) => {
								e.preventDefault()
								jumpTo(parseInt(jumpInput, 10))
								setJumpInput(null)
							}}
							className="inline"
						>
							<input
								type="text"
								inputMode="numeric"
								autoFocus
								data-testid="jump-input"
								aria-label="Jump to word"
								value={jumpInput}
								onChange={(e) => setJumpInput(e.target.value)}
								onBlur={() => setJumpInput(null)}
								className="w-16 text-xs px-1 py-0 border rounded text-ink bg-transparent border-amber-500 outline-none"
							/>{' '}
							/ {total.toLocaleString()}
						</form>
					) : (
						<WordCount onClick={(idx) => setJumpInput(String(idx))} />
					)}
				</div>
				<TimeLeft />
			</div>
		</div>
	)
}

export function ReadScreen({
	font,
	focusMode,
	setFocusMode,
	onBack,
	settings,
}: {
	font: FontChoice
	focusMode: boolean
	setFocusMode: SetFocusMode
	onBack: () => void
	settings: ReactNode
}) {
	useReaderKeys(setFocusMode)
	const isTouchDevice = useMemo(() => navigator.maxTouchPoints > 0, [])
	const name = usePlayback((s) => s.doc.name)

	return (
		<div
			data-testid="read-screen"
			data-focus-mode={focusMode}
			className={`bg-page text-ink font-sans h-screen overflow-hidden transition-colors duration-300 grid
				${
					focusMode
						? 'grid-cols-1 grid-rows-1'
						: `grid-cols-1 grid-rows-[auto_auto_1fr_auto_auto]
					   md:grid-cols-[160px_1fr_220px] md:grid-rows-[1fr_64px]`
				}`}
		>
			<ChapterOverlay font={font} />

			{!focusMode && <ProgressPanel />}

			<div
				className={`flex flex-col items-center justify-center relative ${
					focusMode ? 'w-full h-full' : 'order-3 md:order-none min-h-[200px] cursor-pointer'
				}`}
				onClick={() => {
					if (!focusMode) setFocusMode(true)
				}}
			>
				<FocusGuides />
				<WordDisplay font={font} />

				{name && !focusMode && (
					<p
						className="absolute bottom-4 text-[11px] text-ink-faint truncate max-w-xs"
						data-testid="reading-name"
					>
						{name}
					</p>
				)}

				{focusMode && (
					<div
						className="absolute bottom-4 left-4 flex items-center gap-2 z-30"
						onClick={(e) => e.stopPropagation()}
					>
						<TransportButtons onBack={onBack} />
						<GhostButton
							onClick={() => setFocusMode(false)}
							className="ml-2"
							title="Exit focus mode (f)"
							data-testid="exit-focus"
							aria-label="Exit focus mode"
						>
							✕
						</GhostButton>
					</div>
				)}
			</div>

			{!focusMode && <SentenceNav />}

			{!focusMode && (
				<div className="flex flex-wrap items-center gap-2 md:gap-4 px-3 md:px-6 py-2 md:py-0 border-t border-rule bg-surface order-4 md:order-none md:col-span-3">
					<TransportButtons onBack={onBack} />
					<WpmControl />
					<ChunkSizePicker />
					{settings}
					<MobileJump />
					{!isTouchDevice && <KeyHints />}
				</div>
			)}
		</div>
	)
}
