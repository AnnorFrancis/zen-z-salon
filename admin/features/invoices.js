// Invoices: professional invoices for bridal parties and company bookings, printed or sent on WhatsApp, then marked paid.
import { page, stats, stat, panel, table, pill, btn, btn2, waBtn, dialog, closeDialog, formData, amount, toast, dateLabel,
  money, esc, services, slice, add, update, log, today, dayFromToday, SALON } from './kit.js';

const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(Date.parse(v));
const day = d => (isDate(d) ? dateLabel(d) : esc(d || ''));
const linesOf = i => (Array.isArray(i.lines) ? i.lines : []);
const totalOf = i => linesOf(i).reduce((n, l) => n + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
const numberOf = i => parseInt(String(i.id).replace(/\D/g, ''), 10) || 0;
const overdue = i => i.status !== 'Paid' && isDate(i.due) && i.due < today();
const statusPill = i => overdue(i) ? pill('Overdue', 'requested') : pill(i.status || 'Draft', { Paid: 'confirmed', Sent: 'in-service' }[i.status] || 'completed');
const nextId = list => 'INV-' + String(list.reduce((n, i) => Math.max(n, numberOf(i)), 0) + 1).padStart(3, '0');
const serviceOptions = () => ['Hair', 'Beauty', 'Wellness'].map(cat => `<optgroup label="${cat}">${services.filter(s => s.category === cat).map(s => `<option value="${esc(s.id)}">${esc(s.name)} · ${money(s.price)}</option>`).join('')}</optgroup>`).join('');

/** The printable invoice in the studio dialog, with print, WhatsApp and mark-as-paid. */
function view(id, rerender) {
  const inv = slice('invoices').find(x => x.id === id);
  if (!inv) { toast('That invoice is no longer on record'); return; }
  const total = totalOf(inv), payNote = `Please pay by Mobile Money to ${SALON.phone} (${SALON.name}) and use ${inv.id} as the reference.`;
  const text = [`Hello ${inv.to}, here is invoice ${inv.id} from ${SALON.name}, for ${inv.for}.`, ...linesOf(inv).map(l => `- ${l.name} x${l.qty}: ${money(l.qty * l.price)}`),
    `Total: ${money(total)}. Due ${isDate(inv.due) ? dateLabel(inv.due) : inv.due}.`, payNote, 'Thank you!'].join('\n');
  const body = dialog('Invoice ' + esc(inv.id), `<div class="fx-card" style="margin-top:18px">`
    + `<div class="fx-spread"><div><p class="eyebrow">ZEN-Z SALON FOR HIM &amp; HER</p><p>${esc(SALON.address)}<br>${esc(SALON.phone)}</p></div>`
    + `<div style="text-align:right"><h3>${esc(inv.id)}</h3><p>Issued ${day(inv.date)}<br>Due ${day(inv.due)}</p><span id="fx-inv-status">${statusPill(inv)}</span></div></div>`
    + `<p><strong>Bill to:</strong> ${esc(inv.to)}<br><strong>For:</strong> ${esc(inv.for)}</p>`
    + table(['ITEM', 'QTY', 'PRICE', 'AMOUNT'], linesOf(inv).map(l => [esc(l.name), esc(l.qty), money(Number(l.price) || 0), `<strong>${money((Number(l.qty) || 0) * (Number(l.price) || 0))}</strong>`]), 'No lines on this invoice.')
    + `<div class="fx-spread"><span>Total due</span><span class="fx-big">${money(total)}</span></div><p>${esc(payNote)} Thank you for choosing Zen-Z.</p></div>`
    + `<div class="editor-actions">${btn('Print', 'print', 'type="button"')}${waBtn(text, '', 'Send on WhatsApp ↗')}${inv.status !== 'Paid' ? btn2('Mark as paid', 'paid', 'type="button"') : ''}</div>`);

  body.querySelector('[data-fx="print"]').onclick = () => window.print();
  body.querySelector('.fx-wa').addEventListener('click', () => { // sending a draft marks it as sent; the link still opens
    const now = slice('invoices').find(x => x.id === id);
    if (!now || now.status !== 'Draft') return;
    const sent = update('invoices', id, { status: 'Sent' });
    log('Owner', `Sent invoice ${id} to ${now.to} on WhatsApp`);
    body.querySelector('#fx-inv-status').innerHTML = statusPill(sent); toast('Invoice marked as sent'); rerender();
  });
  body.querySelector('[data-fx="paid"]')?.addEventListener('click', () => {
    const now = slice('invoices').find(x => x.id === id);
    if (!now || now.status === 'Paid') { closeDialog(); toast('This invoice is already paid'); rerender(); return; }
    update('invoices', id, { status: 'Paid' });
    log('Owner', `Marked invoice ${id} from ${now.to} as paid, ${money(totalOf(now))}`);
    closeDialog(); toast('Invoice marked as paid'); rerender();
  });
}

export default {
  id: 'invoices', label: 'Invoices', icon: '▧', group: 'Money',

  render() {
    const list = slice('invoices').sort((a, b) => numberOf(b) - numberOf(a));
    const open = list.filter(i => i.status !== 'Paid'), late = open.filter(overdue), paid = list.filter(i => i.status === 'Paid');
    const sum = l => l.reduce((n, i) => n + totalOf(i), 0);
    return page({
      eyebrow: 'MONEY', title: 'Bill it beautifully.', sub: 'Bridal parties, schools and company bookings.',
      intro: 'Send a professional invoice for bridal parties and company bookings, then mark it paid when the money arrives.',
      actions: btn('New invoice', 'new'),
    })
      + stats([
        stat('Waiting for payment', money(sum(open)), open.length + ' open invoice' + (open.length === 1 ? '' : 's'), '▧'),
        stat('Overdue', money(sum(late)), late.length ? late.length + ' past the due date' : 'Nothing overdue', '!'),
        stat('Paid', money(sum(paid)), paid.length + ' invoice' + (paid.length === 1 ? '' : 's') + ' settled', '✓'),
      ])
      + panel('All invoices', table(['INVOICE', 'CLIENT', 'DUE', 'TOTAL', 'STATUS', ''], list.map(i => [
        `<strong>${esc(i.id)}</strong><br><span class="fx-muted">${day(i.date)}</span>`,
        `<strong>${esc(i.to || '')}</strong><br><span class="fx-muted">${esc(i.for || '')}</span>`,
        day(i.due), `<strong>${money(totalOf(i))}</strong>`, statusPill(i), btn2('View', 'view', `data-id="${esc(i.id)}"`),
      ]), 'No invoices yet. Create one for your next bridal party.'), { sub: 'Newest first' });
  },

  bind(root, rerender) {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx="view"],[data-fx="new"]'); if (!b) return;
      if (b.dataset.fx === 'view') { view(b.dataset.id, rerender); return; }

      const body = dialog('New invoice', `<form id="fx-invoice" class="fx-form">`
        + `<div class="fx-two"><label>Client or company<input name="to" maxlength="80" required></label><label>Due date<input type="date" name="due" value="${dayFromToday(7)}" min="${today()}" required></label></div>`
        + `<label>What it is for<input name="for" maxlength="120" placeholder="For example: Bridal party, bride and 4 bridesmaids" required></label>`
        + [1, 2, 3].map(n => `<div class="fx-two"><label>Line ${n}<select name="s${n}"><option value="">${n === 1 ? 'Choose a service' : 'No line'}</option>${serviceOptions()}</select></label><label>How many<input name="q${n}" inputmode="numeric" value="1"></label></div>`).join('')
        + `<p class="fx-error" role="alert"></p><div class="editor-actions"><button class="button" type="submit">Create invoice</button></div></form>`);
      body.querySelector('#fx-invoice').onsubmit = ev => {
        ev.preventDefault();
        const f = formData(ev.target), err = body.querySelector('.fx-error'), lines = [];
        if (!f.to || !f.for) { err.textContent = 'Enter who the invoice is for and what it covers.'; return; }
        if (!isDate(f.due) || f.due < today()) { err.textContent = 'Choose a due date from today onwards.'; return; }
        for (const n of [1, 2, 3]) {
          if (!f['s' + n]) continue;
          const s = services.find(x => x.id === f['s' + n]), qty = amount(f['q' + n]);
          if (!s) { err.textContent = `Choose a service from the menu for line ${n}.`; return; }
          if (!qty || qty > 100) { err.textContent = `Enter how many for line ${n}, from 1 to 100.`; return; }
          lines.push({ name: s.name, qty, price: s.price });
        }
        if (!lines.length) { err.textContent = 'Add at least one service.'; return; }
        const inv = add('invoices', { id: nextId(slice('invoices')), to: f.to, for: f.for, date: today(), due: f.due, currency: 'GHS', lines, status: 'Draft' });
        log('Owner', `Created invoice ${inv.id} for ${inv.to}, ${money(totalOf(inv))}`);
        closeDialog(); toast(`Invoice ${inv.id} created`); rerender(); view(inv.id, rerender);
      };
    });
  },
};
