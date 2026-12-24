import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Stars } from './Stars'

const SEEN = 'splash-seen'
const HOLD_MS = 450 // a beat to read the signature before it flies off
const FLY_MS = 900
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'

// True when this page load plays the intro. The inline script in index.html decides (once per
// browser session, never for reduced motion) and marks <html data-splash> before the first paint.
export const splashPlays = document.documentElement.hasAttribute('data-splash')

function need<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector)
  if (!el) throw new Error(`Splash needs ${selector}`)
  return el
}

// The signature writes itself on a night sky, then flies into the logo spot while the sky fades
// to reveal the page. The markup and the writing animation are plain HTML and CSS in index.html,
// so the intro starts with the first paint; this component only adds the stars and the flight.
// Any click, key or scroll skips ahead. `onReveal` fires as the flight starts (or at once when
// there is no intro); the real logo stays hidden via [data-splash] until the signature lands on it.
export function Splash({ onReveal }: { onReveal: () => void }) {
  const [sky] = useState(() => (splashPlays ? need<HTMLElement>('#splash .splash-bg') : null))

  useEffect(() => {
    if (!splashPlays) {
      onReveal()
      return
    }
    const root = need<HTMLElement>('#splash')
    const bg = need<HTMLElement>('#splash .splash-bg')
    const wrap = need<HTMLElement>('#splash .splash-sig-wrap')
    const sig = need<SVGElement>('#splash .splash-sig')
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    let flown = false
    let stopped = false
    let hold = 0

    const fly = () => {
      if (flown) return
      flown = true
      clearTimeout(hold)
      events.forEach((e) => window.removeEventListener(e, fly))
      const to = need('.logo-sig').getBoundingClientRect()
      const from = wrap.getBoundingClientRect()
      const x = to.left + to.width / 2 - (from.left + from.width / 2)
      const y = to.top + to.height / 2 - (from.top + from.height / 2)
      try {
        sessionStorage.setItem(SEEN, '1')
      } catch {
        // Storage blocked; the intro will simply play again on the next page load.
      }
      onReveal()
      bg.animate({ opacity: [1, 0] }, { duration: FLY_MS * 0.8, easing: EASE, fill: 'forwards' })
      const flight = wrap.animate(
        { transform: ['none', `translate(${x}px, ${y}px) scale(${to.width / from.width})`] },
        { duration: FLY_MS, easing: EASE, fill: 'forwards' },
      )
      flight.finished.then(() => {
        document.documentElement.removeAttribute('data-splash')
        root.remove()
      })
    }

    const written = sig.getAnimations()[0]
    if (!written) throw new Error('Splash signature has no writing animation')
    written.finished.then(() => {
      if (!stopped) hold = window.setTimeout(fly, HOLD_MS)
    })
    events.forEach((e) => window.addEventListener(e, fly, { once: true, passive: true }))
    return () => {
      stopped = true
      clearTimeout(hold)
      events.forEach((e) => window.removeEventListener(e, fly))
    }
  }, [onReveal])

  return sky ? createPortal(<Stars count={160} />, sky) : null
}
