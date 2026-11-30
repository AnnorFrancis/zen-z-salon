// Google search: a local-search checklist with a score, the service pages on the site and the search terms to win.
import { page, stats, stat, panel, table, pill, esc, SALON } from './kit.js';

const go = (label, view) => `<button class="secondary" data-view="${view}">${label} ↗</button>`;
const PAGES = [
  ['Haircuts', 'haircuts-labone-accra.html'], ['Hair colour & treatments', 'hair-colour-treatments-labone-accra.html'],
  ['Brows & lashes', 'brows-lashes-labone-accra.html'], ['Threading & waxing', 'threading-waxing-labone-accra.html'],
  ['Facials & skin', 'facials-skin-labone-accra.html'], ['Nails', 'nails-labone-accra.html'],
  ['Massage & body', 'massage-body-labone-accra.html'], ['Make-up & bridal', 'makeup-bridal-labone-accra.html'],
];
const link = ([label, file]) => `<a class="fx-tag" href="../${file}" target="_blank" rel="noopener">${esc(label)} ↗</a>`;
const PHOTOS = 11;
const STATUS = { done: ['Done', 'confirmed'], work: ['Needs work', 'requested'], fix: ['Needs fixing', 'cancelled'] };

/** The checklist: each check is worth some points out of 100. */
function checks() {
  const reviews = SALON.reviewCount, rating = SALON.rating;
  return [
    { name: 'Google Business profile', detail: 'Zen-Z is listed on Google Maps with the right address and phone.', state: 'done', points: 15, of: 15, next: 'Keep it up to date.' },
    { name: `${rating} ★ rating`, detail: `Rated ${rating} out of 5 on Google.`, state: 'done', points: Math.round(rating / 5 * 10), of: 10, next: 'Follow up any unhappy client the same day.' },
    { name: `${reviews} Google reviews`, detail: 'Google ranks salons with many recent reviews higher.', state: reviews >= 100 ? 'done' : 'work', points: Math.round(Math.min(1, reviews / 100) * 20), of: 20, next: `Goal: 100 or more. Ask every happy client. ${go('Review booster', 'reviews')}` },
    { name: 'Website with service pages', detail: `One page for each kind of service:<div class="fx-row" style="margin-top:8px">${PAGES.map(link).join('')}</div>`, state: 'done', points: 15, of: 15, next: 'Add a new photo to each page every month.' },
    { name: 'Structured data for Google', detail: 'The website tells Google the address, hours, prices and rating in its own language.', state: 'done', points: 10, of: 10, next: 'Nothing to do.' },
    { name: 'Instagram link to the website', detail: 'The Instagram bio still links to zenzsalon.net, which no longer exists.', state: 'fix', points: 0, of: 10, next: `Change the link in the bio to the new website. <a class="fx-tag" href="${esc(SALON.instagramUrl)}" target="_blank" rel="noopener">Open Instagram ↗</a>` },
    { name: 'Photos on Google', detail: `${PHOTOS} of the salon’s own photos are on the profile.`, state: 'work', points: Math.min(10, Math.floor(PHOTOS / 2)), of: 10, next: 'Add 10 more: the lounge, the team at work and finished looks.' },
    { name: 'Opening hours', detail: esc(SALON.hours), state: 'done', points: 10, of: 10, next: 'Update them before public holidays.' },
  ];
}

const TERMS = [
  ['salon near me Labone', 90, 'Google Maps profile', null],
  ['unisex salon Accra', 210, 'Home page', 'index.html'],
  ['balayage Accra', 70, 'Hair colour & treatments page', PAGES[1][1]],
  ['men’s haircut Labone', 40, 'Haircuts page', PAGES[0][1]],
  ['eyebrow threading Accra', 110, 'Brows & lashes page', PAGES[2][1]],
  ['bridal makeup Accra', 320, 'Make-up & bridal page', PAGES[7][1]],
  ['hair botox Accra', 50, 'Hair colour & treatments page', PAGES[1][1]],
];

export default {
  id: 'seo', label: 'Google search', icon: '⌕', group: 'Reach & competition',

  render() {
    const list = checks(), score = list.reduce((n, c) => n + c.points, 0), passed = list.filter(c => c.state === 'done').length;
    return page({
      eyebrow: 'REACH & COMPETITION', title: 'Be the salon Google shows first.', sub: 'Your local search health, checked point by point.',
      intro: 'How Zen-Z shows up when people search Google for a salon nearby, and the next steps to climb to the top.',
    })
      + stats([
        stat('Search score', `${score}/100`, score >= 85 ? 'Strong' : 'Good, with room to climb', '⌕'),
        stat('Checks passed', `${passed} of ${list.length}`, `${list.length - passed} to work on`, '✓'),
        stat('Google reviews', SALON.reviewCount, 'Goal: 100 or more', '★'),
        stat('Service pages', PAGES.length, 'One for each kind of service', '▤'),
      ])
      + `<div class="fx-grid two"><div class="fx-card dark"><p class="eyebrow">LOCAL SEARCH SCORE</p><p class="fx-big" style="font-size:64px;line-height:1">${score}<span style="font-size:22px"> / 100</span></p>`
      + `<p>A good base: the profile, website and hours are all in place. Two things hold Zen-Z back: too few Google reviews and a broken Instagram link.</p></div>`
      + `<div class="fx-card"><h3>Next three steps</h3><p>1. Fix the Instagram bio link so followers reach the website.</p><p>2. Ask every happy client for a Google review: aim for 100.</p><p>3. Add 10 new photos to the Google profile.</p><div class="fx-actions">${go('Review booster', 'reviews')}${go('Competitor watch', 'competitors')}</div></div></div>`
      + panel('Local search checklist', table(['CHECK', 'STATUS', 'NEXT STEP', 'POINTS'], list.map(c => [
        `<strong>${esc(c.name)}</strong><div class="fx-muted">${c.detail}</div>`, pill(...STATUS[c.state]), c.next, `<strong>${c.points}/${c.of}</strong>`,
      ])), { sub: 'Points add up to the score above' })
      + panel('Search terms people use', table(['SEARCH TERM', 'SEARCHES A MONTH (ESTIMATE)', 'WHERE ZEN-Z SHOULD APPEAR'], TERMS.map(([term, n, where, file]) => [
        `<strong>${esc(term)}</strong>`, `about ${n}`,
        file ? `<a class="fx-tag" href="../${file}" target="_blank" rel="noopener">${esc(where)} ↗</a>` : `<a class="fx-tag" href="${esc(SALON.mapsUrl)}" target="_blank" rel="noopener">${esc(where)} ↗</a>`,
      ])) + '<p class="fx-muted fx-pad">Monthly numbers are estimates for Accra. The live version reads them from Google every month.</p>', { sub: 'Each term has a page ready to rank for it' });
  },
};
