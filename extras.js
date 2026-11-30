// Zen-Z shared feature data: used by the website (gift cards, deposits, concierge, reviews, membership)
// and by the studio (money, growth and reach screens). Everything is sample data kept in this browser.
// One localStorage key; each feature owns one "slice". Seeds below are the single source of sample records.

export const SALON = {
  name: 'Zen-Z Salon for Him & Her',
  short: 'Zen-Z',
  intl: 'Zen-Z International Salon Accra',
  tagline: 'Where Style Meets Serenity',
  phone: '059 410 6753',
  tel: 'tel:+233594106753',
  wa: '233594106753',
  instagram: 'zen_z_salon_accra',
  instagramUrl: 'https://www.instagram.com/zen_z_salon_accra/',
  followers: 2811,
  posts: 371,
  address: 'North Labone Avenue, Labone, Accra',
  plusCode: 'HR9G+F8 Accra',
  rating: 4.4,
  reviewCount: 39,
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Zen-Z+Salon+for+Him+%26+Her%2C+Accra+Ghana&query_place_id=ChIJlxjbuymb3w8RsewXnDDpN-g',
  reviewUrl: 'https://search.google.com/local/writereview?placeid=ChIJlxjbuymb3w8RsewXnDDpN-g',
  hours: 'Tuesday to Sunday, 9:30am to 8pm. Monday closed.',
  depositRate: 0.2, // 20% deposit secures a booking
};

const KEY = 'zenz-extras-v1';
export const EVENT = 'zenz-extras';

/** WhatsApp link with a pre-written message. Default recipient is the salon. */
export const wa = (text, phone = SALON.wa) => `https://wa.me/${String(phone).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

/** Short readable reference, e.g. GC-K3F9Q2. */
export const uid = prefix => `${prefix}-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;

/** ISO date n days from today (Africa/Accra is GMT all year). */
export const dayFromToday = n => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

function readAll() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function writeAll(all, notify = true) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); if (notify) window.dispatchEvent(new Event(EVENT)); return true; }
  catch { return false; }
}

/** Read a slice; the first read stores its sample seed. Returns a copy the caller may change and pass to setSlice. */
export function slice(name) {
  const all = readAll();
  if (!(name in all)) {
    if (!(name in SEEDS)) throw new Error(`Unknown data slice: ${name}`);
    all[name] = SEEDS[name]();
    writeAll(all, false); // storing the starting sample is not a change, so screens are not redrawn mid-form
  }
  return structuredClone(all[name]);
}
export function setSlice(name, value) { const all = readAll(); all[name] = value; return writeAll(all); }
/** Add a record to the top of a list slice. */
export function add(name, item) { const list = slice(name); list.unshift(item); setSlice(name, list); return item; }
/** Merge a patch into the record with this id. Returns the updated record, or null. */
export function update(name, id, patch) {
  const list = slice(name); const i = list.findIndex(x => x.id === id);
  if (i < 0) return null;
  list[i] = { ...list[i], ...patch }; setSlice(name, list); return list[i];
}
/** Record a line in the studio activity log. */
export function log(who, action) { add('activity', { id: uid('A'), at: new Date().toISOString(), who, action }); }
export function resetExtras() { try { localStorage.removeItem(KEY); window.dispatchEvent(new Event(EVENT)); } catch { /* storage blocked */ } }

const at = (days, hh = 10, mm = 0) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + days); d.setUTCHours(hh, mm, 0, 0); return d.toISOString(); };

