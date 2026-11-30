// Cash drawer: start the day with a float, record cash in and out, then count and close to see if it balances.
import { page, stats, stat, panel, table, pill, btn, btn2, dialog, closeDialog, formData, amount, toast, dateLabel, timeLabel,
  money, esc, slice, setSlice, today, log } from './kit.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const sum = list => list.reduce((n, x) => n + (Number(x.amount) || 0), 0);
const verdict = diff => diff === 0 ? 'Exactly right' : diff > 0 ? `Over by ${money(diff)}` : `Short by ${money(-diff)}`;
/** Counted cash may honestly be zero; anything else goes through amount(). */
const countOf = v => (String(v).trim() === '0' ? 0 : amount(v));

/** The drawer with safe defaults, plus its running totals. */
function drawer() {
  const d = slice('drawer') || {};
  const cashIn = Array.isArray(d.cashIn) ? d.cashIn : [], cashOut = Array.isArray(d.cashOut) ? d.cashOut : [];
  const float = Number(d.float) || 0, totalIn = sum(cashIn), totalOut = sum(cashOut);
  const counted = typeof d.counted === 'number' ? d.counted : null;
  return { date: d.date || today(), float, cashIn, cashOut, counted, closed: !!d.closed, totalIn, totalOut, expected: float + totalIn - totalOut };
}
const store = d => setSlice('drawer', { date: d.date, float: d.float, cashIn: d.cashIn, cashOut: d.cashOut, counted: d.counted, closed: d.closed });
const isOpenToday = d => d.date === today() && !d.closed;

/** Gentle notice for an old drawer, and the result once the drawer is counted. */
function statusPanel(d) {
  const stale = d.date !== today();
  if (!stale && !d.closed) return '';
  const result = d.closed && d.counted !== null
    ? `<div class="fx-card dark"><p>Counted ${money(d.counted)} against ${money(d.expected)} expected.</p><div class="fx-big">${verdict(d.counted - d.expected)}</div></div>` : '';
  const note = stale ? `<p>This drawer is from ${dateLabel(d.date)}. ${d.closed ? 'It was counted and closed.' : 'It was not counted. Count it first if you can, then open today with a fresh float.'}</p>` : '';
  return panel(stale ? 'Ready for a new day' : 'Drawer counted and closed', `<div class="fx-pad fx-grid two">${note}${result}</div><div class="fx-pad fx-row">${btn('Open new day', 'open')}</div>`);
}

