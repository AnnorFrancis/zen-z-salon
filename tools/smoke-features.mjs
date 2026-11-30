// Render every studio feature screen outside the browser and report problems.
// usage (from the project root): node tools/smoke-features.mjs [featureId ...]
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const store = {};
globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
globalThis.window = { addEventListener() {}, dispatchEvent() {}, matchMedia: () => ({ matches: false }) };
globalThis.Event = class { constructor(type) { this.type = type; } };
globalThis.document = { querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };

const root = process.cwd();
const imp = p => import(pathToFileURL(path.join(root, p)).href);
const { load } = await imp('data.js');
const { default: FEATURES } = await imp('admin/features/registry.js');
const only = process.argv.slice(2);
let failed = 0;
for (const f of FEATURES) {
  if (only.length && !only.includes(f.id)) continue;
  const problems = [];
  for (const key of ['id', 'label', 'icon', 'group']) if (!f[key]) problems.push(`missing ${key}`);
  let html = '';
  try { html = f.render(load()); } catch (e) { problems.push('render threw: ' + e.message); }
  if (typeof html !== 'string' || html.length < 300) problems.push('render returned too little html');
  if (!html.includes('fx-intro')) problems.push('no one-line intro (use page({... intro }))');
  for (const bad of ['undefined', 'NaN', '[object Object]', 'null</']) if (html.includes(bad)) problems.push(`html contains "${bad}"`);
  if (/data-action=/.test(html)) problems.push('uses data-action (reserved for the core studio); use data-fx');
  if (f.bind && typeof f.bind !== 'function') problems.push('bind is not a function');
  if (problems.length) failed++;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${f.id.padEnd(13)} ${html.length} chars${problems.length ? '  -> ' + problems.join('; ') : ''}`);
}
process.exitCode = failed ? 1 : 0;
