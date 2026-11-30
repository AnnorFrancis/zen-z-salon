// Competitor watch: how Zen-Z compares with nearby salons on rating, review count and prices, and what to do next.
import { page, stats, stat, panel, table, pill, money, esc, slice, bar, SALON } from './kit.js';

const go = (label, view) => `<button class="secondary" data-view="${view}">${label} ↗</button>`;
const stars = r => `${r.toFixed(1)} ★`;
const plural = n => n.toLocaleString('en-GB');
const many = n => n >= 1000 ? `over ${plural(n)}` : plural(n);

/** Clean, safe copies of the tracking sheet, with Zen-Z always present. */
function salons() {
  const list = slice('competitors').map(c => ({
    ...c, rating: Number(c.rating) || 0, reviews: Number(c.reviews) || 0, from: Number(c.from) || 0,
    sample: /^sample:/i.test(c.name || ''), label: String(c.name || 'Unnamed salon').replace(/^sample:\s*/i, ''),
  }));
  if (!list.some(c => c.you)) list.unshift({ you: true, label: SALON.name, area: 'Labone', rating: SALON.rating, reviews: SALON.reviewCount, from: 0, strengths: '' });
  return list;
}

/** Three plain next steps, built from the gaps in the sheet. */
function nextSteps(you, others) {
  const byReviews = [...others].sort((a, b) => b.reviews - a.reviews)[0];
  const byRating = [...others].sort((a, b) => b.rating - a.rating)[0];
  const dearer = others.filter(c => c.from && you.from && c.from > you.from);
  return [
    byReviews && byReviews.reviews > you.reviews
      ? [`${esc(byReviews.label)} has ${many(byReviews.reviews)} reviews; you have ${plural(you.reviews)}. Ask every happy client for a review before they leave.`, go('Review booster', 'reviews')]
      : ['You have the most reviews nearby. Keep asking every happy client so it stays that way.', go('Review booster', 'reviews')],
    byRating && byRating.rating > you.rating
      ? [`${esc(byRating.label)} is rated ${stars(byRating.rating)} and you are ${stars(you.rating)}. Fresh reviews, quick replies and a complete Google profile lift your rating and your place in search.`, go('Google search', 'seo')]
      : [`Your ${stars(you.rating)} rating leads the area. Make sure people can find it: keep your Google profile complete.`, go('Google search', 'seo')],
    dearer.length
      ? [`Your prices start at ${money(you.from)}, lower than ${esc(dearer.map(c => c.label).join(' and '))}. Say it on the website banner, for example “Haircuts from ${money(you.from)}”.`, go('Website editor', 'website')]
      : ['Show what makes Zen-Z different on the website banner: him, her and kids under one roof.', go('Website editor', 'website')],
  ];
}

export default {
  id: 'competitors', label: 'Competitor watch', icon: '⇅', group: 'Reach & competition',

  render() {
    const list = salons(), you = list.find(c => c.you), others = list.filter(c => !c.you);
    const topReviews = Math.max(1, ...list.map(c => c.reviews));
    const leader = [...others].sort((a, b) => b.reviews - a.reviews)[0];
    const bestRated = [...others].sort((a, b) => b.rating - a.rating)[0];
    const cheapest = list.filter(c => c.from).sort((a, b) => a.from - b.from)[0];
    const name = c => `${esc(c.label)}${c.you ? ' (you)' : ''}`;
    return page({
      eyebrow: 'REACH & COMPETITION', title: 'Know the salons around you.', sub: 'Rating, reviews and starting prices, side by side.',
      intro: 'See how Zen-Z compares with nearby salons on rating, number of reviews and starting prices, and what to do about it.',
    })
      + stats([
        stat('Your rating', stars(you.rating), bestRated ? `Best nearby: ${stars(bestRated.rating)}` : 'No one to compare yet', '★'),
        stat('Your Google reviews', plural(you.reviews), 'Goal: 100 or more', '✎'),
        stat('Review gap', plural(Math.max(0, (leader?.reviews || 0) - you.reviews)), leader ? `Behind ${esc(leader.label)}` : 'No one to compare yet', '⇅'),
        stat('Your prices from', you.from ? money(you.from) : '—', cheapest && !cheapest.you ? `Lowest nearby: ${money(cheapest.from)}` : 'The lowest on the list', '₵'),
      ])
      + panel('Side by side', table(['SALON', 'AREA', 'RATING', 'GOOGLE REVIEWS', 'PRICES FROM', 'KNOWN FOR'], list.map(c => [
        `<span class="fx-row"><strong>${esc(c.label)}</strong>${c.you ? pill('You', 'completed') : c.sample ? pill('Sample', 'requested') : ''}</span>`,
        esc(c.area || '—'), stars(c.rating), plural(c.reviews), c.from ? money(c.from) : '—', esc(c.strengths || '—'),
      ])) + '<p class="fx-muted fx-pad">Rows marked Sample are placeholders; the live version refreshes ratings from Google every week.</p>', { sub: 'Zen-Z is marked “You”' })
      + `<div class="fx-grid two">`
      + panel('Number of Google reviews', `<div class="fx-pad">${list.map(c => bar(name(c), c.reviews, topReviews, plural(c.reviews))).join('')}</div>`, { sub: 'More reviews means more trust and a higher place on Google Maps' })
      + panel('Rating out of 5', `<div class="fx-pad">${list.map(c => bar(name(c), c.rating, 5, stars(c.rating))).join('')}</div>`, { sub: 'Most people only look at salons rated 4.5 and above' })
      + '</div>'
      + `<div class="fx-card dark" style="margin-top:22px"><h3>What to do next</h3>${nextSteps(you, others).map(([text, action], i) => `<div class="fx-spread"><p>${i + 1}. ${text}</p>${action}</div>`).join('')}</div>`;
  },
};
