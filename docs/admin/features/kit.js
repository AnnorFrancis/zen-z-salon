// Building blocks for studio feature screens. Every feature screen uses these so it looks and behaves like the
// original studio: the same page head, stat cards, panels, tables, status pills, buttons and editor dialog.
import { services, money, today, load, save, escapeHTML as esc } from '../../data.js';
import { SALON, slice, setSlice, add, update, uid, wa, log, dayFromToday } from '../../extras.js';

export { services, money, today, load, save, esc, SALON, slice, setSlice, add, update, uid, wa, log, dayFromToday };

export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];

/** Page head with the plain one-line "what this screen does" under it. */
export function page({ eyebrow, title, sub = '', intro, actions = '' }) {
  return `<div class="page-head"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="head-actions">${actions}</div></div>`
    + `<p class="fx-intro"><span>✦ What this does</span>${intro}</p>`;
}

/** Stat card, identical markup to the studio's own. */
export const stat = (label, value, foot, icon = '✧') => `<div class="stat"><div class="stat-label">${label}<span class="stat-icon">${icon}</span></div><strong>${value}</strong><small>${foot}</small></div>`;
export const stats = cards => `<div class="stats">${cards.join('')}</div>`;

/** Panel with a heading row; `action` is optional html on the right. */
export function panel(title, body, { sub = '', action = '', cls = '' } = {}) {
  return `<section class="panel ${cls}"><div class="panel-head"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${action}</div><div class="fx-body">${body}</div></section>`;
}

/** Table: `cols` is a list of headings, `rows` a list of arrays of cell html. */
export function table(cols, rows, emptyText = 'Nothing here yet.') {
  if (!rows.length) return empty(emptyText);
  return `<div class="table-scroll"><table><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/** Status pill. Tones: confirmed (green), requested (amber), completed (plum), cancelled (grey/red), in-service. */
export const pill = (text, tone = 'confirmed') => `<span class="status ${tone}">${esc(text)}</span>`;

/** Buttons. Feature buttons use data-fx="name" (never data-action, which the core studio owns). */
export const btn = (label, fx, attrs = '') => `<button class="button" data-fx="${fx}" ${attrs}>${label}</button>`;
export const btn2 = (label, fx, attrs = '') => `<button class="secondary" data-fx="${fx}" ${attrs}>${label}</button>`;
export const waBtn = (text, phone, label = 'WhatsApp ↗') => `<a class="secondary fx-wa" href="${wa(text, phone)}" target="_blank" rel="noopener">${label}</a>`;

export const empty = message => `<div class="empty-state"><span>✧</span>${message}</div>`;

export const dateLabel = d => new Date(d.length === 10 ? d + 'T12:00:00Z' : d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Africa/Accra' });
export const timeLabel = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' });
export const initials = n => String(n).split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
export const avatar = n => `<span class="avatar">${esc(initials(n))}</span>`;

/** Toast message at the bottom of the studio. */
let timer;
export function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('show'), 3500);
}

/** Open the studio editor dialog with a title and body html. Returns the dialog body element. */
export function dialog(title, html) {
  const ed = $('#editor');
  $('#editor-body').innerHTML = `<p class="eyebrow">ZEN-Z STUDIO</p><h2 id="editor-title">${title}</h2>${html}`;
  if (!ed.open) ed.showModal();
  return $('#editor-body');
}
export const closeDialog = () => $('#editor').close();

/** Read a form into a plain object, trimming strings. */
export const formData = form => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));

/** Positive whole cedi amount from user input, or null. */
export function amount(v) { const n = Math.round(Number(String(v).replace(/[^\d.]/g, ''))); return Number.isFinite(n) && n > 0 ? n : null; }

/** All paid money from studio appointments (core data) in the last `days` days. */
export function paidSince(days) {
  const from = dayFromToday(-days);
  return load().appointments.filter(a => a.paid && a.date >= from && a.date <= today()).reduce((n, a) => n + a.price, 0);
}

/** Simple horizontal bar row used by several reports. */
export const bar = (label, value, max, text = value) => `<div class="report-row"><div><span>${label}</span><strong>${text}</strong></div><div class="progress"><i style="width:${Math.max(2, Math.min(100, value / Math.max(1, max) * 100))}%"></i></div></div>`;
