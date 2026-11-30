import { useMemo } from 'react'
import { PARAGRAPH_END_DELAY, SENTENCE_END_DELAY } from '../../tokenizer'

export interface Sentence {
	start: number
	preview: string
	paraStart: boolean
}

function findSentences(words: string[], delays: number[]): Sentence[] {
	const result: Sentence[] = []
	let sentStart = 0
	let nextIsParaStart = true // first sentence starts a paragraph
	for (let i = 0; i < words.length; i++) {
		if (delays[i] >= SENTENCE_END_DELAY || i === words.length - 1) {
			const preview = words.slice(sentStart, Math.min(sentStart + 8, i + 1)).join(' ')
			result.push({ start: sentStart, preview, paraStart: nextIsParaStart })
			nextIsParaStart = delays[i] >= PARAGRAPH_END_DELAY
			sentStart = i + 1
		}
	}
	return result
}

export function useSentences(words: string[], delays: number[]) {
	return useMemo(() => {
		const sentences = findSentences(words, delays)
		const wordToSentence = new Int32Array(words.length)
		for (let si = 0; si < sentences.length; si++) {
			const end = sentences[si + 1]?.start ?? words.length
			for (let w = sentences[si].start; w < end; w++) wordToSentence[w] = si
		}
		return { sentences, wordToSentence }
	}, [words, delays])
}
