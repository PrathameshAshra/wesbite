import { useEffect, useState } from 'react'

// Minimal client-side routing: "/" is the home page, "/work/<id>" is a case study page.
// The server serves index.html for every path (Caddy try_files), so deep links load directly.

export const CHANGE = 'routechange'

// The page the visitor landed on is already painted from the prerendered HTML, so its entrance
// animations are skipped (they would blank text that is already on screen). Pages reached by
// navigating inside the app animate in as usual.
let landed = true
export const isLanding = () => landed

export function navigate(to: string) {
  landed = false
  history.pushState(null, '', to)
  window.dispatchEvent(new Event(CHANGE))
}

export function usePath() {
  const [path, setPath] = useState(location.pathname)
  useEffect(() => {
    const update = () => setPath(location.pathname)
    const back = () => {
      landed = false
      update()
    }
    window.addEventListener('popstate', back)
    window.addEventListener(CHANGE, update)
    return () => {
      window.removeEventListener('popstate', back)
      window.removeEventListener(CHANGE, update)
    }
  }, [])
  return path
}

// onClick for internal <a href>: same-tab clicks route in-app; ctrl/cmd/middle clicks open a new tab as usual.
export function linkTo(to: string) {
  return (e: React.MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(to)
  }
}
