// Messages: write one WhatsApp message for a group of clients, preview it on a phone and keep a record of each send.
import { page, stats, stat, panel, table, money, esc, slice, add, uid, log, toast, dateLabel, dayFromToday } from './kit.js';
import { clientStats } from './insights.js';

const HIM = new Set(['Kwame', 'Kofi', 'Daniel', 'Yaw', 'Rohan', 'Michael']);
const first = n => String(n).trim().split(' ')[0];

/** Ready-made offers. The greeting and sign-off are added around each one. */
const TEMPLATES = {
  december: { name: 'December glow-up', offer: 'December is here and we are ready to get you glowing for the season. Book any colour service this month and we will add a free hair treatment.' },
  missed: { name: 'Missed you', offer: 'We have missed you at Zen-Z! Come back this month and enjoy 15% off your next visit.' },
  botox: { name: 'New service: Hair Botox', offer: 'Something new at Zen-Z: Hair Botox. It smooths frizz and brings back shine for weeks, and the first consultation is free.' },
  gifts: { name: 'Gift cards for Christmas', offer: `Looking for a Christmas gift that is easy to love? Zen-Z gift cards start from ${money(200)} and can be used on any service.` },
};
const OPEN = ['Hello {name}!', 'Hi {name}, it’s the Zen-Z team in Labone.', 'Good day {name}!'];
const HOOK = { all: 'Thank you for being part of the Zen-Z family.', him: 'Fresh cut, sharp beard and an easy booking.', her: 'You deserve a little time just for you.', lapsed: 'It has been a while, and we would love to see you again.', circle: 'As a Zen-Z Circle member, you get first pick of times.' };
const CLOSE = ['Reply with a day that suits you and we will keep a spot for you.', 'Just reply here to book. We would love to see you.', 'Tap reply and we will do the rest.'];
let tries = 0, lastSend = 0; // draft variety, and a guard against a double-tap sending twice

const templateText = key => `${OPEN[0]} ${TEMPLATES[key].offer} ${CLOSE[0]}`;
/** "Write it for me": a warm on-brand draft built from small pieces (sample only, no real AI call). */
const draft = (group, key) => { tries++; return `${OPEN[tries % 3]} ${HOOK[group] || HOOK.all} ${TEMPLATES[key]?.offer || TEMPLATES.december.offer} ${CLOSE[tries % 3]}`; };

/** Client groups you can message, each with the names in it. */
function groups() {
  const all = clientStats(), cutoff = dayFromToday(-60);
  return {
    all: { label: 'All clients', names: all.map(c => c.name) },
    him: { label: 'Him', names: all.filter(c => HIM.has(first(c.name))).map(c => c.name) },
    her: { label: 'Her', names: all.filter(c => !HIM.has(first(c.name))).map(c => c.name) },
    lapsed: { label: 'Not seen in 60 days', names: all.filter(c => c.last && c.last < cutoff).map(c => c.name) },
    circle: { label: 'Zen-Z Circle members', names: slice('members').filter(m => m && m.name && m.status !== 'Lapsed').map(m => m.name) },
  };
}

const personal = (text, g) => text.replaceAll('{name}', first(g?.names[0] || 'Ama'));
const reach = g => g.names.length ? `Goes to ${g.names.length} client${g.names.length === 1 ? '' : 's'} in “${g.label}”. Shown here as ${first(g.names[0])} sees it.` : `Nobody is in “${g.label}” yet.`;

