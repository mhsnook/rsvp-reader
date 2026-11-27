import type { ReactNode } from 'react'

export function Modal({
	onClose,
	className = 'max-w-md',
	children,
}: {
	onClose: () => void
	className?: string
	children: ReactNode
}) {
	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center p-4"
			onClick={onClose}
		>
			<div className="absolute inset-0 bg-black/40" aria-hidden />
			<div
				className={`relative bg-surface text-ink rounded-2xl w-full p-6 shadow-xl ${className}`}
				onClick={(e) => e.stopPropagation()}
			>
				<button
					onClick={onClose}
					className="absolute top-4 right-4 text-ink-muted hover:text-control-ink-hover text-lg cursor-pointer"
				>
					×
				</button>
				{children}
			</div>
		</div>
	)
}
