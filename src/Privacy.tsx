import { useEffect, useState } from 'react'
import { site } from './content'
import { privacy } from './privacyCopy'
import { consent, setConsent, type Consent } from './analytics'

// What this site collects, in plain words. The same copy is prerendered for crawlers
// (scripts/prerender.mjs reads src/privacyCopy.ts too).
export function Privacy() {
  const [choice, setChoice] = useState<Consent>(consent)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  const choose = (c: 'yes' | 'no') => {
    setConsent(c)
    setChoice(c)
  }
  return (
    <article className="case quests-page privacy">
      <header className="qp-head">
        <p className="eyebrow">Privacy</p>
        <h1 className="mega">{privacy.title}</h1>
      </header>
      <section className="case-body privacy-body">
        <p className="privacy-lede">{privacy.lede}</p>
        {privacy.sections.map((s) => (
          <div key={s.heading} className="privacy-block">
            <h2 className="project-title">{s.heading}</h2>
            {s.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        ))}
        <div className="privacy-block">
          <h2 className="project-title">Your choice</h2>
          <p>
            {choice === 'yes'
              ? 'You said yes to analytics cookies and session recordings on this browser.'
              : choice === 'no'
                ? 'You said no. This browser gets no analytics cookies and no session recordings.'
                : 'You have not chosen yet. Until you do, this browser gets no analytics cookies and no session recordings.'}
          </p>
          <div className="privacy-actions">
            <button className="chip" aria-pressed={choice === 'yes'} onClick={() => choose('yes')}>
              Allow
            </button>
            <button className="chip ghost" aria-pressed={choice === 'no'} onClick={() => choose('no')}>
              No thanks
            </button>
          </div>
        </div>
        <p className="privacy-contact">
          Questions, or want your data removed? Write to <a href={`mailto:${site.contact.email}`}>{site.contact.email}</a>.
        </p>
      </section>
    </article>
  )
}
