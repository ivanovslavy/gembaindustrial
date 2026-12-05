#!/usr/bin/env node
/**
 * Build gate for share cards — last step of `postbuild`. Exits 1 (and the build with it)
 * if any prerendered page in dist/:
 *   - has no og:image, or one that is not its own card under /og/ with a ?v= cache-buster
 *   - shares its card with another page
 *   - points at a file missing from dist/, not exactly 1200×630, or 100 KB or more
 *   - declares og:image:width/height/type that do not match the file
 *   - has twitter:card other than summary_large_image or twitter:image ≠ og:image
 * Pages are found by walking dist/, so a new page or post is checked without any list
 * to keep up to date. (2026-12-05)
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const DIST = path.join(__dirname, '..', 'dist');
const BASE = 'https://gembaindustrial.com';
const MAX_BYTES = 100000;

function htmlFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) htmlFiles(p, out);
    else if (e.name === 'index.html') out.push(p);
  }
  return out;
}
const meta = (html, attr, name) => {
  const m = html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`));
  return m ? m[1] : null;
};

(async () => {
  const errors = [];
  const owners = new Map();
  const cache = new Map();
  let pages = 0;
  for (const file of htmlFiles(DIST)) {
    const html = fs.readFileSync(file, 'utf8');
    const page = '/' + path.relative(DIST, path.dirname(file)).split(path.sep).join('/');
    if (page === '/' && html.includes("window.location.replace('/en')")) continue; // root redirect shim
    pages++;
    const err = (msg) => errors.push(`${page}: ${msg}`);
    const img = meta(html, 'property', 'og:image');
    if (!img) { err('no og:image'); continue; }
    const m = img.match(/^https:\/\/gembaindustrial\.com(\/og\/[^?#]+)\?v=\d+$/);
    if (!m) { err(`og:image is not an own card /og/…?v=N: ${img}`); continue; }
    if (owners.has(img)) err(`og:image shared with ${owners.get(img)}: ${img}`);
    else owners.set(img, page);
    const f = path.join(DIST, m[1]);
    if (!fs.existsSync(f)) { err(`card missing in dist: ${m[1]}`); continue; }
    if (!cache.has(f)) cache.set(f, { size: fs.statSync(f).size, ...(await sharp(f).metadata()) });
    const c = cache.get(f);
    if (c.width !== 1200 || c.height !== 630) err(`${m[1]} is ${c.width}×${c.height}, not 1200×630`);
    if (c.size >= MAX_BYTES) err(`${m[1]} is ${c.size} bytes (limit ${MAX_BYTES})`);
    const type = c.format === 'jpeg' ? 'image/jpeg' : `image/${c.format}`;
    if (meta(html, 'property', 'og:image:type') !== type) err(`og:image:type ≠ ${type}`);
    if (meta(html, 'property', 'og:image:width') !== String(c.width)) err('og:image:width does not match the file');
    if (meta(html, 'property', 'og:image:height') !== String(c.height)) err('og:image:height does not match the file');
    if (!meta(html, 'property', 'og:image:alt')) err('no og:image:alt');
    if (meta(html, 'name', 'twitter:card') !== 'summary_large_image') err('twitter:card is not summary_large_image');
    if (meta(html, 'name', 'twitter:image') !== img) err('twitter:image ≠ og:image');
  }
  if (!pages) errors.push('no prerendered pages found in dist/');
  if (errors.length) {
    console.error('\n' + '#'.repeat(72));
    console.error(`# OG CHECK FAILED — ${errors.length} problem(s) in ${pages} pages. The build is NOT good.`);
    console.error('#'.repeat(72));
    for (const e of errors) console.error('  ✗ ' + e);
    console.error('Cards are drawn by scripts/generate-og-images.mjs (prebuild). See CLAUDE.md / README.\n');
    process.exit(1);
  }
  console.log(`og check: ${pages} pages, ${owners.size} own cards, all 1200×630 and < ${MAX_BYTES} bytes ✓ (${BASE})`);
})().catch((e) => {
  console.error('OG CHECK CRASHED:', e);
  process.exit(1);
});