const SEEDS = {
  // Online deposits taken when clients book on the website.
  deposits: () => [
    { id: 'DP-4K2A', client: 'Priya Nair', service: 'Balayage', date: dayFromToday(2), amount: 240, method: 'Mobile Money', status: 'Held', paidAt: at(-1, 14, 5) },
    { id: 'DP-4K1Z', client: 'Daniel Owusu', service: 'Bridal Package', date: dayFromToday(9), amount: 700, method: 'Card', status: 'Held', paidAt: at(-2, 11, 40) },
    { id: 'DP-4J9C', client: 'Sneha Patel', service: 'Eyelash Extensions', date: dayFromToday(-1), amount: 90, method: 'Mobile Money', status: 'Used at visit', paidAt: at(-4, 9, 15) },
    { id: 'DP-4J7M', client: 'Michael Tetteh', service: 'Hair Extensions', date: dayFromToday(-3), amount: 160, method: 'Mobile Money', status: 'Refunded', paidAt: at(-6, 18, 2) },
  ],
  // Gift cards sold online or at the desk.
  giftCards: () => [
    { id: 'GC-ZN81QA', amount: 500, balance: 500, buyer: 'Kofi Mensah', to: 'Ama Boateng', message: 'Happy birthday, treat yourself.', soldAt: at(-2, 12), channel: 'Website', status: 'Active' },
    { id: 'GC-ZN77LB', amount: 1000, balance: 350, buyer: 'Rohan Mehta', to: 'Priya Nair', message: 'For our anniversary.', soldAt: at(-12, 16), channel: 'Desk', status: 'Active' },
    { id: 'GC-ZN60TC', amount: 300, balance: 0, buyer: 'Efua Osei', to: 'Naa Adjeley', message: 'Congratulations!', soldAt: at(-30, 10), channel: 'Website', status: 'Used' },
  ],
  // Conversations handled by the website assistant.
  concierge: () => [
    { id: 'CH-01', at: at(0, 8, 12), visitor: 'Website visitor', topic: 'Price question', summary: 'Asked the price of balayage and how long it takes.', outcome: 'Answered' },
    { id: 'CH-02', at: at(-1, 21, 40), visitor: 'Website visitor', topic: 'Booking', summary: 'Booked a men’s haircut for Saturday at 10:30.', outcome: 'Booked' },
    { id: 'CH-03', at: at(-1, 19, 5), visitor: 'Website visitor', topic: 'Bridal', summary: 'Wedding on the 20th: wants a bridal trial. Sent to WhatsApp.', outcome: 'Sent to WhatsApp' },
    { id: 'CH-04', at: at(-2, 13, 30), visitor: 'Website visitor', topic: 'Opening hours', summary: 'Asked if the salon opens on Monday.', outcome: 'Answered' },
  ],
  // Feedback collected by the review booster after each visit.
  reviews: () => [
    { id: 'RV-1', client: 'Priya Nair', stars: 5, text: 'Kajal is a genius with colour. Love my balayage!', at: at(-1, 17), status: 'Sent to Google' },
    { id: 'RV-2', client: 'Kwame Asante', stars: 5, text: 'Quick, clean cut. Great music too.', at: at(-2, 12), status: 'Sent to Google' },
    { id: 'RV-3', client: 'Ama Boateng', stars: 3, text: 'Lovely facial, but I waited 20 minutes past my time.', at: at(-3, 15), status: 'Private: follow up' },
    { id: 'RV-4', client: 'Rohan Mehta', stars: 4, text: 'Good beard trim and friendly staff.', at: at(-5, 11), status: 'Awaiting Google' },
  ],
  // Zen-Z Circle membership.
  members: () => [
    { id: 'MB-101', name: 'Priya Nair', plan: 'Gold', since: dayFromToday(-120), renews: dayFromToday(10), visitsLeft: 2, status: 'Active' },
    { id: 'MB-102', name: 'Kwame Asante', plan: 'Classic', since: dayFromToday(-60), renews: dayFromToday(3), visitsLeft: 1, status: 'Active' },
    { id: 'MB-103', name: 'Sneha Patel', plan: 'Couple', since: dayFromToday(-30), renews: dayFromToday(0), visitsLeft: 0, status: 'Renewal due' },
    { id: 'MB-104', name: 'Daniel Owusu', plan: 'Classic', since: dayFromToday(-200), renews: dayFromToday(-5), visitsLeft: 0, status: 'Lapsed' },
  ],
  // Money going out.
  expenses: () => [
    { id: 'EX-1', date: dayFromToday(-1), item: "L'Oréal colour restock", category: 'Products', amount: 1450, paidBy: 'Mobile Money', receipt: true },
    { id: 'EX-2', date: dayFromToday(-2), item: 'ECG prepaid electricity', category: 'Utilities', amount: 600, paidBy: 'Mobile Money', receipt: true },
    { id: 'EX-3', date: dayFromToday(-4), item: 'Towels laundry', category: 'Services', amount: 180, paidBy: 'Cash', receipt: false },
    { id: 'EX-4', date: dayFromToday(-6), item: 'Instagram boost: bridal season', category: 'Marketing', amount: 350, paidBy: 'Card', receipt: true },
  ],
  // Cash drawer for the current day.
  drawer: () => ({ date: dayFromToday(0), float: 500, cashIn: [{ at: '10:15', note: 'Men’s haircut', amount: 120 }, { at: '11:40', note: 'Manicure', amount: 150 }], cashOut: [{ at: '12:05', note: 'Water and snacks', amount: 60 }], counted: null, closed: false }),
  // Desk sales from the till, including part payments.
  sales: () => [
    { id: 'S-2101', at: at(-1, 15, 20), client: 'Naa Adjeley', items: [{ name: 'Bridal Services', price: 1500 }], total: 1500, paid: 800, method: 'Mobile Money' },
    { id: 'S-2100', at: at(-2, 12, 5), client: 'Yaw Darko', items: [{ name: 'Basic Haircut (Him)', price: 120 }, { name: 'Hair Treatments', price: 350 }], total: 470, paid: 470, method: 'Cash' },
    { id: 'S-2099', at: at(-3, 17, 45), client: 'Akosua Danso', items: [{ name: 'Hair Extensions', price: 800 }], total: 800, paid: 500, method: 'Card' },
  ],
  // Invoices for bridal and corporate work.
  invoices: () => [
    { id: 'INV-031', to: 'Naa Adjeley', for: 'Bridal party: bride and 4 bridesmaids', date: dayFromToday(-3), due: dayFromToday(7), currency: 'GHS', lines: [{ name: 'Bridal Package', qty: 1, price: 3500 }, { name: 'Make-up Services', qty: 4, price: 500 }], status: 'Sent' },
    { id: 'INV-030', to: 'Lincoln Community School PTA', for: 'Kids’ haircut day', date: dayFromToday(-15), due: dayFromToday(-1), currency: 'GHS', lines: [{ name: "Kids' Haircut", qty: 25, price: 100 }], status: 'Paid' },
  ],
  // Client Radar: organisations near Labone worth approaching. Sample pipeline.
  leads: () => [
    { id: 'LD-1', name: 'High Commission of India', type: 'Embassy', area: 'Cantonments', distance: '1.8 km', idea: 'Staff grooming morning, Diwali and wedding packages', stage: 'To contact' },
    { id: 'LD-2', name: 'Labadi Beach Hotel', type: 'Hotel', area: 'La', distance: '2.4 km', idea: 'Guest referrals: blow-dries and spa for hotel guests', stage: 'To contact' },
    { id: 'LD-3', name: 'Lincoln Community School', type: 'School', area: 'Abelemkpe', distance: '6 km', idea: 'Parents’ evening offer and kids’ haircut day', stage: 'Contacted' },
    { id: 'LD-4', name: 'Kempinski Hotel Gold Coast City', type: 'Hotel', area: 'Ridge', distance: '4.5 km', idea: 'Bridal suite styling partner', stage: 'Meeting set' },
    { id: 'LD-5', name: 'Wedding planners of Accra', type: 'Event planners', area: 'Accra', distance: 'Citywide', idea: 'Bridal party bundles with commission', stage: 'To contact' },
    { id: 'LD-6', name: 'Offices on Ring Road East', type: 'Offices', area: 'Osu', distance: '1.2 km', idea: 'Lunch-hour express grooming for teams', stage: 'Won' },
  ],
  // Competitor Watch: sample tracking sheet. Nami Beauty's figures are from its public Fresha listing.
  competitors: () => [
    { id: 'CP-1', name: 'Zen-Z Salon for Him & Her', you: true, area: 'Labone', rating: 4.4, reviews: 39, from: 120, strengths: 'Him, her and kids under one roof' },
    { id: 'CP-2', name: 'Nami Beauty', area: 'Labone', rating: 4.9, reviews: 1000, from: 150, strengths: 'Huge review count, online booking' },
    { id: 'CP-3', name: 'Sample: Osu nail bar', area: 'Osu', rating: 4.6, reviews: 210, from: 100, strengths: 'Nail art on Instagram' },
    { id: 'CP-4', name: 'Sample: Cantonments hair studio', area: 'Cantonments', rating: 4.5, reviews: 160, from: 200, strengths: 'Silk press specialists' },
  ],
  // Messages sent to client groups.
  campaigns: () => [
    { id: 'CM-1', name: 'December glow-up', group: 'All clients who said yes', sent: 186, booked: 14, at: at(-6, 10) },
    { id: 'CM-2', name: 'Missed you: 15% off', group: 'Not seen in 90 days', sent: 42, booked: 6, at: at(-20, 10) },
  ],
  suppliers: () => [
    { id: 'SP-1', name: "L'Oréal Professionnel distributor", phone: '0302000001', items: 'Shampoo, colour, treatments', lead: '2 days' },
    { id: 'SP-2', name: 'Accra beauty wholesale', phone: '0302000002', items: 'Wax beads, threading cotton, towels', lead: 'Same day' },
    { id: 'SP-3', name: 'Lotus Herbals stockist', phone: '0302000003', items: 'Lotus facial kits', lead: '5 days' },
  ],
  activity: () => [
    { id: 'A-3', at: at(0, 9, 31), who: 'Front desk', action: 'Opened the cash drawer with a GH₵ 500 float' },
    { id: 'A-2', at: at(-1, 18, 2), who: 'Owner', action: 'Changed the price of Lash Lift to GH₵ 350' },
    { id: 'A-1', at: at(-1, 15, 21), who: 'Kajal', action: 'Recorded a part payment of GH₵ 800 for Naa Adjeley' },
  ],
  // Service menu changes published from the studio's Services screen.
  menu: () => ({ prices: {}, added: [], publishedAt: null }),
  // Website editor: switches and banner shown on the public site.
  website: () => ({ banner: 'December glow-up: book any colour service and get a free treatment.', showBanner: true, giftCards: true, onlineBooking: true, published: at(-1, 18) }),
};
