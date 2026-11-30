// Build the static website and studio into dist/ (and docs/ for GitHub Pages with --pages).
// Copies every public page, style, script and asset; tooling files stay out. Output folders are rebuilt from clean.
const fs = require('fs'), path = require('path');
const TOOLING = new Set(['build.cjs', 'server.cjs', 'package.json', 'package-lock.json']);
const PUBLIC = /\.(html|css|js|json|webp|woff2|svg|txt|xml)$/;

function copyDir(from, to) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name), dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dest);
    else if (PUBLIC.test(entry.name)) fs.copyFileSync(src, dest);
  }
}

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist', { recursive: true });
for (const f of fs.readdirSync('.').filter(f => fs.statSync(f).isFile() && PUBLIC.test(f) && !TOOLING.has(f) && !f.endsWith('.md'))) fs.copyFileSync(f, 'dist/' + f);
for (const dir of ['admin', 'assets', 'services']) copyDir(dir, 'dist/' + dir);
fs.writeFileSync('dist/.nojekyll', '');
fs.writeFileSync('dist/robots.txt', 'User-agent: *\nDisallow: /\n');
console.log('Built static website and management demo in dist/');

if (process.argv.includes('--pages')) {
  fs.rmSync('docs', { recursive: true, force: true });
  fs.cpSync('dist', 'docs', { recursive: true });
  console.log('Updated docs/ for GitHub Pages.');
}
