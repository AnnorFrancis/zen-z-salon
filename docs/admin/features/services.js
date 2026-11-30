// Services: the menu the website shows. Change prices or add a service, then Publish to update the website.
import { page, stats, stat, panel, table, pill, btn, btn2, dialog, closeDialog, formData, amount, toast, money, esc,
  services, slice, setSlice, log } from './kit.js';
import { applyMenu, categoryOf, MENU_CATEGORIES } from '../../data.js';

// Unpublished changes: { prices: {id: price} for original services, added: [services added in the studio] }.
// Kept while the screen re-renders; starts from what is published.
let draft = null;

const isAdded = id => /^Z9\d\d$/.test(id);
const published = () => { const m = slice('menu'); return { prices: { ...(m.prices || {}) }, added: (m.added || []).map(a => ({ ...a })) }; };
const original = () => services.filter(s => !isAdded(s.id)); // live prices already include what was published
const menuNow = () => [...original(), ...draft.added.map(a => ({ ...a, description: a.category }))];
const priceOf = s => isAdded(s.id) ? s.price : (draft.prices[s.id] ?? s.price);

/** How many edits are waiting to be published. */
function pendingCount() {
  const p = published(); let n = 0;
  for (const s of original()) if (priceOf(s) !== s.price) n++;
  for (const a of draft.added) { const was = p.added.find(x => x.id === a.id); if (!was || was.price !== a.price) n++; }
  return n + p.added.filter(x => !draft.added.some(a => a.id === x.id)).length;
}
const nextId = () => 'Z9' + String(draft.added.map(a => Number(a.id.slice(2))).concat(services.filter(s => isAdded(s.id)).map(s => Number(s.id.slice(2))), 0).reduce((a, b) => Math.max(a, b)) + 1).padStart(2, '0');

function rowsFor(cat) {
  const p = published();
  return menuNow().filter(s => categoryOf(s) === cat).map(s => {
    const was = p.added.find(x => x.id === s.id), isNew = isAdded(s.id) && !was;
    const changed = isAdded(s.id) ? !!was && was.price !== s.price : priceOf(s) !== s.price;
    return [
      `<strong>${esc(s.name)}</strong>${isNew ? ' ' + pill('New: not published yet', 'requested') : isAdded(s.id) ? ' ' + pill('Added by you', 'completed') : ''}${changed ? ' ' + pill('Price changed', 'requested') : ''}`,
      `${s.minutes} min`,
      `<label class="fx-price"><span class="fx-muted">GH₵</span><input inputmode="numeric" data-price="${esc(s.id)}" value="${priceOf(s)}" aria-label="Price for ${esc(s.name)}"></label>`,
      isAdded(s.id) ? btn2('Remove', 'remove', `type="button" data-id="${esc(s.id)}"`) : '',
    ];
  });
}

