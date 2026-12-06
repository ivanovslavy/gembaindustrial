#!/usr/bin/env node

/**
 * Static per-route HTML prerenderer for gembaindustrial.com
 * Fixes Google Search Console "Duplicate — user has not selected canonical page"
 * by writing one HTML per (lang, page) with its own canonical/title/description/og/hreflang.
 *
 * Reads dist/index.html as the base, content/blog/posts.json for blog slugs.
 * Writes dist/<lang>/<page>/index.html (and root redirect at dist/index.html).
 */

const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://gembaindustrial.com';
const LANGS = ['en', 'bg', 'es'];
const DEFAULT_LANG = 'en';

// Per-page title/description live in src/seo/pages.json — the SAME file the client-side
// SEOHead reads, so a client-side navigation can never swap in different meta. (2026-12-05)
const pages = require('./src/seo/pages.json');

// A post exists in a locale only if <slug>.<lang>.md is on disk. Without this the
// prerenderer emits a translated <title> over an English body and tells Google the
// translation exists. Same rule as generate-sitemap.cjs. (2026-09-15)
function localesForPost(slug) {
  return LANGS.filter((l) =>
    fs.existsSync(path.join(__dirname, 'content', 'blog', `${slug}.${l}.md`))
  );
}

// Read blog posts for per-post pages
let blogPosts = [];
const postsPath = path.join(__dirname, 'content', 'blog', 'posts.json');
if (fs.existsSync(postsPath)) {
  blogPosts = JSON.parse(fs.readFileSync(postsPath, 'utf-8'));
}

const distDir = path.join(__dirname, 'dist');
// Preserve the build output index.html so re-runs keep reading the real SPA HTML,
// not the root-redirect shim we write at the end.
//
// This cache MUST stay outside dist/. Everything under dist/ is served by Apache,
// and this file is a complete duplicate of the homepage carrying the JobPosting
// JSON-LD that belongs only on /careers. It used to live at dist/index.spa.html
// and was publicly indexable. (2026-09-15)
const baseBackupPath = path.join(__dirname, '.prerender-base.html');
const distIndexPath = path.join(distDir, 'index.html');

const distIndexHtml = fs.readFileSync(distIndexPath, 'utf-8');
const isRedirectShim = distIndexHtml.includes("window.location.replace('/en')");

if (!isRedirectShim) {
  // fresh vite output — refresh the cache so it never goes stale after a rebuild
  fs.writeFileSync(baseBackupPath, distIndexHtml);
} else if (!fs.existsSync(baseBackupPath)) {
  throw new Error(
    'dist/index.html is the redirect shim and no .prerender-base.html exists. Run `vite build` first.'
  );
}

const baseHtml = fs.readFileSync(baseBackupPath, 'utf-8');

// remove the legacy copy that used to be written into the served tree
const legacySpaShell = path.join(distDir, 'index.spa.html');
if (fs.existsSync(legacySpaShell)) {
  fs.unlinkSync(legacySpaShell);
  console.log('  removed legacy dist/index.spa.html (was publicly served)');
}

function escapeAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

const OG_LOCALE = { en: 'en_US', bg: 'bg_BG', es: 'es_ES' };

// Share cards (og:image), drawn by scripts/generate-og-images.mjs in `prebuild`:
//   public/og/<lang>/<page>.png            static pages (flat card, palette PNG)
//   public/og/<lang>/blog/<slug>.jpg|.png  blog posts (hero photo card, or flat if no own hero)
// Every page has its own card, 1200×630, < 100 KB. No fallback to another page's card:
// a missing card leaves the page without og:image and scripts/check-og.cjs fails the build.
// OG_V is the cache-buster chat apps key their preview cache on — bump it when the card
// design changes. (2026-12-05)
const OG_V = 2;
function ogCard(rel) {
  for (const [ext, type] of [['jpg', 'image/jpeg'], ['png', 'image/png']]) {
    const file = `/og/${rel}.${ext}`;
    if (fs.existsSync(path.join(__dirname, 'public', file))) {
      return { url: `${file}?v=${OG_V}`, width: 1200, height: 630, type };
    }
  }
  return null;
}
const ogCardFor = (pageKey, lang) => ogCard(`${lang}/${pageKey === 'home' ? 'home' : pageKey.replace(/\//g, '-')}`);
const blogCardFor = (slug, lang) => ogCard(`${lang}/blog/${slug}`);

