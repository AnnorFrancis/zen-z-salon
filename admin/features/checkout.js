// Checkout: one place to take payment at the desk.
// Booked visits (online or added in the studio) and walk-ins (no appointment needed) both end here.
// Every checkout saves the client to the client book, takes off any online deposit and accepts gift cards.
import { page, stats, stat, panel, table, pill, btn, btn2, waBtn, empty, dialog, closeDialog, formData, amount, toast,
  dateLabel, timeLabel, avatar, money, esc, services, today, load, save, slice, setSlice, add, update, uid, log, SALON, dayFromToday } from './kit.js';
import { upsertClient } from '../../data.js';

const SECTIONS = ['Hair', 'Beauty', 'Wellness'];
const METHODS = ['Mobile Money', 'Cash', 'Card', 'Gift card'];
let tab = 'booked'; // 'booked' or 'walkin'; kept while the screen re-renders
let cart = [];      // service ids in the walk-in sale being rung up

const service = id => services.find(s => s.id === id);
const cartItems = () => cart.map(service).filter(Boolean);
const totalOf = items => items.reduce((n, i) => n + (Number(i.price) || 0), 0);
const owedOn = s => Math.max(0, (Number(s.total) || 0) - (Number(s.paid) || 0));
const dayOf = iso => String(iso || '').slice(0, 10);

/** Visits that still need paying (not paid, not cancelled, not already checked out), up to a week ahead. Oldest first. */
const openVisits = d => d.appointments.filter(a => !a.paid && a.status !== 'Cancelled' && !a.saleId && a.date <= dayFromToday(7))
  .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

/** Payment fields shared by both tabs: amount, method, and a gift card code that appears for gift cards. */
const payFields = due => `<div class="fx-two"><label>Paid now (GH₵)<input name="paid" inputmode="numeric" value="${due || ''}"></label>`
  + `<label>Paid by<select name="method">${METHODS.map(m => `<option>${m}</option>`).join('')}</select></label></div>`
  + `<label data-gift hidden>Gift card code<input name="code" autocomplete="off" placeholder="GC-ZN81QA" maxlength="12"></label>`
  + `<p class="fx-muted">Paying part today? Enter what they pay now. The rest shows under Balances.</p>`;

const contactFields = (c = {}) => `<div class="fx-two"><label>Phone<input name="phone" type="tel" maxlength="24" value="${esc(c.phone && !/not provided|demo contact/i.test(c.phone) ? c.phone : '')}" placeholder="For the receipt on WhatsApp"></label>`
  + `<label>Email (optional)<input name="email" type="email" maxlength="80" value="${esc(c.email || '')}"></label></div>`;

/** Check and take a gift card payment. Returns an error message, or '' when the card was charged. */
function chargeGiftCard(rawCode, value) {
  const code = String(rawCode || '').trim().toUpperCase().replace(/^(GC-?)?/, 'GC-');
  const cards = slice('giftCards'), card = cards.find(c => c.id.toUpperCase() === code);
  if (!rawCode) return 'Enter the gift card code.';
  if (!card) return 'We could not find that gift card code.';
  if (card.status === 'Used' || card.balance <= 0) return 'That gift card has already been used.';
  if (card.balance < value) return `That card only has ${money(card.balance)} left. Take ${money(card.balance)} by gift card and the rest another way.`;
  card.balance -= value; if (card.balance === 0) card.status = 'Used';
  setSlice('giftCards', cards); log('Front desk', `Took ${money(value)} from gift card ${card.id}`);
  return '';
}

/** Receipt in the studio dialog, with WhatsApp and print. */
function receipt(s) {
  const items = s.items || [], owed = owedOn(s), first = (s.client || 'there').split(' ')[0];
  const text = [`${SALON.short} receipt ${s.id}`, `Hello ${first}, thank you for visiting ${SALON.name}.`, ...items.map(i => `${i.name}: ${money(i.price)}`),
    s.deposit ? `Deposit paid online: -${money(s.deposit)}` : '', `To pay today: ${money(s.total)}`, `Paid: ${money(s.paid)} by ${s.method}`,
    owed ? `Still to pay: ${money(owed)}` : 'Paid in full. See you soon!'].filter(Boolean).join('\n');
  const body = dialog('Payment saved.', `<div class="receipt"><p class="eyebrow" style="justify-content:center">ZEN-Z SALON FOR HIM &amp; HER</p><h3>Thank you, ${esc(first)}.</h3>`
    + `<p>${esc(s.id)} · ${dateLabel(s.at)} · ${timeLabel(s.at)}</p><p>${items.map(i => `${esc(i.name)} · ${money(i.price)}`).join('<br>')}${s.deposit ? `<br>Deposit paid online · −${money(s.deposit)}` : ''}</p>`
    + `<strong>${money(s.total)}</strong><p>Paid ${money(s.paid)} by ${esc(s.method)}<br>${owed ? 'Still to pay: ' + money(owed) : 'Paid in full'}</p>`
    + `<p>${esc(SALON.address)} · ${esc(SALON.phone)}</p></div>`
    + `<div class="editor-actions">${waBtn(text, s.phone || '', 'Send receipt on WhatsApp ↗')}${btn2('Print', 'print', 'type="button"')}</div>`);
  body.querySelector('[data-fx="print"]').onclick = () => window.print();
}