export default {
  id: 'messages', label: 'Messages', icon: '✎', group: 'Clients & growth',

  render() {
    const gs = groups(), camps = slice('campaigns').filter(Boolean).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
    const sent = camps.reduce((n, c) => n + (Number(c.sent) || 0), 0), booked = camps.reduce((n, c) => n + (Number(c.booked) || 0), 0);
    const text = templateText('december');
    const form = `<form id="fx-msg" class="fx-form fx-pad" novalidate>
      <label>Send to<select name="group">${Object.entries(gs).map(([k, g]) => `<option value="${k}">${esc(g.label)} (${g.names.length})</option>`).join('')}</select></label>
      <label>Start from<select name="template">${Object.entries(TEMPLATES).map(([k, t]) => `<option value="${k}">${esc(t.name)}</option>`).join('')}</select></label>
      <label>Campaign name<input name="campaign" maxlength="60" value="${esc(TEMPLATES.december.name)}"></label>
      <label>Message<textarea name="text" maxlength="700" rows="6">${esc(text)}</textarea></label>
      <p class="fx-muted" style="margin:-6px 0 8px">Write {name} and each client sees their own first name.</p>
      <p class="fx-error" id="fx-msg-error" role="alert"></p>
      <div class="fx-row"><button type="button" class="secondary" data-fx="draft" title="AI draft: writes a warm message for this group">✦ Write it for me</button><button class="button" type="submit">Send to group</button></div>
    </form>`;
    const phone = `<div class="fx-pad"><div class="fx-phone"><div>
      <p class="fx-muted" style="margin:0 0 16px">Zen-Z Salon · WhatsApp</p>
      <div id="fx-msg-bubble" style="margin-left:auto;max-width:88%;background:#dcf8c6;color:#1f2a1f;border-radius:14px 14px 4px 14px;padding:12px 14px;white-space:pre-wrap;line-height:1.5;box-shadow:0 1px 2px rgba(0,0,0,.12)">${esc(personal(text, gs.all))}</div>
      <p class="fx-muted" id="fx-msg-reach" style="margin-top:16px">${esc(reach(gs.all))}</p>
    </div></div></div>`;
    return page({
      eyebrow: 'CLIENTS & GROWTH', title: 'Message your clients.', sub: 'One message, the right group, straight to WhatsApp.',
      intro: 'Send an offer or reminder to the right group of clients on WhatsApp. Let the assistant write it for you.',
    })
      + stats([
        stat('Clients you can reach', gs.all.names.length, `${gs.him.names.length} him, ${gs.her.names.length} her`, '✎'),
        stat('Messages sent', sent, `${camps.length} campaign${camps.length === 1 ? '' : 's'}`, '↗'),
        stat('Bookings from messages', booked, 'Clients who booked after a message', '✓'),
        stat('Booking rate', sent ? Math.round(booked / sent * 100) + '%' : '0%', 'Bookings for every 100 sent', '◔'),
      ])
      + `<div class="fx-grid two">${panel('Write a message', form)}${panel('Preview', phone, { sub: 'How it looks on a phone' })}</div>`
      + panel('Past messages', table(['NAME', 'GROUP', 'SENT ON', 'SENT', 'BOOKED', 'RATE'], camps.map(c => {
        const s = Number(c.sent) || 0, b = Number(c.booked) || 0;
        return [`<strong>${esc(c.name || 'Untitled')}</strong>`, esc(c.group || 'Clients'), Number.isFinite(Date.parse(c.at)) ? dateLabel(c.at) : '–', s, b, s ? Math.round(b / s * 100) + '%' : '–'];
      }), 'No messages sent yet.'), { sub: 'Newest first' });
  },

  bind(root, rerender) {
    const f = root.querySelector('#fx-msg'); if (!f) return;
    const el = f.elements, error = msg => { root.querySelector('#fx-msg-error').textContent = msg; };
    const refresh = () => {
      const g = groups()[el.group.value];
      root.querySelector('#fx-msg-bubble').textContent = personal(el.text.value || '…', g);
      root.querySelector('#fx-msg-reach').textContent = g ? reach(g) : '';
      error('');
    };
    root.addEventListener('input', e => {
      if (!f.contains(e.target)) return;
      if (e.target === el.template) { el.campaign.value = TEMPLATES[el.template.value].name; el.text.value = templateText(el.template.value); }
      refresh();
    });
    root.addEventListener('click', e => {
      if (!e.target.closest('[data-fx="draft"]')) return;
      el.text.value = draft(el.group.value, el.template.value); refresh();
    });
    f.onsubmit = ev => {
      ev.preventDefault();
      if (Date.now() - lastSend < 2000) return;
      const g = groups()[el.group.value], name = el.campaign.value.trim(), text = el.text.value.trim();
      if (!g) return error('Choose a group to send to.');
      if (!g.names.length) return error(`Nobody is in “${g.label}” yet. Choose another group.`);
      if (name.length < 3) return error('Give this message a short name, so you can find it later.');
      if (text.length < 20) return error('Write a message of at least 20 characters.');
      lastSend = Date.now();
      add('campaigns', { id: uid('CM'), name, group: g.label, sent: g.names.length, booked: 0, at: new Date().toISOString() });
      log('Owner', `Sent “${name}” to ${g.names.length} clients (${g.label}) on WhatsApp`);
      toast(`Sent to ${g.names.length} clients. Sample only: nothing left this browser.`); rerender();
    };
  },
};
