import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../../src/App'
import type { InitialState } from '../../src/schema'

// Mounts the reader the way the emju.in demo does: with an `initial` prop.
// Scenes set window.__initial with an init script before opening this page.
const initial = (window as Window & { __initial?: InitialState }).__initial

createRoot(document.getElementById('root')!).render(
	<StrictMode>
		<App initial={initial} />
	</StrictMode>,
)
