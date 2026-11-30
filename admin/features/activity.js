// Activity log: every change in the studio, newest first, with who made it and when, filtered by person.
import { page, stats, stat, panel, table, btn, btn2, esc, slice, today, dayFromToday, dateLabel, timeLabel, avatar } from './kit.js';

const PEOPLE = ['All', 'Owner', 'Front desk', 'Kajal', 'Website'];
let who = 'All'; // chosen filter, kept for this visit only

const valid = iso => typeof iso === 'string' && !Number.isNaN(Date.parse(iso));

/** The log, newest first, with safe fields. */
function entries() {
  return slice('activity')
    .map(a => ({ id: a.id, at: valid(a.at) ? a.at : '', who: String(a.who || 'Someone'), action: String(a.action || 'Made a change') }))
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

export default {
  id: 'activity', label: 'Activity log', icon: '≡', group: 'Stock & records',

  render() {
    const all = entries(), t = today(), weekStart = dayFromToday(-6);
    const week = all.filter(a => a.at && a.at.slice(0, 10) >= weekStart);
    const shown = who === 'All' ? all : all.filter(a => a.who === who);
    const chips = `<div class="fx-row fx-pad">${PEOPLE.map(p => {
      const n = p === 'All' ? all.length : all.filter(a => a.who === p).length, label = `${p} · ${n}`;
      return p === who ? btn(label, 'who', `data-who="${p}" aria-pressed="true"`) : btn2(label, 'who', `data-who="${p}" aria-pressed="false"`);
    }).join('')}</div>`;
    return page({
      eyebrow: 'STOCK & RECORDS', title: 'Nothing goes missing.', sub: 'A clear record of every change, newest first.',
      intro: 'Every change in the studio, who made it and when, so nothing goes missing.',
    })
      + stats([
        stat('Actions today', all.filter(a => a.at.slice(0, 10) === t).length, dateLabel(t), '≡'),
        stat('This week', week.length, 'In the last 7 days', '▦'),
        stat('People active', new Set(week.map(a => a.who)).size, 'Made a change this week', '♧'),
      ])
      + panel('Timeline', chips + table(['WHEN', 'WHO', 'WHAT HAPPENED'], shown.map(a => [
        a.at ? `<strong>${dateLabel(a.at)}</strong><small>${timeLabel(a.at)}</small>` : '<span class="fx-muted">Time not recorded</span>',
        `<span class="fx-who">${avatar(a.who)}<strong>${esc(a.who)}</strong></span>`, esc(a.action),
      ]), who === 'All' ? 'No changes recorded yet.' : `No changes by ${esc(who)} yet.`), { sub: who === 'All' ? 'Everyone' : `Only ${esc(who)}` });
  },

  bind(root, rerender) {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx="who"]'); if (!b || !PEOPLE.includes(b.dataset.who)) return;
      who = b.dataset.who; rerender();
    });
  },
};
