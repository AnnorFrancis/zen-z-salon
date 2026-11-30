// Stylist’s day: the phone view each stylist sees, with only their own clients and a Start / Done switch per visit.
import { page, stat, pill, btn, btn2, empty, money, esc, load, services, today, dateLabel, toast, log } from './kit.js';

const STAFF = ['Kajal', 'Beauty therapist'];
let who = STAFF[0];
const progress = {}; // appointment id -> 'waiting' | 'started' | 'done'; sample only, kept in memory

const TONES = { Confirmed: 'confirmed', Requested: 'requested', Completed: 'completed', 'In service': 'in-service' };
const svc = id => services.find(s => s.id === id) || { name: String(id || 'Visit'), minutes: 60 };
const clock = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); return m ? `${+m[1] % 12 || 12}:${m[2]}${+m[1] < 12 ? 'am' : 'pm'}` : esc(t || ''); };
const length = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'm' : ''}` : `${m} min`;
const stateOf = a => progress[a.id] || (a.status === 'Completed' ? 'done' : a.status === 'In service' ? 'started' : 'waiting');

/** This stylist's visits for today, or for their next working day if today is empty. */
function myDay(d, staff) {
  const t = today(), mine = d.appointments.filter(a => a.staff === staff && a.status !== 'Cancelled');
  const on = date => mine.filter(a => a.date === date).sort((a, b) => String(a.time).localeCompare(String(b.time)));
  const next = mine.filter(a => a.date > t).map(a => a.date).sort()[0];
  const date = on(t).length || !next ? t : next;
  return { date, rows: on(date), isToday: date === t };
}

/** One visit card on the phone. */
function visit(a) {
  const s = svc(a.service), st = stateOf(a), id = `data-id="${esc(a.id)}"`;
  const tag = st === 'done' ? pill('Done', 'completed') : st === 'started' ? pill('In service', 'in-service') : pill(a.status || 'Booked', TONES[a.status] || 'confirmed');
  const action = st === 'waiting' ? btn('Start', 'step', id) : st === 'started' ? btn('Done', 'step', id) : btn2('Undo', 'step', id);
  return `<div class="fx-card" style="padding:14px 16px;gap:6px"><div class="fx-spread"><strong>${clock(a.time)}</strong>${tag}</div>`
    + `<h3>${esc(a.name)}</h3><p>${esc(s.name)} · ${length(s.minutes)}</p>${a.notes ? `<p class="fx-muted">Note: ${esc(a.notes)}</p>` : ''}`
    + `<div class="fx-actions">${action}</div></div>`;
}

export default {
  id: 'myday', label: 'Stylist’s day', icon: '◐', group: 'Run the day',

  render(d = load()) {
    const day = myDay(d, who), rows = day.rows;
    const minutes = rows.reduce((n, a) => n + svc(a.service).minutes, 0);
    const takings = rows.reduce((n, a) => n + (Number(a.price) || 0), 0);
    const finished = rows.filter(a => stateOf(a) === 'done').length;
    const when = day.isToday ? 'today' : dateLabel(day.date);
    const picker = `<label class="fx-row">Stylist <select data-fx="who" aria-label="Choose a stylist">${STAFF.map(n => `<option${n === who ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
    const phone = `<div class="fx-phone"><div><p class="eyebrow">ZEN-Z · ${esc(who.toUpperCase())}</p>`
      + `<h3 style="margin:0 0 4px">Hello, ${esc(who)}.</h3><p class="fx-muted">${day.isToday ? 'Your clients today' : `Your next working day: ${dateLabel(day.date)}`} · ${rows.length} ${rows.length === 1 ? 'client' : 'clients'}</p>`
      + `<div style="display:flex;flex-direction:column;gap:10px;margin-top:14px">${rows.length ? rows.map(visit).join('') : empty('No clients booked yet. Enjoy the calm.')}</div></div></div>`;

    return page({
      eyebrow: 'RUN THE DAY', title: 'Your clients, nothing else.', sub: `Showing ${esc(who)} · ${when}`,
      intro: 'What each stylist sees on their phone: only their own clients for the day, nothing else.', actions: picker,
    })
      + `<div class="fx-grid two" style="align-items:start">${phone}<div style="display:flex;flex-direction:column;gap:16px">`
      + `<div class="stats" style="grid-template-columns:1fr;margin:0">`
      + stat(`Clients ${when}`, rows.length, rows.length ? `${finished} of ${rows.length} done` : 'Nothing booked yet', '♧')
      + stat('Time booked', length(minutes), `${minutes} minutes in the chair`, '◷')
      + stat('Takings', money(takings), 'From this stylist’s visits', '↗') + '</div>'
      + `<div class="fx-card"><h3>Private by design</h3><p>Each stylist only sees their own clients, times and notes. Prices for the whole salon, other stylists’ clients and the money screens stay with the owner and front desk.</p></div>`
      + '</div></div>';
  },

  bind(root, rerender) {
    root.addEventListener('change', e => {
      if (!e.target.matches('[data-fx="who"]') || !STAFF.includes(e.target.value)) return;
      who = e.target.value; rerender();
    });
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx="step"]'); if (!b) return;
      const a = load().appointments.find(x => x.id === b.dataset.id);
      if (!a) { toast('That visit is no longer on the list.'); rerender(); return; }
      const next = { waiting: 'started', started: 'done', done: 'waiting' }[stateOf(a)];
      progress[a.id] = next;
      if (next === 'done') log(a.staff || who, `Finished ${a.name}: ${svc(a.service).name}`);
      toast(next === 'started' ? `Started ${a.name}` : next === 'done' ? `${a.name} is done` : `${a.name} set back to waiting`);
      rerender();
    });
  },
};
