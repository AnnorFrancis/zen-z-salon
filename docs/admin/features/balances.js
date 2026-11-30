// Balances: one list of everyone who still owes money, from desk sales, unpaid visits and open invoices.
// REFERENCE SCREEN: the other feature screens follow this file's structure.
import { page, stats, stat, panel, table, pill, btn, waBtn, money, esc, load, save, slice, setSlice, update, log,
  dialog, closeDialog, formData, amount, toast, dateLabel, avatar } from './kit.js';

/** Gather every open balance into one list with a common shape. */
function owing() {
  const rows = [];
  for (const s of slice('sales')) if (s.paid < s.total) rows.push({ key: 'sale:' + s.id, who: s.client, what: s.items.map(i => i.name).join(', '), date: s.at.slice(0, 10), due: s.total - s.paid, source: 'Desk sale' });
  // A visit checked out with a part payment owes through its linked sale (a.saleId), so it is counted once, above.
  for (const a of load().appointments) if (a.status === 'Completed' && !a.paid && !a.saleId) rows.push({ key: 'visit:' + a.id, who: a.name, what: 'Visit ' + a.id, date: a.date, due: a.price, source: 'Visit' });
  for (const i of slice('invoices')) if (i.status !== 'Paid') rows.push({ key: 'invoice:' + i.id, who: i.to, what: i.for, date: i.due, due: i.lines.reduce((n, l) => n + l.qty * l.price, 0), source: 'Invoice ' + i.id });
  return rows.sort((a, b) => b.due - a.due);
}

/** Apply a payment to whichever record the balance came from. Returns false if it could not be applied. */
function applyPayment(key, paid, method) {
  const [type, id] = key.split(':');
  if (type === 'sale') {
    const sales = slice('sales'); const s = sales.find(x => x.id === id); if (!s) return false;
    s.paid = Math.min(s.total, s.paid + paid); s.method = method; setSlice('sales', sales);
    if (s.paid >= s.total && s.appointmentId) { // settling the sale settles the booked visit it came from
      const d = load(), a = d.appointments.find(x => x.id === s.appointmentId);
      if (a && !a.paid) { a.paid = true; a.payment = method; save(d); }
    }
    return true;
  }
  if (type === 'visit') {
    const d = load(); const a = d.appointments.find(x => x.id === id); if (!a) return false;
    if (paid < a.price) return false; // visits are settled in full
    Object.assign(a, { paid: true, payment: method }); save(d); return true;
  }
  if (type === 'invoice') return !!update('invoices', id, { status: 'Paid' });
  return false;
}

export default {
  id: 'balances', label: 'Balances', icon: '◔', group: 'Money',

  render() {
    const list = owing(), total = list.reduce((n, r) => n + r.due, 0);
    return page({
      eyebrow: 'MONEY', title: 'Who still owes.', sub: 'Part payments, unpaid visits and open invoices in one place.',
      intro: 'Every client who still owes the salon, with a one-tap payment and a polite WhatsApp reminder.',
    })
      + stats([
        stat('Total owed', money(total), list.length + ' open balances', '◔'),
        stat('Largest balance', money(list[0]?.due || 0), list[0] ? esc(list[0].who) : 'No balances', '↑'),
        stat('From checkout', money(list.filter(r => r.source === 'Desk sale').reduce((n, r) => n + r.due, 0)), 'Part payments at checkout', '▣'),
        stat('From invoices', money(list.filter(r => r.source.startsWith('Invoice')).reduce((n, r) => n + r.due, 0)), 'Bridal and corporate work', '▧'),
      ])
      + panel('Open balances', table(['CLIENT', 'FOR', 'DATE', 'FROM', 'OWES', 'ACTIONS'], list.map(r => [
        `<span class="fx-who">${avatar(r.who)}<strong>${esc(r.who)}</strong></span>`, esc(r.what), dateLabel(r.date), pill(r.source === 'Desk sale' ? 'Checkout' : r.source, 'requested'),
        `<strong>${money(r.due)}</strong>`,
        `<span class="fx-actions">${btn('Record payment', 'pay', `data-key="${r.key}" data-due="${r.due}"`)}${waBtn(`Hello ${r.who.split(' ')[0]}, a gentle reminder from Zen-Z: ${money(r.due)} is still open for ${r.what}. You can pay by Mobile Money or at your next visit. Thank you!`, '', 'Remind ↗')}</span>`,
      ]), 'Nobody owes anything. Lovely.'), { sub: 'Largest first' });
  },

  bind(root, rerender) {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx="pay"]'); if (!b) return;
      const due = Number(b.dataset.due);
      const body = dialog('Record a payment', `<form id="fx-pay" class="fx-form"><label>Amount received (GH₵)<input name="amount" inputmode="numeric" value="${due}" required></label><label>Paid by<select name="method"><option>Mobile Money</option><option>Cash</option><option>Card</option></select></label><p class="fx-error" id="fx-pay-error" role="alert"></p><div class="editor-actions"><button class="button" type="submit">Save payment</button></div></form>`);
      body.querySelector('#fx-pay').onsubmit = ev => {
        ev.preventDefault();
        const f = formData(ev.target), paid = amount(f.amount);
        if (!paid || paid > due) { body.querySelector('#fx-pay-error').textContent = `Enter an amount from 1 to ${due}.`; return; }
        if (!applyPayment(b.dataset.key, paid, f.method)) { body.querySelector('#fx-pay-error').textContent = 'Visits are settled in full. Enter the whole amount.'; return; }
        log('Front desk', `Recorded ${money(paid)} by ${f.method}`);
        closeDialog(); toast('Payment recorded'); rerender();
      };
    });
  },
};
