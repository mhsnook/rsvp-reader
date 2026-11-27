import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { FONT_CONFIG } from '../fonts'
import { CHUNK_SIZES, type ChunkSize, type FontChoice } from '../schema'
import type { Playback } from '../usePlayback'
import { GhostButton, PlayButton } from '../components/buttons'
import { WordDisplay } from './read/WordDisplay'
import { SentenceNav } from './read/SentenceNav'

function useReaderKeys(
	p: Playback,
	focusMode: boolean,
	setFocusMode: (f: boolean | ((f: boolean) => boolean)) => void,
) {
	const { togglePlay, rewind, forward, faster, slower, dismissChapter } = p
	useEffect(() => {
		const handler = (e: globalThis.KeyboardEvent) => {
			if (e.code === 'Space') {
				e.preventDefault()
				togglePlay()
			}
			if (e.code === 'ArrowLeft') {
				e.preventDefault()
				dismissChapter()
				rewind()
			}
			if (e.code === 'ArrowRight') {
				e.preventDefault()
				dismissChapter()
				forward()
			}
			if (e.code === 'ArrowUp') {
				e.preventDefault()
				faster()
			}
			if (e.code === 'ArrowDown') {
				e.preventDefault()
				slower()
			}
			if (e.key === 'f' || e.key === 'F') {
				e.preventDefault()
				setFocusMode((f) => !f)
			}
			if (e.code === 'Escape' && focusMode) {
				e.preventDefault()
				setFocusMode(false)
			}
		}
		window.addEventListener('keydown', handler)
		return () => window.removeEventListener('keydown', handler)
	}, [togglePlay, rewind, forward, faster, slower, dismissChapter, focusMode, setFocusMode])
}