/** Validate the shared payment fields. Returns {paid, method} or an error string. */
function readPayment(f, due) {
  const paid = amount(f.paid);
  if (!paid || paid > due) return `Enter an amount paid now from 1 to ${due}.`;
  if (f.method === 'Gift card') { const err = chargeGiftCard(f.code, paid); if (err) return err; }
  return { paid, method: f.method };
}

/** Show the gift card code field only when Gift card is chosen. */
function wireMethod(form) {
  const sync = () => { const gift = form.elements.method.value === 'Gift card'; form.querySelector('[data-gift]').hidden = !gift; form.elements.code.required = gift; };
  form.elements.method.addEventListener('change', sync); sync();
}

/** Check out one booked visit in the dialog. Exposed as `open` so "Take payment" anywhere in the studio lands here. */
function checkoutVisit(id, rerender) {
  const d = load(), a = d.appointments.find(x => x.id === id);
  if (!a || a.paid || a.status === 'Cancelled' || a.saleId) { toast('This visit is already paid or cancelled'); return; }
  const svc = service(a.service) || { name: 'Visit', price: a.price }, client = d.clients.find(c => c.name.toLowerCase() === a.name.toLowerCase()) || {};
  const deposit = Number(a.deposit?.amount) || 0, due = Math.max(0, (Number(a.price) || 0) - deposit);
  const body = dialog('Check out a visit.', `<p>${avatar(a.name)} <strong>${esc(a.name)}</strong> · ${esc(svc.name)} · ${dateLabel(a.date)} ${esc(a.time)} · ${esc(a.staff)}</p>`
    + `<div class="fx-card" style="margin:14px 0"><div class="fx-spread"><span>${esc(svc.name)}</span><strong>${money(a.price)}</strong></div>`
    + (deposit ? `<div class="fx-spread"><span>Deposit paid online</span><strong>−${money(deposit)}</strong></div>` : '')
    + `<div class="fx-spread" style="border-top:1px solid #e8e0dd;padding-top:10px"><span class="fx-muted">To pay today</span><span class="fx-big">${money(due)}</span></div></div>`
    + `<form id="fx-visit" class="fx-form">${contactFields(client)}${payFields(due)}<p class="fx-error" role="alert"></p><div class="editor-actions"><button class="button" type="submit">Take payment</button></div></form>`);
  const form = body.querySelector('#fx-visit'), error = form.querySelector('.fx-error');
  wireMethod(form);
  form.onsubmit = e => {
    e.preventDefault();
    const f = formData(form);
    const pay = due === 0 ? { paid: 0, method: 'Deposit' } : readPayment(f, due);
    if (typeof pay === 'string') { error.textContent = pay; return; }
    const latest = load(), entry = latest.appointments.find(x => x.id === id);
    if (!entry || entry.paid || entry.saleId) { error.textContent = 'This visit was already checked out.'; return; }
    const sale = add('sales', { id: uid('S'), at: new Date().toISOString(), client: entry.name, phone: f.phone, items: [{ name: svc.name, price: Number(entry.price) || 0 }],
      deposit, total: due, paid: pay.paid, method: pay.method, appointmentId: entry.id });
    Object.assign(entry, { status: 'Completed', paid: pay.paid >= due, payment: pay.method, saleId: sale.id });
    upsertClient(latest, { name: entry.name, phone: f.phone, email: f.email });
    save(latest);
    if (a.deposit?.id) update('deposits', a.deposit.id, { status: 'Used at visit' });
    log('Front desk', `Checked out ${entry.name}: ${money(pay.paid)} by ${pay.method}${pay.paid < due ? `, ${money(due - pay.paid)} still to pay` : ''}`);
    closeDialog(); toast(pay.paid < due ? `Saved. ${money(due - pay.paid)} still to pay.` : 'Paid in full'); rerender?.(); receipt(sale);
  };
}

