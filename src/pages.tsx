import { lazy, type ComponentType } from 'react'
import type { CaseStudy, SideQuest } from './content'

// Pages most visitors never open load on demand, keeping them out of the home page's bundle.
// When the visitor lands directly on one, main.tsx preloads it before the first render, so the
// prerendered page is swapped for the real one in a single step, with no blank frame between.
function page<P extends object>(load: () => Promise<ComponentType<P>>) {
  let loaded: ComponentType<P> | null = null
  const Lazy = lazy(() => load().then((c) => ({ default: c })))
  return {
    preload: () =>
      load().then((c) => {
        loaded = c
      }),
    Page: (props: P) => {
      const Ready = loaded
      return Ready ? <Ready {...props} /> : <Lazy {...props} />
    },
  }
}

const branding = page(() => import('./Branding').then((m) => m.Branding))
const quests = page(() => import('./QuestsPage').then((m) => m.QuestsPage))
const quest = page<{ quest: SideQuest; next: SideQuest }>(() => import('./QuestPage').then((m) => m.QuestPage))
const caseStudy = page<{ study: CaseStudy; next: CaseStudy }>(() => import('./CasePage').then((m) => m.CasePage))
const privacy = page(() => import('./Privacy').then((m) => m.Privacy))

export const Branding = branding.Page
export const QuestsPage = quests.Page
export const QuestPage = quest.Page
export const CasePage = caseStudy.Page
export const Privacy = privacy.Page

// Loads the code for the page at `path`, if it lives in its own chunk.
export function preloadPage(path: string): Promise<void> {
  if (/^\/branding\/?$/.test(path)) return branding.preload()
  if (/^\/privacy\/?$/.test(path)) return privacy.preload()
  if (/^\/side-quests\/?$/.test(path)) return quests.preload()
  if (/^\/side-quests\/[^/]+\/?$/.test(path)) return quest.preload()
  if (/^\/work\/[^/]+\/?$/.test(path)) return caseStudy.preload()
  return Promise.resolve()
}
