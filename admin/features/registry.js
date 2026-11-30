// Every studio feature screen, in sidebar order. Each file default-exports
// { id, label, icon, group, render(coreData) -> html, bind(root, rerender) }.
import brief from './brief.js';
import checkout from './checkout.js';
import services from './services.js';
import myday from './myday.js';
import clientscreen from './clientscreen.js';
import balances from './balances.js';
import drawer from './drawer.js';
import expenses from './expenses.js';
import deposits from './deposits.js';
import giftcards from './giftcards.js';
import invoices from './invoices.js';
import insights from './insights.js';
import rebook from './rebook.js';
import messages from './messages.js';
import circle from './circle.js';
import reviews from './reviews.js';
import concierge from './concierge.js';
import radar from './radar.js';
import competitors from './competitors.js';
import seo from './seo.js';
import website from './website.js';
import suppliers from './suppliers.js';
import activity from './activity.js';

export const GROUPS = ['Run the day', 'Money', 'Clients & growth', 'Reach & competition', 'Stock & records'];

// checkout and services replace the original screens of the same name (group 'Your workspace', so no extra sidebar link).
const FEATURES = [checkout, services, brief, myday, clientscreen, balances, drawer, expenses, deposits, giftcards, invoices,
  insights, rebook, messages, circle, reviews, concierge, radar, competitors, seo, website, suppliers, activity];

export default FEATURES;