function cartHtml() {
  const items = cartItems();
  if (!items.length) return empty('Tap “Add” on a service to start.');
  return items.map((s, i) => `<div class="fx-spread"><span>${esc(s.name)}</span><span class="fx-row"><strong>${money(s.price)}</strong>${btn2('Remove', 'drop', `type="button" data-i="${i}" aria-label="Remove ${esc(s.name)}"`)}</span></div>`).join('')
    + `<div class="fx-spread" style="border-top:1px solid #e8e0dd;padding-top:12px"><span class="fx-muted">Total · ${items.length} service${items.length > 1 ? 's' : ''}</span><span class="fx-big">${money(totalOf(items))}</span></div>`;
}

function bookedTab(d) {
  const rows = openVisits(d);
  return panel('Booked visits waiting to pay', table(['CLIENT', 'SERVICE', 'WHEN', 'ARTIST', 'PRICE', ''], rows.map(a => [
    `<span class="fx-who">${avatar(a.name)}<strong>${esc(a.name)}</strong></span>`,
    esc(service(a.service)?.name || 'Visit') + (a.deposit ? `<br>${pill('Deposit ' + money(a.deposit.amount), 'confirmed')}` : ''),
    `${dateLabel(a.date)} · ${esc(a.time)}`, esc(a.staff), `<strong>${money(a.price)}</strong>`,
    btn('Check out', 'visit', `type="button" data-id="${esc(a.id)}"`),
  ]), 'Nobody is waiting to pay. For someone who walked in, use the Walk-in tab.'), { sub: 'Online bookings and visits added in the studio, soonest first' });
}

function walkinTab() {
  const total = totalOf(cartItems());
  const menu = `<div class="fx-pad"><div class="fx-form"><label>Search the menu<input type="search" id="fx-co-q" placeholder="Try “haircut” or “facial”" autocomplete="off"></label></div>`
    + `<div class="fx-row" role="group" aria-label="Menu sections">${['All', ...SECTIONS].map(c => (c === 'All' ? btn : btn2)(c, 'cat', `type="button" data-cat="${c === 'All' ? '' : c}" aria-pressed="${c === 'All'}"`)).join('')}</div></div>`
    + `<div style="max-height:460px;overflow:auto">${table(['SERVICE', 'SECTION', 'PRICE', ''], services.map(s => [`<strong>${esc(s.name)}</strong>`, esc(s.category), money(s.price),
      btn('Add', 'pick', `type="button" data-id="${esc(s.id)}" data-cat="${esc(s.category)}" data-find="${esc((s.name + ' ' + (s.description || '')).toLowerCase())}"`)]), 'The service menu is empty.')}</div>`
    + `<p class="fx-muted fx-pad" id="fx-co-none" hidden>No services match that search.</p>`;
  const sale = `<div class="fx-pad"><div class="fx-card" id="fx-cart">${cartHtml()}</div><form id="fx-walkin" class="fx-form" style="margin-top:18px">`
    + `<label>Client name<input name="client" maxlength="80" autocomplete="off" placeholder="Who is this for?" required></label>${contactFields()}${payFields(total)}`
    + `<p class="fx-error" role="alert"></p><div class="editor-actions"><button class="button" type="submit">Take payment</button></div></form></div>`;
  return `<div class="fx-grid two">${panel('1. Pick the services', menu, { sub: 'Search or tap a section' })}${panel('2. Take payment', sale, { sub: 'No appointment needed' })}</div>`;
}

