import { getORP } from '../../tokenizer'
import { usePlayback } from '../../playback'
import { FONT_CONFIG } from '../../fonts'
import type { FontChoice } from '../../schema'

const RAIL = '3.2rem'

export function FocusGuides() {
	const line = 'absolute bg-guide'
	return (
		<div className="absolute inset-0 pointer-events-none">
			<div className={`${line} left-0 right-0 h-px`} style={{ top: `calc(50% - ${RAIL})` }} />
			<div className={`${line} left-0 right-0 h-px`} style={{ top: `calc(50% + ${RAIL})` }} />
			<div
				className={`${line} left-1/2 top-0 w-px`}
				style={{ bottom: `calc(50% + ${RAIL})` }}
			/>
			<div
				className={`${line} left-1/2 bottom-0 w-px`}
				style={{ top: `calc(50% + ${RAIL})` }}
			/>
			{/* Small ticks where vertical meets horizontal */}
			<div
				className={`${line} left-1/2 w-px h-[8px]`}
				style={{ top: `calc(50% - ${RAIL})`, transform: 'translateY(-100%)' }}
			/>
			<div className={`${line} left-1/2 w-px h-[8px]`} style={{ top: `calc(50% + ${RAIL})` }} />
		</div>
	)
}

function GhostQuote({ side, family }: { side: 'left' | 'right'; family: string }) {
	return (
		<div
			className="absolute text-ink-muted pointer-events-none select-none"
			style={{
				[side]: '1.5rem',
				top: '50%',
				transform: 'translateY(-50%)',
				fontSize: 'clamp(2rem, 4.5vw, 3.5rem)',
				fontFamily: family,
				opacity: 0.5,
			}}
		>
			{side === 'left' ? '“' : '”'}
		</div>
	)
}

export function WordDisplay({ font }: { font: FontChoice }) {
	const word = usePlayback((s) => s.doc.words[s.idx] ?? '')
	const inQuote = usePlayback((s) => (s.doc.quoteDepths[s.idx] ?? 0) > 0)
	const chunk = usePlayback((s) => s.chunks[s.wordToChunk[s.idx] ?? 0])
	const chunkSize = usePlayback((s) => s.chunkSize)
	const fc = FONT_CONFIG[font]
	const { before, orp, after } = getORP(word)
	const wordOpensQuote = /^[""'«]/.test(word)
	const wordClosesQuote = /[""'»]$/.test(word)

	// Single-word ORP path: shrink font for unusually long words so they don't overrun.
	const orpMaxRem = word.length > 13 ? Math.max(1.4, (3.5 * 13) / word.length) : 3.5
	const orpFontSize = `clamp(1.4rem, 5vw, ${orpMaxRem}rem)`

	// Chunk path: fix font size to the TARGET chunk size (not the actual wordCount of
	// each chunk, which varies at phrase boundaries and causes jumping between frames).
	const chunkFontSize =
		chunkSize >= 8
			? 'clamp(1rem, 2.5vw, 1.75rem)'
			: chunkSize >= 4
				? 'clamp(1.25rem, 3vw, 2.25rem)'
				: 'clamp(1.5rem, 3.5vw, 2.75rem)'

	// ORP is always at exact horizontal AND vertical center.
	// Fixed height + line-height prevents vertical jumping between words.
	return (
		<div className="relative w-full" style={{ height: '4.5rem' }} data-testid="word-display">
			{inQuote && !wordOpensQuote && <GhostQuote side="left" family={fc.family} />}
			{inQuote && !wordClosesQuote && <GhostQuote side="right" family={fc.family} />}
			{chunkSize === 1 ? (
				<div
					className="absolute"
					style={{
						left: '50%',
						top: '50%',
						transform: `translate(-${fc.orpWidth + 0.5}ch, -50%)`,
						fontFamily: fc.family,
						fontSize: orpFontSize,
						fontWeight: 700,
						lineHeight: '4.5rem',
						whiteSpace: 'pre',
						userSelect: 'none',
					}}
				>
					<span
						className="inline-block text-right text-word-before"
						style={{ width: `${fc.orpWidth}ch` }}
					>
						{before}
					</span>
					<span
						className="text-amber-500"
						style={{
							textShadow:
								'0 0 var(--orp-glow-radius) var(--color-orp-glow)',
						}}
					>
						{orp}
					</span>
					<span className="text-word">{after}</span>
				</div>
			) : (
				<div
					className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center px-6 text-word"
					style={{
						fontFamily: fc.family,
						fontSize: chunkFontSize,
						fontWeight: 700,
						lineHeight: 1.2,
						maxWidth: '90vw',
						userSelect: 'none',
					}}
				>
					{chunk?.text || ''}
				</div>
			)}
		</div>
	)
}
