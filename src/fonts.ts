import '@fontsource/space-mono/400.css'
import '@fontsource/space-mono/700.css'
import type { FontChoice } from './schema'

export const FONT_CONFIG: Record<
	FontChoice,
	{ family: string; label: string; orpWidth: number }
> = {
	mono: {
		family: "'Space Mono', monospace",
		label: 'Monospace',
		// 1ch = exactly 1 character width in monospace
		orpWidth: 10,
	},
	serif: {
		family: 'Georgia, Times, serif',
		label: 'Serif',
		// ch = width of "0" which is wider than average chars in proportional fonts
		orpWidth: 6,
	},
	dyslexic: {
		family: "'OpenDyslexic', sans-serif",
		label: 'Dyslexia-friendly',
		orpWidth: 6,
	},
}
