// Sell now: the front-desk till. Pick services, take full or part payment, save the sale and send the receipt.
import { page, stats, stat, panel, table, pill, btn, btn2, waBtn, empty, dialog, formData, amount, toast,
  dateLabel, timeLabel, avatar, money, esc, services, today, slice, add, uid, log, dayFromToday, SALON } from './kit.js';

const SECTIONS = ['Hair', 'Beauty', 'Wellness'];
let cart = []; // service ids in the sale being rung up; kept while the screen re-renders

const service = id => services.find(s => s.id === id);
const cartItems = () => cart.map(service).filter(Boolean);
const totalOf = items => items.reduce((n, i) => n + (Number(i.price) || 0), 0);
const dayOf = s => String(s.at || '').slice(0, 10);
const owedOn = s => Math.max(0, (Number(s.total) || 0) - (Number(s.paid) || 0));

/** The running sale: one line per service, a remove button each, and the total. */
function cartHtml() {
  const items = cartItems();
  if (!items.length) return empty('Tap “Add” on a service to start the sale.');
  return items.map((s, i) => `<div class="fx-spread"><span>${esc(s.name)}</span><span class="fx-row"><strong>${money(s.price)}</strong>${btn2('Remove', 'drop', `type="button" data-i="${i}" aria-label="Remove ${esc(s.name)}"`)}</span></div>`).join('')
    + `<div class="fx-spread" style="border-top:1px solid #e8e0dd;padding-top:12px"><span class="fx-muted">Total · ${items.length} service${items.length > 1 ? 's' : ''}</span><span class="fx-big">${money(totalOf(items))}</span></div>`;
}

/** Receipt in the studio dialog, with WhatsApp and print. */
function receipt(s) {
  const items = Array.isArray(s.items) ? s.items : [], owed = owedOn(s), client = s.client || 'Walk-in client', first = client.split(' ')[0];
  const text = [`${SALON.short} receipt ${s.id}`, `Hello ${first}, thank you for visiting ${SALON.name}.`, ...items.map(i => `${i.name}: ${money(i.price)}`),
    `Total: ${money(s.total)}`, `Paid: ${money(s.paid)} by ${s.method}`, owed ? `Still to pay: ${money(owed)}` : 'Paid in full. See you soon!'].join('\n');
  const body = dialog('Sale saved.', `<div class="receipt"><p class="eyebrow" style="justify-content:center">ZEN-Z SALON FOR HIM &amp; HER</p><h3>Thank you, ${esc(first)}.</h3>`
    + `<p>${esc(s.id)} · ${dateLabel(s.at)} · ${timeLabel(s.at)}</p><p>${items.map(i => `${esc(i.name)} · ${money(i.price)}`).join('<br>')}</p>`
    + `<strong>${money(s.total)}</strong><p>Paid ${money(s.paid)} by ${esc(s.method)}<br>${owed ? 'Still to pay: ' + money(owed) : 'Paid in full'}</p>`
    + `<p>${esc(SALON.address)} · ${esc(SALON.phone)}</p></div>`
    + `<div class="editor-actions">${waBtn(text, '', 'Send receipt on WhatsApp ↗')}${btn2('Print', 'print', 'type="button"')}</div>`);
  body.querySelector('[data-fx="print"]').onclick = () => window.print();
}

