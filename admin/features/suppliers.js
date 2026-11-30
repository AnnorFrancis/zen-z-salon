// Suppliers: every supplier in one place, and a one-tap WhatsApp reorder for each product running low.
import { page, stats, stat, panel, table, btn, waBtn, empty, money, esc, load, slice, add, uid, log, dialog, closeDialog, formData, toast } from './kit.js';

/** Ghana numbers for WhatsApp: 030 200 0001 becomes 233302000001. */
const intl = p => { const d = String(p || '').replace(/\D/g, ''); return d.startsWith('0') ? '233' + d.slice(1) : d; };
const words = s => String(s || '').toLowerCase().split(/[^a-z]+/).filter(w => w.length >= 4);
const alike = (a, b) => a === b || a.startsWith(b) || b.startsWith(a);

/** The supplier whose item list best matches this product; the first supplier if none match. */
function bestFor(item, suppliers) {
  const want = words(`${item.name} ${item.category}`);
  let best = suppliers[0], top = 0;
  for (const s of suppliers) {
    const score = words(s.items).filter(w => want.some(x => alike(w, x))).length + words(s.name).filter(w => want.some(x => alike(w, x))).length;
    if (score > top) { best = s; top = score; }
  }
  return best;
}

const order = (item, s) => {
  const qty = Math.max(1, Number(item.threshold) * 2 - Number(item.stock)) || 1;
  return `Hello ${s.name}, this is Zen-Z Salon for Him & Her on North Labone Avenue. We would like to order ${qty} × ${item.name}. Please confirm the price and when you can deliver. Thank you.`;
};

const FORM = `<form id="fx-sup" class="fx-form" novalidate>
  <label>Supplier name<input name="name" maxlength="80" required></label>
  <div class="fx-two"><label>Phone or WhatsApp<input name="phone" inputmode="tel" maxlength="20" placeholder="e.g. 024 123 4567" required></label>
  <label>Delivers in<input name="lead" maxlength="30" placeholder="e.g. 2 days"></label></div>
  <label>What they supply<input name="items" maxlength="120" placeholder="e.g. Shampoo, colour, towels" required></label>
  <p class="fx-error" id="fx-sup-error" role="alert"></p>
  <div class="editor-actions"><button class="button" type="submit">Save supplier</button></div></form>`;

export default {
  id: 'suppliers', label: 'Suppliers', icon: '⇄', group: 'Stock & records',

  render(d = load()) {
    const sups = slice('suppliers'), stock = d.inventory || [], low = stock.filter(i => Number(i.stock) <= Number(i.threshold));
    const cards = sups.length ? `<div class="fx-grid fx-pad">${sups.map(s => `<div class="fx-card"><h3>${esc(s.name)}</h3><p>${esc(s.items || 'Items not listed yet')}</p>`
      + `<div class="fx-row"><span class="fx-tag">Delivers in ${esc(s.lead || 'ask')}</span><span class="fx-muted">${esc(s.phone || 'No phone yet')}</span></div>`
      + `<div class="fx-actions">${s.phone ? waBtn(`Hello ${s.name}, this is Zen-Z Salon for Him & Her in Labone.`, intl(s.phone), 'WhatsApp ↗') : ''}</div></div>`).join('')}</div>`
      : empty('No suppliers yet. Add your first one.');
    return page({
      eyebrow: 'STOCK & RECORDS', title: 'Never run out mid-client.', sub: 'Suppliers and low stock, side by side.',
      intro: 'Your suppliers in one place. When stock runs low, reorder on WhatsApp with one tap.',
      actions: btn('Add supplier', 'add'),
    })
      + stats([
        stat('Suppliers', sups.length, 'Ready to message', '⇄'),
        stat('Running low', low.length, low.length ? 'Reorder below' : 'All stocked up', '!'),
        stat('Stock value', money(stock.reduce((n, i) => n + (Number(i.stock) || 0) * (Number(i.cost) || 0), 0)), 'At cost price', '₵'),
      ])
      + panel('Running low', table(['PRODUCT', 'IN STOCK', 'ORDER FROM', 'REORDER'], low.map(i => {
        const s = bestFor(i, sups);
        return [`<strong>${esc(i.name)}</strong><small>${esc(i.category || '')}</small>`, `${Number(i.stock) || 0} left · top up at ${Number(i.threshold) || 0}`,
          s ? esc(s.name) : '<span class="fx-muted">Add a supplier first</span>',
          s && s.phone ? `<span data-fx="reorder" data-item="${esc(i.name)}" data-to="${esc(s.name)}">${waBtn(order(i, s), intl(s.phone), 'Reorder on WhatsApp ↗')}</span>` : '—'];
      }), 'Nothing is running low. Lovely.'), { sub: 'Products at or below their top-up level', action: '<button data-view="inventory">Inventory ↗</button>' })
      + panel('Your suppliers', cards, { sub: `${sups.length} on file` });
  },

  bind(root, rerender) {
    root.addEventListener('click', e => {
      const r = e.target.closest('[data-fx="reorder"]');
      if (r) { log('Front desk', `Sent a WhatsApp order to ${r.dataset.to} for ${r.dataset.item}`); toast('WhatsApp opened with the order'); return; }
      if (!e.target.closest('[data-fx="add"]')) return;
      const body = dialog('Add a supplier', FORM);
      body.querySelector('#fx-sup').onsubmit = ev => {
        ev.preventDefault();
        const f = formData(ev.target), err = body.querySelector('#fx-sup-error'), digits = String(f.phone || '').replace(/\D/g, '');
        if ((f.name || '').length < 2) { err.textContent = 'Enter the supplier’s name.'; return; }
        if (digits.length < 9 || digits.length > 13) { err.textContent = 'Enter a phone number with 9 to 13 digits.'; return; }
        if ((f.items || '').length < 2) { err.textContent = 'Say what they supply, so reorders go to the right place.'; return; }
        if (slice('suppliers').some(s => String(s.name).toLowerCase() === f.name.toLowerCase())) { err.textContent = 'This supplier is already on file.'; return; }
        add('suppliers', { id: uid('SP'), name: f.name, phone: f.phone, items: f.items, lead: f.lead || 'Ask' });
        log('Owner', `Added supplier ${f.name}`);
        closeDialog(); toast('Supplier added'); rerender();
      };
    });
  },
};
