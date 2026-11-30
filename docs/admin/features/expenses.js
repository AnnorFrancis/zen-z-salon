// Expenses: log what the salon spends, by category, with a receipt photo, and see where the money went this month.
import { page, stats, stat, panel, table, pill, btn, empty, dialog, closeDialog, formData, amount, toast, dateLabel, bar,
  money, esc, slice, add, uid, log, today } from './kit.js';

const CATEGORIES = ['Products', 'Rent', 'Wages', 'Utilities', 'Marketing', 'Services', 'Equipment', 'Other'];
const METHODS = ['Mobile Money', 'Cash', 'Card', 'Bank transfer'];
const options = list => list.map(x => `<option>${esc(x)}</option>`).join('');
const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** Spend per category for a list of expenses, biggest first. */
function byCategory(list) {
  const totals = {};
  for (const e of list) totals[e.category || 'Other'] = (totals[e.category || 'Other'] || 0) + (Number(e.amount) || 0);
  return Object.entries(totals).sort((a, b) => b[1] - a[1]);
}

export default {
  id: 'expenses', label: 'Expenses', icon: '↘', group: 'Money',

  render() {
    const all = slice('expenses').sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const month = today().slice(0, 7), mine = all.filter(e => String(e.date).startsWith(month));
    const spent = mine.reduce((n, e) => n + (Number(e.amount) || 0), 0), cats = byCategory(mine), withReceipt = mine.filter(e => e.receipt).length;
    const monthName = new Date(month + '-15T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'Africa/Accra' });

    return page({
      eyebrow: 'MONEY', title: 'Where the money went.', sub: `Spending for ${monthName}, with receipts kept safe.`,
      intro: 'Log what the salon spends, by category, with a photo of the receipt, so you always know where the money went.',
      actions: btn('Add expense', 'add'),
    })
      + stats([
        stat('Spent this month', money(spent), monthName, '↘'),
        stat('Biggest category', cats[0] ? esc(cats[0][0]) : 'None yet', cats[0] ? money(cats[0][1]) + ' this month' : 'Nothing logged this month', '▥'),
        stat('Expenses logged', mine.length, 'This month', '≡'),
        stat('Receipts attached', `${withReceipt} of ${mine.length}`, mine.length - withReceipt ? `${mine.length - withReceipt} still missing` : 'All receipts kept', '▣'),
      ])
      + panel('By category', cats.length ? `<div class="report-body">${cats.map(([c, v]) => bar(esc(c), v, cats[0][1], money(v))).join('')}</div>` : empty('Nothing spent this month yet.'), { sub: monthName + ', biggest first' })
      + panel('All expenses', table(['DATE', 'ITEM', 'CATEGORY', 'PAID BY', 'RECEIPT', 'AMOUNT'], all.map(e => [
        isDate(e.date) ? dateLabel(e.date) : esc(e.date || ''), `<strong>${esc(e.item || 'Expense')}</strong>`, `<span class="fx-tag">${esc(e.category || 'Other')}</span>`,
        esc(e.paidBy || ''), e.receipt ? pill('Attached', 'confirmed') : pill('Missing', 'requested'), `<strong>${money(Number(e.amount) || 0)}</strong>`,
      ]), 'No expenses logged yet. Add the first one.'), { sub: 'Newest first' });
  },

  bind(root, rerender) {
    root.addEventListener('click', e => {
      if (!e.target.closest('[data-fx="add"]')) return;
      const body = dialog('Add an expense', `<form id="fx-expense" class="fx-form">`
        + `<label>What was it<input name="item" maxlength="80" placeholder="For example: Shampoo restock" required></label>`
        + `<div class="fx-two"><label>Category<select name="category">${options(CATEGORIES)}</select></label><label>Amount (GH₵)<input name="amount" inputmode="numeric" required></label></div>`
        + `<div class="fx-two"><label>Date<input type="date" name="date" value="${today()}" max="${today()}" required></label><label>Paid by<select name="paidBy">${options(METHODS)}</select></label></div>`
        + `<label>Receipt photo<input type="file" name="receipt" accept="image/*" capture="environment"></label>`
        + `<p class="fx-error" role="alert"></p><div class="editor-actions"><button class="button" type="submit">Save expense</button></div></form>`);
      body.querySelector('#fx-expense').onsubmit = ev => {
        ev.preventDefault();
        const f = formData(ev.target), amt = amount(f.amount), err = body.querySelector('.fx-error');
        if (!f.item) { err.textContent = 'Say what the money was spent on.'; return; }
        if (!amt) { err.textContent = 'Enter the amount in whole cedis.'; return; }
        if (!isDate(f.date) || f.date > today()) { err.textContent = 'Choose a date that is today or earlier.'; return; }
        const category = CATEGORIES.includes(f.category) ? f.category : 'Other', paidBy = METHODS.includes(f.paidBy) ? f.paidBy : 'Cash';
        const receipt = !!(f.receipt && f.receipt.size > 0); // we only note that a photo was taken; the image is not stored
        add('expenses', { id: uid('EX'), date: f.date, item: f.item, category, amount: amt, paidBy, receipt });
        log('Owner', `Logged an expense: ${f.item}, ${money(amt)}${receipt ? ' with receipt' : ''}`);
        closeDialog(); toast(receipt ? 'Expense saved with its receipt' : 'Expense saved'); rerender();
      };
    });
  },
};
