// Zen-Z website extras, shared by every public page: the Zen-Z Concierge chat and the offer banner
// set in the studio's website editor. Works with or without the booking dialog on the page.
import {services,money,escapeHTML} from './data.js';
import {SALON,slice,add,update,uid,wa,EVENT} from './extras.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const byId = id => services.find(s => s.id === id);
const bookingDialog = () => document.getElementById('booking-dialog') || document.getElementById('booking') || document.querySelector('dialog #booking-form')?.closest('dialog');
const IG = SALON.instagramUrl;
const ext = 'target="_blank" rel="noopener"';

/* ---------- Booking bridge ---------- */
let bookingIntent = false;
// site.js opens the booking dialog for any click on [data-service] or [data-book]; borrow that with a hidden button.
function openBooking(serviceId, together = false) {
  const dialog = bookingDialog();
  if (!dialog) { location.href = 'services.html'; return; }
  const b = document.createElement('button');
  b.type = 'button'; b.hidden = true;
  if (serviceId) b.dataset.service = serviceId; else b.setAttribute('data-book', '');
  document.body.append(b); b.click(); b.remove();
  if (!dialog.open) return;
  bookingIntent = true;
  const duo = document.getElementById('booking-duo');
  if (together && duo && !duo.checked) { duo.checked = true; duo.dispatchEvent(new Event('change', {bubbles: true})); }
}

/* ---------- Conversation log (one record per visit session) ---------- */
const RANK = {Answered: 1, 'Sent to WhatsApp': 2, Booked: 3};
const CONVO_KEY = 'zenz-concierge-convo';
let convo = null;
try { convo = JSON.parse(sessionStorage.getItem(CONVO_KEY)); } catch { convo = null; }
function record(topic, summary, outcome) {
  try {
    if (convo && convo.id && RANK[outcome] <= RANK[convo.outcome]) return;
    const patch = {topic, summary: summary.slice(0, 200), outcome};
    if (!convo || !convo.id || !update('concierge', convo.id, patch)) {
      convo = {id: uid('CH')};
      add('concierge', {id: convo.id, at: new Date().toISOString(), visitor: 'Website visitor', ...patch});
    }
    convo.outcome = outcome;
    sessionStorage.setItem(CONVO_KEY, JSON.stringify(convo));
  } catch { /* storage blocked: the chat still works */ }
}
let lastQuestion = '';
let lastTopic = 'Question';
const quote = q => `“${q.length > 120 ? q.slice(0, 117) + '…' : q}”`;

