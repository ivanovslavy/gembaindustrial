#!/usr/bin/env node
/**
 * Share cards (og:image) for every page of gembaindustrial.com — runs on every build.
 *
 *   npm run build       → `prebuild` runs this first, so vite copies public/og/ into dist/
 *   npm run og-images   → run it alone
 *
 * Only sharp (already a dependency) — no browser, so it runs on the server, inside the
 * build and inside the weekly blog pipeline (auto-blog.sh). Fonts are the site's own
 * (Outfit + IBM Plex Sans, OFL), committed as TTF in scripts/og-fonts/ because the
 * Pango/FreeType inside sharp cannot read WOFF.
 *
 * Writes (public/og/ is generated, not committed):
 *   public/og/<lang>/<page>.png         flat card per page and language (pages from
 *                                       src/seo/pages.json), palette PNG
 *   public/og/<lang>/blog/<slug>.jpg    blog post: the post's own hero photo, darkened,
 *                                       with the exact title + brand, JPEG (mozjpeg)
 *   public/og/<lang>/blog/<slug>.png    blog post without its own hero: flat card
 *
 * Every card is exactly 1200×630 and under 100 KB, or this script exits non-zero.
 * Unchanged cards are skipped (hash of inputs + this file in .cache/og-cards.json); cards whose page no
 * longer exists are deleted. scripts/check-og.cjs (postbuild) verifies the result in dist/.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';

const SELF = new URL(import.meta.url).pathname;
const ROOT = path.join(path.dirname(SELF), '..');
// Any edit to this generator redraws every card.
const GEN_VERSION = crypto.createHash('sha1').update(fs.readFileSync(SELF)).digest('hex');
const PUB = path.join(ROOT, 'public');
const OG = path.join(PUB, 'og');
const FONT_DIR = path.join(ROOT, 'scripts', 'og-fonts');
const CACHE = path.join(ROOT, '.cache', 'og-cards.json');
const LANGS = ['en', 'bg', 'es'];
const W = 1200, H = 630, MAX_BYTES = 100_000;
const HOST = 'gembaindustrial.com';

const pages = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'seo', 'pages.json'), 'utf8'));
const postsPath = path.join(ROOT, 'content', 'blog', 'posts.json');
const posts = fs.existsSync(postsPath) ? JSON.parse(fs.readFileSync(postsPath, 'utf8')) : [];
const logoSvg = fs.readFileSync(path.join(PUB, 'favicon.svg'));

const BRAND = { en: 'GEMBA Industrial Services', bg: 'ГЕМБА Индустриални услуги', es: 'GEMBA Industrial Services' };
const BLOG = { en: 'Blog', bg: 'Блог', es: 'Blog' };
const C = { bg: '#0a0e1a', text: '#e8e9ed', muted: '#9ba1b4', dim: '#7c8396', indigo: '#4F46E5', cyan: '#06B6D4' };
// Outfit is the site's display face but has no Cyrillic; IBM Plex Sans covers it.
// The trailing comma stops Pango from reading "SemiBold" as a weight word.
const DISPLAY = 'Outfit SemiBold,IBM Plex Sans SemiBold,';
const BODY = 'IBM Plex Sans,';

// ---------- text (Pango inside sharp) ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function registerFonts() {
  const files = fs.readdirSync(FONT_DIR).filter((f) => f.endsWith('.ttf'));
  if (!files.length) throw new Error(`no fonts in ${FONT_DIR}`);
  // sharp adds each fontfile to fontconfig once, for the whole process.
  for (const f of files) {
    await sharp({ text: { text: '.', fontfile: path.join(FONT_DIR, f), font: 'sans 8' } }).png().toBuffer();
  }
}

async function textImg(str, { family, size, color, width }) {
  const { data, info } = await sharp({
    text: {
      text: `<span foreground="${color}">${esc(str)}</span>`,
      font: `${family} ${size}`,
      width, dpi: 72, rgba: true, wrap: 'word',
    },
  }).png().toBuffer({ resolveWithObject: true });
  return { buf: data, w: info.width, h: info.height };
}

const lineHeightCache = new Map();
async function lineH(family, size) {
  const k = `${family}|${size}`;
  if (!lineHeightCache.has(k)) lineHeightCache.set(k, (await textImg('Ág', { family, size, color: '#fff', width: 2000 })).h);
  return lineHeightCache.get(k);
}
async function lines(img, family, size) {
  return Math.round(img.h / (await lineH(family, size)));
}

// Largest size at which the text fits in maxLines; null if it never does.
async function fit(str, { family, sizes, color, width, maxLines }) {
  for (const size of sizes) {
    const img = await textImg(str, { family, size, color, width });
    if ((await lines(img, family, size)) <= maxLines) return { ...img, size };
  }
  return null;
}

// A description that fits maxLines: smaller size first, then whole sentences only,
// and only as a last resort a word cut with an ellipsis. Never a cut mid-word.
async function fitDesc(str, opts) {
  const whole = await fit(str, opts);
  if (whole) return whole;
  const sentences = String(str).match(/[^.!?]+[.!?]+(\s|$)/g) || [];
  for (let n = sentences.length - 1; n >= 1; n--) {
    const r = await fit(sentences.slice(0, n).join('').trim(), opts);
    if (r) return r;
  }
  const words = String(str).split(/\s+/);
  const size = opts.sizes[opts.sizes.length - 1];
  for (let n = words.length - 1; n > 3; n--) {
    const img = await textImg(words.slice(0, n).join(' ').replace(/[,;:—-]+$/, '') + '…', { ...opts, size });
    if ((await lines(img, opts.family, size)) <= opts.maxLines) return { ...img, size };
  }
  throw new Error(`description does not fit: ${str}`);
}

// ---------- shared pieces ----------
const bar = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="8"><defs><linearGradient id="g"><stop offset="0" stop-color="${C.indigo}"/><stop offset="1" stop-color="${C.cyan}"/></linearGradient></defs><rect width="${W}" height="8" fill="url(#g)"/></svg>`);
const rule = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="56" height="3"><rect width="56" height="3" fill="${C.cyan}"/></svg>`);
let logoPng;

async function header(lang, color) {
  const brand = await textImg(BRAND[lang], { family: DISPLAY, size: 30, color, width: 900 });
  return [
    { input: logoPng, left: 72, top: 60 },
    { input: brand.buf, left: 72 + 64 + 18, top: 60 + Math.round((64 - brand.h) / 2) },
  ];
}

async function footer(url, color) {
  const t = await textImg(url, { family: BODY, size: 22, color, width: 1000 });
  const y = H - 56 - t.h;
  return { y, layers: [
    { input: rule, left: 72, top: y + Math.round(t.h / 2) - 1 },
    { input: t.buf, left: 72 + 56 + 18, top: y },
  ] };
}

// ---------- the two card kinds ----------
async function flatCard({ lang, title, desc, url }) {
  const head = await header(lang, C.text);
  const foot = await footer(url, C.dim);
  const d = desc ? await fitDesc(desc, { family: BODY, sizes: [28, 26, 24], color: C.muted, width: 1040, maxLines: 3 }) : null;
  const descTop = d ? foot.y - 34 - d.h : foot.y - 34;
  const room = (d ? descTop - 22 : descTop) - 150; // below the header
  let t = null;
  for (const maxLines of [2, 3]) {
    t = await fit(title, { family: DISPLAY, sizes: [68, 60, 54, 48, 44], color: C.text, width: 1040, maxLines });
    if (t && t.h <= room) break;
    t = null;
  }
  if (!t) throw new Error(`title does not fit: ${title}`);
  const titleTop = (d ? descTop - 22 : descTop) - t.h;
  const layers = [{ input: bar, left: 0, top: 0 }, ...head, { input: t.buf, left: 72, top: titleTop }, ...foot.layers];
  if (d) layers.push({ input: d.buf, left: 72, top: descTop });
  const buf = await sharp({ create: { width: W, height: H, channels: 3, background: C.bg } })
    .composite(layers).png({ palette: true, colours: 128, compressionLevel: 9, effort: 10 }).toBuffer();
  return buf;
}

async function photoCard({ lang, title, heroFile, url }) {
  const shade = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070d" stop-opacity=".62"/><stop offset=".45" stop-color="#05070d" stop-opacity=".58"/><stop offset="1" stop-color="#05070d" stop-opacity=".9"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/></svg>`);
  const photo = await sharp(heroFile).resize(W, H, { fit: 'cover', position: 'attention' }).blur(0.6).toBuffer();
  const head = await header(lang, '#ffffff');
  const foot = await footer(url, '#c9ccd6');
  const label = await textImg(BLOG[lang].toUpperCase(), { family: DISPLAY, size: 22, color: C.cyan, width: 400 });
  const room = foot.y - 40 - 170 - label.h - 16;
  let t = null;
  for (const maxLines of [3, 4]) {
    t = await fit(title, { family: DISPLAY, sizes: [62, 56, 50, 46, 42], color: '#ffffff', width: 1050, maxLines });
    if (t && t.h <= room) break;
    t = null;
  }
  if (!t) throw new Error(`title does not fit: ${title}`);
  const titleTop = foot.y - 40 - t.h;
  const base = sharp(photo).composite([
    { input: shade, left: 0, top: 0 },
    { input: bar, left: 0, top: 0 },
    ...head,
    { input: label.buf, left: 72, top: titleTop - 16 - label.h },
    { input: t.buf, left: 72, top: titleTop },
    ...foot.layers,
  ]);
  const flat = await base.toBuffer();
  for (const quality of [78, 72, 66, 60]) {
    const buf = await sharp(flat).jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:2:0' }).toBuffer();
    if (buf.length < MAX_BYTES) return buf;
  }
  throw new Error(`photo card stays over ${MAX_BYTES} bytes: ${url}`);
}

// ---------- jobs ----------
const cardTitle = (t) => String(t).replace(/\s*\|\s*(GEMBA Industrial|ГЕМБА Индустриални)\s*$/, '');
const jobs = [];
for (const [key, cfg] of Object.entries(pages)) {
  const name = key === 'home' ? 'home' : key.replace(/\//g, '-');
  for (const lang of LANGS) {
    jobs.push({
      out: `${lang}/${name}.png`, kind: 'flat',
      args: { lang, title: cardTitle(cfg.title[lang]), desc: cfg.description[lang], url: `${HOST}/${lang}${cfg.pathSuffix}` },
    });
  }
}
// Same title/excerpt fallbacks as prerender.cjs, so the card says what the page says.
// The shared fallback hero is not the post's own photo, so those posts get a flat card.
for (const post of posts) {
  const heroRel = post.hero && !/\/fallbacks\//.test(post.hero) ? post.hero : null;
  const heroFile = heroRel ? path.join(PUB, heroRel) : null;
  const hasHero = heroFile && fs.existsSync(heroFile);
  for (const lang of LANGS) {
    const title = post.title?.[lang] || post.title?.en || post.slug;
    const url = `${HOST}/${lang}/blog`;
    if (hasHero) {
      const st = fs.statSync(heroFile);
      jobs.push({ out: `${lang}/blog/${post.slug}.jpg`, kind: 'photo', stamp: `${st.size}:${st.mtimeMs}`, args: { lang, title, heroFile, url } });
    } else {
      jobs.push({ out: `${lang}/blog/${post.slug}.png`, kind: 'flat', args: { lang, title, desc: post.excerpt?.[lang] || post.excerpt?.en || '', url } });
    }
  }
}

// ---------- run ----------
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
const nextCache = {};
const fontStamp = fs.readdirSync(FONT_DIR).sort().join(',');
let made = 0, kept = 0;
let ready = false;
for (const job of jobs) {
  const file = path.join(OG, job.out);
  // heroFile is an absolute path; hash only what changes the picture
  const key = { ...job.args, heroFile: job.args.heroFile ? path.relative(ROOT, job.args.heroFile) : undefined };
  const hash = crypto.createHash('sha1').update(JSON.stringify([GEN_VERSION, fontStamp, job.kind, key, job.stamp || ''])).digest('hex');
  nextCache[job.out] = hash;
  if (cache[job.out] === hash && fs.existsSync(file)) { kept++; continue; }
  if (!ready) {
    await registerFonts();
    logoPng = await sharp(logoSvg, { density: 72 }).resize(64, 64).png().toBuffer();
    ready = true;
  }
  const buf = job.kind === 'photo' ? await photoCard(job.args) : await flatCard(job.args);
  const m = await sharp(buf).metadata();
  if (m.width !== W || m.height !== H || buf.length >= MAX_BYTES) {
    throw new Error(`${job.out}: ${m.width}×${m.height}, ${buf.length} bytes — must be ${W}×${H} and < ${MAX_BYTES}`);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, file); // rename, so a card left by another user (root build) is replaced
  made++;
}

// Remove cards whose page is gone, so no stale card ships in dist/.
let removed = 0;
const wanted = new Set(jobs.map((j) => j.out));
(function sweep(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { sweep(p); continue; }
    if (!wanted.has(path.relative(OG, p).split(path.sep).join('/'))) { fs.unlinkSync(p); removed++; }
  }
})(OG);

fs.mkdirSync(path.dirname(CACHE), { recursive: true });
fs.writeFileSync(CACHE, JSON.stringify(nextCache, null, 1));
console.log(`og: ${jobs.length} cards (${made} drawn, ${kept} unchanged, ${removed} stale removed) in public/og/`);
