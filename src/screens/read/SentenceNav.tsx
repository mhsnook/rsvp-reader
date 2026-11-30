import { useEffect, useMemo, useRef, useState } from 'react'
import type { Chapter } from '../../schema'

interface Sentence {
	start: number
	preview: string
	paraStart: boolean
}

function findSentences(words: string[], delays: number[]): Sentence[] {
	const result: Sentence[] = []
	let sentStart = 0
	let nextIsParaStart = true // first sentence starts a paragraph
	for (let i = 0; i < words.length; i++) {
		// Sentence ends at punctuation (delay >= 1.8) or paragraph break (delay >= 4)
		if (delays[i] >= 1.8 || i === words.length - 1) {
			const preview = words.slice(sentStart, Math.min(sentStart + 8, i + 1)).join(' ')
			result.push({ start: sentStart, preview, paraStart: nextIsParaStart })
			// If this word ends a paragraph (delay >= 4), the next sentence starts a new one
			nextIsParaStart = delays[i] >= 4
			sentStart = i + 1
		}
	}
	return result
}

export function SentenceNav({
	words,
	delays,
	chapters,
	idx,
	onJump,
}: {
	words: string[]
	delays: number[]
	chapters: Chapter[]
	idx: number
	onJump: (idx: number) => void
}) {
	const sentences = useMemo(() => findSentences(words, delays), [words, delays])

	const currentSentenceIdx = useMemo(() => {
		for (let i = sentences.length - 1; i >= 0; i--) {
			if (idx >= sentences[i].start) return i
		}
		return 0
	}, [idx, sentences])

	const chapterLabels = useMemo(
		() =>
			sentences.map((s, i) =>
				chapters.find(
					(ch) =>
						ch.startIdx >= s.start &&
						ch.startIdx < (sentences[i + 1]?.start ?? words.length),
				),
			),
		[sentences, chapters, words.length],
	)

	const [hoveredSentence, setHoveredSentence] = useState<number | null>(null)
	const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
	const sidebarRef = useRef<HTMLDivElement>(null)

	// Auto-scroll sidebar to keep current sentence visible
	useEffect(() => {
		const active = sidebarRef.current?.querySelector<HTMLElement>('[data-active="true"]')
		active?.scrollIntoView({ block: 'center', behavior: 'smooth' })
	}, [currentSentenceIdx])

	const sentenceText = (i: number) =>
		words.slice(sentences[i].start, sentences[i + 1]?.start ?? words.length).join(' ')

	return (
		<div
			className="
				border-t md:border-t-0 md:border-l border-rule
				px-3 py-2 md:p-3
				flex md:flex-col overflow-hidden
				order-2 md:order-none
				items-center md:items-stretch
				gap-2 md:gap-0
			"
		>
			<p className="text-[9px] tracking-[0.35em] text-amber-600 uppercase md:mb-3 shrink-0 whitespace-nowrap">
				Sentences
			</p>
			<div
				ref={sidebarRef}
				className="overflow-x-auto md:overflow-x-hidden md:overflow-y-auto flex-1 flex md:block gap-1 md:gap-0 md:space-y-0.5"
			>
				{sentences.map((s, i) => {
					const isCurrent = i === currentSentenceIdx
					const isPast = i < currentSentenceIdx
					const chapterLabel = chapterLabels[i]
					return (
						<div key={s.start} className="relative">
							{chapterLabel && (
								<p className="text-[9px] tracking-[0.2em] text-amber-600 uppercase mt-2 mb-1 px-2 truncate hidden md:block">
									{chapterLabel.title}
								</p>
							)}
							<button
								data-active={isCurrent}
								onClick={() => onJump(s.start)}
								onMouseEnter={() => setHoveredSentence(i)}
								onMouseLeave={() => setHoveredSentence(null)}
								onTouchStart={() => {
									longPressTimer.current = setTimeout(() => setHoveredSentence(i), 400)
								}}
								onTouchEnd={() => {
									if (longPressTimer.current) clearTimeout(longPressTimer.current)
									setHoveredSentence(null)
								}}
								className={`block whitespace-nowrap md:whitespace-normal md:w-full text-left text-[11px] leading-snug px-2 py-1 rounded md:truncate transition-colors cursor-pointer shrink-0 ${
									s.paraStart && i > 0 ? 'md:mt-3 ml-3 md:ml-0' : ''
								} ${
									isCurrent
										? 'text-sentence-current font-bold bg-sentence-highlight'
										: isPast
											? 'text-sentence-past'
											: 'text-sentence-future'
								} hover:bg-sentence-highlight`}
							>
								{s.preview}
							</button>
							{hoveredSentence === i && (
								<div
									className="absolute z-20 bg-page text-ink border border-rule rounded-lg px-3 py-2 text-xs max-w-xs shadow-lg pointer-events-none"
									style={{
										bottom: '100%',
										left: 0,
										marginBottom: '0.25rem',
										whiteSpace: 'normal',
									}}
								>
									{sentenceText(i)}
								</div>
							)}
						</div>
					)
				})}
			</div>
		</div>
	)
}
