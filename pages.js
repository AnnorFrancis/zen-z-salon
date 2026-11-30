// Zen-Z extra pages: gift cards, Zen-Z Circle membership, manage my booking and reviews.
// One module for all four; <main data-page="..."> says which part runs. Built pages come from tools/make-pages.cjs.
// Everything is a working sample: records are kept in this browser (data.js / extras.js) and no real money moves.
import {services, money, today, validateTime, load, save, escapeHTML} from './data.js';
import {SALON, add, slice, uid, wa, log} from './extras.js';

const $ = (s, root = document) => root.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover:hover) and (pointer:fine)').matches;

/* ---------- Small shared helpers ---------- */
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
/** Collapse spaces, trim and cap the length of something a visitor typed. */
const clean = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const digitsOnly = value => String(value ?? '').replace(/\D/g, '');
/** Ghana phone numbers: 10 digits starting with 0 (spaces and dashes allowed while typing). */
const ghanaPhone = value => String(value ?? '').replace(/[\s-]/g, '');
const isGhanaPhone = value => /^0\d{9}$/.test(ghanaPhone(value));
/** Run something that touches storage; a blocked browser must never break the page. */
function safe(fn, fallback) { try { return fn(); } catch { return fallback; } }
/** A reference that is not already used in this slice (uid is time based, so a clash is very unlikely). */
function freshId(sliceName, prefix) {
  const taken = new Set(safe(() => slice(sliceName).map(x => x.id), []));
  for (let i = 0; i < 20; i++) { const id = uid(prefix); if (!taken.has(id)) return id; }
  return uid(prefix);
}
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const longDate = iso => safe(() => new Intl.DateTimeFormat('en-GB', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(new Date(iso + 'T12:00:00Z')), iso);
const toMinutes = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const niceTime = t => { const m = toMinutes(t), h = Math.floor(m / 60), mm = m % 60; return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''}${h >= 12 ? 'pm' : 'am'}`; };
/** Accra keeps GMT all year, so UTC is local salon time. */
const nowMinutes = () => { const d = new Date(); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
/** Move keyboard and screen-reader focus to a new step's heading. */
function focusStep(host) { const h = host.querySelector('h3,h4'); if (!h) return; h.setAttribute('tabindex', '-1'); h.focus({preventScroll: true}); host.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'nearest'}); }
function showError(el, message, field) { el.textContent = message; if (field) field.focus(); return false; }

/* ---------- Sample payment step (gift cards and membership) ---------- */
const NETWORKS = ['MTN MoMo', 'Telecel Cash', 'AT Money'];
/**
 * Draws a sample checkout into `host`. Mobile Money needs a network and a 10-digit number starting with 0;
 * card goes straight through (the live site would hand over to the card provider's secure page).
 * After 1.2 seconds of "processing" it calls onPaid({method, network}).
 */
function samplePayment(host, {amount, what, onPaid, onBack}) {
  host.innerHTML = `<div class="pg-pay">
    <p class="eyebrow">PAYMENT</p>
    <h3>Pay ${money(amount)}</h3>
    <p class="pg-hint">${escapeHTML(what)}</p>
    <form class="pg-form" novalidate>
      <fieldset><legend>Pay with</legend><div class="pg-chips">
        <label class="pg-chip"><input class="pg-vh" type="radio" name="payWith" value="momo" checked><span>Mobile Money</span></label>
        <label class="pg-chip"><input class="pg-vh" type="radio" name="payWith" value="card"><span>Card</span></label>
      </div></fieldset>
      <div class="pg-grid2" data-pane="momo">
        <label><span class="pg-lab">Network</span><select name="network">${NETWORKS.map(n => `<option>${n}</option>`).join('')}</select></label>
        <label><span class="pg-lab">Mobile Money number</span><input name="momo" type="tel" inputmode="numeric" autocomplete="tel" maxlength="13" placeholder="024 123 4567"></label>
      </div>
      <p class="pg-hint" data-pane="card" hidden>On the live site you would finish on the card provider's secure page. This sample skips that step, so no card details are asked for.</p>
      <p class="pg-note">Sample checkout · no real money moves.</p>
      <p class="pg-error" role="alert"></p>
      <div class="pg-actions"><button class="button" type="submit">Pay ${money(amount)} <span>↗</span></button><button class="text-link" type="button" data-pg-back>Back</button></div>
    </form>
    <p class="pg-processing" role="status" hidden><span class="pg-spinner" aria-hidden="true"></span>Processing your sample payment…</p>
  </div>`;
  const form = $('form', host), error = $('.pg-error', host), processing = $('.pg-processing', host);
  let busy = false;
  form.addEventListener('change', e => {
    if (e.target.name !== 'payWith') return;
    const card = e.target.value === 'card';
    $('[data-pane="momo"]', host).hidden = card; $('[data-pane="card"]', host).hidden = !card; error.textContent = '';
  });
  $('[data-pg-back]', host).addEventListener('click', () => { if (!busy) onBack(); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(form);
    let detail = {method: 'Card'};
    if (data.get('payWith') === 'momo') {
      if (!isGhanaPhone(data.get('momo'))) return showError(error, 'Enter a 10-digit Mobile Money number that starts with 0, for example 024 123 4567.', form.elements.namedItem('momo'));
      detail = {method: 'Mobile Money', network: String(data.get('network'))};
    }
    busy = true; error.textContent = ''; form.hidden = true; processing.hidden = false;
    await wait(1200);
    onPaid(detail);
  });
  focusStep(host);
}

/* ---------- Gift cards ---------- */
function initGiftCards() {
  const form = $('#gift-form'), step = $('#gift-step'), error = $('#gift-error');
  const customWrap = $('#gift-custom-wrap'), custom = $('#gift-custom'), count = $('#gift-count');
  const card = $('#gift-card'), view = {amount: $('#gc-amount'), to: $('#gc-to'), from: $('#gc-from'), msg: $('#gc-msg'), code: $('#gc-code')};
  const validAmount = n => Number.isInteger(n) && n >= 100 && n <= 5000;
  const read = () => {
    const data = new FormData(form), choice = String(data.get('amount') || '');
    return {
      choice,
      amount: choice === 'custom' ? Number(custom.value) : Number(choice),
      to: clean(data.get('to'), 60),
      from: clean(data.get('from'), 60),
      message: clean(data.get('message'), 140),
      delivery: data.get('delivery') === 'print' ? 'print' : 'whatsapp',
    };
  };
  // The preview uses textContent only, so whatever is typed is shown as plain text.
  const paint = () => {
    const v = read(), typed = form.elements.namedItem('message').value.length;
    customWrap.hidden = v.choice !== 'custom';
    view.amount.textContent = validAmount(v.amount) ? money(v.amount) : 'GH₵ —';
    view.to.textContent = v.to || 'Someone special';
    view.from.textContent = v.from || 'You';
    view.msg.textContent = `“${v.message || 'A little time, just for you.'}”`;
    count.textContent = `${typed} / 140`;
    count.classList.toggle('near', typed >= 120);
  };
  form.addEventListener('input', paint);
  form.addEventListener('change', e => { paint(); if (e.target.name === 'amount' && e.target.value === 'custom') custom.focus(); });
  paint();

  form.addEventListener('submit', e => {
    e.preventDefault();
    error.textContent = '';
    const v = read();
    if (!validAmount(v.amount)) return showError(error, 'Choose an amount between GH₵ 100 and GH₵ 5,000, in whole cedis.', v.choice === 'custom' ? custom : null);
    if (!v.to) return showError(error, 'Who is the gift for? Please add their name.', form.elements.namedItem('to'));
    if (!v.from) return showError(error, 'Please add your name, so they know who it is from.', form.elements.namedItem('from'));
    form.hidden = true; step.hidden = false;
    samplePayment(step, {
      amount: v.amount,
      what: `A Zen-Z gift card for ${v.to}, from ${v.from}.`,
      onBack: () => { step.hidden = true; step.innerHTML = ''; form.hidden = false; form.querySelector('button[type="submit"]').focus(); },
      onPaid: detail => finish(v, detail),
    });
  });

  function finish(v, detail) {
    const code = freshId('giftCards', 'GC');
    safe(() => {
      add('giftCards', {id: code, amount: v.amount, balance: v.amount, buyer: v.from, to: v.to, message: v.message, soldAt: new Date().toISOString(), channel: 'Website', status: 'Active'});
      log('Website', `Gift card ${code} sold online (${detail.method}): ${money(v.amount)} for ${v.to}`);
    });
    view.code.textContent = code;
    // No recipient number is collected, so WhatsApp opens its own contact picker.
    const text = `Hi ${v.to}! ${v.message ? v.message + ' ' : ''}Here is a Zen-Z gift card worth ${money(v.amount)}, from ${v.from}.\n\nGift code: ${code}\n\nBook at ${SALON.name}, ${SALON.address}. Call or WhatsApp ${SALON.phone} and share your code.`;
    const whatsapp = `<a class="button${v.delivery === 'print' ? ' pg-ghost' : ''}" href="${escapeHTML(wa(text, ''))}" target="_blank" rel="noopener">Send on WhatsApp <span>↗</span></a>`;
    const print = `<button class="button${v.delivery === 'print' ? '' : ' pg-ghost'}" type="button" data-pg-print>Print</button>`;
    step.innerHTML = `<div class="pg-success">
      <div class="pg-tick" aria-hidden="true">✓</div>
      <h3>Your gift card is ready.</h3>
      <p>${money(v.amount)} for ${escapeHTML(v.to)}, from ${escapeHTML(v.from)}.</p>
      <p class="pg-code"><small>Gift code</small><b>${escapeHTML(code)}</b></p>
      <div class="pg-actions">${v.delivery === 'print' ? print + whatsapp : whatsapp + print}</div>
      <button class="text-link" type="button" data-pg-again>Buy another gift card</button>
    </div>`;
    // The class only matters to print styles (pages.css), so it is harmless if afterprint never fires.
    $('[data-pg-print]', step).addEventListener('click', () => {
      const root = document.documentElement;
      root.classList.add('pg-print-card');
      addEventListener('afterprint', () => root.classList.remove('pg-print-card'), {once: true});
      try { window.print(); } catch { root.classList.remove('pg-print-card'); }
    });
    $('[data-pg-again]', step).addEventListener('click', () => {
      form.reset(); view.code.textContent = 'GC-······'; step.hidden = true; step.innerHTML = ''; form.hidden = false; paint();
      form.querySelector('input[name="amount"]:checked')?.focus();
    });
    focusStep(step);
  }

  // Gentle 3D tilt on the preview card for mouse users.
  if (finePointer && !reduce) {
    const fig = card.parentElement;
    fig.addEventListener('pointermove', e => { const r = card.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; card.style.transform = `rotateY(${x * 10}deg) rotateX(${-y * 8}deg)`; });
    fig.addEventListener('pointerleave', () => { card.style.transform = ''; });
  }
}

/* ---------- Zen-Z Circle membership ---------- */
const PLANS = {
  Classic: {label: 'Classic', price: 350, visits: 1, sum: 'one blow-dry or men’s cut each month'},
  Gold: {label: 'Gold', price: 900, visits: 2, sum: 'two services a month'},
  Couple: {label: 'Couple · Him & Her', price: 1200, visits: 2, sum: 'one service each, every month'},
};
function initMembership() {
  const form = $('#join-form'), step = $('#join-step'), error = $('#join-error'), sum = $('#join-sum');
  const plan = () => PLANS[new FormData(form).get('plan')] ? String(new FormData(form).get('plan')) : 'Gold';
  const paint = () => { const p = PLANS[plan()]; sum.textContent = `${p.label} plan: ${money(p.price)} a month, with ${p.sum}.`; };
  form.addEventListener('change', paint);
  paint();

  // "Join" on a plan card picks that plan and brings the form into view.
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-plan]');
    if (!b || !PLANS[b.dataset.plan]) return;
    if (!form.hidden) { const radio = form.querySelector(`input[name="plan"][value="${b.dataset.plan}"]`); if (radio) radio.checked = true; paint(); }
    $('#join').scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'start'});
    (form.hidden ? step : form.elements.namedItem('name')).focus?.({preventScroll: true});
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    error.textContent = '';
    const data = new FormData(form), key = plan(), p = PLANS[key];
    const name = clean(data.get('name'), 60), phone = ghanaPhone(data.get('phone'));
    if (name.length < 2) return showError(error, 'Please add your name.', form.elements.namedItem('name'));
    if (!isGhanaPhone(phone)) return showError(error, 'Enter a 10-digit phone number that starts with 0, for example 024 123 4567.', form.elements.namedItem('phone'));
    form.hidden = true; step.hidden = false;
    samplePayment(step, {
      amount: p.price,
      what: `Zen-Z Circle ${p.label} plan for ${name}: your first month.`,
      onBack: () => { step.hidden = true; step.innerHTML = ''; form.hidden = false; form.querySelector('button[type="submit"]').focus(); },
      onPaid: () => finish(key, name),
    });
  });

  function finish(key, name) {
    const p = PLANS[key], since = today();
    const member = {id: freshId('members', 'MB'), name, plan: key, since, renews: addDays(since, 30), visitsLeft: p.visits, status: 'Active'};
    safe(() => { add('members', member); log('Website', `${name} joined Zen-Z Circle ${p.label} online (${member.id})`); });
    step.innerHTML = `<div class="pg-success">
      <div class="pg-tick" aria-hidden="true">✓</div>
      <h3>Welcome to the Circle, ${escapeHTML(name)}.</h3>
      <p>Your ${escapeHTML(p.label)} plan is active. It renews on ${escapeHTML(longDate(member.renews))}.</p>
      <p>This month you have ${p.visits === 1 ? 'one service' : 'two services'} to enjoy. Mention the Circle when you book.</p>
      <p class="pg-code"><small>Membership number</small><b>${escapeHTML(member.id)}</b></p>
      <div class="pg-actions"><button class="button" type="button" data-book>Book my first visit <span>↗</span></button><button class="text-link" type="button" data-pg-again>Join with another name</button></div>
    </div>`;
    $('[data-pg-again]', step).addEventListener('click', () => { form.reset(); paint(); step.hidden = true; step.innerHTML = ''; form.hidden = false; form.elements.namedItem('name').focus(); });
    focusStep(step);
  }
}

/* ---------- Manage my booking ---------- */
const FINAL = ['Cancelled', 'Completed', 'In service', 'No-show'];
const SLOTS = Array.from({length: 20}, (_, i) => { const m = 570 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }); // 09:30 … 19:00
const serviceOf = a => services.find(s => s.id === a.service);
/** The 4 digits that unlock a booking: the phone's last 4, or 0000 for the sample bookings. null = cannot be verified online. */
function unlockDigits(a) {
  const d = digitsOnly(a.phone);
  if (d.length >= 4) return d.slice(-4);
  return String(a.phone ?? '').trim().toLowerCase() === 'demo contact' ? '0000' : null;
}
function initMyBooking() {
  const form = $('#find-form'), error = $('#find-error'), panel = $('#find-panel'), view = $('#booking-view');
  const NOT_FOUND = `We couldn't find a booking with that reference and phone number. Please check both and try again. If you booked without a phone number, WhatsApp the salon on ${SALON.phone} and we'll help.`;
  let current = null, flash = '', fails = 0, lockedUntil = 0;

  // my-booking.html?ref=ZZ-1234567 fills in the reference (never the digits).
  safe(() => { const ref = clean(new URLSearchParams(location.search).get('ref'), 12).toUpperCase(); if (/^ZZ-\d{4,7}$/.test(ref)) form.elements.namedItem('ref').value = ref; });

  form.addEventListener('submit', e => {
    e.preventDefault();
    error.textContent = '';
    if (Date.now() < lockedUntil) return showError(error, `Too many tries. Please wait a minute, or WhatsApp the salon on ${SALON.phone}.`);
    const data = new FormData(form);
    const ref = String(data.get('ref') ?? '').replace(/\s+/g, '').toUpperCase(), last4 = digitsOnly(data.get('last4'));
    if (!/^ZZ-\d{4,7}$/.test(ref)) return showError(error, 'Enter your booking reference, for example ZZ-1234567.', form.elements.namedItem('ref'));
    if (!/^\d{4}$/.test(last4)) return showError(error, 'Enter the last 4 digits of the phone number you booked with.', form.elements.namedItem('last4'));
    const appt = safe(() => load().appointments.find(a => String(a.id).toUpperCase() === ref), null);
    // One message for a wrong reference and wrong digits, so nobody can tell which references exist.
    if (!appt || unlockDigits(appt) !== last4) {
      if (++fails >= 5) { fails = 0; lockedUntil = Date.now() + 60000; }
      return showError(error, NOT_FOUND);
    }
    fails = 0; current = appt.id; flash = '';
    panel.hidden = true; render(true);
  });

  function reset() { current = null; view.innerHTML = ''; panel.hidden = false; form.reset(); form.elements.namedItem('ref').focus(); }

  /** Draw the verified booking from fresh storage, so changes made in another tab are respected. */
  function render(moveFocus) {
    const a = safe(() => load().appointments.find(x => x.id === current), null);
    if (!a) { reset(); error.textContent = NOT_FOUND; return; }
    const s = serviceOf(a), name = s ? s.name : 'Salon service';
    const open = !FINAL.includes(a.status) && a.date >= today();
    const why = a.status === 'Cancelled' ? 'This booking is cancelled.' : a.date < today() || a.status === 'Completed' ? 'This visit has already taken place.' : 'This visit is under way, so it can no longer be changed online.';
    view.innerHTML = `<article class="pg-card pg-booking">
      <div class="pg-booking-head"><div><p class="eyebrow">BOOKING ${escapeHTML(a.id)}</p><h3>${escapeHTML(name)}</h3></div><span class="pg-status is-${escapeHTML(String(a.status).toLowerCase().replace(/[^a-z]+/g, '-'))}">${escapeHTML(a.status)}</span></div>
      <dl class="pg-dl">
        <div><dt>Date</dt><dd>${escapeHTML(longDate(a.date))}</dd></div>
        <div><dt>Time</dt><dd>${escapeHTML(niceTime(a.time))}</dd></div>
        <div><dt>Artist</dt><dd>${escapeHTML(a.staff || 'Zen-Z team')}</dd></div>
        <div><dt>Booked for</dt><dd>${escapeHTML(a.name)}</dd></div>
      </dl>
      <p class="pg-flash" role="status">${escapeHTML(flash)}</p>
      ${open
        ? `<div class="pg-actions" data-pg-actions><button class="button" type="button" data-pg-act="move">Reschedule <span>↗</span></button><button class="button pg-ghost" type="button" data-pg-act="cancel">Cancel booking</button></div>`
        : `<p class="pg-hint">${why} Would you like to book again?</p><div class="pg-actions"><button class="button" type="button" ${s ? `data-service="${escapeHTML(s.id)}"` : 'data-book'}>Book again <span>↗</span></button></div>`}
      <div class="pg-sub" data-pg-move hidden></div>
      <div class="pg-sub" data-pg-cancel hidden></div>
      <div class="pg-actions" style="margin-top:22px"><button class="text-link" type="button" data-pg-act="another">Look up another booking</button></div>
    </article>`;
    if (moveFocus) focusStep(view);
  }

  view.addEventListener('click', e => {
    const b = e.target.closest('[data-pg-act]');
    if (!b) return;
    const act = b.dataset.pgAct;
    if (act === 'another') return reset();
    if (act === 'move') return openMove();
    if (act === 'cancel') return openCancel();
    if (act === 'close') return render(false);
    if (act === 'confirm-cancel') return confirmCancel();
  });

  function openMove() {
    const a = safe(() => load().appointments.find(x => x.id === current), null);
    if (!a) return render(false);
    const minutes = serviceOf(a)?.minutes || 60, box = $('[data-pg-move]', view);
    $('[data-pg-cancel]', view).hidden = true;
    box.hidden = false;
    box.innerHTML = `<h4>Choose a new time</h4>
      <form class="pg-form" novalidate>
        <div class="pg-grid2">
          <label><span class="pg-lab">New date</span><input type="date" name="date" min="${today()}" required></label>
          <label><span class="pg-lab">New time</span><select name="time" required><option value="">Choose a time</option>${SLOTS.map(t => `<option value="${t}">${niceTime(t)}</option>`).join('')}</select></label>
        </div>
        <p class="pg-hint">Tuesday to Sunday, 9:30am to 8pm. Your service takes about ${minutes} minutes and must finish by 8pm.</p>
        <p class="pg-error" role="alert"></p>
        <div class="pg-actions"><button class="button" type="submit">Request this time <span>↗</span></button><button class="text-link" type="button" data-pg-act="close">Never mind</button></div>
      </form>`;
    const f = $('form', box), date = f.elements.namedItem('date'), time = f.elements.namedItem('time'), err = $('.pg-error', box);
    // Grey out times that are closed, already gone today, or would run past 8pm.
    const fit = () => {
      const day = date.value, monday = /^\d{4}-\d{2}-\d{2}$/.test(day) && new Date(day + 'T12:00:00Z').getUTCDay() === 1;
      time.options[0].textContent = monday ? 'Monday closed · choose another day' : 'Choose a time';
      [...time.options].slice(1).forEach(o => { const m = toMinutes(o.value); o.disabled = monday || m + minutes > 1200 || (day === today() && m <= nowMinutes()); });
      if (time.selectedOptions[0]?.disabled) time.value = '';
    };
    date.addEventListener('change', fit);
    fit();
    f.addEventListener('submit', e => {
      e.preventDefault();
      err.textContent = '';
      const d = safe(() => load(), null), appt = d?.appointments.find(x => x.id === current);
      if (!appt) return render(false);
      const svcMinutes = serviceOf(appt)?.minutes || 60, newDate = date.value, newTime = time.value;
      if (!newDate || !newTime) return showError(err, 'Please choose a new date and time.', newDate ? time : date);
      try { validateTime(newDate, newTime, svcMinutes); } catch (x) { return showError(err, x.message, date); }
      if (newDate === today() && toMinutes(newTime) <= nowMinutes()) return showError(err, 'That time has already passed today. Please choose a later time or another day.', time);
      if (newDate === appt.date && newTime === appt.time) return showError(err, 'That is your current time. Please choose a different date or time.', time);
      // Same rule as data.js addBooking: the artist cannot be in two places at once.
      const start = toMinutes(newTime);
      const clash = d.appointments.some(x => x.id !== appt.id && x.date === newDate && x.staff === appt.staff && x.status !== 'Cancelled'
        && start < toMinutes(x.time) + (serviceOf(x)?.minutes || 60) && start + svcMinutes > toMinutes(x.time));
      if (clash) return showError(err, 'That time overlaps another appointment with your artist. Please choose another time.', time);
      const before = `${appt.date} ${appt.time}`;
      appt.date = newDate; appt.time = newTime; appt.status = 'Requested';
      try { save(d); } catch (x) { return showError(err, x.message); }
      safe(() => log('Website', `Client moved ${appt.id} from ${before} to ${newDate} ${newTime}`));
      flash = `Your new time is requested: ${longDate(newDate)} at ${niceTime(newTime)}. The salon will confirm it with you.`;
      render(false);
      $('.pg-flash', view)?.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'center'});
    });
    date.focus();
  }

  function openCancel() {
    const a = safe(() => load().appointments.find(x => x.id === current), null);
    if (!a) return render(false);
    const box = $('[data-pg-cancel]', view);
    $('[data-pg-move]', view).hidden = true;
    box.hidden = false;
    box.innerHTML = `<h4>Cancel this booking?</h4>
      <p>${escapeHTML(serviceOf(a)?.name || 'Your visit')} on ${escapeHTML(longDate(a.date))} at ${escapeHTML(niceTime(a.time))}. Once cancelled, you would need to book again.</p>
      <p class="pg-error" role="alert"></p>
      <div class="pg-actions"><button class="button" type="button" data-pg-act="confirm-cancel">Yes, cancel it</button><button class="text-link" type="button" data-pg-act="close">Keep my booking</button></div>`;
    focusStep(box);
  }

  function confirmCancel() {
    const d = safe(() => load(), null), a = d?.appointments.find(x => x.id === current), err = $('[data-pg-cancel] .pg-error', view);
    if (!a) return render(false);
    if (FINAL.includes(a.status)) { flash = ''; return render(false); }
    a.status = 'Cancelled';
    try { save(d); } catch (x) { if (err) err.textContent = x.message; return; }
    safe(() => log('Website', `Client cancelled ${a.id} online`));
    flash = 'Your booking is cancelled. We hope to see you another time.';
    render(true);
  }

  // Another tab changed the bookings: redraw from storage.
  addEventListener('storage', () => { if (current) render(false); });
}

/* ---------- Reviews ---------- */
const WORDS = ['', 'Poor', 'Could be better', 'Okay', 'Good', 'Wonderful'];
function initReview() {
  const form = $('#review-form'), done = $('#review-done'), error = $('#review-error'), word = $('#star-word');
  const stars = [...form.querySelectorAll('.pg-star')], sorry = $('#review-sorry'), phoneWrap = $('#review-phone');
  const commentLabel = $('#comment-label'), commentOpt = $('#comment-opt');
  const value = () => Number(new FormData(form).get('stars')) || 0;
  const light = n => stars.forEach((s, i) => s.classList.toggle('lit', i < n));
  const paint = () => {
    const n = value(), low = n > 0 && n <= 3;
    light(n);
    word.textContent = n ? `${n} out of 5 · ${WORDS[n]}` : 'Choose from 1 to 5 stars.';
    sorry.hidden = !low; phoneWrap.hidden = !low;
    commentLabel.textContent = low ? 'What went wrong?' : 'Anything you’d like to tell us?';
    commentOpt.hidden = low;
  };
  // Hovering previews a rating; leaving shows the chosen one again.
  stars.forEach((s, i) => s.addEventListener('pointerenter', () => light(i + 1)));
  $('.pg-star-row', form).addEventListener('pointerleave', () => light(value()));
  form.addEventListener('change', paint);
  paint();

  form.addEventListener('submit', e => {
    e.preventDefault();
    error.textContent = '';
    const data = new FormData(form), n = value();
    if (n < 1 || n > 5) return showError(error, 'Please choose a star rating.', form.querySelector('input[name="stars"]'));
    const name = clean(data.get('name'), 60), text = clean(data.get('comment'), 500), phone = ghanaPhone(data.get('phone'));
    const happy = n >= 4;
    if (!happy && !text) return showError(error, 'Please tell us what went wrong, so the manager can put it right.', form.elements.namedItem('comment'));
    if (!happy && phone && !/^(0\d{9}|\+233\d{9})$/.test(phone)) return showError(error, 'Enter a 10-digit phone number, for example 024 123 4567, or leave it empty.', form.elements.namedItem('phone'));
    const record = {id: freshId('reviews', 'RV'), client: name || 'Website guest', stars: n, text, at: new Date().toISOString(), status: happy ? 'Awaiting Google' : 'Private: follow up'};
    if (!happy && phone) record.phone = phone;
    safe(() => { add('reviews', record); log('Website', `${record.client} left a ${n}-star review on the website`); });
    form.hidden = true; done.hidden = false;
    done.innerHTML = happy
      ? `<div class="pg-success">
          <div class="pg-tick" aria-hidden="true">✓</div>
          <h3>Thank you${name ? ', ' + escapeHTML(name) : ''}!</h3>
          <p>We're so glad you enjoyed your visit. Would you share it on Google? It helps people in Labone and across Accra find us.</p>
          ${text ? `<blockquote class="pg-quote">“${escapeHTML(text)}”</blockquote>` : ''}
          <div class="pg-actions"><a class="button" href="${escapeHTML(SALON.reviewUrl)}" target="_blank" rel="noopener">Post it on Google <span>↗</span></a>${text ? '<button class="button pg-ghost" type="button" data-pg-copy>Copy my words</button>' : ''}</div>
          <p class="pg-hint" role="status" data-pg-copied></p>
          <button class="text-link" type="button" data-pg-again>Leave another review</button>
        </div>`
      : `<div class="pg-success">
          <div class="pg-tick" aria-hidden="true">✓</div>
          <h3>Thank you for telling us.</h3>
          <p>${phone ? `The manager will call you on ${escapeHTML(phone)} to put things right.` : `The manager will read this personally. If you'd like a call back, WhatsApp the salon on ${SALON.phone}.`}</p>
          <p>Your feedback stays private with the salon.</p>
          <button class="text-link" type="button" data-pg-again>Back to the form</button>
        </div>`;
    $('[data-pg-copy]', done)?.addEventListener('click', async () => {
      const note = $('[data-pg-copied]', done);
      try { await navigator.clipboard.writeText(text); note.textContent = 'Copied. Paste it into your Google review.'; }
      catch { note.textContent = 'Copying is not available in this browser. You can select your words above instead.'; }
    });
    $('[data-pg-again]', done).addEventListener('click', () => { form.reset(); paint(); done.hidden = true; done.innerHTML = ''; form.hidden = false; form.querySelector('input[name="stars"]').focus(); });
    focusStep(done);
  });
}

/* ---------- Start the part this page needs ---------- */
const INIT = {'gift-cards': initGiftCards, membership: initMembership, 'my-booking': initMyBooking, review: initReview};
const page = document.querySelector('main[data-page]')?.dataset.page;
try { INIT[page]?.(); } catch (err) { console.error('Zen-Z page script:', err); }
