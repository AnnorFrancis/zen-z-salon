// Builds the extra public pages (gift cards, Zen-Z Circle, manage my booking, reviews and eight service landing
// pages for local search) from about.html, which is used as a live template. The head, skip link, navigation,
// closing section, footer, booking dialog and every script and style stay exactly as about.html has them; only
// <main> is replaced, the page's title and descriptions change, and pages.css / pages.js are added.
// Safe to run any number of times: output depends only on about.html, services.json and extras.js.
// Usage (from the project folder):  node tools/make-pages.cjs
'use strict';
const fs = require('fs');
const path = require('path');
const {pathToFileURL} = require('url');

const ROOT = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/^\uFEFF/, '');

/* ---------- Small helpers ---------- */
/** Escape text for HTML text and double-quoted attributes. */
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
/** Same format as money() in data.js: "GH₵ 1,200". */
const cedi = n => 'GH₵ ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** Minutes in words for answers: 45 → "45 minutes", 90 → "an hour and a half", 150 → "2 and a half hours". */
function duration(m) {
  const h = Math.floor(m / 60), r = m % 60;
  if (!h) return `${m} minutes`;
  if (!r) return h === 1 ? 'an hour' : `${h} hours`;
  if (r === 30) return h === 1 ? 'an hour and a half' : `${h} and a half hours`;
  return `${h === 1 ? 'an hour' : h + ' hours'} and ${r} minutes`;
}
/** Width and height of a WebP file, read from its header (VP8, VP8L or VP8X). */
function webpSize(file) {
  const b = fs.readFileSync(path.join(ROOT, 'assets', file));
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') throw new Error(`${file} is not a WebP image`);
  const chunk = b.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (chunk === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (chunk === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  throw new Error(`Unknown WebP layout in ${file}`);
}
const asset = name => { const f = `${name}.webp`; if (!fs.existsSync(path.join(ROOT, 'assets', f))) throw new Error(`Missing image assets/${f}`); return f; };
const phoneVariant = name => [`${name}-m.webp`, `${name}-mobile.webp`].find(f => fs.existsSync(path.join(ROOT, 'assets', f)));
/** JSON-LD that is safe inside a <script> element. */
const ldScript = data => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

/* ---------- Template surgery ---------- */
/** Remove an element (and everything inside it) by id, matching nested tags of the same name. */
function removeById(html, id) {
  const open = new RegExp(`<([a-z][a-z0-9-]*)\\b[^>]*\\bid=["']?${id}["']?[^>]*>`, 'i').exec(html);
  if (!open) return html;
  const tag = new RegExp(`<(/?)${open[1]}\\b[^>]*>`, 'gi');
  tag.lastIndex = open.index + open[0].length;
  let depth = 1, m;
  while (depth && (m = tag.exec(html))) depth += m[1] ? -1 : 1;
  if (depth) throw new Error(`Could not find the end of #${id} in about.html`);
  return html.slice(0, open.index) + html.slice(tag.lastIndex);
}
/** Set (or add) a <meta> by name/property. */
function setMeta(html, attr, key, content) {
  const tag = `<meta ${attr}="${key}" content="${esc(content)}">`;
  const re = new RegExp(`<meta\\s+${attr}=["']${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*>`, 'i');
  return re.test(html) ? html.replace(re, () => tag) : html.replace(/<\/title>/i, m => m + tag);
}
/** Insert `tag` straight after the last match of `re` inside <head>. */
function afterLastInHead(html, re, tag) {
  const headEnd = html.search(/<\/head>/i);
  let at = -1, m;
  const g = new RegExp(re.source, 'gi');
  while ((m = g.exec(html)) && m.index < headEnd) at = m.index + m[0].length;
  if (at < 0) at = headEnd;
  return html.slice(0, at) + tag + html.slice(at);
}
const STYLESHEET = /<link\b[^>]*rel=["']?stylesheet["']?[^>]*>/;
const MODULE = /<script\b[^>]*type=["']?module["']?[^>]*><\/script>/;

function buildPage(template, page) {
  let html = removeById(template, 'intro-curtain'); // new pages never play the home-page curtain
  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${esc(page.title)}</title>`);
  html = setMeta(html, 'name', 'description', page.description);
  html = setMeta(html, 'property', 'og:title', page.title);
  html = setMeta(html, 'property', 'og:description', page.description);
  html = setMeta(html, 'property', 'og:image', `assets/${asset(page.header.images[0])}`);
  // Shared extras (another part of the site owns these files): add them only if about.html does not already.
  if (!/\bhref=["']?site-extras\.css\b/i.test(html)) html = afterLastInHead(html, STYLESHEET, '<link rel="stylesheet" href="site-extras.css">');
  if (!/\bhref=["']?pages\.css\b/i.test(html)) html = afterLastInHead(html, STYLESHEET, '<link rel="stylesheet" href="pages.css">');
  if (!/\bsrc=["']?site-extras\.js\b/i.test(html)) html = afterLastInHead(html, MODULE, '<script type="module" src="site-extras.js"></script>');
  if (page.script && !/\bsrc=["']?pages\.js\b/i.test(html)) html = afterLastInHead(html, MODULE, '<script type="module" src="pages.js"></script>');
  if (page.jsonld) html = html.replace(/<\/head>/i, () => page.jsonld.map(ldScript).join('') + '</head>');
  const start = html.search(/<main\b/i), end = html.lastIndexOf('</main>');
  if (start < 0 || end < start) throw new Error('about.html must contain one <main> … </main>');
  return html.slice(0, start) + page.main + html.slice(end + '</main>'.length);
}

/* ---------- Shared building blocks ---------- */
/** Photographic page header, the same markup about.html uses (first slide eager, the rest woken by luxe.js). */
function header({crumb, eyebrow, h1, lead, images, seo}) {
  const slides = images.map((name, i) => {
    const file = asset(name), [w, h] = webpSize(file), phone = phoneVariant(name), first = i === 0;
    const source = phone ? `<source media="(max-width:760px)" ${first ? 'srcset' : 'data-srcset'}="assets/${phone}">` : '';
    return `<picture${first ? ' class="on"' : ''}>${source}<img ${first ? 'src' : 'data-src'}="assets/${file}" alt="" width="${w}" height="${h}"${first ? ' fetchpriority="high"' : ''}></picture>`;
  }).join('');
  return `<section class="page-intro photo${seo ? ' pg-intro-seo' : ''}"><div class="pi-slides" aria-hidden="true">${slides}</div><div class="pi-copy"><p class="crumb"><a href="./">Home</a><span>/</span>${esc(crumb)}</p><p class="eyebrow">${esc(eyebrow)}</p><h1>${h1}</h1><p>${esc(lead)}</p></div></section>`;
}
const faqBlock = (faqs, eyebrow, h2) => `<section class="section pg-sec pg-faq" aria-labelledby="faq-title"><div class="pg-head"><p class="eyebrow">${esc(eyebrow)}</p><h2 id="faq-title">${h2}</h2></div>${faqs.map(([q, a]) => `<details class="pg-card"><summary>${esc(q)}<span aria-hidden="true">+</span></summary><p>${esc(a)}</p></details>`).join('')}</section>`;
const chip = (name, value, text, checked) => `<label class="pg-chip"><input class="pg-vh" type="radio" name="${name}" value="${esc(value)}"${checked ? ' checked' : ''}><span>${esc(text)}</span></label>`;
const field = (label, input, optional) => `<label><span class="pg-lab">${esc(label)}${optional ? ' <small>(optional)</small>' : ''}</span>${input}</label>`;

/* ---------- Page content ---------- */
async function main() {
  const {SALON} = await import(pathToFileURL(path.join(ROOT, 'extras.js')).href);
  const MENU = JSON.parse(read('services.json'));
  const byId = id => { const s = MENU.find(x => x.id === id); if (!s) throw new Error(`services.json has no ${id}`); return s; };
  const P = id => cedi(byId(id).price), D = id => duration(byId(id).minutes);
  const TEL = SALON.tel.replace(/^tel:/, '');
  const WA = `https://wa.me/${SALON.wa}`;

  /* Eight service landing pages, one per menu category. Intro paragraphs are trusted HTML written here. */
  const CATS = [
    {cat: 'Haircuts & Styling', file: 'haircuts-labone-accra.html', short: 'Haircuts & styling', blurb: 'Men’s, women’s and kids’ cuts',
      title: 'Haircuts & Blow-Dries for Men, Women & Kids in Labone, Accra | Zen-Z Salon',
      description: 'Men’s cuts, curly cuts, kids’ haircuts, blow-dries and styling at Zen-Z Salon for Him & Her on North Labone Avenue, Accra. Open Tuesday to Sunday, 9:30am to 8pm.',
      h1: 'Haircuts for him, her and kids <em>in Labone, Accra</em>',
      lead: 'Clean men’s cuts, curly cuts, kids’ trims and glossy blow-dries, all under one roof on North Labone Avenue.',
      images: ['lx-hero-hair', 'zen-lounge'], photo: ['zen-work-2-small', 'Sleek chestnut cut in front of the gold Zen-Z letters'],
      h2: 'A sharp cut, <em>without the rush.</em>',
      intro: ['Zen-Z Salon for Him &amp; Her is a calm, modern salon on North Labone Avenue in Labone, Accra. Whether you need a sharp men’s cut before work, a curly cut that respects your natural pattern or a quick trim for the kids, our team takes the time to get it right.',
        'Prefer a finish to a cut? Book a blow-dry, a blow-out or a L’Oréal shampoo and blast dry, and head back into Accra looking polished. The prices below are guide prices; your stylist confirms the final price before they begin.'],
      faqs: [['Do you cut men’s and children’s hair?', `Yes. Zen-Z is a salon for him and her, and kids are welcome too. A men’s haircut starts from ${P('Z101')} and a kids’ haircut from ${P('Z103')}.`],
        ['How long does a haircut take?', `A men’s or kids’ haircut takes about ${D('Z101')}. A curly haircut takes about ${D('Z102')}, so there is time to shape it properly.`],
        ['Should I book ahead?', `Booking ahead is the best way to get the time you want, especially at weekends. Use any Book button on this page, or call or WhatsApp the salon on ${SALON.phone}.`]]},
    {cat: 'Colour & Treatments', file: 'hair-colour-treatments-labone-accra.html', short: 'Colour & treatments', blurb: 'Balayage, hair Botox and extensions',
      title: 'Balayage & Hair Colour in Labone, Accra | Zen-Z Salon',
      description: 'Balayage, perms, hair Botox, extensions and repairing treatments at Zen-Z Salon for Him & Her on North Labone Avenue, Accra. See guide prices and book online.',
      h1: 'Balayage, colour and hair treatments <em>in Labone, Accra</em>',
      lead: 'Sun-kissed balayage, smoothing hair Botox, perms and extensions, planned around you.',
      images: ['lx-silk', 'lx-hero-hair'], photo: ['zen-work-8-small', 'Blonde balayage curls at Zen-Z'],
      h2: 'Colour that feels <em>like you.</em>',
      intro: ['Colour is personal, so every colour visit at Zen-Z in Labone starts with a conversation. Bring a photo, tell us how you wear your hair day to day, and your stylist will plan a shade that suits you and the Accra sun.',
        'Alongside balayage we offer perms, hair Botox, hair extensions, clip-in fittings and deep repairing treatments for hair that needs some love. Find us on North Labone Avenue, easy to reach from Osu, Cantonments and the Airport area.'],
      faqs: [['How much does balayage cost at Zen-Z?', `Balayage starts from ${P('Z201')} and takes about ${D('Z201')}. The final price depends on the length and thickness of your hair, and your stylist confirms it before starting.`],
        ['What is hair Botox?', `Hair Botox is a deep conditioning treatment that smooths frizz and adds shine. Despite the name, it contains no Botox. It starts from ${P('Z205')} and takes about ${D('Z205')}.`],
        ['Do you fit hair extensions?', `Yes. Full hair extensions start from ${P('Z204')} and a clip-in extension fitting from ${P('Z206')}. Send us your inspiration on WhatsApp and we’ll suggest the best option for you.`]]},
    {cat: 'Brows & Lashes', file: 'brows-lashes-labone-accra.html', short: 'Brows & lashes', blurb: 'Threading, lash lifts and extensions',
      title: 'Eyebrow Threading, Lash Lifts & Extensions in Labone, Accra | Zen-Z Salon',
      description: 'Eyebrow threading, brow lamination, microblading, lash lifts and eyelash extensions at Zen-Z Salon on North Labone Avenue, Accra. See guide prices and book.',
      h1: 'Brows and lashes <em>in Labone, Accra</em>',
      lead: 'Threading, lamination, microblading, lash lifts and extensions to frame your face.',
      images: ['lx-hero-glam', 'lx-hero-salon'], photo: ['lx-lashes', 'Editorial inspiration: lash extensions'],
      h2: 'Frame your face, <em>beautifully.</em>',
      intro: ['Good brows change everything. At Zen-Z in Labone our therapists thread, shape and laminate brows to suit your face, and for a longer-lasting result we offer microblading.',
        `For lashes, choose a lash lift or lash perm for a natural curl, or eyelash extensions for a fuller look. Eyebrow threading takes about ${D('Z301')}, so it fits neatly into a lunch break in Accra.`],
      faqs: [['How long does eyebrow threading take?', `About ${D('Z301')}, and it starts from ${P('Z301')}. Eyebrow shaping takes about ${D('Z302')}.`],
        ['What is the difference between a lash lift and lash extensions?', `A lash lift curls your own lashes so they look longer and more open, and takes about ${D('Z307')}. Eyelash extensions add individual lashes for extra length and fullness, and take about ${D('Z306')}.`],
        ['Is microblading permanent?', `Microblading is semi-permanent, so it fades gradually over time. It starts from ${P('Z305')} and takes about ${D('Z305')}. Your therapist will talk you through aftercare.`]]},
    {cat: 'Threading & Waxing', file: 'threading-waxing-labone-accra.html', short: 'Threading & waxing', blurb: 'Smooth skin for him and her',
      title: 'Threading & Waxing for Men and Women in Labone, Accra | Zen-Z Salon',
      description: 'Face threading, full face, underarm, leg, body and Brazilian waxing for him and her at Zen-Z Salon on North Labone Avenue, Accra. Guide prices and booking.',
      h1: 'Threading and waxing for him and her <em>in Labone, Accra</em>',
      lead: 'Smooth, tidy skin from face to legs, with a gentle, careful touch.',
      images: ['lx-hero-salon', 'zen-lounge'], photo: ['lx-brows', 'Editorial inspiration: brow styling'],
      h2: 'Smooth skin, <em>gently done.</em>',
      intro: ['Zen-Z offers threading and waxing for men and women in Labone, Accra. Face threading is precise and kind to sensitive skin, and our waxing menu covers everything from underarms and half legs to full body and Brazilian.',
        'Most threading and waxing visits take under an hour, so they fit easily into a busy day. You’ll find us on North Labone Avenue, open Tuesday to Sunday.'],
      faqs: [['Do you offer waxing for men?', 'Yes. Zen-Z is a salon for him and her, and every threading and waxing service on the menu is open to men.'],
        ['How much is a Brazilian wax at Zen-Z?', `A Brazilian wax starts from ${P('Z407')} and takes about ${D('Z407')}. Underarm waxing starts from ${P('Z403')}.`],
        ['How should I prepare for waxing?', 'Let the hair grow a few millimetres so the wax can grip it, and skip exfoliating scrubs and tanning on the day of your appointment.']]},
    {cat: 'Facials & Skin', file: 'facials-skin-labone-accra.html', short: 'Facials & skin', blurb: 'Facials, acne care and tan clear',
      title: 'Facials & Skin Care in Labone, Accra | Zen-Z Salon',
      description: 'Skin-care facials, Lotus facials, acne treatment, tan clear and tanning at Zen-Z Salon for Him & Her on North Labone Avenue, Accra. Guide prices and booking.',
      h1: 'Facials and skin care <em>in Labone, Accra</em>',
      lead: 'Calm, glowing skin, with facials chosen for how your skin feels today.',
      images: ['editorial-spa', 'lx-hero-salon'], photo: ['lx-glow', 'Editorial inspiration: skin care'],
      h2: 'Skin that feels <em>looked after.</em>',
      intro: ['Accra’s heat, sun and dust can be tough on skin. Our facials at Zen-Z in Labone cleanse, soothe and hydrate, and your therapist adapts each treatment to how your skin is on the day.',
        'Choose a skin-care facial or a Lotus facial for a deep refresh, an acne treatment for breakouts, or tan clear to even out sun-darkened skin. Every facial is for him and her.'],
      faqs: [['Which facial should I choose?', 'If you’re not sure, start with the skin-care facial: your therapist looks at your skin first and adjusts the treatment. For breakouts, choose the acne treatment.'],
        ['How long does a facial take?', `Our facials take about ${D('Z501')}. Tan clear takes about ${D('Z504')}.`],
        ['Do men get facials at Zen-Z?', 'Absolutely. Zen-Z is a salon for him and her, and every facial on the menu is open to men.']]},
    {cat: 'Nails', file: 'nails-labone-accra.html', short: 'Nails', blurb: 'Manicures, pedicures and acrylics',
      title: 'Manicures, Pedicures & Acrylic Nails in Labone, Accra | Zen-Z Salon',
      description: 'Manicures, pedicures and acrylic nails at Zen-Z Salon for Him & Her on North Labone Avenue, Accra. Open Tuesday to Sunday, 9:30am to 8pm. Guide prices and booking.',
      h1: 'Manicures, pedicures and acrylic nails <em>in Labone, Accra</em>',
      lead: 'Neat hands, soft feet and nails that last.',
      images: ['lx-hero-nails', 'lx-space-wide'], photo: ['lx-acrylic', 'Editorial inspiration: acrylic nails'],
      h2: 'Hands and feet, <em>made lovely.</em>',
      intro: ['Treat your hands and feet at Zen-Z in Labone. Our manicures and pedicures tidy, shape and soothe, and our acrylic sets give you strong, polished nails that last.',
        'Nails pair nicely with other services: book a pedicure alongside a facial or a blow-dry and make an afternoon of it on North Labone Avenue, Accra.'],
      faqs: [['How much are a manicure and a pedicure?', `A manicure starts from ${P('Z601')} and takes about ${D('Z601')}. A pedicure starts from ${P('Z602')} and takes about ${D('Z602')}.`],
        ['How long do acrylic nails take?', `A full acrylic set takes about ${D('Z603')} and starts from ${P('Z603')}.`],
        ['Do you do nails for men?', 'Yes. A tidy manicure or a relaxing pedicure is for everyone, and Zen-Z welcomes him and her.']]},
    {cat: 'Massage & Body', file: 'massage-body-labone-accra.html', short: 'Massage & body', blurb: 'Body massage and body scrubs',
      title: 'Body Massage & Body Scrub in Labone, Accra | Zen-Z Salon',
      description: 'Relaxing body massage and body scrub at Zen-Z Salon for Him & Her on North Labone Avenue, Accra. Guide prices, opening hours and booking.',
      h1: 'Massage and body treatments <em>in Labone, Accra</em>',
      lead: 'An hour to switch off from the city and come back to yourself.',
      images: ['editorial-salon', 'editorial-spa'], photo: ['editorial-spa', 'Editorial inspiration: spa treatment'],
      h2: 'Unwind, <em>right here in Labone.</em>',
      intro: ['Step off the busy Accra roads and into calm. A body massage at Zen-Z in Labone eases tight shoulders and a busy mind, while a body scrub leaves your skin soft and smooth.',
        `Both treatments take about ${D('Z701')}. Book one on its own, pair them together, or add a facial for a longer pamper. Visiting as a couple? Our <a class="pg-inline" href="membership.html">Zen-Z Circle couple plan</a> includes a couples spa discount.`],
      faqs: [['How long is a body massage?', `About ${D('Z701')}, and it starts from ${P('Z701')}.`],
        ['Can we book a massage together as a couple?', `Yes. WhatsApp the salon on ${SALON.phone} with your preferred day and we’ll arrange it. Members of the Zen-Z Circle couple plan also get a couples spa discount.`],
        ['What does a body scrub do?', `A body scrub gently exfoliates dry, dull skin and leaves it soft and ready for moisture. It takes about ${D('Z702')} and starts from ${P('Z702')}.`]]},
    {cat: 'Make-up & Bridal', file: 'makeup-bridal-labone-accra.html', short: 'Make-up & bridal', blurb: 'Events, weddings and bridal parties',
      title: 'Bridal & Event Make-up in Labone, Accra | Zen-Z Salon',
      description: 'Make-up for events, make-up with hair, permanent make-up and full bridal packages at Zen-Z Salon on North Labone Avenue, Accra. Guide prices and booking.',
      h1: 'Make-up and bridal beauty <em>in Labone, Accra</em>',
      lead: 'Glow for the party, the photos and the big day.',
      images: ['lx-hero-glam', 'lx-silk'], photo: ['lx-bridal', 'Editorial inspiration: bridal styling'],
      h2: 'Your best look, <em>for your biggest days.</em>',
      intro: ['From an evening event to your wedding morning, the make-up team at Zen-Z in Labone creates looks that photograph beautifully and last through the dancing.',
        'Our bridal package brings make-up and hair together, and we can look after your bridal party too. Tell us your date early, especially in Accra’s busy wedding season.'],
      faqs: [['How much is bridal make-up?', `Bridal services start from ${P('Z804')} and the full bridal package from ${P('Z805')}. Make-up for an event starts from ${P('Z801')}.`],
        ['Can you do make-up for my bridal party?', 'Yes. Message us on WhatsApp with the number of people and your date, and we’ll put together a plan and a quote.'],
        ['What is permanent make-up?', `Permanent make-up uses pigment to define brows, eyes or lips, so you wake up ready. It starts from ${P('Z803')} and takes about ${D('Z803')}.`]]},
  ];
  const known = new Set(MENU.map(s => s.category));
  for (const c of CATS) if (!known.has(c.cat)) throw new Error(`services.json has no category "${c.cat}"`);

  const business = rows => ({
    '@context': 'https://schema.org', '@type': 'HairSalon', name: SALON.name, telephone: TEL,
    address: {'@type': 'PostalAddress', streetAddress: 'North Labone Avenue', addressLocality: 'Labone, Accra', addressRegion: 'Greater Accra', addressCountry: 'GH'},
    hasMap: SALON.mapsUrl, sameAs: [SALON.instagramUrl],
    openingHoursSpecification: [{'@type': 'OpeningHoursSpecification', dayOfWeek: ['Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '09:30', closes: '20:00'}],
    aggregateRating: {'@type': 'AggregateRating', ratingValue: SALON.rating, reviewCount: SALON.reviewCount, bestRating: 5},
    makesOffer: rows.map(s => ({'@type': 'Offer', itemOffered: {'@type': 'Service', name: s.name}, price: s.price, priceCurrency: 'GHS'})),
  });
  const faqPage = faqs => ({'@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({'@type': 'Question', name: q, acceptedAnswer: {'@type': 'Answer', text: a}}))});

  function landing(c) {
    const rows = MENU.filter(s => s.category === c.cat);
    if (!rows.length) throw new Error(`No services in "${c.cat}"`);
    const [photo, alt] = c.photo, photoFile = asset(photo), [w, h] = webpSize(photoFile), stock = /^(lx|editorial)-/.test(photo);
    const head = {crumb: c.short, eyebrow: `${c.short.toUpperCase()} · LABONE, ACCRA`, h1: c.h1, lead: c.lead, images: c.images, seo: true};
    const main = `<main id="main" class="pg pg-landing" data-page="landing">${header(head)}`
      + `<section class="section pg-sec pg-split"><figure class="pg-split-img"><img src="assets/${photoFile}" alt="${esc(alt)}" loading="lazy" width="${w}" height="${h}">${stock ? '<figcaption class="pg-tag" aria-hidden="true">Editorial inspiration</figcaption>' : ''}</figure>`
      + `<div><p class="eyebrow">ZEN-Z · NORTH LABONE AVENUE</p><h2>${c.h2}</h2>${c.intro.map(p => `<p>${p}</p>`).join('')}<div class="pg-actions"><button class="button" type="button" data-book>Book a visit <span>↗</span></button><a class="text-link" href="${WA}" target="_blank" rel="noopener">WhatsApp the salon <span>↗</span></a></div></div></section>`
      + `<section class="section pg-sec" aria-labelledby="menu-title"><div class="pg-head"><p class="eyebrow">THE MENU</p><h2 id="menu-title">${esc(c.short)}, <em>with guide prices.</em></h2><p>Prices are a guide. Your stylist or therapist confirms the final price before they begin.</p></div>`
      + `<ul class="pg-menu">${rows.map(s => `<li class="pg-card pg-lift pg-row"><div><h3>${esc(s.name)}</h3><p><span>from <b>${cedi(s.price)}</b></span><span>${s.minutes} min</span></p></div><button class="button small" type="button" data-service="${esc(s.id)}" aria-label="Book ${esc(s.name)}">Book <span>↗</span></button></li>`).join('')}</ul></section>`
      + `<section class="section pg-sec" aria-labelledby="why-title"><h2 class="pg-vh" id="why-title">Why choose Zen-Z</h2><ul class="pg-why">`
      + `<li><b>${SALON.rating}★ on Google</b><span>From ${SALON.reviewCount} reviews</span></li>`
      + `<li><b>Him, Her &amp; Kids</b><span>One salon for the whole family</span></li>`
      + `<li><b>North Labone Avenue</b><span>Labone, Accra · ${esc(SALON.plusCode.replace(/ Accra$/, ''))}</span></li>`
      + `<li><b>Tue–Sun, 9:30am–8pm</b><span>Closed on Mondays</span></li></ul></section>`
      + faqBlock(c.faqs, 'GOOD TO KNOW', 'Questions, <em>answered.</em>')
      + `<section class="section pg-sec" aria-labelledby="more-title"><div class="pg-head"><p class="eyebrow">MORE AT ZEN-Z</p><h2 id="more-title">Explore our other <em>services.</em></h2></div><ul class="pg-links">`
      + CATS.filter(o => o !== c).map(o => `<li><a class="pg-card pg-lift" href="${o.file}"><span><b>${esc(o.short)}</b><small>${esc(o.blurb)}</small></span><i aria-hidden="true">↗</i></a></li>`).join('')
      + `</ul></section></main>`;
    return {file: c.file, title: c.title, description: c.description, header: head, main, jsonld: [business(rows), faqPage(c.faqs)]};
  }

  /* Gift cards */
  const giftHead = {crumb: 'Gift cards', eyebrow: 'GIFT CARDS', h1: 'Give the gift of <em>Zen-Z.</em>', lead: 'A fresh cut, a glowing facial or a whole afternoon of calm. Let them choose their moment.', images: ['zen-lounge', 'lx-hero-glam']};
  const gift = {file: 'gift-cards.html', script: true, header: giftHead,
    title: 'Gift Cards · Zen-Z Salon for Him & Her · Labone, Accra',
    description: 'Give the gift of Zen-Z: a salon gift card for hair, facials, nails, massage and more at Zen-Z Salon for Him & Her on North Labone Avenue, Accra.',
    main: `<main id="main" class="pg" data-page="gift-cards">${header(giftHead)}`
      + `<section class="section pg-sec pg-gift-sec" aria-labelledby="gift-title"><div class="pg-head"><p class="eyebrow">MAKE IT PERSONAL</p><h2 id="gift-title">Choose, write, <em>send.</em></h2><p>Pick an amount, add a few warm words and watch the card come to life. They can spend it on any service, for him or for her.</p></div>`
      + `<div class="pg-gift"><div class="pg-card pg-panel"><form id="gift-form" class="pg-form" novalidate>`
      + `<fieldset><legend>Choose an amount</legend><div class="pg-chips">${chip('amount', 300, cedi(300))}${chip('amount', 500, cedi(500), true)}${chip('amount', 1000, cedi(1000))}${chip('amount', 'custom', 'Your own amount')}</div></fieldset>`
      + `<label id="gift-custom-wrap" hidden><span class="pg-lab">Your amount in cedis, from 100 to 5,000</span><input id="gift-custom" name="custom" type="number" inputmode="numeric" min="100" max="5000" step="1" placeholder="750"></label>`
      + `<div class="pg-grid2">${field('Who is it for?', '<input name="to" maxlength="60" autocomplete="off" required placeholder="Their name">')}${field('Your name', '<input name="from" maxlength="60" autocomplete="name" required placeholder="Your name">')}</div>`
      + field('Your message', '<textarea name="message" maxlength="140" rows="3" placeholder="Happy birthday! Treat yourself." aria-describedby="gift-count"></textarea>', true)
      + `<p class="pg-count" id="gift-count">0 / 140</p>`
      + `<fieldset><legend>How should it arrive?</legend><div class="pg-chips">${chip('delivery', 'whatsapp', 'WhatsApp', true)}${chip('delivery', 'print', 'Print at home')}</div></fieldset>`
      + `<p class="pg-error" id="gift-error" role="alert"></p><button class="button wide" type="submit">Buy gift card <span>↗</span></button></form><div id="gift-step" hidden></div></div>`
      + `<figure class="pg-gift-preview"><div class="pg-giftcard" id="gift-card"><div class="gc-top"><span class="gc-mono" aria-hidden="true">Z<span>✦</span></span><span class="gc-amount" id="gc-amount">${cedi(500)}</span></div>`
      + `<p class="gc-brand">${esc(SALON.name)}</p><p class="gc-msg" id="gc-msg">“A little time, just for you.”</p>`
      + `<div class="gc-foot"><p><small>To</small><b id="gc-to">Someone special</b></p><p><small>From</small><b id="gc-from">You</b></p><p class="gc-code"><small>Code</small><b id="gc-code">GC-······</b></p></div></div>`
      + `<figcaption>Live preview. It changes as you type.</figcaption></figure></div></section>`
      + `<section class="section pg-sec" aria-labelledby="gift-how"><div class="pg-head"><p class="eyebrow">HOW IT WORKS</p><h2 id="gift-how">A present that <em>fits everyone.</em></h2></div><ol class="pg-steps">`
      + `<li class="pg-card pg-lift pg-step"><small>01</small><h3>Choose an amount</h3><p>Pick one of our favourites or set your own, from ${cedi(100)} to ${cedi(5000)}.</p></li>`
      + `<li class="pg-card pg-lift pg-step"><small>02</small><h3>Add your words</h3><p>A short message makes it feel like it came from you, not a shop.</p></li>`
      + `<li class="pg-card pg-lift pg-step"><small>03</small><h3>They book</h3><p>They share their gift code when they book, and spend it on any service on the menu.</p></li>`
      + `</ol></section></main>`};

  /* Zen-Z Circle */
  const plan = (key, name, price, intro, perks, featured) => `<article class="pg-card pg-lift pg-plan${featured ? ' featured' : ''}">${featured ? '<p class="pg-badge">Our pick</p>' : ''}<p class="pg-plan-name">${esc(name)}</p><p class="pg-price"><b>${cedi(price)}</b><span>a month</span></p><p>${esc(intro)}</p><ul class="pg-ticks">${perks.map(p => `<li>${esc(p)}</li>`).join('')}</ul><button class="button wide" type="button" data-plan="${key}">Join ${esc(key)} <span>↗</span></button></article>`;
  const circleFaqs = [
    ['How do my included services work?', 'Book as usual and tell us you are a Circle member. Classic includes one blow-dry or men’s cut each month, Gold includes two services a month, and the Couple plan includes one service each for the two of you.'],
    ['Who can join the Couple plan?', 'Any two people who would like to visit together: partners, friends, or a parent and grown-up child. Each of you enjoys one service a month, and you both get a discount on couples spa treatments.'],
    ['When does my plan renew?', `Your plan renews every 30 days from the day you join. To change or stop it, speak to the front desk or WhatsApp the salon on ${SALON.phone}.`],
  ];
  const circleHead = {crumb: 'Zen-Z Circle', eyebrow: 'MEMBERSHIP', h1: 'Zen-Z <em>Circle.</em>', lead: 'A monthly ritual for people who like to look and feel their best. Choose a plan and we’ll keep your glow going.', images: ['lx-hero-salon', 'zen-lounge']};
  const circle = {file: 'membership.html', script: true, header: circleHead,
    title: 'Zen-Z Circle Membership · Zen-Z Salon for Him & Her · Labone, Accra',
    description: 'Join the Zen-Z Circle: monthly salon membership with included services and member savings at Zen-Z Salon for Him & Her, Labone, Accra.',
    main: `<main id="main" class="pg" data-page="membership">${header(circleHead)}`
      + `<section class="section pg-sec" aria-labelledby="plans-title"><div class="pg-head center"><p class="eyebrow">MEMBERSHIP PLANS</p><h2 id="plans-title">Three ways to <em>belong.</em></h2><p>Each plan renews every 30 days. Pick the one that fits your routine.</p></div><div class="pg-plans">`
      + plan('Classic', 'Classic', 350, 'Your monthly refresh, with savings on everything else.', ['One blow-dry or men’s cut each month', '10% off other services'])
      + plan('Gold', 'Gold', 900, 'For regulars who like to stay polished.', ['Two services a month', 'Priority booking', '15% off products'], true)
      + plan('Couple', 'Couple · Him & Her', 1200, 'Share the ritual with your partner.', ['One service each per month', 'Couples spa discount'])
      + `</div></section>`
      + `<section class="section pg-sec" id="join" aria-labelledby="join-title"><div class="pg-join"><div class="pg-head"><p class="eyebrow">JOIN THE CIRCLE</p><h2 id="join-title">Your seat is <em>waiting.</em></h2><p>Choose your plan, add your details and finish with a quick sample payment.</p></div>`
      + `<div class="pg-card pg-panel"><form id="join-form" class="pg-form" novalidate><fieldset><legend>Your plan</legend><div class="pg-chips">${chip('plan', 'Classic', 'Classic')}${chip('plan', 'Gold', 'Gold', true)}${chip('plan', 'Couple', 'Couple · Him & Her')}</div></fieldset>`
      + `<p class="pg-plan-sum" id="join-sum" aria-live="polite"></p>`
      + `<div class="pg-grid2">${field('Your name', '<input name="name" maxlength="60" autocomplete="name" required>')}${field('Phone number', '<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="13" placeholder="024 123 4567" required>')}</div>`
      + `<p class="pg-error" id="join-error" role="alert"></p><button class="button wide" type="submit">Continue to payment <span>↗</span></button></form><div id="join-step" hidden></div></div></div></section>`
      + faqBlock(circleFaqs, 'GOOD TO KNOW', 'Circle <em>questions.</em>')
      + `</main>`};

  /* Manage my booking */
  const bookingHead = {crumb: 'Manage my booking', eyebrow: 'YOUR APPOINTMENT', h1: 'Manage my <em>booking.</em>', lead: 'Find your visit, move it to a time that suits you better, or let us know you can’t make it.', images: ['zen-exterior', 'lx-space-wide']};
  const myBooking = {file: 'my-booking.html', script: true, header: bookingHead,
    title: 'Manage My Booking · Zen-Z Salon for Him & Her · Labone, Accra',
    description: 'Find your Zen-Z booking to reschedule or cancel it online. Zen-Z Salon for Him & Her, North Labone Avenue, Labone, Accra.',
    main: `<main id="main" class="pg" data-page="my-booking">${header(bookingHead)}`
      + `<section class="section pg-sec pg-narrow" aria-labelledby="find-title"><div class="pg-card pg-panel" id="find-panel"><div class="pg-head"><p class="eyebrow">FIND YOUR VISIT</p><h2 id="find-title">Look up your <em>booking.</em></h2><p>Your reference is in your booking confirmation. It starts with ZZ.</p></div>`
      + `<form id="find-form" class="pg-form" novalidate><div class="pg-grid2">${field('Booking reference', '<input name="ref" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="ZZ-1234567" required>')}${field('Last 4 digits of your phone', '<input name="last4" type="text" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" placeholder="0000" required>')}</div>`
      + `<p class="pg-hint">Trying the sample? Use reference ZZ-1003 and 0000.</p><p class="pg-error" id="find-error" role="alert"></p><button class="button wide" type="submit">Find my booking <span>↗</span></button></form></div>`
      + `<div id="booking-view"></div><p class="pg-help">Need a hand? Call <a href="${SALON.tel}">${SALON.phone}</a> or <a href="${WA}" target="_blank" rel="noopener">WhatsApp the salon</a>.</p></section></main>`};

  /* Reviews */
  const WORDS = ['Poor', 'Could be better', 'Okay', 'Good', 'Wonderful'];
  const reviewHead = {crumb: 'Review your visit', eyebrow: 'YOUR FEEDBACK', h1: 'How was your <em>visit?</em>', lead: 'Two minutes of your time helps us look after every guest a little better.', images: ['lx-space-wide', 'zen-lounge']};
  const review = {file: 'review.html', script: true, header: reviewHead,
    title: 'Review Your Visit · Zen-Z Salon for Him & Her · Labone, Accra',
    description: 'Tell us how your visit to Zen-Z Salon for Him & Her in Labone, Accra went. Your feedback helps us look after every guest.',
    main: `<main id="main" class="pg" data-page="review">${header(reviewHead)}`
      + `<section class="section pg-sec pg-narrow" aria-labelledby="review-title"><div class="pg-card pg-panel"><div class="pg-head"><p class="eyebrow">RATE YOUR VISIT</p><h2 id="review-title">Tell us <em>honestly.</em></h2><p>Every review is read by the salon manager.</p></div>`
      + `<form id="review-form" class="pg-form" novalidate><fieldset><legend>Your rating</legend><div class="pg-star-row">`
      + WORDS.map((w, i) => `<label class="pg-star"><input class="pg-vh" type="radio" name="stars" value="${i + 1}" required><span aria-hidden="true">★</span><span class="pg-vh">${i + 1} ${i ? 'stars' : 'star'}, ${w.toLowerCase()}</span></label>`).join('')
      + `</div><p class="pg-star-word" id="star-word">Choose from 1 to 5 stars.</p></fieldset>`
      + `<div class="pg-sorry" id="review-sorry" hidden><h3>We’re sorry.</h3><p>Tell us what went wrong and the manager will call you.</p></div>`
      + field('Your name', '<input name="name" maxlength="60" autocomplete="name">', true)
      + `<label><span class="pg-lab"><span id="comment-label">Anything you’d like to tell us?</span> <small id="comment-opt">(optional)</small></span><textarea name="comment" maxlength="500" rows="4"></textarea></label>`
      + `<label id="review-phone" hidden><span class="pg-lab">Phone for a call back <small>(optional)</small></span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="024 123 4567"></label>`
      + `<p class="pg-error" id="review-error" role="alert"></p><button class="button wide" type="submit">Send my review <span>↗</span></button></form><div id="review-done" hidden></div></div></section></main>`};

  /* ---------- Build and write ---------- */
  const template = read('about.html');
  const pages = [gift, circle, myBooking, review, ...CATS.map(landing)];
  let changed = 0;
  for (const page of pages) {
    const html = buildPage(template, page);
    const target = path.join(ROOT, page.file);
    const before = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
    if (before === html) { console.log(`unchanged  ${page.file}`); continue; }
    fs.writeFileSync(target, html, 'utf8');
    changed++;
    console.log(`${before === null ? 'created' : 'updated'}    ${page.file}  (${(Buffer.byteLength(html) / 1024).toFixed(1)} kB)`);
  }
  console.log(`\n${pages.length} pages checked, ${changed} written. Template: about.html`);
}

main().catch(err => { console.error(err.message || err); process.exit(1); });
