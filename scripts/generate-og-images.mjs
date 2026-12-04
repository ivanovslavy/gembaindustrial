#!/usr/bin/env node
/**
 * Share images + icons for gembaindustrial.com (2026-12-05).
 *
 *   npm run og-images        (needs the devDependencies: playwright, @fontsource/*)
 *
 * Writes, all committed to the repo and copied to dist/ by `vite build`:
 *   public/og/<lang>/<page>.png   1200×630 share card per page and language
 *   public/apple-touch-icon.png   180×180
 *   public/logo-512.png           512×512 (JSON-LD logo)
 *
 * Text comes from src/seo/pages.json — the same titles/descriptions the prerender puts in
 * <head> — so re-run this after changing a title or description there. Blog posts use their
 * own hero image as the share image, so they need no card. Runs on a workstation, not on
 * the server (the server has no browser).
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const PUB = path.join(ROOT, 'public');
const LANGS = ['en', 'bg', 'es'];
const pages = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'seo', 'pages.json'), 'utf8'));
const logoSvg = fs.readFileSync(path.join(PUB, 'favicon.svg'), 'utf8');

// Fonts inlined as data: URLs (setContent pages may not load file:// fonts).
// Outfit is the site's display face but has no Cyrillic; IBM Plex Sans covers Cyrillic.
const font = (pkg, file) =>
  'data:font/woff2;base64,' +
  fs.readFileSync(path.join(ROOT, 'node_modules', '@fontsource', pkg, 'files', file)).toString('base64');
const FONTS = `
@font-face{font-family:Disp;font-weight:600;src:url(${font('outfit', 'outfit-latin-600-normal.woff2')}) format('woff2')}
@font-face{font-family:Disp;font-weight:600;src:url(${font('ibm-plex-sans', 'ibm-plex-sans-cyrillic-600-normal.woff2')}) format('woff2');unicode-range:U+0400-04FF}
@font-face{font-family:Body;font-weight:400;src:url(${font('ibm-plex-sans', 'ibm-plex-sans-latin-400-normal.woff2')}) format('woff2')}
@font-face{font-family:Body;font-weight:400;src:url(${font('ibm-plex-sans', 'ibm-plex-sans-cyrillic-400-normal.woff2')}) format('woff2');unicode-range:U+0400-04FF}
@font-face{font-family:Body;font-weight:600;src:url(${font('ibm-plex-sans', 'ibm-plex-sans-latin-600-normal.woff2')}) format('woff2')}
@font-face{font-family:Body;font-weight:600;src:url(${font('ibm-plex-sans', 'ibm-plex-sans-cyrillic-600-normal.woff2')}) format('woff2');unicode-range:U+0400-04FF}`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const BRAND = { en: 'GEMBA Industrial Services', bg: 'ГЕМБА Индустриални услуги', es: 'GEMBA Industrial Services' };
// "Services — Reactor … | GEMBA Industrial" → "Services — Reactor …" (the brand is in the header)
const cardTitle = (t) => t.replace(/\s*\|\s*(GEMBA Industrial|ГЕМБА Индустриални)\s*$/, '');

const card = ({ title, desc, url, brand }) => `<!doctype html><html><head><meta charset="utf-8"><style>
${FONTS}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:#0a0e1a;font-family:Body,sans-serif;color:#e8e9ed;overflow:hidden;position:relative}
.bar{position:absolute;left:0;top:0;right:0;height:8px;background:linear-gradient(90deg,#4F46E5,#06B6D4)}
.glow{position:absolute;right:-180px;bottom:-220px;width:640px;height:640px;border-radius:50%;background:radial-gradient(circle,rgba(79,70,229,.28),transparent 65%)}
.c{position:absolute;inset:0;padding:64px 72px 56px;display:flex;flex-direction:column}
.top{display:flex;align-items:center;gap:18px}
.top svg{width:64px;height:64px}
.top b{font-family:Disp;font-weight:600;font-size:30px;letter-spacing:.01em}
h1{font-family:Disp;font-weight:600;line-height:1.1;margin-top:auto;max-width:1040px}
p{font-size:28px;line-height:1.4;color:#9ba1b4;margin-top:22px;max-width:1020px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.foot{display:flex;align-items:center;margin-top:34px;font-size:22px;color:#5e6472}
.foot i{display:block;width:56px;height:3px;background:linear-gradient(90deg,#4F46E5,#06B6D4);margin-right:18px}
</style></head><body><div class="bar"></div><div class="glow"></div><div class="c">
<div class="top">${logoSvg.replace(/width="512" height="512"/, '')}<b>${esc(brand)}</b></div>
<h1 style="font-size:${title.length > 70 ? 50 : title.length > 45 ? 58 : 68}px">${esc(title)}</h1>
<p>${esc(desc)}</p>
<div class="foot"><i></i>${esc(url)}</div>
</div></body></html>`;

const icon = (size) => `<!doctype html><html><head><style>*{margin:0}body{width:${size}px;height:${size}px;background:#fff;display:flex;align-items:center;justify-content:center}svg{width:${Math.round(size * 0.86)}px;height:${Math.round(size * 0.86)}px}</style></head><body>${logoSvg.replace(/width="512" height="512"/, '')}</body></html>`;

const browser = await chromium.launch();
let n = 0;
{
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  const tab = await ctx.newPage();
  for (const [key, cfg] of Object.entries(pages)) {
    for (const lang of LANGS) {
      const name = key === 'home' ? 'home' : key.replace(/\//g, '-');
      const url = `gembaindustrial.com/${lang}${cfg.pathSuffix}`;
      await tab.setContent(card({ title: cardTitle(cfg.title[lang]), desc: cfg.description[lang], url, brand: BRAND[lang] }), { waitUntil: 'load' });
      await tab.evaluate(() => document.fonts.ready);
      const out = path.join(PUB, 'og', lang, `${name}.png`);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      await tab.screenshot({ path: out, type: 'png' });
      n++;
    }
  }
  await ctx.close();
}
for (const [size, file] of [[180, 'apple-touch-icon.png'], [512, 'logo-512.png']]) {
  const ctx = await browser.newContext({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  const tab = await ctx.newPage();
  await tab.setContent(icon(size), { waitUntil: 'load' });
  await tab.screenshot({ path: path.join(PUB, file), type: 'png' });
  await ctx.close();
}
await browser.close();
console.log(`og: ${n} share cards in public/og/, apple-touch-icon.png, logo-512.png`);
