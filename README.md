# Zen-Z Salon for Him & Her · Website & Studio

Presentation build for Zen-Z Salon for Him & Her, Labone, Accra. "Where Style Meets Serenity."

Cloned from the TCS (The Classic Sculpt) concept: the same design, structure, animation and flows, rebranded with
Zen-Z's own details, menu, hours and photographs.

## Live

Website: https://annorfrancis.github.io/zen-z-salon/

Studio: https://annorfrancis.github.io/zen-z-salon/admin/

## Run

Requires Node.js 20+. No runtime dependencies.

```
node build.cjs
node server.cjs
```

Website: http://127.0.0.1:4173/ · Management: http://127.0.0.1:4173/admin/

`node build.cjs --pages` (or `npm run build:pages`) also refreshes `docs/`, the GitHub Pages source.

## Presentation walkthrough

1. Explore the public site, the 8 service categories and the gallery lightbox.
2. Save a demo appointment with fictional details, Tuesday to Sunday between 9:30 am and 8 pm (the whole service must
   finish by 8 pm; Mondays are closed).
3. Open the management demo in the same browser. Find the appointment, confirm it, reschedule it and record a
   simulated payment.
4. Review the receipt, clients, inventory and reports. Export appointments as CSV.
5. Reset demo data to restart the presentation.

## Scope

A fully interactive static prototype, not a production salon system. Data lives in this browser's localStorage
(key `zenz-studio-demo-v1`, separate from the TCS demo on the same origin). No authentication, payment processing,
notifications or real bookings are connected. Never enter real client information. Pages carry `noindex` while this
is a private proposal.

## Zen-Z facts used

- Zen-Z Salon for Him & Her, Labone (Kpeshie), Accra. Plus code HR9G+F8 Accra.
- Phone 059 410 6753 (+233 59 410 6753). WhatsApp link uses the same number; confirm it is on WhatsApp.
- Hours: Tuesday to Sunday 9:30 am to 8 pm; Monday closed.
- 4.4 out of 5 from 39 Google reviews. Review quotes and the stylist name Kajal come from public Google reviews.
- Sources: Google Maps listing and zen-z-salon.grexa.site (read 30 November 2026). Tagline from the shop sign.
- The 45 services are Zen-Z's published service names, plus Hair Botox and clip-ins from her Instagram. Zen-Z publishes no prices, so all prices are **sample
  prices** for the preview, labelled as such on the site. Replace them in `services.json` and `data.js`.
- Instagram: @zen_z_salon_accra (verified). Its bio links to zenzsalon.net, which no longer exists.

The second artist, "Beauty therapist", and every client, sale and stock record are fictional.

## What is in it

**Website** (every page links the concierge and offer banner)
- Concierge chat ("Ask Zen-Z"): answers prices, hours, location, bridal, gift cards and membership; books from the chat.
- Booking with a second guest (Him & Her) and a 20% deposit by Mobile Money or card (sample checkout).
- New pages: `gift-cards.html`, `membership.html` (Zen-Z Circle), `my-booking.html` (reschedule or cancel with the
  booking reference and last 4 phone digits), `review.html` (4–5 stars go to Google, 1–3 come to the salon privately).
- Eight Google landing pages, one per service category (`*-labone-accra.html`), with structured data.

**Studio** (`admin/`, the original workspace + 21 new screens, each opening with a one-line "What this does")
- Your workspace: Checkout now handles booked visits and walk-ins in one place (part payments, gift cards, online deposits taken off, client saved automatically). Services lets the owner change prices or add a service and publish them to the website.
- Run the day: Today's brief, Stylist's day, Client screen.
- Money: Balances, Cash drawer, Expenses, Online deposits, Gift cards, Invoices.
- Clients & growth: Client insights, Smart rebooking, Messages (with an AI draft button), Zen-Z Circle, Review booster,
  Concierge inbox.
- Reach & competition: Client radar, Competitor watch, Google search, Website editor.
- Stock & records: Suppliers, Activity log.
- Every online booking and every checkout adds the client to the client book (matched by phone, then email, then name).
- Deep links work: `admin/#checkout`, `admin/#giftcards`, `admin/#radar`, and so on.

## Files

- `data.js` menu, hours rules and studio sample data. `extras.js` the shared sample data for the new features (one
  localStorage key, one slice per feature); the website and studio both read it, so website actions appear in the studio.
- `site.js`, `luxe.js`, `experience.js` the original site behaviour; `site-extras.js/.css` concierge, banner, booking
  upgrades; `pages.js/.css` the new pages.
- `admin/features/*.js` one file per studio feature, listed in `admin/features/registry.js`; shared pieces in
  `admin/features/kit.js`, styles in `admin/features.css`, reading sizes in `admin/readable.css`.
- `tools/make-pages.cjs` rebuilds the new pages from `about.html` (run it after changing the nav or footer).
  `tools/smoke-features.mjs` renders every studio screen in Node and reports problems.
- `ASSETS.md` lists photo sources.
