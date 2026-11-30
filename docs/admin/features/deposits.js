// Online deposits: money clients paid on the website to secure a booking. Use it at the visit or refund it.
import { page, stats, stat, panel, table, pill, btn, btn2, dialog, closeDialog, toast, dateLabel, avatar,
  money, esc, slice, update, log, today, SALON } from './kit.js';

const TONE = { Held: 'requested', 'Used at visit': 'confirmed', Refunded: 'cancelled' };
const sumOf = list => list.reduce((n, d) => n + (Number(d.amount) || 0), 0);
const rate = Math.round((Number(SALON.depositRate) || 0.2) * 100);

/** What each action does, in the words the confirm dialog uses. */
const ACTIONS = {
  use: { status: 'Used at visit', title: 'Use this deposit?', go: 'Use at visit', done: 'Deposit used at the visit',
    say: d => `${money(d.amount)} paid online by ${esc(d.client)} comes off the bill for ${esc(d.service)}.` },
  refund: { status: 'Refunded', title: 'Refund this deposit?', go: 'Refund deposit', done: 'Deposit marked as refunded',
    say: d => `Send ${money(d.amount)} back to ${esc(d.client)} by ${esc(d.method || 'Mobile Money')}, then confirm here. This cannot be undone.` },
};

export default {
  id: 'deposits', label: 'Online deposits', icon: '◈', group: 'Money',

  render() {
    const list = slice('deposits'), month = today().slice(0, 7);
    const held = list.filter(d => d.status === 'Held'), refunded = list.filter(d => d.status === 'Refunded');
    const usedThisMonth = list.filter(d => d.status === 'Used at visit' && String(d.date).startsWith(month));
    const order = d => (d.status === 'Held' ? 0 : 1);
    const rows = [...list].sort((a, b) => order(a) - order(b) || String(a.date).localeCompare(String(b.date)));

    return page({
      eyebrow: 'MONEY', title: 'Booked, and paid for.', sub: `${rate}% of the service secures a booking.`,
      intro: 'Deposits clients paid online when they booked. Use them at the visit or refund them in one tap. Deposits cut no-shows.',
    })
      + stats([
        stat('Held now', money(sumOf(held)), held.length + ' waiting for a visit', '◈'),
        stat('Used this month', money(sumOf(usedThisMonth)), usedThisMonth.length + ' taken off the bill', '✓'),
        stat('Refunded', money(sumOf(refunded)), refunded.length + ' sent back', '↺'),
        stat('No-shows avoided', list.length, 'Clients who paid to hold their slot', '✧'),
      ])
      + panel('Deposits from the website', table(['CLIENT', 'SERVICE', 'VISIT', 'PAID ONLINE', 'DEPOSIT', 'STATUS', 'ACTIONS'], rows.map(d => [
        `<span class="fx-who">${avatar(d.client || 'Client')}<strong>${esc(d.client || 'Client')}</strong></span>`,
        esc(d.service || ''),
        d.date ? dateLabel(d.date) + (d.status === 'Held' && d.date < today() ? '<br><span class="fx-muted">Visit date passed</span>' : '') : '',
        `${d.paidAt ? dateLabel(d.paidAt) : ''}<br><span class="fx-muted">${esc(d.method || '')}</span>`,
        `<strong>${money(Number(d.amount) || 0)}</strong>`, pill(d.status || 'Held', TONE[d.status] || 'requested'),
        d.status === 'Held' ? `<span class="fx-actions">${btn('Use at visit', 'use', `data-id="${esc(d.id)}"`)}${btn2('Refund', 'refund', `data-id="${esc(d.id)}"`)}</span>` : '<span class="fx-muted">Settled</span>',
      ]), 'No online deposits yet. They appear here when clients book on the website.'), { sub: 'Held deposits first' });
  },

  bind(root, rerender) {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx="use"],[data-fx="refund"]'); if (!b) return;
      const act = ACTIONS[b.dataset.fx], d = slice('deposits').find(x => x.id === b.dataset.id);
      if (!d) { toast('That deposit is no longer on record'); rerender(); return; }
      const body = dialog(act.title, `<p>${act.say(d)}</p><form id="fx-deposit" class="fx-form"><p class="fx-error" role="alert"></p><div class="editor-actions"><button class="button" type="submit">${act.go}</button><button class="secondary" type="button" data-fx="cancel">Not now</button></div></form>`);
      body.querySelector('[data-fx="cancel"]').onclick = () => closeDialog();
      body.querySelector('#fx-deposit').onsubmit = ev => {
        ev.preventDefault();
        const now = slice('deposits').find(x => x.id === d.id);
        if (!now || now.status !== 'Held') { body.querySelector('.fx-error').textContent = `This deposit is already ${String(now?.status || 'gone').toLowerCase()}.`; return; }
        update('deposits', d.id, { status: act.status });
        log('Front desk', `${act.status === 'Refunded' ? 'Refunded' : 'Used'} the ${money(now.amount)} deposit from ${now.client} (${now.id})`);
        closeDialog(); toast(act.done); rerender();
      };
    });
  },
};
