import { useState, type ButtonHTMLAttributes } from 'react'
import { FONT_CONFIG } from '../fonts'
import { FontChoiceSchema, type FontChoice, type Palette } from '../schema'
import { Modal } from './Modal'

export function GhostButton({
	className = '',
	...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
	return (
		<button
			{...props}
			className={`border border-control text-ink-muted rounded-md px-3 py-1.5 text-xs cursor-pointer font-sans hover:border-control-hover hover:text-control-ink-hover ${className}`}
		/>
	)
}

export function PlayButton({
	playing,
	onClick,
}: {
	playing: boolean
	onClick: () => void
}) {
	return (
		<button
			onClick={onClick}
			data-testid="play-button"
			aria-label={playing ? 'Pause' : 'Play'}
			className="bg-amber-500 text-white rounded-md px-5 py-1.5 text-sm font-bold cursor-pointer min-w-[72px] hover:bg-amber-600"
		>
			{playing ? '⏸' : '▶'}
		</button>
	)
}

export function PaletteToggle({
	palette,
	onToggle,
}: {
	palette: Palette
	onToggle: () => void
}) {
	return (
		<GhostButton onClick={onToggle} data-testid="palette-toggle">
			{palette === 'dark' ? '☀ light' : '● dark'}
		</GhostButton>
	)
}

export function FontPicker({
	font,
	onPick,
}: {
	font: FontChoice
	onPick: (f: FontChoice) => void
}) {
	const [open, setOpen] = useState(false)
	return (
		<>
			<GhostButton
				onClick={() => setOpen(true)}
				data-testid="font-button"
				aria-label="Reading font"
				style={{ fontFamily: FONT_CONFIG[font].family }}
			>
				Aa
			</GhostButton>
			{open && (
				<Modal onClose={() => setOpen(false)} className="max-w-sm" testId="font-picker">
					<h2 className="text-lg font-bold text-ink-strong mb-4">
						Reading Font
					</h2>
					<div className="flex flex-col gap-3">
						{FontChoiceSchema.options.map((key) => (
							<button
								key={key}
								data-key={key}
								aria-pressed={font === key}
								onClick={() => {
									onPick(key)
									setOpen(false)
								}}
								className={`text-left rounded-xl px-5 py-4 border cursor-pointer transition-colors ${
									font === key
										? 'border-amber-500 bg-amber-500/10'
										: 'border-control bg-surface hover:border-control-hover'
								}`}
							>
								<p
									className={`text-2xl font-bold mb-1 ${font === key ? 'text-amber-600' : 'text-ink'}`}
									style={{ fontFamily: FONT_CONFIG[key].family }}
								>
									The quick brown fox
								</p>
								<p className="text-xs text-ink-muted">{FONT_CONFIG[key].label}</p>
							</button>
						))}
					</div>
				</Modal>
			)}
		</>
	)
}