function renderHead({ lang, canonicalPath, title, description, hreflangBase, article, langs, noindex, image }) {
  const canonical = `${BASE_URL}${canonicalPath}`;
  const altLangs = langs && langs.length ? langs : LANGS;
  const altLinks = altLangs.map(
    (l) =>
      `    <link rel="alternate" hreflang="${l}" href="${BASE_URL}/${l}${hreflangBase}" />`
  ).join('\n');
  const xDefault = altLangs.includes(DEFAULT_LANG)
    ? `    <link rel="alternate" hreflang="x-default" href="${BASE_URL}/${DEFAULT_LANG}${hreflangBase}" />`
    : '';

  const ogType = article ? 'article' : 'website';
  const ogImage = image ? `${BASE_URL}${image.url}` : '';
  const localeAlternates = altLangs
    .filter((l) => l !== lang)
    .map((l) => `\n    <meta property="og:locale:alternate" content="${OG_LOCALE[l]}" />`)
    .join('');

  const articleMeta = article
    ? `
    <meta property="article:published_time" content="${escapeAttr(article.publishedAt)}" />
    <meta property="article:modified_time" content="${escapeAttr(article.modifiedAt || article.publishedAt)}" />
    <meta property="article:author" content="${escapeAttr(article.author || 'GEMBA Industrial Services')}" />${(article.tags || [])
        .map((t) => `\n    <meta property="article:tag" content="${escapeAttr(t)}" />`)
        .join('')}`
    : '';

  const imageMeta = image
    ? `
    <meta property="og:image" content="${ogImage}" />
    <meta property="og:image:type" content="${image.type}" />
    <meta property="og:image:width" content="${image.width}" />
    <meta property="og:image:height" content="${image.height}" />
    <meta property="og:image:alt" content="${escapeAttr(title)}" />`
    : '';

  return `    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#4F46E5" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="preload" href="/fonts/dm-sans-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/fonts/outfit-latin.woff2" as="font" type="font/woff2" crossorigin />

    <title>${escapeAttr(title)}</title>
    <meta name="description" content="${escapeAttr(description)}" />
    <meta name="author" content="GEMBA Industrial Services" />
    <meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow'}" />
    <link rel="canonical" href="${canonical}" />
${altLinks}
${xDefault}

    <meta property="og:type" content="${ogType}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:title" content="${escapeAttr(title)}" />
    <meta property="og:description" content="${escapeAttr(description)}" />${imageMeta}
    <meta property="og:site_name" content="GEMBA Industrial Services" />
    <meta property="og:locale" content="${OG_LOCALE[lang]}" />${localeAlternates}${articleMeta}

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeAttr(title)}" />
    <meta name="twitter:description" content="${escapeAttr(description)}" />${image ? `
    <meta name="twitter:image" content="${ogImage}" />
    <meta name="twitter:image:alt" content="${escapeAttr(title)}" />` : ''}`;
}

// Extract scripts/styles block from original index.html (everything after </script> tags we want to keep at the bottom of head)
function extractAssetsBlock(html) {
  // Keep the built JS/CSS. Turnstile is no longer in index.html (2026-12-05): it is added
  // below only to the pages with a form, and Contact.jsx loads it on client-side navigation.
  const matches = html.match(/<script type="module"[^<]*<\/script>\s*<link rel="stylesheet"[^>]*>/);
  if (!matches) throw new Error('prerender: built JS/CSS tags not found in the vite index.html');
  return matches[0];
}

// Cloudflare Turnstile only where there is a form (today: /<lang>/contact). Same URL as
// TURNSTILE_SRC in src/pages/Contact.jsx, so the component finds it and adds no second copy.
const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const FORM_PAGE_RE = /^\/(en|bg|es)\/contact$/;

function extractJsonLdBlocks(html) {
  // Keep Organization + WebSite JSON-LD on all pages; keep JobPosting only for careers
  const re = /<script type="application\/ld\+json">[\s\S]*?<\/script>/g;
  return html.match(re) || [];
}

const jsonLdBlocks = extractJsonLdBlocks(baseHtml);
// Split JSON-LD: ProfessionalService + WebSite go on every page. The JobPosting (expired
// 2026-07-15) and the /careers page were removed on 2026-12-05; the filter stays as a guard.
const commonJsonLd = jsonLdBlocks.filter((b) => !/"JobPosting"/.test(b));
const jobPostingJsonLd = jsonLdBlocks.filter((b) => /"JobPosting"/.test(b));

const assetsBlock = extractAssetsBlock(baseHtml);

