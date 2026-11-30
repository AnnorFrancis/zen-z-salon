// Zen-Z Circle: monthly membership plans, the members on each and their renewals, with a one-tap renewal link.
import { page, stats, stat, panel, table, pill, btn, waBtn, money, esc, load, today, slice, add, update, uid, wa, log,
  dialog, closeDialog, formData, toast, dateLabel, avatar, dayFromToday } from './kit.js';

const PLANS = {
  Classic: { label: 'Classic', price: 350, visits: 1, perks: 'One blow-dry or men’s cut every month, plus 10% off.' },
  Gold: { label: 'Gold', price: 900, visits: 2, perks: 'Two services every month, priority booking and 15% off products.' },
  Couple: { label: 'Couple (Him & Her)', price: 1200, visits: 2, perks: 'One service each every month, plus a discount on couples spa.' },
};
const TONE = { Active: 'confirmed', 'Renewal due': 'requested', Lapsed: 'cancelled' };

/** Status from the renewal date, so it stays right as days pass. */
function stateOf(m) {
  if (m.status === 'Lapsed' || !m.renews || m.renews < today()) return 'Lapsed';
  return m.renews <= dayFromToday(7) ? 'Renewal due' : 'Active';
}
const members = () => slice('members').filter(m => m && m.name).map(m => ({ ...m, state: stateOf(m) }));

function renewText(m) {
  const plan = PLANS[m.plan] || PLANS.Classic, lapsed = m.state === 'Lapsed';
  return `Hello ${m.name.split(' ')[0]}, your Zen-Z Circle ${plan.label} plan ${lapsed ? 'ended' : 'renews'} on ${dateLabel(m.renews || today())}. `
    + `To ${lapsed ? 'start it again' : 'keep your member perks'} for ${money(plan.price)} a month, tap this link and send RENEW: ${wa(`RENEW my Zen-Z Circle ${plan.label} plan`)}`;
}

export default {
  id: 'circle', label: 'Zen-Z Circle', icon: '◌', group: 'Clients & growth',

  render() {
    const list = members().sort((a, b) => String(a.renews).localeCompare(String(b.renews)));
    const live = list.filter(m => m.state !== 'Lapsed');
    return page({
      eyebrow: 'CLIENTS & GROWTH', title: 'Steady income, every month.', sub: 'Three simple plans that keep clients coming back.',
      intro: 'Monthly membership plans that bring steady income every month and keep clients coming back.',
      actions: btn('Add member', 'add-member'),
    })
      + stats([
        stat('Active members', live.length, `${list.length} on the list`, '◌'),
        stat('Monthly income', money(live.reduce((n, m) => n + (PLANS[m.plan]?.price || 0), 0)), 'From active plans, every month', '◔'),
        stat('Renewals this week', list.filter(m => m.state === 'Renewal due').length, 'Send the renewal link', '↻'),
        stat('Lapsed', list.filter(m => m.state === 'Lapsed').length, 'Invite them back', '!'),
      ])
      + `<div class="fx-grid">${Object.entries(PLANS).map(([k, p]) => {
        const n = live.filter(m => m.plan === k).length;
        return `<div class="fx-card${k === 'Gold' ? ' dark' : ''}"><span class="fx-tag" style="align-self:flex-start">${n} member${n === 1 ? '' : 's'}</span><h3>${esc(p.label)}</h3>`
          + `<p class="fx-big">${money(p.price)}<small> a month</small></p><p>${esc(p.perks)}</p></div>`;
      }).join('')}</div>`
      + panel('Members', table(['MEMBER', 'PLAN', 'MEMBER SINCE', 'RENEWS', 'VISITS LEFT', 'STATUS', 'ACTIONS'], list.map(m => [
        `<span class="fx-who">${avatar(m.name)}<strong>${esc(m.name)}</strong></span>`, esc(PLANS[m.plan]?.label || m.plan || 'Unknown'),
        m.since ? dateLabel(m.since) : '–', m.renews ? dateLabel(m.renews) : '–', Number(m.visitsLeft) || 0, pill(m.state, TONE[m.state]),
        m.state === 'Active' ? '<span class="fx-muted">All set</span>' : `<span data-renew="${esc(m.name)}">${waBtn(renewText(m), '', 'Send renewal link ↗')}</span>`,
      ]), 'No members yet. Add your first one.'), { sub: 'Soonest renewal first' });
  },

  bind(root, rerender) {
    root.addEventListener('click', e => {
      const link = e.target.closest('[data-renew] .fx-wa');
      if (link) {
        const name = link.closest('[data-renew]').dataset.renew;
        setTimeout(() => { log('Front desk', `Sent a Zen-Z Circle renewal link to ${name}`); toast('Renewal link ready in WhatsApp'); }, 0);
        return;
      }
      if (!e.target.closest('[data-fx="add-member"]')) return;
      const names = (load().clients || []).map(c => `<option value="${esc(c.name)}">`).join('');
      const body = dialog('Add a Circle member', `<form id="fx-member" class="fx-form" novalidate>
        <label>Client name<input name="name" list="fx-member-names" maxlength="60" autocomplete="off" required></label><datalist id="fx-member-names">${names}</datalist>
        <label>Plan<select name="plan">${Object.entries(PLANS).map(([k, p]) => `<option value="${k}">${esc(p.label)}: ${money(p.price)} a month</option>`).join('')}</select></label>
        <p class="fx-error" id="fx-member-error" role="alert"></p>
        <div class="editor-actions"><button class="button" type="submit">Add member</button></div></form>`);
      body.querySelector('#fx-member').onsubmit = ev => {
        ev.preventDefault();
        const f = formData(ev.target), plan = PLANS[f.plan], err = body.querySelector('#fx-member-error');
        const name = String(f.name || '').replace(/\s+/g, ' ');
        if (name.length < 2) { err.textContent = 'Enter the client’s name.'; return; }
        if (!plan) { err.textContent = 'Choose a plan.'; return; }
        const same = members().find(m => m.name.toLowerCase() === name.toLowerCase());
        if (same && same.state !== 'Lapsed') { err.textContent = `${same.name} is already a member on the ${PLANS[same.plan]?.label || same.plan} plan.`; return; }
        const terms = { plan: f.plan, since: today(), renews: dayFromToday(30), visitsLeft: plan.visits, status: 'Active' };
        const back = same ? update('members', same.id, terms) : null; // a lapsed member rejoins on the same record
        if (!back) add('members', { id: uid('MB'), name, ...terms });
        log('Owner', `${back ? 'Welcomed back' : 'Added'} ${name} to the Zen-Z Circle (${plan.label})`);
        closeDialog(); toast(back ? `${name} is back in the Circle` : `${name} joined the Circle`); rerender();
      };
    });
  },
};