/* ---------- The "brain": simple rules over the salon facts and the services list ---------- */
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, '').replace(/[^a-z0-9& ]+/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set(['hair', 'full', 'half', 'services', 'body', 'basic', 'with', 'products', 'care', 'fitting', 'skin', 'package']);
const SYN = [
  [/\b(hair ?cuts?|cuts?|trims?|barber|fade|clippers?)\b/, ['Z101', 'Z102', 'Z103']],
  [/\b(men|mens|man|male|him|his|gents?|gentlemen|guys?|beard|husband|boyfriend)\b/, ['Z101']],
  [/\b(kids?|child|children|boys?|girls?|son|daughter|toddler)\b/, ['Z103']],
  [/\b(curly|curls?|afro|natural hair)\b/, ['Z102']],
  [/\b(blow ?dry|blow ?out|blowdry|blowout)\b/, ['Z104', 'Z105']],
  [/\b(wash|shampoo|condition\w*)\b/, ['Z107', 'Z106']],
  [/\b(iron\w*|straighten\w*|crimp\w*|silk press)\b/, ['Z108']],
  [/\b(styl\w*|updo|bun|occasion hair)\b/, ['Z109', 'Z802']],
  [/\b(balayage|colou?rs?|dye|highlights?|blonde|ombre|tint)\b/, ['Z201']],
  [/\b(treatments?|repair|damaged|keratin|dry hair)\b/, ['Z202', 'Z205']],
  [/\bbotox\b/, ['Z205']],
  [/\bperms?\b/, ['Z203']],
  [/\b(extensions?|weaves?|wigs?|clip ?ins?)\b/, ['Z204', 'Z206']],
  [/\b(brows?|eyebrows?)\b/, ['Z301', 'Z302', 'Z304', 'Z305']],
  [/\bmicroblad\w*/, ['Z305']],
  [/\blaminat\w*/, ['Z304']],
  [/\b(lash|lashes|eyelash\w*)\b/, ['Z306', 'Z307', 'Z308']],
  [/\bthread\w*/, ['Z301', 'Z401']],
  [/\b(wax|waxing)\b/, ['Z403', 'Z405', 'Z407', 'Z406']],
  [/\bbrazilian\b/, ['Z407']],
  [/\b(underarms?|armpits?)\b/, ['Z403']],
  [/\blegs?\b/, ['Z405']],
  [/\b(arms?|hands?)\b/, ['Z404']],
  [/\b(facials?|face|glow)\b/, ['Z501', 'Z502']],
  [/\b(acne|spots?|pimples?|breakouts?)\b/, ['Z503']],
  [/\b(tan|tanning|tanned)\b/, ['Z504', 'Z505']],
  [/\b(manicure|mani)\b/, ['Z601']],
  [/\b(pedicure|pedi|feet|foot)\b/, ['Z602']],
  [/\b(nails?|gel|acrylics?)\b/, ['Z601', 'Z602', 'Z603']],
  [/\b(massage|relax\w*|back pain)\b/, ['Z701']],
  [/\b(scrub|exfoliat\w*)\b/, ['Z702']],
  [/\b(make ?up|makeup|glam)\b/, ['Z801', 'Z802']],
  [/\bpermanent\b/, ['Z803']],
];
function matchServices(q) {
  const score = new Map(), bump = (id, n) => score.set(id, (score.get(id) || 0) + n);
  for (const s of services) {
    const name = norm(s.name);
    if (name.length > 3 && q.includes(name)) bump(s.id, 10);
    for (const w of name.split(' ')) if (/^[a-z]{4,}$/.test(w) && !STOP.has(w) && new RegExp(`\\b${w}`).test(q)) bump(s.id, 2);
  }
  for (const [re, ids] of SYN) if (re.test(q)) ids.forEach(id => bump(id, 3));
  return [...score].map(([id, n]) => ({s: byId(id), n})).filter(x => x.s).sort((a, b) => b.n - a.n || a.s.price - b.s.price).map(x => x.s);
}
const MENU = [['Haircuts & Styling', 'Cuts & styling'], ['Colour & Treatments', 'Colour & treatments'], ['Brows & Lashes', 'Brows & lashes'], ['Threading & Waxing', 'Threading & waxing'], ['Facials & Skin', 'Facials & skin'], ['Nails', 'Nails'], ['Massage & Body', 'Massage & body'], ['Make-up & Bridal', 'Make-up & bridal']];
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const cap = s => s[0].toUpperCase() + s.slice(1);

// Small HTML builders. Every dynamic value goes through escapeHTML.
const p = text => `<p>${text}</p>`;
const guide = s => s.price ? `Guide price ${money(s.price)}` : 'Price on consultation';
function card(s) {
  const action = bookingDialog()
    ? `<button type="button" class="zc-book" data-zc-book="${escapeHTML(s.id)}" aria-label="Book ${escapeHTML(s.name)}">Book this</button>`
    : `<a class="zc-book" href="services.html" aria-label="See ${escapeHTML(s.name)} on the menu">Book this</a>`;
  return `<div class="zc-card"><div><strong>${escapeHTML(s.name)}</strong><span>${guide(s)} · ${s.minutes} min</span></div>${action}</div>`;
}
const cards = list => `<div class="zc-cards">${list.map(card).join('')}</div>`;
const link = (href, label, external) => `<a class="zc-link" href="${escapeHTML(href)}"${external ? ' ' + ext : ''}>${label} ↗</a>`;
const waButton = text => `<a class="zc-link zc-wa" href="${escapeHTML(wa(text))}" ${ext} data-zc-wa>Message us on WhatsApp ↗</a>`;
const bookButton = (label = 'Open the booking form', together = false) => bookingDialog()
  ? `<button type="button" class="zc-link" data-zc-book=""${together ? ' data-zc-together' : ''}>${label}</button>`
  : link('services.html', 'See the services', false);
const actions = (...items) => `<div class="zc-actions">${items.join('')}</div>`;

function hoursReply(q) {
  const now = new Date(), d = now.getUTCDay(), h = now.getUTCHours() + now.getUTCMinutes() / 60;
  let today;
  if (d === 1) today = 'Today is Monday, so the salon is closed. We open again tomorrow, Tuesday, at 9:30am.';
  else if (h < 9.5) today = 'We open today at 9:30am and close at 8pm.';
  else if (h < 20) today = 'We are open now, until 8pm today.';
  else today = d === 0 ? 'We have closed for today. Monday is our day off, so we open again on Tuesday at 9:30am.' : 'We have closed for today. We open again tomorrow at 9:30am.';
  const asked = DAYS.filter(day => q.includes(day));
  const named = asked.map(day => day === 'monday' ? 'We are closed on Mondays.' : `Yes, we are open on ${cap(day)} from 9:30am to 8pm.`).join(' ');
  return p(escapeHTML(named || today)) + p('Our hours: Tuesday to Sunday, 9:30am to 8pm. Monday closed. All times are Accra time (GMT).');
}

function categoryReply() {
  const rows = MENU.map(([cat, label], n) => {
    const list = services.filter(s => s.description === cat && s.price);
    if (!list.length) return '';
    const from = Math.min(...list.map(s => s.price));
    return `<a class="zc-cat" href="services.html#cat-${n}"><span>${escapeHTML(label)}</span><span>from ${money(from)}</span></a>`;
  }).join('');
  return p(`Here are our guide prices by menu. Tell me a service, like “balayage” or “pedicure”, for its exact guide price.`) + `<div class="zc-cats">${rows}</div>` + p('Guide prices. Your stylist confirms the final price.');
}

/** Returns {topic, html, log} for a visitor's message. log=false for small talk. */
function think(raw) {
  const q = norm(raw), has = re => re.test(q);
  if (!q) return null;
  const found = matchServices(q), short = q.split(' ').length <= 4 && !found.length;
  if (short && has(/^(hi|hello|hey|hiya|good (morning|afternoon|evening)|greetings|yo)\b/))
    return {topic: 'Greeting', log: false, html: p('Hello, and welcome to Zen-Z. What can I help you with today? You can ask about prices, opening hours, bridal or booking a visit.')};
  if (short && has(/^(thank|thanks|cheers|great|perfect|ok|okay|lovely|brilliant)\b/))
    return {topic: 'Thanks', log: false, html: p('You are very welcome. Is there anything else I can help with?')};
  if (has(/\b(my booking|my appointment|my visit|reference)\b/) || (has(/\b(cancel\w*|reschedul\w*|move|change|manage|amend)\b/) && has(/\b(book\w*|appointment|visit|reservation)\b/)))
    return {topic: 'Manage booking', html: p('You can view, move or cancel your visit on our Manage my booking page. Keep your booking reference handy; it starts with ZZ-.') + actions(link('my-booking.html', 'Manage my booking'))};
  if (has(/\b(gift|gifts|voucher|vouchers|present)\b/))
    return {topic: 'Gift cards', html: p('A Zen-Z gift card is a lovely present. Choose an amount, add a personal message and we will send it on its way.') + actions(link('gift-cards.html', 'Buy a gift card'))};
  if (has(/\b(member|members|membership|circle|subscri\w*|loyalty|vip)\b/))
    return {topic: 'Membership', html: p('Zen-Z Circle is our membership for regular visitors, with visits included and member perks.') + actions(link('membership.html', 'See the Zen-Z Circle plans'))};
  if (has(/\b(review|reviews|feedback|complain\w*|rate you)\b/))
    return {topic: 'Review', html: p(`We would love to hear how your visit went. Zen-Z is rated ${SALON.rating} out of 5 from ${SALON.reviewCount} Google reviews.`) + actions(link('review.html', 'Leave a review'))};
  if (has(/\b(bride|brides|bridal|wedding|weddings|engagement|bridesmaids?|marry|married)\b/))
    return {topic: 'Bridal', html: p('Congratulations! For brides we offer the Bridal Package and Bridal Services. The team will plan your trial, your party and the day itself with you, so WhatsApp is the best next step.') + cards([byId('Z805'), byId('Z804')].filter(Boolean)) + actions(waButton('Hello Zen-Z, I would like to plan my bridal hair and make-up.')), wa: true};
  const dayWord = has(/\b(today|tomorrow|tonight|weekend|sunday|monday|tuesday|wednesday|thursday|friday|saturday|holidays?)\b/);
  if ((has(/\b(open|opening|opened|close|closing|closed|hours?)\b/) || (dayWord && !has(/\b(book\w*|appointment|reserve)\b/))) && !has(/\b(how much|price|cost)\b/))
    return {topic: 'Opening hours', html: hoursReply(q) + (found.length ? cards(found.slice(0, 3)) : '')};
  if (has(/\b(where|address|located|location|find you|find us|directions?|maps?|parking|park|get there|landmark|labone|plus code)\b/))
    return {topic: 'Location', html: p(`You will find us on ${escapeHTML(SALON.address)} (plus code ${escapeHTML(SALON.plusCode)}).`) + actions(link(SALON.mapsUrl, 'Open Google Maps', true), link(SALON.tel, `Call ${escapeHTML(SALON.phone)}`, false))};
  if (has(/\b(phone|call|number|whatsapp|contact|instagram|insta|email|reach you)\b/))
    return {topic: 'Contact', html: p(`Call or WhatsApp us on ${escapeHTML(SALON.phone)}, or follow @${escapeHTML(SALON.instagram)} on Instagram for our latest work.`) + actions(waButton('Hello Zen-Z, I have a question.'), link(IG, 'Instagram', true)), wa: true};
  if (has(/\b(deposit|deposits|pay|paying|payment|payments|momo|mobile money|card|cash)\b/))
    return {topic: 'Payments', html: p(`When you book online you can secure your visit with a ${Math.round((SALON.depositRate || 0.2) * 100)}% deposit by Mobile Money (MTN, Telecel or AT) or by card, or simply pay at the salon.`) + actions(bookButton('Book a visit'))};
  if (has(/\b(him (&|and) her|couples?|together|partner|both of us|two of us|bring (someone|a friend|my)|friend)\b/))
    return {topic: 'Him & Her', html: p('Zen-Z is a salon for him and her, and kids are welcome too. Coming as a pair? Tick “Bring someone? (Him &amp; Her)” in the booking form and you will both be booked for the same time.') + cards([byId('Z101'), byId('Z601')].filter(Boolean)) + actions(bookButton('Book together', true))};
  const priceAsk = has(/\b(price|prices|pricing|cost|costs|how much|charge|fees?|rates?|menu|list|cheap\w*|expensive|afford\w*)\b/);
  if (found.length)
    return {topic: priceAsk ? 'Price question' : 'Service question', html: p(found.length > 1 ? 'Here is what I found on the menu:' : priceAsk ? 'Here is the guide price:' : 'Yes, we do that:') + cards(found.slice(0, 4)) + p('Guide prices. Your stylist confirms the final price.')};
  if (priceAsk) return {topic: 'Price question', html: categoryReply()};
  if (has(/\b(book|booking|appointment|reserve|reservation|slot|slots|available|availability)\b/))
    return {topic: 'Booking', html: p('Lovely. Choose your service, date and time in the booking form. We are open Tuesday to Sunday, 9:30am to 8pm.') + actions(bookButton())};
  return {topic: 'Other', handoff: true, html: p('I am not sure about that one, so I will pass it to the team. Tap below to send your question on WhatsApp and they will reply there.') + actions(waButton(`Hello Zen-Z, I have a question: ${raw}`)), wa: true};
}

/* ---------- Chat UI ---------- */
const CHIPS = [['Prices', 'Prices'], ['Book a visit', 'I would like to book a visit'], ['Opening hours', 'What are your opening hours?'], ['Find us', 'Where are you?'], ['Bridal', 'Bridal'], ['Gift cards', 'Gift cards'], ['Him & Her', 'Him & Her']];
const launch = document.createElement('button');
launch.type = 'button'; launch.className = 'zc-launch';
launch.setAttribute('aria-expanded', 'false'); launch.setAttribute('aria-controls', 'zc-panel');
launch.setAttribute('aria-label', 'Ask Zen-Z, the salon concierge');
launch.innerHTML = '<span class="zc-spark" aria-hidden="true">✦</span><span class="zc-label" aria-hidden="true">Ask Zen-Z</span>';
const panel = document.createElement('section');
panel.className = 'zc-panel'; panel.id = 'zc-panel'; panel.hidden = true; panel.tabIndex = -1;
panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'false'); panel.setAttribute('aria-labelledby', 'zc-title');
panel.innerHTML = `<header class="zc-head"><span class="zc-avatar" aria-hidden="true">✦</span><div><h2 id="zc-title">Zen-Z Concierge</h2><p>AI assistant · sample</p></div><button type="button" class="zc-close" aria-label="Close the concierge">×</button></header>
<div class="zc-log" role="log" aria-live="polite" aria-relevant="additions"></div>
<div class="zc-chips" role="group" aria-label="Quick questions">${CHIPS.map(([label, ask]) => `<button type="button" data-zc-ask="${escapeHTML(ask)}">${escapeHTML(label)}</button>`).join('')}</div>
<form class="zc-form" autocomplete="off"><label class="zc-hide" for="zc-input">Your question</label><input id="zc-input" name="q" maxlength="300" placeholder="Ask about prices, hours, bridal…" enterkeyhint="send"><button type="submit" aria-label="Send">↗</button></form>`;
document.body.append(panel, launch);
const log = panel.querySelector('.zc-log'), input = panel.querySelector('#zc-input');

