import { scene } from '@scenetest/scenes'
import type { Page } from 'playwright'
import type { InitialState } from '../../src/schema'

const EMBED = '/scenetest/fixtures/embed.html'

const words = (n: number) =>
	Array.from({ length: n }, (_, i) => `w${i}${i % 10 === 9 ? '.' : ''}`).join(' ')

const withInitial = (initial: unknown) => async (page: Page) => {
	await page.addInitScript((init) => {
		;(window as Window & { __initial?: unknown }).__initial = init
	}, initial)
}

scene('embedding opens at the given word, wpm and paused', ({ actor }) => {
	const reader = actor('reader')
	reader.do(withInitial({ text: words(100), idx: 42, wpm: 400 } satisfies InitialState))
	reader.openTo(EMBED)
	reader.see('read-screen').see('Play').seeText('400 wpm').seeText('42 / 100 words')
	reader.scope('word-display').seeText('w42')
})

scene('embedding can start playing in focus mode', ({ actor }) => {
	const reader = actor('reader')
	reader.do(
		withInitial({
			text: words(30),
			idx: 10,
			wpm: 600,
			playing: true,
			focusMode: true,
		} satisfies InitialState),
	)
	reader.openTo(EMBED)
	reader.see('exit-focus').notSee('sentence-list').see('Pause')
	reader.scope('word-display').seeText('w29.')
	reader.up().see('Play')
})

scene('invalid initial state falls back to the input screen', ({ actor }) => {
	const reader = actor('reader')
	reader.do(withInitial({ text: '   ', wpm: 5 }))
	reader.openTo(EMBED)
	reader.see('input-screen').see('paste-input')
})

scene('chapters show an interstitial and pause at the next chapter', ({ actor }) => {
	const reader = actor('reader')
	reader.do(
		withInitial({
			text: words(20),
			wpm: 1000,
			chapters: [
				{ title: 'Opening', startIdx: 0 },
				{ title: 'Middle', startIdx: 10 },
			],
		} satisfies InitialState),
	)
	reader.openTo(EMBED)
	reader.scope('chapter-overlay').seeText('Opening')
	reader.up().pressKey('Space')
	reader.scope('chapter-overlay').seeText('Middle')
	reader.up().pressKey('Space').notSee('chapter-overlay')
	reader.scope('word-display').seeText('w19.')
})

scene('a PDF import with the network closed shows an error', ({ actor }) => {
	const reader = actor('reader')
	reader.do(async (page) => {
		await page.context().route('**/*', (route) =>
			new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort(),
		)
	})
	reader.openTo('/')
	reader.do(async (page) => {
		await page.locator('[data-testid=file-input]').setInputFiles({
			name: 'book.pdf',
			mimeType: 'application/pdf',
			buffer: Buffer.from('%PDF-1.4'),
		})
	})
	reader.scope('import-error').seeText('the PDF reader could not be downloaded')
	reader.up().see('input-screen')
})

/**
 * Counts component renders per commit the way React DevTools decides what
 * rendered: a function or memo fiber that is new or has the PerformedWork
 * flag. Subtrees whose child pointer is unchanged were not re-rendered and
 * are skipped. Installed before React loads, in place of the DevTools hook.
 */
function installRenderCounter() {
	type Fiber = {
		tag: number
		flags: number
		type: { name?: string; displayName?: string; type?: { name?: string } } | null
		alternate: Fiber | null
		child: Fiber | null
		sibling: Fiber | null
	}
	const w = window as unknown as {
		__renders: Record<string, number>
		__counting: boolean
		__REACT_DEVTOOLS_GLOBAL_HOOK__: unknown
	}
	w.__renders = {}
	w.__counting = false
	const name = (f: Fiber) => (f.tag === 14 ? f.type?.type?.name : (f.type?.displayName ?? f.type?.name))
	const visit = (f: Fiber) => {
		const prev = f.alternate
		if ([0, 11, 14, 15].includes(f.tag) && (prev === null || f.flags & 1)) {
			const n = name(f)
			if (n) w.__renders[n] = (w.__renders[n] ?? 0) + 1
		}
		if (prev === null || f.child !== prev.child) {
			for (let c = f.child; c; c = c.sibling) visit(c)
		}
	}
	w.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
		supportsFiber: true,
		renderers: new Map(),
		inject: () => 1,
		checkDCE() {},
		onScheduleFiberRoot() {},
		onCommitFiberUnmount() {},
		onPostCommitFiberRoot() {},
		onCommitFiberRoot(_id: number, root: { current: Fiber }) {
			if (!w.__counting) return
			for (let c = root.current.child; c; c = c.sibling) visit(c)
		},
	}
}

scene('playback re-renders only the views that show the position', ({ actor }) => {
	const reader = actor('reader')
	reader.do(async (page) => {
		await page.addInitScript(installRenderCounter)
	})
	reader.do(withInitial({ text: words(3000), wpm: 600 } satisfies InitialState))
	reader.openTo(EMBED)
	reader.see('read-screen')
	reader.do(async (page) => {
		await page.evaluate(() => {
			;(window as unknown as { __counting: boolean }).__counting = true
		})
	})
	reader.pressKey('Space').wait(1500).pressKey('Space')
	reader.do(async (page) => {
		const renders = await page.evaluate(
			() => (window as unknown as { __renders: Record<string, number> }).__renders,
		)
		const words = renders.WordDisplay ?? 0
		if (words < 8) throw new Error(`expected playback to advance, saw ${words} renders`)
		for (const name of ['RSVPReader', 'ReadScreen', 'ProgressPanel', 'TransportButtons']) {
			if (renders[name]) {
				throw new Error(`${name} rendered ${renders[name]} times during ${words} words`)
			}
		}
	})
})
