import {
	useRef,
	useState,
	type ChangeEvent,
	type DragEvent,
	type ReactNode,
} from 'react'
import { extractEpubContent } from '../extractEpubText'
import type { Chapter } from '../schema'
import { extractPdfText } from '../pdf'
import { loadPositions, loadTexts } from '../storage'
import { Modal } from '../components/Modal'
import { defaultName } from '../playback'

export function InputScreen({
	settings,
	onOpen,
}: {
	settings: ReactNode
	onOpen: (text: string, name: string, chapters?: Chapter[]) => void
}) {
	const [pasteText, setPasteText] = useState('')
	const [loading, setLoading] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [dragOver, setDragOver] = useState(false)
	const [showInfo, setShowInfo] = useState(false)
	const [saved] = useState(loadPositions)
	const [savedTexts] = useState(loadTexts)
	const fileInputRef = useRef<HTMLInputElement>(null)

	const savedList = Object.entries(saved)
		.map(([hash, data]) => ({ hash, ...data }))
		.sort((a, b) => b.updatedAt - a.updatedAt)

	const handleFile = async (file: File | undefined) => {
		if (!file) return
		setLoading(true)
		setError(null)
		try {
			const isEpub =
				file.type === 'application/epub+zip' ||
				file.name.toLowerCase().endsWith('.epub')
			if (isEpub) {
				const { text, chapters } = await extractEpubContent(file)
				onOpen(text, file.name, chapters)
			} else {
				const text =
					file.type === 'application/pdf'
						? await extractPdfText(file)
						: await file.text()
				onOpen(text, file.name)
			}
		} catch (e) {
			setError('Could not read file: ' + (e as Error).message)
		} finally {
			setLoading(false)
		}
	}

	return (
		<div
			data-testid="input-screen"
			className="min-h-screen bg-page text-ink font-sans flex items-center justify-center p-4 md:p-8 transition-colors duration-300"
		>
			<div className="max-w-lg w-full">
				<div className="mb-8 flex items-center justify-between">
					<div className="flex items-center gap-3">
						<h1 className="text-2xl font-bold text-ink-strong">RSVP Reader</h1>
						<button
							onClick={() => setShowInfo(true)}
							data-testid="info-button"
							aria-label="What is RSVP?"
							className="text-ink-muted hover:text-control-ink-hover w-6 h-6 rounded-full border border-control flex items-center justify-center text-xs cursor-pointer"
							title="What is this?"
						>
							?
						</button>
					</div>
					<div className="flex items-center gap-2">{settings}</div>
				</div>
				<p className="text-ink-muted text-sm mb-6 -mt-4">
					Drop in a PDF or text file, or paste below to begin.{' '}
					<span className="text-ink-faint">(All data stays on your device.)</span>
				</p>

				{showInfo && (
					<Modal onClose={() => setShowInfo(false)} testId="info-modal">
						<h2 className="text-lg font-bold text-ink-strong mb-3">
							What is RSVP?
						</h2>
						<div className="text-sm text-ink-muted leading-relaxed space-y-3">
							<p>
								<strong className="text-ink">
									Rapid Serial Visual Presentation
								</strong>{' '}
								shows you one word at a time, with a highlighted anchor letter
								so your eyes stay fixed in one spot. Words come to you instead
								of you scanning across a page.
							</p>
							<p>
								Most people can comfortably read at 300–500 wpm this way — much
								faster than normal reading — because your eyes never need to
								move.
							</p>
							<p>
								This is a free tool — use it as much as you like. Your text
								never leaves your device. Your reading position is bookmarked in
								your browser, so you can come back later and pick up where you
								left off. Just drop the same file in the same browser, and it
								will resume automatically.
							</p>
							<a
								href="https://www.youtube.com/watch?v=NdKcDPBQ-Lw"
								target="_blank"
								rel="noopener noreferrer"
								className="inline-flex items-center gap-2 text-amber-600 hover:text-amber-500 font-medium"
							>
								▶ Watch a quick explanation on YouTube
							</a>
						</div>
					</Modal>
				)}

				<div className="flex flex-col gap-3.5">
					<div
						className={`border rounded-xl px-6 py-5 cursor-pointer flex items-center gap-4 transition-colors ${
							dragOver
								? 'border-amber-500 bg-amber-50/10'
								: 'border-control bg-surface'
						}`}
						onDragOver={(e: DragEvent) => {
							e.preventDefault()
							setDragOver(true)
						}}
						onDragLeave={() => setDragOver(false)}
						onDrop={(e: DragEvent) => {
							e.preventDefault()
							setDragOver(false)
							handleFile(e.dataTransfer.files[0])
						}}
						onClick={() => fileInputRef.current?.click()}
						onKeyDown={(e) => {
							if (e.key === 'Enter' || e.key === ' ') {
								e.preventDefault()
								fileInputRef.current?.click()
							}
						}}
						role="button"
						tabIndex={0}
						data-testid="file-drop"
					>
						<span className="text-xl">📄</span>
						<div>
							<p className="font-semibold text-sm">
								{loading ? 'Extracting text…' : 'Drop file or click to select'}
							</p>
							<p className="text-ink-muted text-xs mt-0.5">
								.pdf · .txt · .md · .epub
							</p>
						</div>
						<input
							ref={fileInputRef}
							type="file"
							accept=".pdf,.txt,.md,.epub"
							data-testid="file-input"
							onChange={(e: ChangeEvent<HTMLInputElement>) =>
								handleFile(e.target.files?.[0])
							}
							className="hidden"
						/>
					</div>

					{error && (
						<p role="alert" data-testid="import-error" className="text-sm text-red-600">
							{error}
						</p>
					)}

					<div className="flex items-center gap-3 text-ink-faint text-xs">
						<div className="flex-1 h-px bg-rule" />
						or
						<div className="flex-1 h-px bg-rule" />
					</div>

					<textarea
						className="bg-surface border border-control rounded-xl text-ink p-4 text-sm resize-y min-h-28 font-sans outline-none leading-relaxed w-full"
						data-testid="paste-input"
						aria-label="Text to read"
						value={pasteText}
						onChange={(e) => setPasteText(e.target.value)}
						placeholder="Paste any text here…"
					/>

					<button
						data-testid="start-reading"
						className={`rounded-xl py-3.5 text-sm font-bold tracking-wide w-full transition-colors ${
							pasteText.trim()
								? 'bg-amber-500 text-white cursor-pointer hover:bg-amber-600'
								: 'bg-track text-ink-faint cursor-default'
						}`}
						onClick={() =>
							pasteText.trim() && onOpen(pasteText, defaultName(pasteText))
						}
					>
						Start Reading →
					</button>
				</div>

				{savedList.length > 0 && (
					<div className="mt-10">
						<p className="text-[9px] tracking-[0.35em] text-amber-600 uppercase mb-3">
							Continue Reading
						</p>
						<div className="flex flex-col gap-2" data-testid="continue-reading">
							{savedList.map((s) => {
								const text = savedTexts[s.hash]
								return (
									<div
										key={s.hash}
										data-key={s.hash}
										className="bg-surface border border-control rounded-lg px-4 py-3 text-sm flex items-center gap-3"
									>
										<div className="flex-1 min-w-0">
											<p className="font-medium truncate">{s.name}</p>
											<p className="text-ink-muted text-xs">
												{Math.round((s.idx / s.wordCount) * 100)}% ·{' '}
												{s.wordCount.toLocaleString()} words · {s.wpm} wpm
											</p>
										</div>
										{text ? (
											<button
												onClick={() => onOpen(text, s.name)}
												data-testid="resume"
												className="text-ink-muted hover:text-control-ink-hover text-xs shrink-0 cursor-pointer"
											>
												Resume →
											</button>
										) : (
											<p className="text-ink-faint text-xs shrink-0">
												Re-upload to resume →
											</p>
										)}
									</div>
								)
							})}
						</div>
					</div>
				)}
			</div>
		</div>
	)
}