function bubble(who, html) {
  const el = document.createElement('div');
  el.className = `zc-msg ${who}`;
  if (who === 'me') el.textContent = html; else el.innerHTML = html;
  log.append(el);
  log.scrollTop = log.scrollHeight;
  return el;
}
let queue = Promise.resolve();
const wait = ms => new Promise(r => setTimeout(r, ms));
function botSay(html) {
  queue = queue.then(async () => {
    const dots = bubble('bot zc-typing', '<span></span><span></span><span></span>');
    dots.setAttribute('aria-hidden', 'true');
    await wait(600);
    dots.remove();
    bubble('bot', html);
  });
  return queue;
}
function ask(text) {
  const raw = String(text).replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!raw) return;
  bubble('me', raw);
  const answer = think(raw);
  if (!answer) return;
  if (answer.log !== false) { lastQuestion = raw; lastTopic = answer.topic; }
  botSay(answer.html).then(() => { if (answer.log !== false && !answer.handoff) record(answer.topic, `Asked ${quote(raw)}.`, 'Answered'); });
}
let greeted = false;
function greet() {
  greeted = true;
  bubble('bot', p('Welcome to Zen-Z Salon for Him &amp; Her. I can share guide prices, opening hours and directions, or help you book. What would you like to know?'));
}

