import { useEffect, useState } from 'react'
import { consent, counted, setConsent } from './analytics'
import { linkTo } from './router'

const PAST_HERO = 200 // px scrolled before the notice may appear

// A small, non-blocking notice. Until the visitor answers, analytics runs without cookies or
// recordings (see src/analytics.ts), so ignoring it is the same as saying no. It waits for the
// first scroll, so it never sits on top of a page's headline.
export function ConsentNotice() {
  const [open, setOpen] = useState(() => counted && consent() === null)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    if (!open || scrolled) return
    const check = () => {
      if (window.scrollY > PAST_HERO) setScrolled(true)
    }
    window.addEventListener('scroll', check, { passive: true })
    return () => window.removeEventListener('scroll', check)
  }, [open, scrolled])
  if (!open || !scrolled) return null
  const choose = (choice: 'yes' | 'no') => () => {
    setConsent(choice)
    setOpen(false)
  }
  return (
    <aside className="consent" aria-label="Analytics cookies">
      <p>
        OK to use an analytics cookie and session recording to improve this site?{' '}
        <a href="/privacy" onClick={linkTo('/privacy')}>
          Details
        </a>
      </p>
      <div className="consent-actions">
        <button onClick={choose('no')}>No thanks</button>
        <button className="yes" onClick={choose('yes')}>
          Allow
        </button>
      </div>
    </aside>
  )
}