export default {
  id: 'drawer', label: 'Cash drawer', icon: '⊟', group: 'Money',

  render() {
    const d = drawer(), open = isOpenToday(d);
    const moves = [...d.cashIn.map(x => ({ ...x, type: 'in' })), ...d.cashOut.map(x => ({ ...x, type: 'out' }))].sort((a, b) => String(a.at).localeCompare(String(b.at)));
    return page({
      eyebrow: 'MONEY', title: 'Every cedi accounted for.', sub: `Drawer for ${dateLabel(d.date)}${d.closed ? ', closed' : open ? ', open' : ''}.`,
      intro: 'Start the day with a float, record cash in and out, then count the drawer at closing to see if anything is over or short.',
      actions: open ? btn2('Add cash in', 'in') + btn2('Add cash out', 'out') + btn('Count and close', 'close') : !d.closed ? btn('Count and close', 'close') : '',
    })
      + stats([
        stat('Opening float', money(d.float), 'Put in at the start of the day', '⊟'),
        stat('Cash in', money(d.totalIn), plural(d.cashIn.length, 'cash payment'), '↗'),
        stat('Cash out', money(d.totalOut), plural(d.cashOut.length, 'item') + ' paid out', '↘'),
        stat('Expected in drawer', money(d.expected), 'Float plus cash in, less cash out', '◎'),
      ])
      + statusPanel(d)
      + panel('Cash in and out', table(['TIME', 'WHAT FOR', 'TYPE', 'AMOUNT'], moves.map(m => [
        esc(m.at || ''), esc(m.note || ''), m.type === 'in' ? pill('Cash in', 'confirmed') : pill('Cash out', 'requested'),
        `<strong>${m.type === 'in' ? '+' : '−'} ${money(Number(m.amount) || 0)}</strong>`,
      ]), 'No cash in or out yet today.'), { sub: 'In time order' });
  },

  bind(root, rerender) {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-fx]'); if (!b) return;
      const fx = b.dataset.fx, d = drawer();

      if (fx === 'in' || fx === 'out') {
        const label = fx === 'in' ? 'cash in' : 'cash out';
        const body = dialog(fx === 'in' ? 'Add cash in' : 'Add cash out', `<form id="fx-move" class="fx-form"><label>What for<input name="note" maxlength="80" placeholder="${fx === 'in' ? 'For example: Manicure' : 'For example: Water and snacks'}" required></label><label>Amount (GH₵)<input name="amount" inputmode="numeric" required></label><p class="fx-error" role="alert"></p><div class="editor-actions"><button class="button" type="submit">Save ${label}</button></div></form>`);
        body.querySelector('#fx-move').onsubmit = ev => {
          ev.preventDefault();
          const f = formData(ev.target), amt = amount(f.amount), err = body.querySelector('.fx-error'), now = drawer();
          if (!isOpenToday(now)) { err.textContent = 'The drawer is closed. Open a new day first.'; return; }
          if (!f.note) { err.textContent = 'Say what the money was for.'; return; }
          if (!amt) { err.textContent = 'Enter an amount in whole cedis.'; return; }
          if (fx === 'out' && amt > now.expected) { err.textContent = `There is only ${money(now.expected)} in the drawer.`; return; }
          (fx === 'in' ? now.cashIn : now.cashOut).push({ at: timeLabel(new Date().toISOString()), note: f.note, amount: amt });
          store(now); log('Front desk', `Cash ${fx === 'in' ? 'in' : 'out'}: ${money(amt)} for ${f.note}`);
          closeDialog(); toast(`${money(amt)} ${label} saved`); rerender();
        };
      }

      if (fx === 'close') {
        const body = dialog('Count and close', `<p>Count every note and coin in the drawer. We expect <strong>${money(d.expected)}</strong>.</p><form id="fx-count" class="fx-form"><label>Cash counted (GH₵)<input name="counted" inputmode="numeric" required></label><p class="fx-muted" id="fx-diff" aria-live="polite"></p><p class="fx-error" role="alert"></p><div class="editor-actions"><button class="button" type="submit">Close the drawer</button></div></form>`);
        const form = body.querySelector('#fx-count');
        form.elements.counted.oninput = () => { const c = countOf(form.elements.counted.value); body.querySelector('#fx-diff').textContent = c === null ? '' : verdict(c - d.expected); };
        form.onsubmit = ev => {
          ev.preventDefault();
          const counted = countOf(formData(ev.target).counted), now = drawer();
          if (now.closed) { body.querySelector('.fx-error').textContent = 'This drawer is already closed.'; return; }
          if (counted === null) { body.querySelector('.fx-error').textContent = 'Enter the cash you counted, in whole cedis.'; return; }
          store({ ...now, counted, closed: true });
          log('Front desk', `Counted and closed the drawer at ${money(counted)}. ${verdict(counted - now.expected)}`);
          closeDialog(); toast(verdict(counted - now.expected)); rerender();
        };
      }

      if (fx === 'open') {
        const body = dialog('Open a new day', `<form id="fx-open" class="fx-form"><label>Opening float (GH₵)<input name="float" inputmode="numeric" value="${d.float || 500}" required></label><p class="fx-muted">The cash you put in the drawer for change before the first client.</p><p class="fx-error" role="alert"></p><div class="editor-actions"><button class="button" type="submit">Open the drawer</button></div></form>`);
        body.querySelector('#fx-open').onsubmit = ev => {
          ev.preventDefault();
          const float = amount(formData(ev.target).float), err = body.querySelector('.fx-error');
          if (isOpenToday(drawer())) { err.textContent = 'Today’s drawer is already open. Count and close it first.'; return; }
          if (!float) { err.textContent = 'Enter the float in whole cedis.'; return; }
          store({ date: today(), float, cashIn: [], cashOut: [], counted: null, closed: false });
          log('Front desk', `Opened the cash drawer with a ${money(float)} float`);
          closeDialog(); toast('New day opened'); rerender();
        };
      }
    });
  },
};