function openChat() {
  panel.hidden = false;
  launch.setAttribute('aria-expanded', 'true');
  document.documentElement.classList.add('zc-open');
  requestAnimationFrame(() => panel.classList.add('open'));
  if (!greeted) greet();
  (coarse ? panel : input).focus({preventScroll: true});
}
function closeChat(returnFocus = true) {
  panel.classList.remove('open');
  launch.setAttribute('aria-expanded', 'false');
  document.documentElement.classList.remove('zc-open');
  setTimeout(() => { if (!panel.classList.contains('open')) panel.hidden = true; }, reduce ? 0 : 350);
  if (returnFocus) launch.focus({preventScroll: true});
}
launch.addEventListener('click', () => (panel.classList.contains('open') ? closeChat() : openChat()));
panel.querySelector('.zc-close').addEventListener('click', () => closeChat());
panel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closeChat(); } });
panel.querySelector('.zc-form').addEventListener('submit', e => { e.preventDefault(); const v = input.value; input.value = ''; ask(v); });
panel.addEventListener('click', e => {
  const chip = e.target.closest('[data-zc-ask]');
  if (chip) { ask(chip.dataset.zcAsk); return; }
  const book = e.target.closest('button[data-zc-book]');
  if (book) { openBooking(book.dataset.zcBook || null, book.hasAttribute('data-zc-together')); return; }
  if (e.target.closest('[data-zc-wa]')) record(lastTopic === 'Other' ? 'Question for the team' : lastTopic, `Asked ${quote(lastQuestion || 'a question')}. Sent to WhatsApp.`, 'Sent to WhatsApp');
});

