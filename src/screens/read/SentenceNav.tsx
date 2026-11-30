import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePlayback, usePlaybackActions } from '../../playback'
import { useSentences, type Sentence } from './sentences'

const SentenceRow = memo(function SentenceRow({
	sentence: s,
	index: i,
	end,
	words,
	chapterTitle,
	isCurrent,
	isPast,
	hovered,
	onJump,
	onHover,
	onLongPressStart,
	onLongPressEnd,
}: {
	sentence: Sentence
	index: number
	end: number
	words: string[]
	chapterTitle: string | undefined
	isCurrent: boolean
	isPast: boolean
	hovered: boolean
	onJump: (idx: number) => void
	onHover: (i: number | null) => void
	onLongPressStart: (i: number) => void
	onLongPressEnd: () => void
}) {
	return (
		<div className="relative" data-key={s.start}>
			{chapterTitle !== undefined && (
				<p className="text-[9px] tracking-[0.2em] text-amber-600 uppercase mt-2 mb-1 px-2 truncate hidden md:block">
					{chapterTitle}
				</p>
			)}
			<button
				data-active={isCurrent}
				data-testid="sentence"
				onClick={() => onJump(s.start)}
				onMouseEnter={() => onHover(i)}
				onMouseLeave={() => onHover(null)}
				onTouchStart={() => onLongPressStart(i)}
				onTouchEnd={onLongPressEnd}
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
			{hovered && (
				<div
					className="absolute z-20 bg-page text-ink border border-rule rounded-lg px-3 py-2 text-xs max-w-xs shadow-lg pointer-events-none"
					style={{
						bottom: '100%',
						left: 0,
						marginBottom: '0.25rem',
						whiteSpace: 'normal',
					}}
				>
					{words.slice(s.start, end).join(' ')}
				</div>
			)}
		</div>
	)
})

export function SentenceNav() {
	const words = usePlayback((s) => s.doc.words)
	const delays = usePlayback((s) => s.doc.delays)
	const chapters = usePlayback((s) => s.doc.chapters)
	const { sentences, wordToSentence } = useSentences(words, delays)
	const currentSentenceIdx = usePlayback((s) => wordToSentence[s.idx] ?? 0)
	const onJump = usePlaybackActions().jumpTo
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
	const startLongPress = useCallback((i: number) => {
		longPressTimer.current = setTimeout(() => setHoveredSentence(i), 400)
	}, [])
	const endLongPress = useCallback(() => {
		if (longPressTimer.current) clearTimeout(longPressTimer.current)
		setHoveredSentence(null)
	}, [])

	// Auto-scroll sidebar to keep current sentence visible
	useEffect(() => {
		const active = sidebarRef.current?.querySelector<HTMLElement>('[data-active="true"]')
		active?.scrollIntoView({ block: 'center', behavior: 'smooth' })
	}, [currentSentenceIdx])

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
				data-testid="sentence-list"
				className="overflow-x-auto md:overflow-x-hidden md:overflow-y-auto flex-1 flex md:block gap-1 md:gap-0 md:space-y-0.5"
			>
				{sentences.map((s, i) => (
					<SentenceRow
						key={s.start}
						sentence={s}
						index={i}
						end={sentences[i + 1]?.start ?? words.length}
						words={words}
						chapterTitle={chapterLabels[i]?.title}
						isCurrent={i === currentSentenceIdx}
						isPast={i < currentSentenceIdx}
						hovered={hoveredSentence === i}
						onJump={onJump}
						onHover={setHoveredSentence}
						onLongPressStart={startLongPress}
						onLongPressEnd={endLongPress}
					/>
				))}
			</div>
		</div>
	)
}
