// Runs after `vite build`. Writes one real HTML file per route so search engines and AI crawlers
// (most of which don't run JavaScript) see each page's own title, description, structured data
// and content. The content is real, visible HTML with the app's own classes, so a visitor sees
// the page from the first paint (and without JavaScript); React swaps in the live page in place.
// Also writes sitemap.xml and llms.txt from the same copy in src/content.ts.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { site, work, sideQuests, photo, PHOTO_WIDTHS, PHOTO_SIZES } from '../src/content.ts'
import { privacy } from '../src/privacyCopy.ts'

const DIST = new URL('../dist/', import.meta.url).pathname
const template = readFileSync(DIST + 'index.html', 'utf8')
// The day the site's copy last changed (git), not the build day: a lastmod that moves on every
// deploy teaches search engines to ignore it.
const contentDate = execFileSync('git', ['log', '-1', '--format=%cs', '--', 'src/content.ts'], { encoding: 'utf8' }).trim()
if (!/^\d{4}-\d{2}-\d{2}$/.test(contentDate)) throw new Error(`prerender: no git date for src/content.ts (got "${contentDate}")`)

// The server's Content-Security-Policy only lets inline scripts run by hash; check every inline
// script in the page is listed there, so a changed theme script fails here, not silently in the browser.
const caddyfile = readFileSync(new URL('../server/Caddyfile', import.meta.url), 'utf8')
for (const [, code] of template.matchAll(/<script>(.*?)<\/script>/gs)) {
  const hash = `'sha256-${createHash('sha256').update(code).digest('base64')}'`
  if (!caddyfile.includes(hash)) throw new Error(`prerender: server/Caddyfile CSP is missing ${hash} for an inline script in index.html`)
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const abs = (path) => site.url + path

const sameAs = [site.contact.linkedin, site.contact.github, site.contact.instagram]
const person = {
  '@type': 'Person',
  '@id': abs('/#person'),
  name: site.name,
  url: site.url,
  image: abs('/me.jpg'),
  jobTitle: 'Senior Software Engineer',
  worksFor: { '@type': 'Organization', name: 'The Data Duck' },
  description: site.description,
  address: { '@type': 'PostalAddress', addressLocality: 'Mumbai', addressCountry: 'IN' },
  knowsAbout: site.expertise,
  founder: { '@type': 'Organization', name: 'Codeamesh Consultancy LLP', url: 'https://codeamesh.com', foundingDate: '2020' },
  sameAs,
}

// Replaces one tag in the template, failing loudly if the template changed shape.
function swap(html, pattern, value) {
  if (!pattern.test(html)) throw new Error(`prerender: template is missing ${pattern}`)
  return html.replace(pattern, value)
}

// Search results cut a description near 160 characters; end ours on a whole sentence before that.
function short(text) {
  if (text.length <= 160) return text
  const cut = text.slice(0, 160)
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '))
  if (end < 60) throw new Error(`prerender: no sentence ends within 160 characters of "${text}"`)
  return cut.slice(0, end + 1)
}

function page({ path, title, description, jsonLd, body, image = '/og.jpg', head = '', noindex = false }) {
  description = short(description)
  if (!existsSync(DIST + image.slice(1))) throw new Error(`prerender: share image ${image} is missing from public/`)
  let html = template
  html = swap(html, /<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${abs(image)}" />`)
  html = swap(html, /<meta name="twitter:image" content="[^"]*" \/>/, `<meta name="twitter:image" content="${abs(image)}" />`)
  if (head) html = swap(html, /<link rel="manifest" href="[^"]*" \/>/, (m) => `${m}\n    ${head}`)
  html = swap(html, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
  html = swap(html, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${esc(description)}" />`)
  html = swap(html, /<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${abs(path)}" />`)
  if (noindex) html = swap(html, /<meta name="description" content="[^"]*" \/>/, (m) => `${m}\n    <meta name="robots" content="noindex" />`)
  html = swap(html, /<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${abs(path)}" />`)
  html = swap(html, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${esc(title)}" />`)
  html = swap(html, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${esc(description)}" />`)
  html = swap(html, /<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${esc(title)}" />`)
  html = swap(html, /<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${esc(description)}" />`)
  html = swap(
    html,
    /<script type="application\/ld\+json">.*?<\/script>/s,
    `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': jsonLd }).replace(/</g, '\\u003c')}</script>`,
  )
  html = swap(html, /<div id="root"><\/div>/, `<div id="root"><main id="main" class="prerender">${body}</main></div>`)
  const file = path === '/' ? 'index.html' : `${path.slice(1)}.html`
  mkdirSync(dirname(DIST + file), { recursive: true })
  writeFileSync(DIST + file, html)
}

const nav = `<nav><a href="/">Home</a> · <a href="/#work">Work</a> · <a href="/side-quests">Side quests</a> · <a href="${esc(site.contact.linkedin)}">LinkedIn</a></nav>`
const foot = `<p>Built by <a href="/">${esc(site.name)}</a> · <a href="/privacy">Privacy</a></p>`
const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`

/* ---------- Home ---------- */
page({
  path: '/',
  title: `${site.name} · Senior Software Engineer, Web, Mobile & AI · Mumbai`,
  description: site.metaDescription,
  jsonLd: [
    { '@type': 'ProfilePage', '@id': abs('/'), url: site.url, name: site.name, dateModified: contentDate, mainEntity: { '@id': person['@id'] } },
    person,
  ],
  body: `<section class="hero"><div class="hero-copy"><p class="eyebrow">${esc(site.kicker)}</p><h1 class="mega"><span class="sr-only">${esc(site.name)}, </span>${esc(site.title)}</h1></div></section>
<div class="pre-rest">${nav}
<p>${esc(site.description)}</p>
<p>${esc(site.about)}</p>
<h2>Featured work</h2>
${list(work.map((w) => `<a href="/work/${w.id}"><strong>${esc(w.name)}</strong></a>: ${esc(w.oneLiner)}`))}
<h2>Side quests</h2>
${list(sideQuests.map((q) => `<strong>${esc(q.name)}</strong>: ${esc(q.blurb)}`))}
<h2>What I build</h2>
${list(site.services.map(esc))}
<h2>Contact</h2>
<p><a href="mailto:${esc(site.contact.email)}">${esc(site.contact.email)}</a> · <a href="${esc(site.contact.call)}">Book a call</a> · <a href="${esc(site.contact.linkedin)}">LinkedIn</a> · <a href="${esc(site.contact.resume)}">Resume (PDF)</a></p>
${foot}</div>`,
})

/* ---------- Case studies ---------- */
for (const w of work) {
  const path = `/work/${w.id}`
  page({
    path,
    title: `${w.name} case study · ${site.name}`,
    description: w.oneLiner,
    jsonLd: [
      {
        '@type': 'Article',
        '@id': abs(path),
        url: abs(path),
        headline: `${w.name}: ${w.oneLiner}`,
        description: w.problem,
        author: { '@id': person['@id'] },
        about: w.stack,
        dateModified: contentDate,
      },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: site.url },
        { '@type': 'ListItem', position: 2, name: w.name, item: abs(path) },
      ] },
      person,
    ],
    image: `/og/${w.id}.jpg`,
    head: '<link rel="preconnect" href="https://images.unsplash.com" crossorigin />',
    body: `<article class="case" style="--accent: ${esc(w.accent)}"><header class="case-hero"><div class="case-glow" aria-hidden="true"></div><p class="eyebrow case-eyebrow">${esc(w.eyebrow)}</p><h1 class="mega case-title">${esc(w.name)}</h1><p class="case-lede">${esc(w.oneLiner)}</p><div class="case-shot"><img src="${esc(photo(w.photo.id, 1600))}" srcset="${esc(PHOTO_WIDTHS.map((px) => `${photo(w.photo.id, px)} ${px}w`).join(', '))}" sizes="${esc(PHOTO_SIZES)}" alt="${esc(w.photo.alt)}" fetchpriority="high" /></div></header>
<div class="pre-rest">${nav}
<p>Role: ${esc(w.role)} · Timeline: ${esc(w.years)} · Stack: ${esc(w.stack.join(', '))}</p>
${list(w.metrics.map((m) => `${esc(m.value)} ${esc(m.label)}`))}
<h2>The problem</h2>
<p>${esc(w.problem)}</p>
<h2>What I built</h2>
${list(w.built.map(esc))}
<h2>The outcome</h2>
<p>${esc(w.outcome)}</p>
${foot}</div></article>`,
  })
}

/* ---------- Side quests ---------- */
page({
  path: '/side-quests',
  title: `Side quests · ${site.name}`,
  description: `Side projects by ${site.name}: ${sideQuests.map((q) => q.name).join(', ')}.`,
  jsonLd: [
    {
      '@type': 'ItemList',
      '@id': abs('/side-quests'),
      name: `Side projects by ${site.name}`,
      itemListElement: sideQuests.map((q, i) => ({ '@type': 'ListItem', position: i + 1, name: q.name, description: q.blurb, url: abs(`/side-quests/${q.id}`) })),
    },
    person,
  ],
  body: `<article class="case quests-page"><header class="qp-head"><p class="eyebrow">Side quests</p><h1 class="mega">Things I build for fun</h1></header>
<div class="pre-rest">${nav}
${list(sideQuests.map((q) => `<a href="/side-quests/${q.id}"><strong>${esc(q.name)}</strong></a>: ${esc(q.blurb)}`))}
${foot}</div></article>`,
})

/* ---------- Side quest pages ---------- */
for (const q of sideQuests) {
  const path = `/side-quests/${q.id}`
  page({
    path,
    title: `${q.name} · Side quest · ${site.name}`,
    description: q.blurb,
    jsonLd: [
      {
        '@type': 'CreativeWork',
        '@id': abs(path),
        url: abs(path),
        name: q.name,
        description: `${q.blurb} ${q.itch}`,
        creator: { '@id': person['@id'] },
        keywords: q.tags.join(', '),
        creativeWorkStatus: q.status,
        ...(q.href && { sameAs: q.href }),
      },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: site.url },
        { '@type': 'ListItem', position: 2, name: 'Side quests', item: abs('/side-quests') },
        { '@type': 'ListItem', position: 3, name: q.name, item: abs(path) },
      ] },
      person,
    ],
    image: `/og/${q.id}.jpg`,
    body: `<article class="case" style="--accent: ${esc(q.accent)}"><header class="case-hero"><div class="case-glow" aria-hidden="true"></div><p class="eyebrow case-eyebrow">Side quest · ${esc(q.status)}</p><p class="qd-hook">${esc(q.hook)}</p><h1 class="mega case-title">${esc(q.name)}</h1><p class="case-lede">${esc(q.blurb)}</p></header>
<div class="pre-rest">${nav}
${q.href ? `<p><a href="${esc(q.href)}">${esc(q.cta)}</a></p>` : ''}
<h2>Why it exists</h2>
<p>${esc(q.itch)}</p>
<p>Before (${esc(q.before.label)}): ${esc(q.before.points.join('; '))}. After (${esc(q.after.label)}): ${esc(q.after.points.join('; '))}.</p>
<h2>What’s on screen</h2>
${list(q.inside.spots.map((sp) => `<strong>${esc(sp.title)}</strong>: ${esc(sp.text)}`))}
<h2>How it works</h2>
${list(q.steps.map((st) => `<strong>${esc(st.title)}</strong>: ${esc(st.text)}`))}
<h2>Decisions, and why</h2>
${list(q.calls.map((c) => `<strong>${esc(c.call)}</strong>: ${esc(c.why)}`))}
<h2>So far</h2>
${list(q.stats.map((st) => `${esc(st.value)} ${esc(st.label)}`))}
${list(q.milestones.map((m) => `${esc(m.when)}: ${esc(m.what)}`))}
<p>${esc(q.now)}</p>
<h2>Up next</h2>
${list(q.next.map(esc))}
<p>Tags: ${esc(q.tags.join(', '))}</p>
${foot}</div></article>`,
  })
}

/* ---------- Brand kit (a working page for the site's own design system; kept out of search) ---------- */
page({
  path: '/branding',
  title: `Brand kit · ${site.name}`,
  description: `Colours, type and components of ${site.name}'s website.`,
  jsonLd: [person],
  body: `<article class="case quests-page"><header class="qp-head"><p class="eyebrow">Brand kit</p><h1 class="mega">Brand kit</h1></header><div class="pre-rest">${nav}\n<p>Colours, type and components of this website.</p></div></article>`,
  noindex: true,
})

/* ---------- Privacy ---------- */
page({
  path: '/privacy',
  title: `Privacy · ${site.name}`,
  description: privacy.description,
  jsonLd: [{ '@type': 'WebPage', '@id': abs('/privacy'), url: abs('/privacy'), name: `Privacy · ${site.name}`, dateModified: privacy.updated }, person],
  body: `<article class="case quests-page privacy"><header class="qp-head"><p class="eyebrow">Privacy</p><h1 class="mega">${esc(privacy.title)}</h1></header>
<div class="pre-rest">${nav}
<p>${esc(privacy.lede)}</p>
${privacy.sections.map((s) => `<h2>${esc(s.heading)}</h2>\n${s.body.map((p) => `<p>${esc(p)}</p>`).join('\n')}`).join('\n')}
<p>Questions, or want your data removed? Write to <a href="mailto:${esc(site.contact.email)}">${esc(site.contact.email)}</a>.</p>
${foot}</div></article>`,
})

/* ---------- 404 (served with a 404 status by the server for any unknown path) ---------- */
page({
  path: '/404',
  title: `Page not found · ${site.name}`,
  description: 'This page doesn’t exist.',
  jsonLd: [person],
  body: `<section class="not-found"><p class="eyebrow">404</p><h1 class="headline">This page doesn’t exist.</h1><a class="chip" href="/">Back home <span aria-hidden="true">→</span></a></section>`,
  noindex: true,
})

/* ---------- sitemap.xml ---------- */
const paths = ['/', ...work.map((w) => `/work/${w.id}`), '/side-quests', ...sideQuests.map((q) => `/side-quests/${q.id}`), '/privacy']
writeFileSync(
  DIST + 'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${abs(p)}</loc><lastmod>${contentDate}</lastmod></url>`).join('\n')}
</urlset>
`,
)

/* ---------- llms.txt (the plain-text summary AI assistants look for) ---------- */
writeFileSync(
  DIST + 'llms.txt',
  `# ${site.name}

> ${site.description}

- Based in: Mumbai, India
- Current role: Senior Software Engineer, The Data Duck
- Founder: Codeamesh Consultancy LLP (app and AI studio, founded 2020)
- Known for: ${site.expertise.join(', ')}
- Contact: ${site.contact.email} · ${site.contact.linkedin}
- Book a call: ${site.contact.call}
- Also on: ${site.contact.github} · ${site.contact.instagram}
- Resume (PDF): ${site.url}${site.contact.resume}

## Case studies

${work.map((w) => `- [${w.name}](${abs(`/work/${w.id}`)}): ${w.oneLiner} Role: ${w.role} (${w.years}). Outcome: ${w.outcome} Stack: ${w.stack.join(', ')}.`).join('\n')}

## What he builds

${site.services.map((s) => `- ${s}`).join('\n')}

## About

${site.about}

## Side projects

${sideQuests.map((q) => `- [${q.name}](${abs(`/side-quests/${q.id}`)}) (${q.status}): ${q.blurb} ${q.now}`).join('\n')}
`,
)

console.log(`prerender: ${paths.length} indexed pages, brand kit, 404, sitemap.xml, llms.txt`)
