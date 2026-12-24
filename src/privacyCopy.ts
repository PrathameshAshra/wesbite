// Privacy page copy. Plain facts about what src/analytics.ts does; change the two together.
export const privacy = {
  title: 'Privacy',
  updated: '2026-12-24',
  description: 'What prathameshashra.com collects about visits, why, where it is stored and how to say no.',
  lede: 'This is a personal website. It has no accounts, no ads and no tracking pixels from ad networks. It counts visits so I can see which pages are read, and that is all.',
  sections: [
    {
      heading: 'What is collected',
      body: [
        'Pages viewed, links and buttons clicked, the site you came from, and how fast the page loaded.',
        'Your browser, device type, screen size and country. The country is worked out from your IP address.',
        'No names, emails or anything you type. The site has no forms.',
      ],
    },
    {
      heading: 'Cookies and recordings',
      body: [
        'Before you choose, nothing is stored on your device for analytics: no cookies and no local storage. Each page load is counted without linking your visits together.',
        'If you press Allow, one analytics cookie and a local storage entry link your visits together. From your next page load, clicks and page speed are measured and a session recording shows how the page was scrolled and clicked. Recordings mask anything typed.',
        'If you press No thanks, it stays as it was before you chose. If your browser sends Do Not Track, nothing is counted at all.',
      ],
    },
    {
      heading: 'Who processes it',
      body: [
        'PostHog, an analytics service, on its servers in the European Union (Frankfurt). The data is not sold or shared with anyone else.',
        'Case study photos load from Unsplash, and the Book a call button opens HubSpot. Those services see your request when you use them.',
        'Your theme choice (light or dark) and your answer to the analytics question are kept in your browser so the site remembers them.',
      ],
    },
  ],
}