// When a booking started from the chat is saved, note it in the conversation and the studio inbox.
document.addEventListener('zenz:booked', e => {
  if (!bookingIntent) return;
  bookingIntent = false;
  const list = e.detail?.bookings || [];
  if (!list.length) return;
  const what = list.map(b => b.service).join(' and ');
  record('Booking', `Booked ${what} for ${list[0].date} at ${list[0].time}.`, 'Booked');
  if (panel.classList.contains('open') || greeted) bubble('bot', p(`All set: ${escapeHTML(list.map(b => b.id).join(' and '))}, ${escapeHTML(what)} on ${escapeHTML(list[0].date)} at ${escapeHTML(list[0].time)}. We look forward to seeing you.`));
});
bookingDialog()?.addEventListener('close', () => { setTimeout(() => { bookingIntent = false; }, 0); });

/* ---------- Offer banner from the website editor ---------- */
const BANNER_KEY = 'zenz-banner-dismissed';
let banner = null, bannerShown = '';
function renderBanner() {
  let site = null;
  try { site = slice('website'); } catch { site = null; }
  const text = String(site?.banner || '').trim();
  let dismissed = false;
  try { dismissed = sessionStorage.getItem(BANNER_KEY) === text; } catch { /* storage blocked */ }
  const show = Boolean(site?.showBanner && text && !dismissed);
  if (!show) { banner?.remove(); banner = null; bannerShown = ''; return; }
  if (banner && bannerShown === text) return;
  if (!banner) { banner = document.createElement('aside'); banner.className = 'zc-banner'; banner.setAttribute('aria-label', 'Salon offer'); document.body.append(banner); }
  bannerShown = text;
  const body = bookingDialog()
    ? `<button type="button" class="zc-banner-text" data-zc-offer>${escapeHTML(text)}</button>`
    : `<a class="zc-banner-text" href="services.html">${escapeHTML(text)}</a>`;
  banner.innerHTML = `<span class="zc-banner-star" aria-hidden="true">✦</span>${body}<button type="button" class="zc-banner-x" aria-label="Dismiss this offer">×</button>`;
}
document.addEventListener('click', e => {
  if (!banner || !banner.contains(e.target)) return;
  if (e.target.closest('.zc-banner-x')) {
    try { sessionStorage.setItem(BANNER_KEY, bannerShown); } catch { /* storage blocked */ }
    banner.remove(); banner = null; bannerShown = '';
    launch.focus({preventScroll: true});
  } else if (e.target.closest('[data-zc-offer]')) openBooking(null);
});
renderBanner();
// Keep the home hero's caption, slide dots and scroll link clear: while they are on screen the launcher
// is compact and the offer banner waits until the visitor scrolls on.
const heroBar = document.querySelector('.lux-hero .slide-bottom');
if (heroBar && 'IntersectionObserver' in window)
  new IntersectionObserver(([e]) => document.documentElement.classList.toggle('zc-hero', e.isIntersecting)).observe(heroBar);
