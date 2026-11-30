// Website editor: change the offer banner, switch website features on or off, save a draft and publish.
import { page, stats, stat, panel, table, pill, btn, btn2, money, esc, slice, setSlice, services, log, toast, dateLabel, timeLabel } from './kit.js';

const MAX = 140;
const SWITCHES = [['showBanner', 'Show the offer banner'], ['giftCards', 'Sell gift cards online'], ['onlineBooking', 'Take bookings online']];
const onOff = v => v ? 'On' : 'Off';
const when = iso => iso && !Number.isNaN(Date.parse(iso)) ? `${dateLabel(iso)}, ${timeLabel(iso)}` : 'Not yet';

/** The live website settings, with safe defaults for any missing field. */
function settings() {
  const raw = slice('website'), w = { showBanner: false, giftCards: true, onlineBooking: true, published: '', ...(raw && typeof raw === 'object' ? raw : {}) };
  w.banner = String(w.banner ?? '');
  if (w.draft && typeof w.draft === 'object') w.draft.banner = String(w.draft.banner ?? ''); else delete w.draft;
  return w;
}

/** Read and check the editor form. Returns { values } or { error }. */
function read(form) {
  const values = { banner: form.elements.banner.value.trim().replace(/\s+/g, ' ') };
  for (const [key] of SWITCHES) values[key] = form.elements[key].checked;
  if (values.showBanner && !values.banner) return { error: 'Write the banner text, or switch the banner off.' };
  if (values.banner.length > MAX) return { error: `Keep the banner to ${MAX} letters or fewer.` };
  return { values };
}

export default {
  id: 'website', label: 'Website editor', icon: '◳', group: 'Reach & competition',

  render() {
    const w = settings(), v = { ...w, ...(w.draft || {}) };
    const form = `<form id="fx-site" class="fx-form fx-pad" novalidate>
      <label>Offer banner <span class="fx-muted" id="fx-count">${v.banner.length}/${MAX}</span><textarea name="banner" maxlength="${MAX}">${esc(v.banner)}</textarea></label>
      ${SWITCHES.map(([key, label]) => `<label style="flex-direction:row;align-items:center"><input type="checkbox" name="${key}" style="width:auto"${v[key] ? ' checked' : ''}> ${label}</label>`).join('')}
      <p class="fx-error" id="fx-site-error" role="alert"></p>
      <div class="fx-actions">${btn2('Save draft', 'draft', 'type="button"')}${btn('Publish', 'publish', 'type="button"')}</div></form>`;
    const preview = `<div class="fx-pad"><div class="fx-card dark" id="fx-preview"${v.showBanner ? '' : ' style="display:none"'}><p class="eyebrow">ZEN-Z SALON · OFFER</p>`
      + `<h3 id="fx-preview-text">${esc(v.banner) || 'Your banner text shows here.'}</h3><p>Book online or WhatsApp 059 410 6753</p></div>`
      + `<p class="fx-muted" id="fx-preview-off"${v.showBanner ? ' style="display:none"' : ''}>The banner is switched off, so visitors will not see an offer.</p></div>`;
    return page({
      eyebrow: 'REACH & COMPETITION', title: 'Your website, your words.', sub: w.draft ? 'You have a draft that is not live yet.' : 'Everything below matches the live website.',
      intro: 'Change the website’s offer banner and switch features on or off, then publish. No designer needed.',
      actions: '<a class="secondary fx-wa" href="../index.html" target="_blank" rel="noopener">Open the website ↗</a>',
    })
      + stats([
        stat('Offer banner', onOff(w.showBanner), 'On the live website', '◳'),
        stat('Gift cards', onOff(w.giftCards), 'Sold on the website', '✦'),
        stat('Online booking', onOff(w.onlineBooking), 'Clients book themselves', '▦'),
        stat('Last published', when(w.published) === 'Not yet' ? 'Not yet' : dateLabel(w.published), when(w.published) === 'Not yet' ? 'Publish to go live' : `At ${timeLabel(w.published)}`, '↑'),
      ])
      + `<div class="fx-grid two">`
      + panel('Edit the website', form, { sub: 'Save a draft to come back later, or publish to go live', action: w.draft ? pill('Draft not live', 'requested') : pill('Live', 'confirmed') })
      + panel('Live preview', preview, { sub: 'How the banner looks at the top of the website' })
      + '</div>'
      + panel('Prices', table(['SERVICE', 'MENU', 'TIME', 'PRICE'], services.slice(0, 10).map(s => [`<strong>${esc(s.name)}</strong>`, esc(s.description || s.category), `${Number(s.minutes) || 0} min`, `<strong>${money(s.price)}</strong>`]))
        + '<p class="fx-muted fx-pad">Change prices in Services: the website updates by itself.</p>',
      { sub: `The first 10 of ${services.length} services, as shown on the website`, action: '<button data-view="services">Services ↗</button>' });
  },

  bind(root, rerender) {
    root.addEventListener('submit', e => e.preventDefault());
    root.addEventListener('input', e => {
      const form = e.target.form; if (!form || form.id !== 'fx-site') return;
      const text = form.elements.banner.value.trim(), on = form.elements.showBanner.checked;
      root.querySelector('#fx-preview-text').textContent = text || 'Your banner text shows here.';
      root.querySelector('#fx-preview').style.display = on ? '' : 'none';
      root.querySelector('#fx-preview-off').style.display = on ? 'none' : '';
      root.querySelector('#fx-count').textContent = `${form.elements.banner.value.length}/${MAX}`;
    });
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx="draft"],[data-fx="publish"]'); if (!b) return;
      const form = root.querySelector('#fx-site'), { values, error } = read(form);
      if (error) { root.querySelector('#fx-site-error').textContent = error; return; }
      const { draft, ...live } = settings(), now = new Date().toISOString();
      if (b.dataset.fx === 'draft') {
        setSlice('website', { ...live, draft: { ...values, savedAt: now } });
        log('Owner', 'Saved a website draft');
        toast('Draft saved. It is not live yet.');
      } else {
        setSlice('website', { ...live, ...values, published: now });
        log('Owner', values.showBanner ? `Published the website with the banner “${values.banner}”` : 'Published the website with the banner off');
        toast('Published. The website is up to date.');
      }
      rerender();
    });
  },
};
