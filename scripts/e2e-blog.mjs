#!/usr/bin/env node
// E2E check of the blog on the live site (or BASE=...): `npm run test:e2e`.
// Checks, for /blog and the newest N posts (default 3, or SLUGS=a,b,c) in en/bg/es:
//   200 · H1 · meta description · self canonical · hreflang en/bg/es/x-default ·
//   valid BlogPosting JSON-LD (publisher GEMBA Industrial) · >= 2 images that load ·
//   share card (og:image) loads · the post is in sitemap.xml.
// Exit 1 on any failure. Node >= 18 (global fetch), no dependencies.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const BASE = (process.env.BASE || 'https://gembaindustrial.com').replace(/\/$/, '');
const LANGS = ['en', 'bg', 'es'];
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const posts = JSON.parse(readFileSync(path.join(root, 'content/blog/posts.json'), 'utf8'));
const slugs = process.env.SLUGS
  ? process.env.SLUGS.split(',').map((s) => s.trim()).filter(Boolean)
  : [...posts].sort((a, b) => String(b.lastUpdated || b.date).localeCompare(String(a.lastUpdated || a.date)))
      .slice(0, Number(process.env.N || 3)).map((p) => p.slug);

let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log(`  ✗ ${msg}`); } };
const UA = { 'user-agent': 'gembaindustrial-e2e/1.0' };

async function get(url) {
  const r = await fetch(url, { headers: UA, redirect: 'follow' });
  return { status: r.status, type: r.headers.get('content-type') || '', text: r.ok && /text|xml|json/.test(r.headers.get('content-type') || '') ? await r.text() : '' };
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

for (const lang of LANGS) {
  const r = await get(`${BASE}/${lang}/blog`);
  ok(r.status === 200, `/${lang}/blog → ${r.status}`);
}

for (const slug of slugs) {
  for (const lang of LANGS) {
    const p = `/${lang}/blog/${slug}`;
    console.log(`· ${p}`);
    const r = await get(BASE + p);
    ok(r.status === 200, `${p} → ${r.status}`);
    if (r.status !== 200) continue;
    const h = r.text;
    ok(/<h1[^>]*>[^<]{10,}/.test(h), 'H1 present');
    const desc = attr(h, /<meta name="description" content="([^"]*)"/);
    ok(desc && desc.length >= 50, 'meta description present');
    ok(attr(h, /<link rel="canonical" href="([^"]+)"/) === BASE + p, 'canonical is self');
    for (const hl of [...LANGS, 'x-default']) ok(new RegExp(`hreflang="${hl}"`).test(h), `hreflang ${hl}`);
    const blocks = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => {
      try { return JSON.parse(m[1]); } catch { return null; }
    });
    ok(blocks.every(Boolean), 'all JSON-LD blocks parse');
    const bp = blocks.find((b) => b && b['@type'] === 'BlogPosting');
    ok(bp && bp.headline && bp.datePublished && bp.dateModified && bp.image && bp.author, 'BlogPosting has headline/dates/image/author');
    ok(bp && bp.publisher && /GEMBA Industrial/.test(bp.publisher.name || ''), 'publisher is GEMBA Industrial');
    ok(bp && bp.mainEntityOfPage === BASE + p, 'BlogPosting mainEntityOfPage = page');
    const article = (h.match(/<article[\s\S]*?<\/article>/) || [''])[0];
    const imgs = [...new Set([...article.matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1]))];
    ok(imgs.length >= 2, `>= 2 images in the article (found ${imgs.length})`);
    for (const src of imgs) ok(await loads(src), `image loads: ${src}`);
    const alts = [...article.matchAll(/<img[^>]+alt="([^"]*)"/g)].map((m) => m[1]);
    ok(alts.length >= 2 && alts.every((a) => a.length >= 15), 'images have meaningful alt text');
    const og = attr(h, /<meta property="og:image" content="([^"]+)"/);
    ok(og && await loads(og), `share card loads: ${og}`);
    ok(sitemap.includes(`${BASE}${p}<`) || sitemap.includes(`${BASE}${p}"`), 'post is in sitemap.xml');
  }
}

console.log(`\nE2E blog: ${passes} passed, ${fails} failed (${slugs.length} posts × ${LANGS.length} languages, base ${BASE})`);
process.exit(fails ? 1 : 0);
