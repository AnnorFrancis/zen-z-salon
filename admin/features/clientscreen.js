// Client screen: a preview of the tablet turned to the client, showing their bill, two pay buttons and a review prompt.
import { page, stats, stat, btn2, empty, money, esc, load, slice, services, today, dateLabel, SALON, toast } from './kit.js';

let pick = '';                                    // chosen bill key
let paid = { key: '', method: '', reviewed: false }; // sample payment state for one bill, kept in memory
const METHODS = ['Mobile Money', 'Card'];

const svcName = id => services.find(s => s.id === id)?.name || String(id || 'Visit');
const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

/** Bills the desk can show: the next unpaid visits, then recent desk sales. Deposits are matched by client name. */
function bills(d) {
  const t = today(), held = slice('deposits').filter(x => x.status === 'Held');
  const visits = d.appointments.filter(a => a.date >= t && a.status !== 'Cancelled' && !a.paid)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).slice(0, 8)
    .map(a => ({ key: 'visit:' + a.id, client: a.name, when: a.date, lines: [{ name: svcName(a.service), price: Number(a.price) || 0 }], before: 0 }));
  const sales = slice('sales').map(s => ({ key: 'sale:' + s.id, client: s.client, when: String(s.at || '').slice(0, 10),
    lines: (s.items || []).map(i => ({ name: i.name, price: Number(i.price) || 0 })), before: Number(s.paid) || 0, total: Number(s.total) }));
  return [...visits, ...sales].map(b => {
    const total = Number.isFinite(b.total) ? b.total : b.lines.reduce((n, l) => n + l.price, 0);
    // A deposit only counts against the bill for the same client and one of the same services.
    const deposit = held.filter(x => same(x.client, b.client) && b.lines.some(l => same(l.name, x.service))).reduce((n, x) => n + (Number(x.amount) || 0), 0);
    const left = Math.max(0, total - b.before), depositUsed = Math.min(deposit, left);
    return { ...b, total, depositUsed, due: left - depositUsed };
  });
}

const row = (label, value, strong = false) => `<div class="fx-spread"><span>${label}</span>${strong ? `<strong>${value}</strong>` : `<span>${value}</span>`}</div>`;

/** What the client sees on the tablet for this bill. */
function screen(b) {
  const done = paid.key === b.key, wide = 'style="width:100%;justify-content:center"';
  let bottom;
  if (done && paid.reviewed) bottom = `<div style="text-align:center"><p class="fx-big">★</p><h3>Thank you for your review</h3><p>See you soon at Zen-Z.</p></div>`;
  else if (done || !b.due) bottom = `<div style="text-align:center"><p class="fx-big">✓</p><h3>${done ? 'Payment received, thank you' : 'Nothing left to pay, thank you'}</h3>${done ? `<p>${money(b.due)} by ${esc(paid.method)}</p>` : ''}</div>`
    + `<a class="button" ${wide} href="${esc(SALON.reviewUrl)}" target="_blank" rel="noopener" data-fx="review">Leave us a review ★</a>`;
  else bottom = `<button class="button" ${wide} data-fx="pay" data-method="Mobile Money">Pay with Mobile Money</button><button class="secondary" ${wide} data-fx="pay" data-method="Card">Pay by card</button>`;
  return `<div class="fx-phone" style="max-width:420px"><div><div class="fx-card">`
    + `<div style="text-align:center"><strong style="font-size:30px;letter-spacing:8px;color:#553349">ZEN-Z</strong><p class="fx-muted">Salon for Him &amp; Her · Labone</p></div>`
    + `<h3>Hello ${esc(String(b.client || 'there').split(' ')[0])}.</h3><p>Here is your bill${b.when ? ` for ${dateLabel(b.when)}` : ''}.</p>`
    + b.lines.map(l => row(esc(l.name), money(l.price))).join('')
    + row('Total', money(b.total), true)
    + (b.before ? row('Already paid', '−' + money(b.before)) : '')
    + (b.depositUsed ? row('Deposit paid online', '−' + money(b.depositUsed)) : '')
    + `<div class="fx-spread"><strong>To pay</strong><span class="fx-big">${money(done ? 0 : b.due)}</span></div>${bottom}</div></div></div>`;
}

export default {
  id: 'clientscreen', label: 'Client screen', icon: '▭', group: 'Run the day',

  render(d = load()) {
    const list = bills(d), bill = list.find(b => b.key === pick) || list[0];
    const select = `<div class="fx-form"><label>Show this bill on the tablet<select data-fx="bill">${list.map(b => `<option value="${esc(b.key)}"${b === bill ? ' selected' : ''}>${esc(b.client)} · ${esc(b.lines.map(l => l.name).join(', '))} · ${b.key.startsWith('sale') ? 'Desk sale' : dateLabel(b.when)}</option>`).join('')}</select></label></div>`;
    return page({
      eyebrow: 'RUN THE DAY', title: 'Their bill, their tap.', sub: 'A clear, friendly screen for the client at the desk.',
      intro: 'Turn a tablet towards the client: they see their bill, pay and leave a review themselves.',
      actions: btn2('Start again', 'reset'),
    })
      + stats([
        stat('Bills ready', list.length, 'Upcoming visits and desk sales', '▭'),
        stat('Waiting to be paid', money(list.reduce((n, b) => n + b.due, 0)), 'After deposits and part payments', '◔'),
        stat('Deposits on file', money(list.reduce((n, b) => n + b.depositUsed, 0)), 'Taken off the bill automatically', '◈'),
      ])
      + `<div class="fx-grid two" style="align-items:start">${bill ? screen(bill) : empty('No bills to show yet.')}`
      + `<div class="fx-card"><h3>How it works at the desk</h3>${list.length ? select : ''}`
      + `<p>1. Pick the client’s bill and turn the tablet round.</p><p>2. They check it, see any deposit taken off, and pay by Mobile Money or card.</p><p>3. The screen thanks them and asks for a Google review while they are still smiling.</p>`
      + `<p class="fx-muted">Preview only: no money is taken and no records change. Real payments are recorded in Balances or the till.</p></div></div>`;
  },

  bind(root, rerender) {
    root.addEventListener('change', e => {
      if (!e.target.matches('[data-fx="bill"]')) return;
      pick = e.target.value; rerender();
    });
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx]'); if (!b) return;
      const key = root.querySelector('[data-fx="bill"]')?.value || pick || bills(load())[0]?.key || '';
      if (b.dataset.fx === 'pay' && METHODS.includes(b.dataset.method)) { paid = { key, method: b.dataset.method, reviewed: false }; toast(`Sample ${b.dataset.method} payment shown`); rerender(); }
      if (b.dataset.fx === 'review') { paid = { ...paid, key, reviewed: true }; setTimeout(rerender, 0); }
      if (b.dataset.fx === 'reset') { paid = { key: '', method: '', reviewed: false }; toast('Ready for the next client'); rerender(); }
    });
  },
};
