// Client insights: best spenders, sample birthdays and clients not seen for a while, each with a one-tap WhatsApp.
import { page, stats, stat, panel, table, waBtn, money, esc, load, today, log, toast, dateLabel, avatar, bar, empty } from './kit.js';

const first = name => String(name).trim().split(' ')[0];
const daysSince = d => Math.round((Date.parse(today() + 'T12:00:00Z') - Date.parse(d + 'T12:00:00Z')) / 864e5);

/** Spend, visit count and last visit for every client (clients on record plus any name only seen in bookings). */
export function clientStats(d = load()) {
  const map = new Map(), now = today();
  const get = name => {
    const n = String(name || '').trim(); if (!n) return null;
    if (!map.has(n.toLowerCase())) map.set(n.toLowerCase(), { name: n, spend: 0, visits: 0, last: '' });
    return map.get(n.toLowerCase());
  };
  for (const c of d.clients || []) get(c.name);
  for (const a of d.appointments || []) {
    const c = get(a.name); if (!c) continue;
    if (a.paid) c.spend += Number(a.price) || 0;
    if (a.status === 'Completed' && a.date <= now) { c.visits++; if (a.date > c.last) c.last = a.date; }
  }
  return [...map.values()];
}

/** Sample birthday: a day of the month worked out from the name, so it never changes. Returns the next one:
 *  this month, or next month if it has already passed. */
function birthday(name) {
  const day = [...String(name)].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 28 + 1, d = new Date(today() + 'T12:00:00Z');
  if (day < d.getUTCDate()) d.setUTCMonth(d.getUTCMonth() + 1, 1);
  d.setUTCDate(day);
  return d.toISOString().slice(0, 10);
}

/** A client cell plus a WhatsApp button that is logged when tapped. */
const who = c => `<span class="fx-who">${avatar(c.name)}<strong>${esc(c.name)}</strong></span>`;
const send = (kind, name, text) => `<span data-msg="${kind}" data-who="${esc(name)}">${waBtn(text, '', 'WhatsApp ↗')}</span>`;

export default {
  id: 'insights', label: 'Client insights', icon: '◎', group: 'Clients & growth',

  render() {
    const list = clientStats();
    const spenders = list.filter(c => c.spend > 0).sort((a, b) => b.spend - a.spend);
    const top = spenders.slice(0, 5), total = spenders.reduce((n, c) => n + c.spend, 0);
    const seen = list.filter(c => c.last).sort((a, b) => a.last.localeCompare(b.last));
    const lapsed = seen.filter(c => daysSince(c.last) >= 90);
    const quiet = lapsed.length ? lapsed : seen.slice(0, 5);
    const bdays = list.map(c => ({ ...c, bday: birthday(c.name) })).sort((a, b) => a.bday.localeCompare(b.bday)).slice(0, 6);

    const quietRows = quiet.map(c => [who(c), `${dateLabel(c.last)}<br><small class="fx-muted">${daysSince(c.last)} days ago</small>`,
      send('we miss you', c.name, `Hello ${first(c.name)}, we have missed you at Zen-Z! It has been a while since your last visit, so here is 15% off your next one. Reply with a day that suits you and we will keep a spot for you.`)]);
    const bdayRows = bdays.map(c => {
      const away = -daysSince(c.bday);
      return [who(c), `${dateLabel(c.bday)}<br><small class="fx-muted">${away ? `In ${away} day${away === 1 ? '' : 's'}` : 'Today'}</small>`,
        send('birthday', c.name, `Happy birthday from all of us at Zen-Z, ${first(c.name)}! Your birthday treat is a free hair treatment or 15% off any service in your birthday month. Reply here and we will book you in.`)];
    });

    return page({
      eyebrow: 'CLIENTS & GROWTH', title: 'Know your clients.', sub: 'Who spends most, who has a birthday and who has gone quiet.',
      intro: 'See your best clients, birthdays coming up and clients you haven’t seen in a while, and message them in one tap.',
    })
      + stats([
        stat('Clients on record', list.length, `${seen.length} have visited`, '◎'),
        stat('Average spend', money(spenders.length ? Math.round(total / spenders.length) : 0), 'Per paying client', '◔'),
        stat('Top client', top[0] ? esc(top[0].name) : 'None yet', top[0] ? money(top[0].spend) + ' spent' : 'No paid visits yet', '↑'),
        stat('Not seen in 90+ days', lapsed.length, lapsed.length ? 'Ready for a “we miss you”' : 'Everyone has been in lately', '↻'),
      ])
      + panel('Top 5 spenders', top.length
        ? `<div class="fx-pad">${top.map(c => bar(esc(c.name), c.spend, top[0].spend, `${money(c.spend)} · ${c.visits} visit${c.visits === 1 ? '' : 's'}`)).join('')}</div>`
        : empty('No paid visits yet.'), { sub: 'From paid visits' })
      + `<div class="fx-grid two">`
      + panel(lapsed.length ? 'Not seen in 90+ days' : 'Longest since last visit',
        table(['CLIENT', 'LAST VISIT', ''], quietRows, 'No visits on record yet.'),
        { sub: lapsed.length ? 'Send a warm “we miss you”' : 'Nobody has been away 90 days, so these are the longest gaps' })
      + panel('Birthdays coming up', table(['CLIENT', 'BIRTHDAY', ''], bdayRows, 'No clients on record yet.'),
        { sub: 'The next six, soonest first' })
      + `</div>`;
  },

  bind(root) {
    root.addEventListener('click', e => {
      const box = e.target.closest('[data-msg]'); if (!box || !e.target.closest('.fx-wa')) return;
      const { msg, who: name } = box.dataset;
      setTimeout(() => { log('Front desk', `Sent a ${msg} message to ${name} on WhatsApp`); toast('WhatsApp opened with your message'); }, 0);
    });
  },
};