function ChapterOverlay({
	title,
	font,
	onContinue,
}: {
	title: string
	font: FontChoice
	onContinue: () => void
}) {
	return (
		<div
			className="fixed inset-0 z-40 flex flex-col items-center justify-center cursor-pointer bg-overlay"
			onClick={onContinue}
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

function ProgressBar({ pct, vertical }: { pct: number; vertical: boolean }) {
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

function ProgressPanel({ p }: { p: Playback }) {
	const [jumpInput, setJumpInput] = useState<string | null>(null)
	const total = p.words.length
	const pct = Math.round((total > 1 ? p.idx / (total - 1) : 0) * 100)
	const minsLeft = Math.ceil((total - p.idx) / p.wpm)

	return (
		<div
			className="
				border-b md:border-b-0 md:border-r border-rule
				px-4 py-2 md:p-5
				flex md:flex-col
				items-center md:items-stretch md:justify-center
				gap-3 md:gap-0
				order-1 md:order-none
			"
		>
			<p className="text-[9px] tracking-[0.35em] text-amber-600 uppercase md:mb-5 shrink-0">
				Progress
			</p>
			<div className="flex-1 flex md:hidden h-2 relative">
				<ProgressBar pct={pct} vertical={false} />
			</div>
			<div className="hidden md:flex flex-1 flex-col max-h-80">
				<ProgressBar pct={pct} vertical />
			</div>
			<div className="text-xs text-ink-muted leading-loose md:mt-5 md:h-20 overflow-hidden shrink-0">
				<p className="text-ink font-semibold">{pct}%</p>
				<p className="hidden md:block">
					{jumpInput !== null ? (
						<form
							onSubmit={(e) => {
								e.preventDefault()
								p.jumpTo(parseInt(jumpInput, 10))
								setJumpInput(null)
							}}
							className="inline"
						>
							<input
								type="text"
								inputMode="numeric"
								autoFocus
								value={jumpInput}
								onChange={(e) => setJumpInput(e.target.value)}
								onBlur={() => setJumpInput(null)}
								className="w-16 text-xs px-1 py-0 border rounded text-ink bg-transparent border-amber-500 outline-none"
							/>{' '}
							/ {total.toLocaleString()}
						</form>
					) : (
						<span
							onClick={() => setJumpInput(String(p.idx))}
							className="cursor-pointer hover:underline"
							title="Click to jump to index"
						>
							{p.idx.toLocaleString()} / {total.toLocaleString()} words
						</span>
					)}
				</p>
				<p className="hidden md:block">
					~{minsLeft < 1 ? '<1' : minsLeft}m left @ {p.wpm}wpm
				</p>
			</div>
		</div>
	)
}

export function ReadScreen({
	playback: p,
	font,
	chunkSize,
	onPickChunkSize,
	focusMode,
	setFocusMode,
	onBack,
	settings,
}: {
	playback: Playback
	font: FontChoice
	chunkSize: ChunkSize
	onPickChunkSize: (n: ChunkSize) => void
	focusMode: boolean
	setFocusMode: (f: boolean | ((f: boolean) => boolean)) => void
	onBack: () => void
	/** Font and palette controls, shown in the controls bar. */
	settings: ReactNode
}) {
	useReaderKeys(p, focusMode, setFocusMode)
	const isTouchDevice = useMemo(() => navigator.maxTouchPoints > 0, [])
	const word = p.words[p.idx] || ''
	const inQuote = (p.quoteDepths[p.idx] || 0) > 0

	return (
		<div
			className={`bg-page text-ink font-sans h-screen overflow-hidden transition-colors duration-300 grid
				${
					focusMode
						? 'grid-cols-1 grid-rows-1'
						: `grid-cols-1 grid-rows-[auto_auto_1fr_auto_auto]
					   md:grid-cols-[160px_1fr_220px] md:grid-rows-[1fr_64px]`
				}`}
		>
			{p.chapterTitle !== null && (
				<ChapterOverlay title={p.chapterTitle} font={font} onContinue={p.togglePlay} />
			)}

			{!focusMode && <ProgressPanel p={p} />}

			<div
				className={`flex flex-col items-center justify-center relative ${
					focusMode ? 'w-full h-full' : 'order-3 md:order-none min-h-[200px] cursor-pointer'
				}`}
				onClick={() => {
					if (!focusMode) setFocusMode(true)
				}}
			>
				<WordDisplay
					word={word}
					inQuote={inQuote}
					chunk={p.currentChunk}
					chunkSize={chunkSize}
					font={font}
				/>

				{p.name && !focusMode && (
					<p className="absolute bottom-4 text-[11px] text-ink-faint truncate max-w-xs">
						{p.name}
					</p>
				)}

				{focusMode && (
					<div
						className="absolute bottom-4 left-4 flex items-center gap-2 z-30"
						onClick={(e) => e.stopPropagation()}
					>
						<GhostButton onClick={onBack}>← back</GhostButton>
						<GhostButton onClick={p.rewind}>↩ 5s</GhostButton>
						<PlayButton playing={p.playing} onClick={p.togglePlay} />
						<GhostButton onClick={p.forward}>5s ↪</GhostButton>
						<GhostButton
							onClick={() => setFocusMode(false)}
							className="ml-2"
							title="Exit focus mode (f)"
						>
							✕
						</GhostButton>
					</div>
				)}
			</div>

			{!focusMode && (
				<SentenceNav
					words={p.words}
					delays={p.delays}
					chapters={p.chapters}
					idx={p.idx}
					onJump={p.jumpTo}
				/>
			)}

			{!focusMode && (
				<div className="flex flex-wrap items-center gap-2 md:gap-4 px-3 md:px-6 py-2 md:py-0 border-t border-rule bg-surface order-4 md:order-none md:col-span-3">
					<GhostButton onClick={onBack}>← back</GhostButton>
					<GhostButton onClick={p.rewind}>↩ 5s</GhostButton>
					<PlayButton playing={p.playing} onClick={p.togglePlay} />
					<GhostButton onClick={p.forward}>5s ↪</GhostButton>

					<div className="flex items-center gap-2.5 flex-1 min-w-[140px] max-w-72">
						<span className="text-xs text-ink-muted whitespace-nowrap">{p.wpm} wpm</span>
						<input
							type="range"
							min={80}
							max={1000}
							step={20}
							value={p.wpm}
							onChange={(e) => p.setWpm(Number(e.target.value))}
							className="flex-1 accent-amber-500 h-1"
						/>
					</div>

					<div className="flex items-center gap-1 text-ink-muted text-[11px]" title="Words per chunk">
						<span className="hidden sm:inline mr-1">chunk</span>
						{CHUNK_SIZES.map((n) => (
							<button
								key={n}
								onClick={() => onPickChunkSize(n)}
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

					{settings}

					{/* Mobile: clickable index for jump-to */}
					<span
						onClick={() => {
							const input = window.prompt(
								`Jump to word index (0–${p.words.length - 1}):`,
								String(p.idx),
							)
							if (input !== null) p.jumpTo(parseInt(input, 10))
						}}
						className="md:hidden text-[11px] text-ink-muted cursor-pointer hover:underline ml-auto"
						title="Tap to jump to index"
					>
						#{p.idx.toLocaleString()}
					</span>

					{!isTouchDevice && (
						<p className="hidden md:block ml-auto text-[11px] text-ink-faint tracking-wide">
							space · pause &nbsp;·&nbsp; ←→ skip &nbsp;·&nbsp; ↑↓ speed &nbsp;·&nbsp; f focus
						</p>
					)}
				</div>
			)}
		</div>
	)
}
