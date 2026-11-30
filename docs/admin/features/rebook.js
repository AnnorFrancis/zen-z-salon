// Smart rebooking: clients due back, worked out from each service's usual return gap, with a ready WhatsApp reminder.
import { page, stats, stat, panel, table, pill, btn, waBtn, esc, load, services, today, log, toast, dateLabel, avatar } from './kit.js';

/** Usual weeks between visits, by the menu category kept in services[].description. Make-up & Bridal has no set gap. */
const GAP_WEEKS = { 'Haircuts & Styling': 4, 'Colour & Treatments': 8, 'Brows & Lashes': 3, 'Threading & Waxing': 4, 'Facials & Skin': 4, 'Nails': 3, 'Massage & Body': 4 };
const contacted = new Set(); // rows marked this session (sample only); each one is also written to the activity log

const plus = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const between = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);

/** One row per client and type of service: their last completed visit and when they are due back.
 *  Skipped when the client already has an upcoming booking for the same type of service. */
function dueList() {
  const now = today(), byId = new Map(services.map(s => [s.id, s])), last = new Map(), booked = new Set();
  for (const a of load().appointments || []) {
    const s = byId.get(a.service), cat = s?.description;
    if (!s || !GAP_WEEKS[cat] || !a.name || !a.date) continue;
    const key = a.name.trim().toLowerCase() + '|' + cat;
    if (a.status === 'Completed' && a.date <= now) {
      if (!last.has(key) || a.date > last.get(key).date) last.set(key, { key, name: a.name.trim(), service: s.name, date: a.date, due: plus(a.date, GAP_WEEKS[cat] * 7) });
    } else if (a.status !== 'Cancelled' && a.date >= now) booked.add(key);
  }
  return [...last.values()].filter(r => !booked.has(r.key)).map(r => ({ ...r, inDays: between(now, r.due) })).sort((a, b) => a.inDays - b.inDays);
}

/** Days ahead that count as "due soon". A week normally; widened when the short sample history leaves too few. */
function soonDays(list) {
  const count = d => list.filter(r => r.inDays <= d).length;
  if (count(7) >= 3) return 7;
  if (count(14) >= 3 || list.length < 3) return 14;
  return Math.min(28, Math.max(14, list[2].inDays));
}

function row(r, withPill) {
  const done = contacted.has(r.key), when = r.inDays < 0 ? `${-r.inDays} days late` : r.inDays === 0 ? 'Due today' : `In ${r.inDays} days`;
  const text = `Hello ${r.name.split(' ')[0]}, it’s Zen-Z in Labone. Time for your next ${r.service}? Your last one was on ${dateLabel(r.date)}. Reply with a day that suits you and we will keep a spot for you.`;
  return [
    `<span class="fx-who">${avatar(r.name)}<strong>${esc(r.name)}</strong></span>`, esc(r.service), dateLabel(r.date),
    `${dateLabel(r.due)}<br><small class="fx-muted">${when}</small>`,
    ...(withPill ? [r.inDays <= 0 ? pill('Due now', 'cancelled') : pill('Due soon', 'requested')] : []),
    `<span class="fx-actions">${waBtn(text, '', 'Send reminder ↗')}${done ? pill('Contacted', 'completed')
      : btn('Book', 'book', `type="button" title="Mark as contacted" data-key="${esc(r.key)}" data-name="${esc(r.name)}" data-service="${esc(r.service)}"`)}</span>`,
  ];
}

export default {
  id: 'rebook', label: 'Smart rebooking', icon: '↻', group: 'Clients & growth',

  render() {
    const list = dueList(), days = soonDays(list);
    const now = list.filter(r => r.inDays <= 0), soon = list.filter(r => r.inDays > 0 && r.inDays <= days), later = list.filter(r => r.inDays > days);
    const soonLabel = days === 7 ? 'Due this week' : `Due in the next ${days} days`;
    const cols = ['CLIENT', 'LAST SERVICE', 'LAST VISIT', 'DUE BACK'];
    return page({
      eyebrow: 'CLIENTS & GROWTH', title: 'Who is due back.', sub: 'Based on how often each service is usually repeated.',
      intro: 'Clients who are due back, worked out from how often each service is usually repeated, with a ready reminder for each.',
    })
      + stats([
        stat('Due now', now.length, 'Overdue or due today', '!'),
        stat(soonLabel, soon.length, 'Send a reminder soon', '↻'),
        stat('Coming up', later.length, 'Later on, no action yet', '◷'),
        stat('Contacted', list.filter(r => contacted.has(r.key)).length, 'Marked in this session', '✓'),
      ])
      + panel(`Due now and ${soonLabel.toLowerCase()}`, table([...cols, 'WHEN', 'ACTIONS'], [...now, ...soon].map(r => row(r, true)), 'Nobody is due back yet. Lovely.'),
        { sub: 'Most urgent first' })
      + panel('Coming up', table([...cols, 'ACTIONS'], later.slice(0, 10).map(r => row(r, false)), 'Nothing further ahead yet.'),
        { sub: later.length > 10 ? `The next 10 of ${later.length}` : 'Clients already booked back in are left out' });
  },

  bind(root, rerender) {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx="book"]'); if (!b) return;
      contacted.add(b.dataset.key);
      log('Front desk', `Contacted ${b.dataset.name} to book their next ${b.dataset.service}`);
      toast(`${b.dataset.name} marked as contacted`); rerender();
    });
  },
};
