// PostHog product analytics (EU cloud, project shared with codeamesh.com; filter by
// $host = prathameshashra.com). Rules, from the privacy page (src/privacyCopy.ts):
// - Nothing is counted for Do Not Track browsers or for the owner's own browsers (/?internal=1).
// - Until the visitor presses Allow: no cookie, no local storage, no session recording,
//   and only the slim library is fetched.
// - Surveys, dead-click capture and console-log capture are never loaded.
// The library loads on the first scroll, tap or key press, or 5s after the page has loaded,
// whichever comes first, so it stays out of the first paint.
import type { PostHog } from 'posthog-js/dist/module.slim'
import { site } from './content'
import { CHANGE } from './router'

const POSTHOG_KEY = 'phc_8zTZ0eXMghBDkBi1dRend4BEnsjAHETZeM5cnBxHLuv' // public project key, safe in the browser
const POSTHOG_HOST = 'https://eu.i.posthog.com'
const IDLE_MS = 5000
const FIRST_INPUT = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const
const CONSENT = 'analytics-consent'
const INTERNAL = 'analytics-internal'
const AI_HOSTS = ['chatgpt.com', 'chat.openai.com', 'claude.ai', 'perplexity.ai', 'gemini.google.com', 'copilot.microsoft.com']
const AI_SOURCES = ['chatgpt', 'openai', 'claude', 'perplexity', 'gemini', 'copilot']

export type Consent = 'yes' | 'no' | null
type Props = Record<string, string>

// Visiting /?internal=1 once marks this browser as the owner's; its visits are never counted.
if (new URLSearchParams(location.search).get('internal') === '1') localStorage.setItem(INTERNAL, '1')

// True when this browser is counted at all.
export const counted = navigator.doNotTrack !== '1' && localStorage.getItem(INTERNAL) !== '1'

let client: PostHog | null = null
const queue: [string, Props][] = []

export function consent(): Consent {
  const v = localStorage.getItem(CONSENT)
  return v === 'yes' || v === 'no' ? v : null
}

// Allow: visits are linked from now on. Recording, click capture and web vitals need the bigger
// library, which is only fetched for visitors who agreed, so they start with the next page load.
// No thanks: wipe what Allow stored and go back to counting without storage.
export function setConsent(choice: 'yes' | 'no') {
  localStorage.setItem(CONSENT, choice)
  if (!client) return
  if (choice === 'yes') client.set_config({ persistence: 'localStorage+cookie' })
  else {
    client.stopSessionRecording()
    client.reset()
    client.set_config({ persistence: 'memory' })
  }
}

export function track(event: string, props: Props = {}) {
  if (!counted) return
  if (client) client.capture(event, props)
  else queue.push([event, props])
}

// A visit that came from an AI assistant: by referrer, or by a utm_source the assistant added.
function aiSource(): string | null {
  const host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''
  if (AI_HOSTS.includes(host)) return host
  const utm = (new URLSearchParams(location.search).get('utm_source') ?? '').toLowerCase()
  return AI_SOURCES.find((s) => utm.includes(s)) ?? null
}

// Where on the site a contact button sits.
function place(el: Element): string {
  if (el.closest('footer')) return 'footer'
  return location.pathname.startsWith('/work/') ? 'work-page' : 'hero'
}

function onClick(e: MouseEvent) {
  const a = (e.target as Element).closest('a')
  if (!a) return
  const href = a.getAttribute('href') ?? ''
  if (href === site.contact.call) track('contact_click', { where: place(a) })
  else if (href.startsWith('mailto:')) track('email_click', { where: place(a) })
  else if (href === site.contact.linkedin) track('linkedin_click')
  else if (href === site.contact.resume) track('resume_click')
  else if (/^\/work\/[^/]+$/.test(href)) track('work_open', { slug: href.slice('/work/'.length) })
}

// One scroll_75 per case study page view.
function watchScroll() {
  let sent = ''
  window.addEventListener(
    'scroll',
    () => {
      const path = location.pathname
      if (!path.startsWith('/work/') || sent === path) return
      const seen = (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight
      if (seen < 0.75) return
      sent = path
      track('scroll_75', { slug: path.slice('/work/'.length) })
    },
    { passive: true },
  )
}

// The site routes client-side, so each route change is counted by hand.
function watchPages(posthog: PostHog) {
  let path = location.pathname
  posthog.capture('$pageview')
  const changed = () => {
    if (location.pathname === path) return
    path = location.pathname
    posthog.capture('$pageview')
  }
  window.addEventListener(CHANGE, changed)
  window.addEventListener('popstate', changed)
}

// Visitors who have not agreed get the slim library (about 56 KB) and nothing else.
// Visitors who agreed also get click capture, web vitals and session recording.
async function load() {
  const agreed = consent() === 'yes'
  const { default: posthog } = await import('posthog-js/dist/module.slim')
  const extras = agreed ? await import('posthog-js/dist/extension-bundles') : null
  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    __extensionClasses: extras
      ? {
          autocapture: extras.AnalyticsExtensions.autocapture,
          webVitalsAutocapture: extras.AnalyticsExtensions.webVitalsAutocapture,
          sessionRecording: extras.SessionReplayExtensions.sessionRecording,
        }
      : {},
    capture_pageview: false, // watchPages does it
    person_profiles: 'identified_only',
    persistence: agreed ? 'localStorage+cookie' : 'memory',
    disable_session_recording: !agreed,
    session_recording: { maskAllInputs: true },
    enable_recording_console_log: false,
    disable_surveys: true,
    capture_dead_clicks: false,
    capture_performance: { web_vitals: true },
  })
  client = posthog
  watchPages(posthog)
  queue.splice(0).forEach(([event, props]) => posthog.capture(event, props))
}

export function startAnalytics() {
  if (!counted) return
  const ai = aiSource()
  if (ai) track('ai_referral', { source: ai })
  document.addEventListener('click', onClick, { capture: true })
  watchScroll()

  let started = false
  let timer = 0
  const start = () => {
    if (started) return
    started = true
    clearTimeout(timer)
    FIRST_INPUT.forEach((e) => window.removeEventListener(e, start))
    void load()
  }
  FIRST_INPUT.forEach((e) => window.addEventListener(e, start, { once: true, passive: true }))
  const arm = () => {
    timer = window.setTimeout(start, IDLE_MS)
  }
  if (document.readyState === 'complete') arm()
  else window.addEventListener('load', arm, { once: true })
}
