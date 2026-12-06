#!/usr/bin/env node
// E2E check of the service sub-pages and guides (2026-12-06) on the live site (or BASE=...).
// Part of `npm run test:e2e`. For every page in PAGES, in en/bg/es:
//   200 · one H1 · title and description from src/seo/pages.json (EN title has the keyword) ·
//   self canonical · hreflang en/bg/es/x-default · all JSON-LD parses · Service with provider
//   GEMBA Industrial (never GEMBA IT) · BreadcrumbList ending at the page · Article on guides ·
//   FAQPage · links to /availability and /contact · no link to the software sites ·
//   share card loads · in sitemap.xml with lastmod.
// Plus: /<lang>/services links to every page, /en title starts with "GEMBA Industrial",
// llms.txt and llms-full.txt list every page. Exit 1 on any failure. Node >= 18, no deps.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const BASE = (process.env.BASE || 'https://gembaindustrial.com').replace(/\/$/, '');
const LANGS = ['en', 'bg', 'es'];
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pages = JSON.parse(readFileSync(path.join(root, 'src/seo/pages.json'), 'utf8'));

const PAGES = [
  { key: 'services/reactor-crews/catalyst-changeout', kw: /catalyst changeout crew/i },
  { key: 'services/reactor-crews/inert-entry', kw: /inert entry technicians/i },
  { key: 'guides/licensor-inspection-vs-owner-oversight', kw: /owner's representative/i, guide: true },
  { key: 'guides/posting-crews-a1', kw: /turnaround crew supply/i, guide: true },
];
// Industry and software are kept apart: no link from gembaindustrial to the software sites.
const SOFTWARE = /https?:\/\/(?:www\.)?(gembait|gembapay|gembakitchen|gembasites|gembaticket|gembapass|gembachain|gembatools|permitiv)\.(com|io)/i;

let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log(`  ✗ ${msg}`); } };
const UA = { 'user-agent': 'gembaindustrial-e2e/1.0' };
const unesc = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<');

async function get(url) {
  const r = await fetch(url, { headers: UA, redirect: 'follow' });
  const type = r.headers.get('content-type') || '';
  return { status: r.status, text: r.ok && /text|xml|json/.test(type) ? await r.text() : '' };
}
async function loads(url) {
  const r = await fetch(new URL(url, BASE), { headers: UA });
  const t = r.headers.get('content-type') || '';
  await r.arrayBuffer();
  return r.status === 200 && t.startsWith('image/');
}
const attr = (html, re) => (html.match(re) || [])[1];

const sitemap = (await get(`${BASE}/sitemap.xml`)).text;
ok(sitemap.includes('<urlset'), 'sitemap.xml readable');
const llms = (await get(`${BASE}/llms.txt`)).text;
const llmsFull = (await get(`${BASE}/llms-full.txt`)).text;

const home = (await get(`${BASE}/en`)).text;
ok(/<title>GEMBA Industrial\b/.test(home), '/en <title> starts with "GEMBA Industrial"');

for (const lang of LANGS) {
  const svc = (await get(`${BASE}/${lang}/services`)).text;
  for (const p of PAGES) ok(svc.includes(`href="/${lang}/${p.key}"`), `/${lang}/services links to /${lang}/${p.key}`);
}

for (const p of PAGES) {
  const cfg = pages[p.key];
  ok(!!cfg, `${p.key} is in src/seo/pages.json`);
  if (!cfg) continue;
  ok(p.kw.test(cfg.title.en), `EN title of ${p.key} has the keyword`);
  ok(llms.includes(`${BASE}/en/${p.key}`), `llms.txt lists /en/${p.key}`);
  ok(llmsFull.includes(`URL: ${BASE}/en/${p.key}`), `llms-full.txt has the text of /en/${p.key}`);
  for (const lang of LANGS) {
    const url = `${BASE}/${lang}${cfg.pathSuffix}`;
    console.log(`· /${lang}${cfg.pathSuffix}`);
    const r = await get(url);
    ok(r.status === 200, `${url} → ${r.status}`);
    if (r.status !== 200) continue;
    const h = r.text;
    ok((h.match(/<h1[\s>]/g) || []).length === 1 && /<h1[^>]*>[^<]{10,}/.test(h), 'exactly one H1 with text');
    ok(unesc(attr(h, /<title>([^<]*)<\/title>/)) === cfg.title[lang], 'title = pages.json');
    ok(unesc(attr(h, /<meta name="description" content="([^"]*)"/)) === cfg.description[lang], 'description = pages.json');
    ok(attr(h, /<link rel="canonical" href="([^"]+)"/) === url, 'canonical is self');
    for (const hl of [...LANGS, 'x-default']) ok(new RegExp(`hreflang="${hl}" href="${BASE}/${hl === 'x-default' ? 'en' : hl}${cfg.pathSuffix}"`).test(h), `hreflang ${hl}`);
    ok(/<meta name="robots" content="index, follow"/.test(h), 'robots index, follow');
    const blocks = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => {
      try { return JSON.parse(m[1]); } catch { return null; }
    });
    ok(blocks.length && blocks.every(Boolean), 'all JSON-LD blocks parse');
    const svc = blocks.find((b) => b && b['@type'] === 'Service');
    ok(svc && svc.provider && svc.provider.name === 'GEMBA Industrial Services' && svc.provider.url === BASE, 'Service provider is GEMBA Industrial');
    ok(!/GEMBA IT|gembait\.com/i.test(JSON.stringify(blocks)), 'no GEMBA IT in JSON-LD');
    const bc = blocks.find((b) => b && b['@type'] === 'BreadcrumbList');
    const items = (bc && bc.itemListElement) || [];
    ok(items.length >= 3 && items[items.length - 1].item === url, 'BreadcrumbList ends at the page');
    if (p.guide) {
      const art = blocks.find((b) => b && b['@type'] === 'Article');
      ok(art && art.headline && art.datePublished && art.publisher && art.publisher.name === 'GEMBA Industrial Services', 'Article with publisher GEMBA Industrial');
    }
    ok(blocks.some((b) => b && b['@type'] === 'FAQPage' && b.mainEntity && b.mainEntity.length >= 3), 'FAQPage with >= 3 questions');
    ok(h.includes(`href="/${lang}/availability"`), 'links to availability');
    ok(h.includes(`href="/${lang}/contact"`), 'links to contact');
    ok((h.match(new RegExp(`href="/${lang}/blog/`, 'g')) || []).length >= 2, '>= 2 links to related blog posts');
    ok(!SOFTWARE.test(h), 'no link to the software sites');
    ok(/catalyst washing|пране|lavado|regenerat|регенер/i.test(h) || p.guide, 'out-of-scope says we do not wash/regenerate catalyst');
    const og = attr(h, /<meta property="og:image" content="([^"]+)"/);
    ok(og && await loads(og), `share card loads: ${og}`);
    const entry = (sitemap.split('<url>').find((u) => u.includes(`<loc>${url}</loc>`)) || '');
    ok(entry && /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(entry), 'in sitemap.xml with lastmod');
  }
}

console.log(`\nE2E pages: ${passes} passed, ${fails} failed (${PAGES.length} pages × ${LANGS.length} languages, base ${BASE})`);
process.exit(fails ? 1 : 0);