function buildHtml({ lang, canonicalPath, title, description, hreflangBase, includeJobPosting, article, extraJsonLd, langs, noindex, image, bodyHtml }) {
  const head = renderHead({ lang, canonicalPath, title, description, hreflangBase, article, langs, noindex, image });
  const ld = [...commonJsonLd, ...(includeJobPosting ? jobPostingJsonLd : []), ...(extraJsonLd || [])].join('\n    ');
  // #root carries the server-rendered page (entry-server.jsx), so the HTML has the real
  // text and internal links without JavaScript. (2026-12-05)
  return `<!doctype html>
<html lang="${lang}">
  <head>
${head}

    ${ld}

    ${FORM_PAGE_RE.test(canonicalPath) ? `<script src="${TURNSTILE_SRC}" async defer></script>\n    ` : ''}${assetsBlock}
  </head>
  <body>
    <div id="root">${bodyHtml || ''}</div>
  </body>
</html>
`;
}

function writePage(relativePath, html) {
  const outPath = path.join(distDir, relativePath, 'index.html');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html);
  console.log(`  wrote ${path.relative(distDir, outPath)}`);
}

// Per-page structured data. Built from src/i18n/<lang>.json so the schema can never
// drift away from the copy shown on the page.
const i18nStrings = {};
for (const l of LANGS) {
  try {
    i18nStrings[l] = require(`./src/i18n/${l}.json`);
  } catch (e) {
    i18nStrings[l] = {};
  }
}

