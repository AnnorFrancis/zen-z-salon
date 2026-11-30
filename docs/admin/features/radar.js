// Client radar: a simple pipeline of organisations near Labone to approach, with a ready message for each type.
import { page, stats, stat, panel, pill, btn, btn2, waBtn, esc, slice, add, update, uid, wa, log, dialog, closeDialog, formData, toast } from './kit.js';

const STAGES = ['To contact', 'Contacted', 'Meeting set', 'Won'];
const TYPES = ['Embassy', 'Hotel', 'School', 'Offices', 'Event planners', 'Other'];
const stageOf = l => STAGES.includes(l.stage) ? l.stage : STAGES[0];
const reached = (leads, i) => leads.filter(l => STAGES.indexOf(stageOf(l)) >= i).length;

const OFFERS = {
  Embassy: 'We would love to host a grooming morning for your staff, with special packages for national days, festivals and family weddings.',
  Hotel: 'We would love to look after your guests with blow-dries, facials, massages and bridal styling, and to thank you for every guest you send us.',
  School: 'We would love to give parents a special treat for your next parents’ evening, and to hold a kids’ haircut day at a school rate.',
  Offices: 'We offer quick lunch-hour grooming for busy teams: haircuts, brows and manicures, booked around your meetings.',
  'Event planners': 'We style brides and their whole party, hair and make-up, and we would be glad to partner with you on weddings, with a commission on every booking.',
};

/** A ready outreach message, tailored to the kind of organisation. */
function message(l) {
  const idea = String(l.idea || '').trim().replace(/\.$/, '');
  return `Good morning, ${l.name} team.\n\nI am writing from Zen-Z Salon for Him & Her on North Labone Avenue, a few minutes from you. `
    + (OFFERS[l.type] || 'We would love to welcome your people with a special offer for hair, beauty and wellness.')
    + (idea ? `\n\nOur idea for you: ${idea}.` : '')
    + '\n\nCould we send you our menu, or drop by for ten minutes this week?\n\nWarm regards,\nZen-Z Salon for Him & Her\n059 410 6753';
}

function card(l) {
  const id = `data-id="${esc(l.id)}"`, last = stageOf(l) === STAGES.at(-1);
  return `<div class="fx-card" style="padding:14px 16px;gap:8px"><h3>${esc(l.name)}</h3>`
    + `<div class="fx-row"><span class="fx-tag">${esc(l.type || 'Other')}</span><span class="fx-muted">${esc([l.area, l.distance].filter(Boolean).join(' · '))}</span></div>`
    + (l.idea ? `<p>${esc(l.idea)}</p>` : '')
    + `<div class="fx-actions">${btn2('Message', 'msg', id)}${last ? pill('Won', 'confirmed') : btn('Move →', 'move', id)}</div></div>`;
}

const FORM = `<form id="fx-lead" class="fx-form" novalidate>
  <label>Name of the organisation<input name="name" maxlength="80" required placeholder="e.g. Movenpick Ambassador Hotel"></label>
  <div class="fx-two"><label>Type<select name="type">${TYPES.map(t => `<option>${t}</option>`).join('')}</select></label>
  <label>Area<input name="area" maxlength="40" placeholder="e.g. Ridge"></label></div>
  <label>Distance from the salon<input name="distance" maxlength="20" placeholder="e.g. 3 km"></label>
  <label>Our idea for them<textarea name="idea" maxlength="160" placeholder="What could Zen-Z offer them?"></textarea></label>
  <p class="fx-error" id="fx-lead-error" role="alert"></p>
  <div class="editor-actions"><button class="button" type="submit">Add to the board</button></div></form>`;

export default {
  id: 'radar', label: 'Client radar', icon: '⌖', group: 'Reach & competition',

  render() {
    const leads = slice('leads');
    const board = `<div class="fx-pad"><div class="fx-board">${STAGES.map(s => {
      const items = leads.filter(l => stageOf(l) === s);
      return `<div class="fx-col"><h3>${s} · ${items.length}</h3>${items.map(card).join('') || '<p class="fx-muted">Nothing here yet.</p>'}</div>`;
    }).join('')}</div></div>`;
    return page({
      eyebrow: 'REACH & COMPETITION', title: 'New clients next door.', sub: 'Organisations near Labone worth a friendly hello.',
      intro: 'Find new clients near Labone: embassies, hotels, schools, offices and wedding planners, with a ready message for each.',
      actions: btn('Add a lead', 'add'),
    })
      + stats([
        stat('Leads', leads.length, 'On the board', '⌖'),
        stat('Contacted', reached(leads, 1), 'Have heard from Zen-Z', '✉'),
        stat('Meetings', reached(leads, 2), 'Meeting set or won', '◷'),
        stat('Won', reached(leads, 3), 'Now working with Zen-Z', '★'),
      ])
      + panel('Pipeline', board, { sub: 'Send the ready message, then tap Move → as each lead moves forward' });
  },

  bind(root, rerender) {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx]'); if (!b) return;
      const fx = b.dataset.fx, lead = slice('leads').find(l => l.id === b.dataset.id);

      if (fx === 'add') {
        const body = dialog('Add a lead', FORM);
        body.querySelector('#fx-lead').onsubmit = ev => {
          ev.preventDefault();
          const f = formData(ev.target), err = body.querySelector('#fx-lead-error');
          if (f.name.length < 2) { err.textContent = 'Enter the name of the organisation.'; return; }
          if (!TYPES.includes(f.type)) { err.textContent = 'Choose a type from the list.'; return; }
          if (slice('leads').some(l => String(l.name).toLowerCase() === f.name.toLowerCase())) { err.textContent = 'This organisation is already on the board.'; return; }
          add('leads', { id: uid('LD'), name: f.name, type: f.type, area: f.area, distance: f.distance, idea: f.idea, stage: STAGES[0] });
          log('Owner', `Added ${f.name} to Client radar`);
          closeDialog(); toast('Lead added'); rerender();
        };
        return;
      }
      if (fx !== 'msg' && fx !== 'move') return;
      if (!lead) { toast('That lead is no longer on the board.'); rerender(); return; }

      if (fx === 'move') {
        const next = STAGES[Math.min(STAGES.length - 1, STAGES.indexOf(stageOf(lead)) + 1)];
        if (!update('leads', lead.id, { stage: next })) { toast('That lead is no longer on the board.'); rerender(); return; }
        log('Owner', `Moved ${lead.name} to ${next}`);
        toast(`${lead.name}: ${next}`); rerender();
        return;
      }
      const text = message(lead);
      const body = dialog(`Message for ${esc(lead.name)}`, `<div class="fx-form"><label>Ready to send (you can change it)<textarea id="fx-msg" rows="11">${esc(text)}</textarea></label>`
        + `<p class="fx-muted">After you send it, tap Move → to mark the lead as contacted.</p>`
        + `<div class="editor-actions">${waBtn(text, '', 'Send on WhatsApp ↗')}<button class="button" type="button" id="fx-copy">Copy</button></div></div>`);
      const area = body.querySelector('#fx-msg'), link = body.querySelector('.fx-wa');
      area.oninput = () => { link.href = wa(area.value, ''); };
      body.querySelector('#fx-copy').onclick = async () => {
        try { await navigator.clipboard.writeText(area.value); toast('Message copied'); }
        catch { area.select(); toast('Press Ctrl+C to copy the selected message'); }
      };
    });
  },
};
