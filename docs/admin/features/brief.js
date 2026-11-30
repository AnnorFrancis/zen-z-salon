// Today’s brief: a plain-words morning summary of who is coming, the money expected and what needs doing first.
import { page, stats, stat, panel, table, pill, btn2, money, esc, load, slice, services, today, dayFromToday, dateLabel, avatar } from './kit.js';

const done = new Set(); // ticked checklist items, kept for this visit only
const TONES = { Confirmed: 'confirmed', Requested: 'requested', Completed: 'completed', Cancelled: 'cancelled', 'In service': 'in-service' };
const svc = id => services.find(s => s.id === id)?.name || String(id || 'Visit');
const clock = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); return m ? `${+m[1] % 12 || 12}:${m[2]}${+m[1] < 12 ? 'am' : 'pm'}` : esc(t || ''); };
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const listOf = a => a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
const firstName = n => String(n || '').split(' ')[0];
const closedToday = () => new Date(today() + 'T12:00:00Z').getUTCDay() === 1;

/** Today's bookings, or the next open day's when today is closed or empty. */
function theDay(d) {
  const t = today();
  const on = date => d.appointments.filter(a => a.date === date && a.status !== 'Cancelled').sort((a, b) => String(a.time).localeCompare(String(b.time)));
  const next = d.appointments.filter(a => a.date > t && a.status !== 'Cancelled').map(a => a.date).sort()[0];
  const date = on(t).length || !next ? t : next;
  return { date, rows: on(date), isToday: date === t };
}

/** Everything the brief talks about, gathered once. */
function facts(d) {
  const t = today(), week = dayFromToday(7), day = theDay(d), owed = [];
  for (const s of slice('sales')) owed.push((Number(s.total) || 0) - (Number(s.paid) || 0));
  for (const a of d.appointments) if (a.status === 'Completed' && !a.paid) owed.push(Number(a.price) || 0);
  for (const i of slice('invoices')) if (i.status !== 'Paid') owed.push((i.lines || []).reduce((n, l) => n + (Number(l.qty) || 0) * (Number(l.price) || 0), 0));
  const open = owed.filter(n => n > 0), held = slice('deposits').filter(x => x.status === 'Held');
  return {
    ...day,
    expected: day.rows.reduce((n, a) => n + (Number(a.price) || 0), 0),
    requested: day.rows.filter(a => a.status === 'Requested'),
    held: held.reduce((n, x) => n + (Number(x.amount) || 0), 0), heldCount: held.length,
    owed: open.reduce((n, x) => n + x, 0), owedCount: open.length,
    low: d.inventory.filter(i => Number(i.stock) <= Number(i.threshold)),
    follow: slice('reviews').filter(r => /follow/i.test(r.status || '')),
    renew: slice('members').filter(m => m.status === 'Renewal due' || (m.status !== 'Lapsed' && m.renews >= t && m.renews <= week)),
  };
}

/** The morning summary as short plain sentences. */
function sentences(f) {
  const first = f.rows[0];
  const opener = f.isToday ? 'Good morning.' : `Good morning. ${closedToday() ? 'The salon is closed today' : 'Nobody is booked today'}, so here is ${dateLabel(f.date)}:`;
  const out = [first
    ? `${opener} ${count(f.rows.length, 'client')}${f.isToday ? ' today' : ''}, first at ${clock(first.time)} with ${esc(first.name)} for ${esc(svc(first.service))}.`
    : `Good morning. No clients are booked yet${closedToday() ? ' and the salon is closed today' : ''}: a good moment to message past clients.`];
  out.push(`Expect about ${money(f.expected)} in takings${f.held ? `, and ${money(f.held)} is already held in online deposits` : ''}.`);
  out.push(f.owed ? `${money(f.owed)} is still owed across ${count(f.owedCount, 'open balance')}.` : 'Nobody owes the salon anything. Lovely.');
  out.push(f.low.length ? `${f.low.length === 1 ? '1 product is' : f.low.length + ' products are'} running low: ${esc(listOf(f.low.map(i => i.name)))}.` : 'Stock looks healthy.');
  const people = [
    f.follow.length && `${count(f.follow.length, 'review')} need${f.follow.length === 1 ? 's' : ''} a personal follow-up`,
    f.renew.length && `${count(f.renew.length, 'membership')} renew${f.renew.length === 1 ? 's' : ''} this week`,
  ].filter(Boolean);
  if (people.length) out.push(`${people.join(', and ')}.`);
  return out;
}