export default {
  id: 'till', label: 'Sell now', icon: '⊞', group: 'Run the day',

  render() {
    const sales = slice('sales'), t = today(), weekFrom = dayFromToday(-6);
    const todays = sales.filter(s => dayOf(s) === t), week = sales.filter(s => dayOf(s) >= weekFrom);
    const paidSum = list => list.reduce((n, s) => n + (Number(s.paid) || 0), 0);
    const owed = sales.reduce((n, s) => n + owedOn(s), 0), total = totalOf(cartItems());

    const menu = `<div class="fx-pad"><div class="fx-form"><label>Search the menu<input type="search" id="fx-till-q" placeholder="Try “braids” or “facial”" autocomplete="off"></label></div>`
      + `<div class="fx-row" role="group" aria-label="Menu sections">${['All', ...SECTIONS].map(c => (c === 'All' ? btn : btn2)(c, 'cat', `type="button" data-cat="${c === 'All' ? '' : c}" aria-pressed="${c === 'All'}"`)).join('')}</div></div>`
      + `<div style="max-height:440px;overflow:auto">${table(['SERVICE', 'SECTION', 'PRICE', ''], services.map(s => [`<strong>${esc(s.name)}</strong>`, esc(s.category), money(s.price),
        btn('Add', 'pick', `type="button" data-id="${esc(s.id)}" data-cat="${esc(s.category)}" data-find="${esc((s.name + ' ' + (s.description || '')).toLowerCase())}"`)]), 'The service menu is empty.')}</div>`
      + `<p class="fx-muted fx-pad" id="fx-till-none" hidden>No services match that search.</p>`;

    const sale = `<div class="fx-pad"><div class="fx-card" id="fx-cart">${cartHtml()}</div><form id="fx-till" class="fx-form" style="margin-top:18px">`
      + `<label>Client name<input name="client" maxlength="80" autocomplete="off" placeholder="Who is this for?" required></label>`
      + `<div class="fx-two"><label>Paid now (GH₵)<input name="paid" inputmode="numeric" value="${total || ''}"></label><label>Paid by<select name="method"><option>Mobile Money</option><option>Cash</option><option>Card</option></select></label></div>`
      + `<p class="fx-muted">Taking part payment? Enter what they pay today. The rest shows under Balances.</p>`
      + `<p class="fx-error" id="fx-till-error" role="alert"></p><div class="editor-actions"><button class="button" type="submit">Save sale</button></div></form></div>`;

    return page({
      eyebrow: 'RUN THE DAY', title: 'Ring it up.', sub: 'The front-desk till for walk-ins and finished visits.',
      intro: 'Ring up a sale at the desk: pick the services, take full or part payment, and send the receipt on WhatsApp.',
      actions: btn2('Clear the sale', 'clear'),
    })
      + stats([
        stat('Taken today', money(paidSum(todays)), todays.length + ' sale' + (todays.length === 1 ? '' : 's') + ' at the desk', '⊞'),
        stat('Taken this week', money(paidSum(week)), 'Last seven days', '↗'),
        stat('Still owed', money(owed), 'Part payments to collect', '◔'),
        stat('Average sale', money(sales.length ? sales.reduce((n, s) => n + (Number(s.total) || 0), 0) / sales.length : 0), 'Across recent desk sales', '✧'),
      ])
      + `<div class="fx-grid two">${panel('Pick services', menu, { sub: 'Search or tap a section' })}${panel('This sale', sale, { sub: 'Full or part payment' })}</div>`
      + panel('Recent sales', table(['WHEN', 'CLIENT', 'SERVICES', 'TOTAL', 'PAID', 'STATUS', ''], sales.slice(0, 15).map(s => [
        `${dateLabel(s.at || t)}<br><span class="fx-muted">${s.at ? timeLabel(s.at) : ''}</span>`,
        `<span class="fx-who">${avatar(s.client || 'Walk-in')}<strong>${esc(s.client || 'Walk-in client')}</strong></span>`,
        esc((s.items || []).map(i => i.name).join(', ')), `<strong>${money(s.total || 0)}</strong>`, `${money(s.paid || 0)}<br><span class="fx-muted">${esc(s.method || '')}</span>`,
        owedOn(s) ? pill('Owes ' + money(owedOn(s)), 'requested') : pill('Paid', 'confirmed'),
        btn2('Receipt', 'receipt', `type="button" data-id="${esc(s.id)}"`),
      ]), 'No desk sales yet. Your first one will show here.'), { sub: 'Newest first' });
  },

  bind(root, rerender) {
    const form = root.querySelector('#fx-till'), error = root.querySelector('#fx-till-error'), search = root.querySelector('#fx-till-q');
    let section = '';
    const paint = () => { root.querySelector('#fx-cart').innerHTML = cartHtml(); form.elements.paid.value = totalOf(cartItems()) || ''; error.textContent = ''; };
    const filterMenu = () => {
      const q = search.value.trim().toLowerCase(); let shown = 0;
      root.querySelectorAll('[data-fx="pick"]').forEach(b => {
        const show = (!section || b.dataset.cat === section) && (!q || b.dataset.find.includes(q));
        b.closest('tr').hidden = !show; shown += show;
      });
      root.querySelector('#fx-till-none').hidden = shown > 0;
    };
    search.addEventListener('input', filterMenu);

    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx]'); if (!b) return;
      const fx = b.dataset.fx;
      if (fx === 'pick' && service(b.dataset.id)) { cart.push(b.dataset.id); paint(); }
      if (fx === 'drop') { cart.splice(Number(b.dataset.i), 1); paint(); }
      if (fx === 'clear') { cart = []; form.reset(); paint(); }
      if (fx === 'cat') {
        section = b.dataset.cat;
        root.querySelectorAll('[data-fx="cat"]').forEach(c => { c.className = c === b ? 'button' : 'secondary'; c.setAttribute('aria-pressed', String(c === b)); });
        filterMenu();
      }
      if (fx === 'receipt') { const s = slice('sales').find(x => x.id === b.dataset.id); if (s) receipt(s); else toast('That sale is no longer on record'); }
    });

    form.onsubmit = e => {
      e.preventDefault();
      const items = cartItems(), total = totalOf(items), f = formData(form), paid = amount(f.paid);
      if (!items.length) { error.textContent = 'Add at least one service to the sale.'; return; }
      if (!f.client) { error.textContent = 'Enter the client’s name.'; return; }
      if (!paid || paid > total) { error.textContent = `Enter an amount paid now from 1 to ${total}.`; return; }
      const sale = add('sales', { id: uid('S'), at: new Date().toISOString(), client: f.client, items: items.map(s => ({ name: s.name, price: s.price })), total, paid, method: f.method });
      log('Front desk', paid < total ? `Sold ${money(total)} to ${f.client}, part payment of ${money(paid)} by ${f.method}` : `Sold ${money(total)} to ${f.client}, paid in full by ${f.method}`);
      cart = [];
      toast(paid < total ? `Sale saved. ${money(total - paid)} still to pay.` : 'Sale saved and paid in full');
      rerender(); receipt(sale);
    };
  },
};