// Same tab (extras.js event) and other tabs, such as the studio's website editor (storage event).
window.addEventListener(EVENT, renderBanner);
window.addEventListener('storage', e => { if (!e.key || e.key === 'zenz-extras-v1') renderBanner(); });

// ---------- Prices follow the studio's published menu (Services screen → Publish) ----------
// The home page's signature cards and category cards are written into the HTML; refresh them from the live menu.
(function syncMenuOnPage() {
  const CATEGORIES = ['Haircuts & Styling', 'Colour & Treatments', 'Brows & Lashes', 'Threading & Waxing', 'Facials & Skin', 'Nails', 'Massage & Body', 'Make-up & Bridal'];
  document.querySelectorAll('.sig-card [data-service]').forEach(button => {
    const s = services.find(x => x.id === button.dataset.service), price = button.closest('.sig-foot')?.querySelector('strong');
    if (s && price) price.innerHTML = `<small>from</small>${money(s.price)}`;
  });
  document.querySelectorAll('a[href^="services.html#cat-"]').forEach(link => {
    const list = services.filter(s => s.description === CATEGORIES[Number(link.getAttribute('href').split('#cat-')[1])]);
    const count = link.querySelector('.cat-count');
    if (count && list.length) count.textContent = `${list.length} services · from ${money(Math.min(...list.map(s => s.price)))}`;
  });
  // "All 45 services" style totals.
  const walker = document.createTreeWalker(document.querySelector('main') || document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (/\b(All )?\d+ services (across|↗)|^All \d+ services/.test(node.textContent.trim())) node.textContent = node.textContent.replace(/\d+(?= services)/, String(services.length));
  }
})();