function ldBlock(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj)}</script>`;
}

// Service sub-pages and guides (2026-12-06), rendered by src/pages/ServiceDetail.jsx from
// src/i18n/<lang>.json → detail.<k>. Provider/publisher is always GEMBA Industrial itself.
const PROVIDER = { '@type': 'Organization', name: 'GEMBA Industrial Services', url: BASE_URL };
const DETAIL_PAGES = {
  'services/reactor-crews/catalyst-changeout': { k: 'changeout', serviceType: 'Catalyst changeout crew supply: unloading, screening, sock loading and dense loading' },
  'services/reactor-crews/inert-entry': { k: 'inert', serviceType: 'Inert entry (BA/N2) reactor technicians and nitrogen entry crews' },
  'guides/licensor-inspection-vs-owner-oversight': { k: 'licensor', guide: true, published: '2026-12-06', serviceType: "Independent owner's site representation for reactor turnarounds" },
  'guides/posting-crews-a1': { k: 'posting', guide: true, published: '2026-12-06', serviceType: 'Turnaround crew supply in Europe: posted BA reactor crews' },
};

function detailJsonLd(cfg, lang, canonicalPath, pageCfg) {
  const tr = i18nStrings[lang] || {};
  const d = (tr.detail && tr.detail[cfg.k]) || {};
  const title = d.page_title || shortName(pageCfg.title[lang]);
  const out = [];
  out.push(
    ldBlock({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: (tr.nav && tr.nav.home) || 'Home', item: `${BASE_URL}/${lang}` },
        { '@type': 'ListItem', position: 2, name: (tr.nav && tr.nav.services) || 'Services', item: `${BASE_URL}/${lang}/services` },
        { '@type': 'ListItem', position: 3, name: d.parent.label, item: `${BASE_URL}/${lang}/${d.parent.to}` },
        { '@type': 'ListItem', position: 4, name: title, item: `${BASE_URL}${canonicalPath}` },
      ],
    })
  );
  if (cfg.guide) {
    out.push(
      ldBlock({
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: title,
        description: pageCfg.description[lang],
        inLanguage: lang,
        url: `${BASE_URL}${canonicalPath}`,
        mainEntityOfPage: `${BASE_URL}${canonicalPath}`,
        datePublished: cfg.published,
        dateModified: cfg.published,
        author: PROVIDER,
        publisher: { ...PROVIDER, logo: { '@type': 'ImageObject', url: `${BASE_URL}/logo-512.png` } },
      })
    );
  }
  out.push(
    ldBlock({
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: cfg.guide ? d.parent.label : title,
      description: cfg.guide ? pageCfg.description[lang] : d.subtitle || pageCfg.description[lang],
      serviceType: cfg.serviceType,
      provider: PROVIDER,
      areaServed: 'Europe',
      url: cfg.guide ? `${BASE_URL}/${lang}/${d.parent.to}` : `${BASE_URL}${canonicalPath}`,
      inLanguage: lang,
    })
  );
  if (Array.isArray(d.faq) && d.faq.length) {
    out.push(
      ldBlock({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: d.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      })
    );
  }
  return out;
}

function buildExtraJsonLd(pageKey, lang, canonicalPath, pageCfg) {
  const out = [];
  const tr = i18nStrings[lang] || {};
  if (DETAIL_PAGES[pageKey]) return detailJsonLd(DETAIL_PAGES[pageKey], lang, canonicalPath, pageCfg);
  if (!pageKey.startsWith('services/')) return out;

  const node = pageKey === 'services/reactor-crews' ? tr.crews : tr.oversight;

  out.push(
    ldBlock({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: (tr.nav && tr.nav.home) || 'Home', item: `${BASE_URL}/${lang}` },
        { '@type': 'ListItem', position: 2, name: (tr.nav && tr.nav.services) || 'Services', item: `${BASE_URL}/${lang}/services` },
        { '@type': 'ListItem', position: 3, name: (node && node.page_title) || pageCfg.title[lang], item: `${BASE_URL}${canonicalPath}` },
      ],
    })
  );

  out.push(
    ldBlock({
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: (node && node.page_title) || pageCfg.title[lang],
      description: (node && node.subtitle) || pageCfg.description[lang],
      serviceType:
        pageKey === 'services/reactor-crews'
          ? 'Reactor technician crew supply and catalyst changeout'
          : 'Independent owner site representation for reactor turnarounds',
      provider: { '@type': 'Organization', name: 'GEMBA Industrial Services', url: BASE_URL },
      areaServed: 'Europe',
      url: `${BASE_URL}${canonicalPath}`,
      inLanguage: lang,
    })
  );

  if (pageKey === 'services/reactor-oversight' && tr.oversight && Array.isArray(tr.oversight.faq)) {
    out.push(
      ldBlock({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: tr.oversight.faq.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      })
    );
  }

  return out;
}

function breadcrumb(lang, items) {
  const tr = i18nStrings[lang] || {};
  return ldBlock({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: (tr.nav && tr.nav.home) || 'Home', item: `${BASE_URL}/${lang}` },
      ...items.map((it, i) => ({ '@type': 'ListItem', position: i + 2, name: it.name, item: `${BASE_URL}${it.path}` })),
    ],
  });
}

// Short page name for breadcrumbs: the part of the title before " — " / " | ".
const shortName = (t) => String(t).split(/\s+[—|]\s+/)[0];

// BlogPosting + FAQ from the post's schema sidecar (<slug>.schema.json), which used to be
// injected only after JavaScript by BlogPost.jsx. Headline/description follow the page
// language; the FAQ is attached only to the English page, the language it is written in.
function blogJsonLd(post, lang, canonicalPath, title, excerpt) {
  const out = [];
  const sidecarPath = path.join(__dirname, 'content', 'blog', `${post.slug}.schema.json`);
  let sidecar = null;
  if (fs.existsSync(sidecarPath)) {
    try { sidecar = JSON.parse(fs.readFileSync(sidecarPath, 'utf-8')); } catch (e) { sidecar = null; }
  }
  const article = Object.assign({}, sidecar && sidecar.articleSchema ? sidecar.articleSchema : {
    '@context': 'https://schema.org',
    author: { '@type': 'Organization', name: post.author || 'GEMBA Industrial Services', url: BASE_URL },
    publisher: { '@type': 'Organization', name: 'GEMBA Industrial Services', url: BASE_URL },
  });
  Object.assign(article, {
    '@type': 'BlogPosting',
    headline: title,
    description: excerpt,
    inLanguage: lang,
    url: `${BASE_URL}${canonicalPath}`,
    mainEntityOfPage: `${BASE_URL}${canonicalPath}`,
    datePublished: post.date,
    dateModified: post.lastUpdated || post.date,
  });
  if (post.hero) article.image = `${BASE_URL}${post.hero}`;
  out.push(ldBlock(article));
  if (lang === 'en' && sidecar && sidecar.faqSchema) out.push(ldBlock(sidecar.faqSchema));
  const tr = i18nStrings[lang] || {};
  out.push(breadcrumb(lang, [
    { name: (tr.nav && tr.nav.blog) || 'Blog', path: `/${lang}/blog` },
    { name: title, path: canonicalPath },
  ]));
  return out;
}

// ---- llms-full.txt: llms.txt + the plain text of every English page, built from the same
// server render that goes into the HTML, so it cannot drift from the site. ----
function htmlToText(html) {
  const main = (html.match(/<main[^>]*>([\s\S]*?)<\/main>/) || [null, html])[1];
  return main
    .replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, '')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<\/(span|a|strong|em|b|button)>/g, '$& ')
    .replace(/<\/(p|h[1-6]|li|div|section|article|header|tr|dt|dd)>/g, '\n')
    .replace(/<li[^>]*>/g, '- ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
    .filter((l, i, arr) => l !== arr[i - 1])
    .join('\n');
}

async function main() {
  // The SSR bundle is built by `vite build --ssr src/entry-server.jsx --outDir .ssr-build`.
  const ssrEntry = path.join(__dirname, '.ssr-build', 'entry-server.js');
  if (!fs.existsSync(ssrEntry)) {
    throw new Error('.ssr-build/entry-server.js missing — run `npm run build` (it builds the SSR bundle).');
  }
  const { render } = await import(require('url').pathToFileURL(ssrEntry).href);

  console.log('Prerendering per-route HTML...');
  const llmsSections = [];

  // Static pages
  for (const [pageKey, pageCfg] of Object.entries(pages)) {
    for (const lang of LANGS) {
      const canonicalPath = `/${lang}${pageCfg.pathSuffix}`;
      const hreflangBase = pageCfg.pathSuffix;
      const bodyHtml = await render(canonicalPath, lang);
      const extra = buildExtraJsonLd(pageKey, lang, canonicalPath, pageCfg);
      if (pageKey !== 'home' && !pageKey.startsWith('services/') && !DETAIL_PAGES[pageKey]) {
        extra.push(breadcrumb(lang, [{ name: shortName(pageCfg.title[lang]), path: canonicalPath }]));
      }
      const html = buildHtml({
        lang,
        canonicalPath,
        title: pageCfg.title[lang],
        description: pageCfg.description[lang],
        hreflangBase,
        includeJobPosting: false,
        extraJsonLd: extra,
        image: ogCardFor(pageKey, lang),
        bodyHtml,
      });
      writePage(canonicalPath, html);
      if (lang === 'en') {
        llmsSections.push(`## ${pageCfg.title.en}\nURL: ${BASE_URL}${canonicalPath}\n\n${htmlToText(bodyHtml)}\n`);
      }
    }
  }

  // Blog posts
  for (const post of blogPosts) {
    const postLangs = localesForPost(post.slug);
    for (const lang of LANGS) {
      const translated = postLangs.includes(lang);
      const canonicalPath = `/${lang}/blog/${post.slug}`;
      const hreflangBase = `/blog/${post.slug}`;
      const title = post.title?.[lang] || post.title?.en || post.slug;
      const excerpt = post.excerpt?.[lang] || post.excerpt?.en || '';
      const mdLang = translated ? lang : 'en';
      const mdPath = path.join(__dirname, 'content', 'blog', `${post.slug}.${mdLang}.md`);
      const blogMd = fs.existsSync(mdPath) ? fs.readFileSync(mdPath, 'utf-8') : '';
      const bodyHtml = await render(canonicalPath, lang, { blogMd, blogMdLang: mdLang });
      const html = buildHtml({
        lang,
        canonicalPath,
        title: `${title} | GEMBA Industrial`,
        description: excerpt,
        hreflangBase,
        includeJobPosting: false,
        langs: postLangs,
        noindex: !translated,
        image: blogCardFor(post.slug, lang),
        extraJsonLd: blogJsonLd(post, lang, canonicalPath, title, excerpt),
        article: {
          publishedAt: post.date,
          modifiedAt: post.lastUpdated || post.date,
          author: post.author,
          tags: post.tags || [],
        },
        bodyHtml,
      });
      writePage(canonicalPath, html);
    }
  }

  // llms-full.txt
  const llms = fs.readFileSync(path.join(__dirname, 'public', 'llms.txt'), 'utf-8').trim();
  const postsList = [...blogPosts]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .map((p) => `- ${p.title?.en || p.slug} (${p.date}) — ${BASE_URL}/en/blog/${p.slug}\n  ${p.excerpt?.en || ''}`)
    .join('\n');
  const full = `${llms}\n\n---\n\n# Full text of the site pages (English)\n\nGenerated at build time from the same render that produces the HTML pages. Bulgarian and Spanish versions are at /bg/ and /es/.\n\n${llmsSections.join('\n')}\n## Blog posts\n\n${postsList}\n`;
  fs.writeFileSync(path.join(distDir, 'llms-full.txt'), full);
  console.log(`  wrote llms-full.txt (${full.length} chars)`);

  // Root redirect HTML — serves only if Apache rewrite doesn't handle it.
  // Uses meta refresh + canonical to /en so Google treats /en as canonical for the root.
  const rootHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="refresh" content="0; url=/en" />
    <link rel="canonical" href="${BASE_URL}/en" />
    <meta name="robots" content="noindex, follow" />
    <title>GEMBA Industrial Services</title>
    <script>window.location.replace('/en');</script>
  </head>
  <body>
    <p>Redirecting to <a href="/en">/en</a>…</p>
  </body>
</html>
`;
  fs.writeFileSync(path.join(distDir, 'index.html'), rootHtml);
  console.log('  wrote index.html (root redirect shim)');
  console.log('Done.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
