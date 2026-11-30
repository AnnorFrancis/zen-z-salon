// Review booster: ask happy clients for a Google review in one tap; low scores come to the salon privately first.
import { page, stats, stat, panel, table, pill, btn, waBtn, esc, load, today, slice, update, wa, log, SALON,
  dialog, closeDialog, toast, dateLabel, avatar, bar, empty } from './kit.js';

const TONE = { 'Sent to Google': 'completed', 'Awaiting Google': 'requested', 'Private: follow up': 'cancelled', Resolved: 'confirmed' };
const stars = n => { const k = Math.max(0, Math.min(5, Math.round(Number(n) || 0))); return '★'.repeat(k) + '☆'.repeat(5 - k); };
const between = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const reviewLink = () => { try { return new URL('../review.html', location.href).href; } catch { return '../review.html'; } };
const askText = name => `Hello ${String(name).split(' ')[0]}, thank you for your visit to Zen-Z! How did we do? It takes 30 seconds: ${reviewLink()} Your words help other people in Accra find us.`;

/** Clients with a completed visit, newest first (last 30 days, or everyone if nobody came in that time). */
function recentClients() {
  const done = (load().appointments || []).filter(a => a.status === 'Completed' && a.name && a.date <= today()).sort((a, b) => b.date.localeCompare(a.date));
  const from = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10), recent = done.filter(a => a.date >= from);
  return [...new Map((recent.length ? recent : done).map(a => [a.name.trim().toLowerCase(), a])).values()];
}

/** Ask-for-a-review dialog: pick a client, check the message, open WhatsApp. */
function ask() {
  const list = recentClients();
  if (!list.length) return dialog('Ask for a review', empty('No completed visits yet. Ask after a client’s first visit.'));
  const body = dialog('Ask for a review', `<div class="fx-form">
    <label>Client<select id="fx-ask-who">${list.map(a => `<option value="${esc(a.name)}">${esc(a.name)} · ${dateLabel(a.date)}</option>`).join('')}</select></label>
    <label>Message<textarea id="fx-ask-text" maxlength="600" rows="5">${esc(askText(list[0].name))}</textarea></label>
    <p class="fx-error" id="fx-ask-error" role="alert"></p>
    <div class="editor-actions">${waBtn(askText(list[0].name), '', 'Open WhatsApp ↗')}</div></div>`);
  const who = body.querySelector('#fx-ask-who'), text = body.querySelector('#fx-ask-text'), go = body.querySelector('.fx-wa'), err = body.querySelector('#fx-ask-error');
  const sync = () => { go.href = wa(text.value.trim(), ''); err.textContent = ''; };
  who.onchange = () => { text.value = askText(who.value); sync(); };
  text.oninput = sync;
  go.onclick = e => {
    if (text.value.trim().length < 20) { e.preventDefault(); err.textContent = 'Write a short message with the review link.'; return; }
    log('Front desk', `Asked ${who.value} for a review on WhatsApp`);
    closeDialog(); toast(`Review request ready for ${who.value}`);
  };
}

export default {
  id: 'reviews', label: 'Review booster', icon: '★', group: 'Clients & growth',

  render() {
    const list = slice('reviews').filter(Boolean).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
    const month = list.filter(r => String(r.at || '').slice(0, 7) === today().slice(0, 7));
    const avg = list.length ? list.reduce((n, r) => n + (Number(r.stars) || 0), 0) / list.length : 0;
    const now = today(), year = Number(now.slice(0, 4)), target = `${Number(now.slice(5, 7)) > 3 ? year + 1 : year}-03-31`;
    const left = Math.max(0, 100 - SALON.reviewCount), perWeek = Math.ceil(left / Math.max(1, Math.ceil(between(now, target) / 7)));
    const step = (n, title, text) => `<div class="fx-card"><span class="fx-tag" style="align-self:flex-start">Step ${n}</span><h3>${title}</h3><p>${text}</p></div>`;
    return page({
      eyebrow: 'CLIENTS & GROWTH', title: 'More five-star reviews.', sub: 'Happy clients to Google, unhappy ones to you first.',
      intro: 'Ask every happy client for a Google review in one tap. Unhappy clients reach you privately first, so you can fix it.',
      actions: btn('Ask for a review', 'ask'),
    })
      + stats([
        stat('Google rating', `${SALON.rating} ★`, `From ${SALON.reviewCount} Google reviews`, '★'),
        stat('New this month', month.length, 'Feedback received', '✦'),
        stat('Average from feedback', list.length ? avg.toFixed(1) + ' ★' : 'None yet', `${list.length} repl${list.length === 1 ? 'y' : 'ies'} so far`, '◔'),
        stat('Private follow-ups', list.filter(r => r.status === 'Private: follow up').length, 'Waiting for you to reply', '!'),
      ])
      + `<div class="fx-grid">`
      + step(1, 'After a visit', 'The client gets a short link on WhatsApp asking how it went.')
      + step(2, '4 or 5 stars', 'They are taken straight to Google to post their review.')
      + step(3, '1 to 3 stars', 'The feedback comes to you privately first, so you can put it right.')
      + `<div class="fx-card"><h3>Goal: 100 Google reviews by March</h3>${bar('Google reviews', SALON.reviewCount, 100, `${SALON.reviewCount} of 100`)}`
      + `<p>${left} more to go. That is about ${perWeek} a week until ${dateLabel(target)}.</p></div></div>`
      + panel('Feedback from clients', table(['CLIENT', 'STARS', 'WHAT THEY SAID', 'DATE', 'STATUS', 'ACTIONS'], list.map(r => {
        const name = String(r.client || 'A client'), n = Number(r.stars) || 0;
        const action = r.status === 'Private: follow up' ? btn('Mark resolved', 'resolve', `type="button" data-id="${esc(r.id)}" data-name="${esc(name)}"`)
          : r.status === 'Awaiting Google' && n >= 4 ? `<span data-remind="${esc(name)}">${waBtn(`Hello ${name.split(' ')[0]}, thank you again for your lovely words about Zen-Z! If you have a minute, would you post them on Google? It helps us so much: ${SALON.reviewUrl}`, '', 'Remind ↗')}</span>`
            : '<span class="fx-muted">Nothing to do</span>';
        return [`<span class="fx-who">${avatar(name)}<strong>${esc(name)}</strong></span>`, `<span aria-label="${n} stars" style="color:#b0863b;letter-spacing:1px">${stars(n)}</span>`,
          esc(r.text || ''), Number.isFinite(Date.parse(r.at)) ? dateLabel(r.at) : '–', pill(r.status || 'New', TONE[r.status] || 'requested'), action];
      }), 'No feedback yet. Ask your next happy client.'), { sub: 'Newest first' });
  },

  bind(root, rerender) {
    root.addEventListener('click', e => {
      const remind = e.target.closest('[data-remind] .fx-wa');
      if (remind) { const name = remind.closest('[data-remind]').dataset.remind; setTimeout(() => { log('Front desk', `Reminded ${name} to post their review on Google`); toast('Reminder ready in WhatsApp'); }, 0); return; }
      if (e.target.closest('[data-fx="ask"]')) return ask();
      const b = e.target.closest('[data-fx="resolve"]'); if (!b) return;
      if (!update('reviews', b.dataset.id, { status: 'Resolved' })) { toast('That feedback is no longer there'); rerender(); return; }
      log('Owner', `Resolved private feedback from ${b.dataset.name}`);
      toast('Marked as resolved'); rerender();
    });
  },
};