export default {
  id: 'services', label: 'Services', icon: '✧', group: 'Your workspace',

  render() {
    if (!draft) draft = published();
    const menu = menuNow(), pending = pendingCount();
    return page({
      eyebrow: 'YOUR WORKSPACE', title: 'Your service menu.', sub: `${menu.length} services in ${MENU_CATEGORIES.length} sections, exactly as the website shows them.`,
      intro: 'Change a price or add a new service, then press Publish. The website’s services page, home page and booking form update straight away.',
      actions: btn2('+ Add a service', 'add', 'type="button"')
        + btn(pending ? `Publish ${pending} change${pending > 1 ? 's' : ''} ↗` : 'Published ✓', 'publish', `type="button"${pending ? '' : ' disabled'}`),
    })
      + stats([
        stat('Services', menu.length, 'On the website menu', '✧'),
        stat('Sections', MENU_CATEGORIES.length, 'Hair, colour, brows, nails and more', '▤'),
        stat('Waiting to publish', pending, pending ? 'Press Publish to go live' : 'The website is up to date', '◷'),
        stat('Lowest price', money(Math.min(...menu.map(priceOf))), 'Starting price on the menu', '↘'),
      ])
      + (pending ? `<div class="fx-intro" style="margin-top:0"><span>✦ Not live yet</span>${pending} change${pending > 1 ? 's are' : ' is'} waiting. Press Publish to show ${pending > 1 ? 'them' : 'it'} on the website, or ${btn2('Discard changes', 'discard', 'type="button"')}</div>` : '')
      + MENU_CATEGORIES.map(cat => panel(cat, table(['SERVICE', 'TIME', 'PRICE', ''], rowsFor(cat), 'No services in this section yet.'), { sub: 'Type a new price to change it' })).join('')
      + `<p style="margin-top:18px"><a class="text-link" href="../services.html" target="_blank" rel="noopener">See the services page on the website ↗</a></p>`;
  },

  bind(root, rerender) {
    // Price edits: keep the last valid price until a whole number of cedis is typed; refresh the counts on change.
    root.addEventListener('input', e => {
      const input = e.target.closest('[data-price]'); if (!input) return;
      const value = amount(input.value);
      input.setAttribute('aria-invalid', String(!value));
      if (!value) return;
      const added = draft.added.find(a => a.id === input.dataset.price);
      if (added) added.price = value; else draft.prices[input.dataset.price] = value;
    });
    root.addEventListener('change', e => { if (e.target.closest('[data-price]')) rerender(); });

    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx]'); if (!b) return;
      const fx = b.dataset.fx;
      if (fx === 'discard') { draft = published(); toast('Changes discarded'); rerender(); }
      if (fx === 'remove') { draft.added = draft.added.filter(a => a.id !== b.dataset.id); toast('Removed. Press Publish to update the website.'); rerender(); }
      if (fx === 'publish') {
        const count = pendingCount(); if (!count) return;
        const prices = Object.fromEntries(Object.entries(draft.prices).filter(([id]) => !isAdded(id)));
        setSlice('menu', { prices, added: draft.added, publishedAt: new Date().toISOString() });
        applyMenu(); draft = published();
        log('Owner', `Published ${count} menu change${count === 1 ? '' : 's'} to the website`);
        toast('Published. The website now shows the new menu.'); rerender();
      }
      if (fx === 'add') {
        const body = dialog('Add a service.', `<form id="fx-svc" class="fx-form"><label>Service name<input name="name" maxlength="60" required placeholder="e.g. Beard trim"></label>`
          + `<label>Section<select name="category">${MENU_CATEGORIES.map(c => `<option>${esc(c)}</option>`).join('')}</select></label>`
          + `<div class="fx-two"><label>Price (GH₵)<input name="price" inputmode="numeric" required></label><label>Time (minutes)<input name="minutes" inputmode="numeric" value="30" required></label></div>`
          + `<p class="fx-muted">It appears on the website after you press Publish.</p><p class="fx-error" role="alert"></p><div class="editor-actions"><button class="button" type="submit">Add to the menu</button></div></form>`);
        const form = body.querySelector('#fx-svc'), error = form.querySelector('.fx-error');
        form.onsubmit = ev => {
          ev.preventDefault();
          const f = formData(form), price = amount(f.price), minutes = amount(f.minutes);
          if (!f.name) { error.textContent = 'Enter the service name.'; return; }
          if (menuNow().some(s => s.name.toLowerCase() === f.name.toLowerCase())) { error.textContent = 'That service is already on the menu.'; return; }
          if (!price) { error.textContent = 'Enter a price in cedis.'; return; }
          if (!minutes || minutes < 5 || minutes > 480) { error.textContent = 'Enter a time from 5 to 480 minutes.'; return; }
          draft.added.push({ id: nextId(), name: f.name, category: f.category, price, minutes });
          closeDialog(); toast('Added. Press Publish to show it on the website.'); rerender();
        };
      }
    });
  },
};
