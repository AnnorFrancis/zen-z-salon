// Gift cards: sell Zen-Z gift cards at the desk, see the ones bought online, and take them as payment.
import { page, stats, stat, panel, pill, btn, btn2, waBtn, empty, dialog, closeDialog, formData, amount, toast, dateLabel,
  money, esc, slice, add, update, uid, log, today, SALON } from './kit.js';

const PRESETS = [300, 500, 1000];
const MIN = 50, MAX = 10000;
const balanceOf = c => Number(c.balance) || 0;

/** One gift card, styled like the real thing. */
function card(c) {
  const active = c.status === 'Active' && balanceOf(c) > 0;
  const share = `Hello ${c.to}! ${c.buyer} sent you a ${SALON.short} gift card worth ${money(c.amount)}. Your code is ${c.id}. Book at ${SALON.name}, ${SALON.address}, or call ${SALON.phone}.`;
  return `<div class="fx-card dark"><div class="fx-spread"><p style="letter-spacing:2px;font-size:12px">ZEN-Z GIFT CARD</p>${pill(active ? 'Active' : 'Used', active ? 'confirmed' : 'completed')}</div>`
    + `<div class="fx-big">${money(balanceOf(c))}</div><p>Left of ${money(Number(c.amount) || 0)}</p>`
    + `<p>For <strong>${esc(c.to || 'Someone special')}</strong> from ${esc(c.buyer || 'a friend')}</p>`
    + (c.message ? `<p><em>“${esc(c.message)}”</em></p>` : '')
    + `<div class="fx-spread"><p style="letter-spacing:1.5px">${esc(c.id)}</p><p>${esc(c.channel || 'Desk')} · ${c.soldAt ? dateLabel(c.soldAt) : ''}</p></div>`
    + (active ? `<div class="fx-actions" style="color:#35242d">${btn2('Redeem', 'redeem', `data-code="${esc(c.id)}"`)}${waBtn(share, '', 'Send ↗')}</div>` : '')
    + `</div>`;
}

export default {
  id: 'giftcards', label: 'Gift cards', icon: '✉', group: 'Money',

  render() {
    const cards = slice('giftCards'), month = today().slice(0, 7);
    const active = cards.filter(c => c.status === 'Active' && balanceOf(c) > 0), sold = cards.filter(c => String(c.soldAt).startsWith(month));
    const order = c => (c.status === 'Active' && balanceOf(c) > 0 ? 0 : 1);
    const list = [...cards].sort((a, b) => order(a) - order(b) || String(b.soldAt).localeCompare(String(a.soldAt)));

    return page({
      eyebrow: 'MONEY', title: 'A gift they will love.', sub: 'Sold on the website and at the desk.',
      intro: 'Sell Zen-Z gift cards online and at the desk, and take them as payment. Perfect for Christmas, birthdays and couples.',
      actions: btn2('Redeem a card', 'redeem') + btn('Sell a gift card', 'sell'),
    })
      + stats([
        stat('Sold this month', money(sold.reduce((n, c) => n + (Number(c.amount) || 0), 0)), sold.length + (sold.length === 1 ? ' card sold' : ' cards sold'), '✉'),
        stat('Still to be spent', money(active.reduce((n, c) => n + balanceOf(c), 0)), 'Balance on active cards', '◔'),
        stat('Active cards', active.length, cards.length - active.length + ' fully used', '✧'),
      ])
      + panel('Gift cards', list.length ? `<div class="fx-pad fx-grid">${list.map(card).join('')}</div>` : empty('No gift cards yet. Sell the first one at the desk.'), { sub: 'Active cards first' });
  },

  bind(root, rerender) {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx="sell"],[data-fx="redeem"]'); if (!b) return;

      if (b.dataset.fx === 'sell') {
        const body = dialog('Sell a gift card', `<form id="fx-sell" class="fx-form">`
          + `<div class="fx-two"><label>Value<select name="preset">${PRESETS.map(v => `<option value="${v}">${money(v)}</option>`).join('')}<option value="custom">Another amount</option></select></label><label>Other amount (GH₵)<input name="custom" inputmode="numeric" placeholder="Only for another amount"></label></div>`
          + `<div class="fx-two"><label>Bought by<input name="buyer" maxlength="60" required></label><label>For<input name="to" maxlength="60" required></label></div>`
          + `<label>Message on the card<textarea name="message" maxlength="140" placeholder="For example: Happy birthday, treat yourself."></textarea></label>`
          + `<p class="fx-error" role="alert"></p><div class="editor-actions"><button class="button" type="submit">Sell gift card</button></div></form>`);
        body.querySelector('#fx-sell').onsubmit = ev => {
          ev.preventDefault();
          const f = formData(ev.target), err = body.querySelector('.fx-error');
          const value = f.preset === 'custom' ? amount(f.custom) : PRESETS.includes(Number(f.preset)) ? Number(f.preset) : null;
          if (!value || value < MIN || value > MAX) { err.textContent = `Choose a value, or enter an amount from ${money(MIN)} to ${money(MAX)}.`; return; }
          if (!f.buyer || !f.to) { err.textContent = 'Enter who is buying the card and who it is for.'; return; }
          const gc = add('giftCards', { id: uid('GC'), amount: value, balance: value, buyer: f.buyer, to: f.to, message: f.message || '', soldAt: new Date().toISOString(), channel: 'Desk', status: 'Active' });
          log('Front desk', `Sold gift card ${gc.id} worth ${money(value)} to ${f.buyer}`);
          closeDialog(); toast(`Gift card ${gc.id} sold`); rerender();
        };
        return;
      }

      const body = dialog('Redeem a gift card', `<form id="fx-redeem" class="fx-form">`
        + `<label>Card code<input name="code" value="${esc(b.dataset.code || '')}" placeholder="For example: GC-ZN81QA" autocomplete="off" required></label>`
        + `<label>Amount to take off (GH₵)<input name="amount" inputmode="numeric" required></label>`
        + `<p class="fx-error" role="alert"></p><div class="editor-actions"><button class="button" type="submit">Take payment</button></div></form>`);
      body.querySelector('#fx-redeem').onsubmit = ev => {
        ev.preventDefault();
        const f = formData(ev.target), err = body.querySelector('.fx-error'), amt = amount(f.amount);
        const code = String(f.code).toUpperCase().replace(/\s+/g, ''), c = slice('giftCards').find(x => String(x.id).toUpperCase() === code || String(x.id).toUpperCase() === 'GC-' + code);
        if (!c) { err.textContent = 'We can’t find that code. Check the card and try again.'; return; }
        if (c.status !== 'Active' || balanceOf(c) <= 0) { err.textContent = 'This card has been fully used.'; return; }
        if (!amt) { err.textContent = 'Enter the amount to take off the card.'; return; }
        if (amt > balanceOf(c)) { err.textContent = `Not enough on this card. It has ${money(balanceOf(c))} left.`; return; }
        const left = balanceOf(c) - amt;
        update('giftCards', c.id, { balance: left, status: left === 0 ? 'Used' : 'Active' });
        log('Front desk', `Took ${money(amt)} from gift card ${c.id}, ${money(left)} left`);
        closeDialog(); toast(`${money(amt)} taken. ${money(left)} left on the card.`); rerender();
      };
    });
  },
};