/** "Do these first": up to five jobs built from the data, each opening its screen. */
function todo(f) {
  const r = f.follow[0];
  return [
    f.requested.length && { key: 'confirm', text: `Confirm ${count(f.requested.length, 'requested booking')} for ${f.isToday ? 'today' : dateLabel(f.date)}`, view: 'appointments', go: 'Appointments' },
    f.owed && { key: 'owed', text: `Chase ${money(f.owed)} still owed across ${count(f.owedCount, 'balance')}`, view: 'balances', go: 'Balances' },
    r && { key: 'review', text: `Call ${esc(firstName(r.client))} back about ${r.stars ? `a ${Number(r.stars)}-star` : 'a recent'} review`, view: 'reviews', go: 'Review booster' },
    f.low.length && { key: 'stock', text: `Reorder ${esc(listOf(f.low.map(i => i.name)))}`, view: 'suppliers', go: 'Suppliers' },
    f.renew.length && { key: 'renew', text: `Remind ${esc(listOf(f.renew.map(m => firstName(m.name))))} about their Circle renewal`, view: 'circle', go: 'Zen-Z Circle' },
  ].filter(Boolean).slice(0, 5);
}

export default {
  id: 'brief', label: 'Today’s brief', icon: '☼', group: 'Run the day',

  render(d = load()) {
    const f = facts(d), jobs = todo(f), first = f.rows[0];
    const attention = f.requested.length + f.owedCount + f.low.length + f.follow.length + f.renew.length;
    const dayName = f.isToday ? 'today' : dateLabel(f.date);
    return page({
      eyebrow: 'RUN THE DAY', title: 'Good morning, Zen-Z.',
      sub: `${dateLabel(today())} · ${closedToday() ? 'closed today, open again tomorrow' : 'open 9:30am to 8pm'}`,
      intro: 'Your day in one look every morning: who is coming, what money is expected and what needs you first.',
    })
      + stats([
        stat(f.isToday ? 'Today’s clients' : `Clients ${dayName}`, f.rows.length, first ? `First at ${clock(first.time)}` : 'No bookings yet', '▦'),
        stat('Expected takings', money(f.expected), `From ${count(f.rows.length, 'booked visit')}`, '↗'),
        stat('Deposits held', money(f.held), `${count(f.heldCount, 'deposit')} paid online`, '◈'),
        stat('Needs attention', attention, attention ? 'See “Do these first”' : 'All clear', '!'),
      ])
      + `<div class="fx-grid two"><div class="fx-card dark"><p class="eyebrow">YOUR MORNING BRIEF</p>${sentences(f).map(s => `<p>${s}</p>`).join('')}</div>`
      + panel('Do these first', table(['DONE', 'JOB', ''], jobs.map((j, i) => [
        btn2(done.has(j.key) ? '✓' : String(i + 1), 'tick', `data-key="${j.key}" aria-pressed="${done.has(j.key)}" aria-label="Mark job ${i + 1} as done"`),
        done.has(j.key) ? `<s>${j.text}</s>` : j.text,
        `<button class="secondary" data-view="${j.view}">${j.go} ↗</button>`,
      ]), 'Nothing needs you first. Enjoy the day.'), { sub: 'Tick each one off as you go' }) + '</div>'
      + panel(f.isToday ? 'Today’s clients' : `Clients on ${dayName}`, table(['TIME', 'CLIENT', 'SERVICE', 'WITH', 'STATUS', 'PRICE'], f.rows.map(a => [
        `<strong>${clock(a.time)}</strong>`, `<span class="fx-who">${avatar(a.name)}<strong>${esc(a.name)}</strong></span>`, esc(svc(a.service)),
        esc(a.staff || 'Any stylist'), pill(a.status || 'Booked', TONES[a.status] || 'confirmed'), money(Number(a.price) || 0),
      ]), 'No clients are booked yet.'), { sub: f.isToday ? 'In time order' : 'Today is quiet, so this is the next open day', action: '<button data-view="appointments">Calendar ↗</button>' });
  },

  bind(root, rerender) {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx="tick"]'); if (!b) return;
      const key = b.dataset.key;
      if (done.has(key)) done.delete(key); else done.add(key);
      rerender();
    });
  },
};