export default {
  id: 'checkout', label: 'Checkout', icon: '▣', group: 'Your workspace',
  open: id => checkoutVisit(id),

  render(d) {
    const sales = slice('sales'), t = today(), todays = sales.filter(s => dayOf(s.at) === t);
    const tabBtn = (id, label) => (tab === id ? btn : btn2)(label, 'tab', `type="button" data-tab="${id}" aria-pressed="${tab === id}"`);
    return page({
      eyebrow: 'YOUR WORKSPACE', title: 'Checkout.', sub: 'Booked visits and walk-ins, paid in one place.',
      intro: 'Take payment at the desk. Booked clients are listed for you; for a walk-in, just pick the services and take payment. The client is saved to your client book automatically.',
      actions: tab === 'walkin' ? btn2('Clear', 'clear', 'type="button"') : '',
    })
      + stats([
        stat('Taken today', money(todays.reduce((n, s) => n + (Number(s.paid) || 0), 0)), todays.length + ' payment' + (todays.length === 1 ? '' : 's') + ' at the desk', '▣'),
        stat('Booked, not yet paid', openVisits(d).length, 'Visits from now to next week', '◷'),
        stat('Still owed', money(sales.reduce((n, s) => n + owedOn(s), 0)), 'Part payments, see Balances', '◔'),
        stat('Ways to pay', '4', 'Mobile Money, cash, card, gift card', '✧'),
      ])
      + `<div class="fx-row" style="margin:6px 0 18px">${tabBtn('booked', 'Booked visits')}${tabBtn('walkin', 'Walk-in')}</div>`
      + (tab === 'booked' ? bookedTab(d) : walkinTab())
      + panel('Recent payments', table(['WHEN', 'CLIENT', 'SERVICES', 'TO PAY', 'PAID', 'STATUS', ''], sales.slice(0, 12).map(s => [
        `${dateLabel(s.at || t)}<br><span class="fx-muted">${s.at ? timeLabel(s.at) : ''}</span>`,
        `<span class="fx-who">${avatar(s.client || 'Walk-in')}<strong>${esc(s.client || 'Walk-in client')}</strong></span>`,
        esc((s.items || []).map(i => i.name).join(', ')) + (s.appointmentId ? `<br><span class="fx-muted">Booked visit ${esc(s.appointmentId)}</span>` : '<br><span class="fx-muted">Walk-in</span>'),
        `<strong>${money(s.total || 0)}</strong>`, `${money(s.paid || 0)}<br><span class="fx-muted">${esc(s.method || '')}</span>`,
        owedOn(s) ? pill('Owes ' + money(owedOn(s)), 'requested') : pill('Paid', 'confirmed'),
        btn2('Receipt', 'receipt', `type="button" data-id="${esc(s.id)}"`),
      ]), 'No payments yet.'), { sub: 'Newest first' });
  },

  bind(root, rerender) {
    // Walk-in parts exist only on the Walk-in tab; each helper checks for them.
    const form = root.querySelector('#fx-walkin'), error = form?.querySelector('.fx-error'), search = root.querySelector('#fx-co-q');
    let section = '';
    const paint = () => { if (!form) return; root.querySelector('#fx-cart').innerHTML = cartHtml(); form.elements.paid.value = totalOf(cartItems()) || ''; error.textContent = ''; };
    const filterMenu = () => {
      if (!search) return;
      const q = search.value.trim().toLowerCase(); let shown = 0;
      root.querySelectorAll('[data-fx="pick"]').forEach(b => { const show = (!section || b.dataset.cat === section) && (!q || b.dataset.find.includes(q)); b.closest('tr').hidden = !show; shown += show; });
      root.querySelector('#fx-co-none').hidden = shown > 0;
    };

    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx]'); if (!b) return;
      const fx = b.dataset.fx;
      if (fx === 'tab') { tab = b.dataset.tab; rerender(); }
      if (fx === 'visit') checkoutVisit(b.dataset.id, rerender);
      if (fx === 'receipt') { const s = slice('sales').find(x => x.id === b.dataset.id); if (s) receipt(s); else toast('That payment is no longer on record'); }
      if (fx === 'pick' && service(b.dataset.id)) { cart.push(b.dataset.id); paint(); }
      if (fx === 'drop') { cart.splice(Number(b.dataset.i), 1); paint(); }
      if (fx === 'clear') { cart = []; root.querySelector('#fx-walkin')?.reset(); paint(); }
      if (fx === 'cat') {
        section = b.dataset.cat;
        root.querySelectorAll('[data-fx="cat"]').forEach(c => { c.className = c === b ? 'button' : 'secondary'; c.setAttribute('aria-pressed', String(c === b)); });
        filterMenu();
      }
    });
    if (!form) return;
    search.addEventListener('input', filterMenu);
    wireMethod(form);

    form.onsubmit = e => {
      e.preventDefault();
      const items = cartItems(), total = totalOf(items), f = formData(form);
      if (!items.length) { error.textContent = 'Add at least one service.'; return; }
      if (!f.client) { error.textContent = 'Enter the client’s name.'; return; }
      const pay = readPayment(f, total);
      if (typeof pay === 'string') { error.textContent = pay; return; }
      const sale = add('sales', { id: uid('S'), at: new Date().toISOString(), client: f.client, phone: f.phone, items: items.map(s => ({ name: s.name, price: s.price })), total, paid: pay.paid, method: pay.method });
      const d = load(); upsertClient(d, { name: f.client, phone: f.phone, email: f.email, note: 'Walk-in client' }); save(d);
      log('Front desk', `Walk-in ${f.client}: ${money(pay.paid)} of ${money(total)} by ${pay.method}`);
      cart = [];
      toast(pay.paid < total ? `Saved. ${money(total - pay.paid)} still to pay.` : 'Paid in full. Client saved.');
      rerender(); receipt(sale);
    };
  },
};
