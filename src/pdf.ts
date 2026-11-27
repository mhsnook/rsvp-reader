declare global {
	interface Window {
		pdfjsLib: {
			GlobalWorkerOptions: { workerSrc: string }
			getDocument: (opts: { data: ArrayBuffer }) => {
				promise: Promise<{
					numPages: number
					getPage: (n: number) => Promise<{
						getViewport: (opts: { scale: number }) => {
							height: number
							width: number
						}
						getTextContent: () => Promise<{
							items: Array<{ str: string; transform: number[] }>
						}>
					}>
				}>
			}
		}
	}
}

async function loadPdfJs(): Promise<Window['pdfjsLib']> {
	if (window.pdfjsLib) return window.pdfjsLib
	return new Promise((resolve, reject) => {
		const s = document.createElement('script')
		s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'
		s.onload = () => {
			window.pdfjsLib.GlobalWorkerOptions.workerSrc =
				'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'
			resolve(window.pdfjsLib)
		}
		s.onerror = () => {
			s.remove()
			reject(
				new Error(
					'the PDF reader could not be downloaded. Check your connection and try again.',
				),
			)
		}
		document.head.appendChild(s)
	})
}

export async function extractPdfText(file: File): Promise<string> {
	const lib = await loadPdfJs()
	const buf = await file.arrayBuffer()
	const pdf = await lib.getDocument({ data: buf }).promise

	// Margin fraction: items in the top/bottom 12% of page height are
	// candidates for header/footer stripping.
	const MARGIN = 0.12

	// First pass: collect text items with position info per page, and
	// gather margin-zone text to detect repeating headers/footers.
	const pageItems: Array<Array<{ str: string; y: number }>> = []
	const pageHeights: number[] = []
	const marginTexts = new Map<string, number>() // text → page count

	for (let i = 1; i <= pdf.numPages; i++) {
		const page = await pdf.getPage(i)
		const viewport = page.getViewport({ scale: 1 })
		const content = await page.getTextContent()
		const items = content.items.map((x) => ({
			str: x.str,
			// PDF y-coordinates are bottom-up; transform[5] is y position
			y: x.transform[5],
		}))
		pageItems.push(items)
		pageHeights.push(viewport.height)

		// Collect unique margin-zone strings from this page
		const h = viewport.height
		const seen = new Set<string>()
		for (const item of items) {
			const trimmed = item.str.trim()
			if (!trimmed) continue
			const inTop = item.y > h * (1 - MARGIN)
			const inBottom = item.y < h * MARGIN
			if ((inTop || inBottom) && !seen.has(trimmed)) {
				seen.add(trimmed)
				marginTexts.set(trimmed, (marginTexts.get(trimmed) || 0) + 1)
			}
		}
	}

	// A margin string is a repeating header/footer if it appears on 3+ pages
	// (or on most pages for short documents).
	const threshold = Math.min(3, Math.ceil(pdf.numPages * 0.4))
	const repeating = new Set<string>()
	for (const [txt, count] of marginTexts) {
		if (count >= threshold) repeating.add(txt)
	}

	// Second pass: build clean text, stripping margin items and
	// detecting paragraph breaks from y-coordinate gaps.
	const pageTexts: string[] = []
	for (let i = 0; i < pageItems.length; i++) {
		const items = pageItems[i]
		const h = pageHeights[i]

		// Filter out headers/footers first
		const kept: Array<{ str: string; y: number }> = []
		for (const item of items) {
			const trimmed = item.str.trim()
			if (!trimmed) continue
			const inTop = item.y > h * (1 - MARGIN)
			const inBottom = item.y < h * MARGIN
			if (inTop || inBottom) {
				if (repeating.has(trimmed)) continue
				if (/^\d{1,4}$/.test(trimmed)) continue
			}
			kept.push(item)
		}

		if (kept.length === 0) continue

		// Detect paragraph breaks: when consecutive items have a y-gap
		// larger than ~1.5x the typical line spacing, insert a blank line.
		// PDF y is bottom-up, so text flows with decreasing y values.
		const gaps: number[] = []
		for (let j = 1; j < kept.length; j++) {
			const gap = Math.abs(kept[j - 1].y - kept[j].y)
			if (gap > 0) gaps.push(gap)
		}
		// Median gap ≈ normal line spacing; paragraph break if > 1.5x that
		const sorted = [...gaps].sort((a, b) => a - b)
		const median = sorted.length > 0 ? sorted[Math.floor(sorted.length / 2)] : 0
		const paraThreshold = median * 1.5

		let text = kept[0].str
		for (let j = 1; j < kept.length; j++) {
			const gap = Math.abs(kept[j - 1].y - kept[j].y)
			if (paraThreshold > 0 && gap > paraThreshold) {
				text += '\n\n' + kept[j].str
			} else {
				text += ' ' + kept[j].str
			}
		}
		pageTexts.push(text)
	}

	return pageTexts.join('\n\n')
}
