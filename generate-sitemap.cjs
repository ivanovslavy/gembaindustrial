#!/usr/bin/env node

/**
 * Sitemap Generator for gembaindustrial.com
 * Reads blog posts from content/blog/posts.json and generates sitemap.xml
 * Run: node generate-sitemap.cjs
 */

const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://gembaindustrial.com';
const LANGS = ['en', 'bg', 'es'];

// Static pages with priorities. `src` = the files whose last commit is the page's lastmod
// (plus src/seo/pages.json and that language's i18n file, see lastmodFor). `lastmod` is
// only the fallback when git is unavailable. (2026-12-05)
const staticPages = [
  { path: '', changefreq: 'weekly', priority: '1.0', src: ['src/pages/Home.jsx'], lastmod: '2026-09-15' },
  { path: '/services', changefreq: 'monthly', priority: '0.9', src: ['src/pages/Services.jsx'], lastmod: '2026-09-15' },
  { path: '/services/reactor-crews', changefreq: 'monthly', priority: '0.9', src: ['src/pages/ReactorCrews.jsx'], lastmod: '2026-09-15' },
  { path: '/services/reactor-oversight', changefreq: 'monthly', priority: '0.9', src: ['src/pages/ReactorOversight.jsx'], lastmod: '2026-09-15' },
  { path: '/services/reactor-crews/catalyst-changeout', changefreq: 'monthly', priority: '0.9', src: ['src/pages/ServiceDetail.jsx'], lastmod: '2026-12-06' },
  { path: '/services/reactor-crews/inert-entry', changefreq: 'monthly', priority: '0.9', src: ['src/pages/ServiceDetail.jsx'], lastmod: '2026-12-06' },
  { path: '/guides/licensor-inspection-vs-owner-oversight', changefreq: 'monthly', priority: '0.8', src: ['src/pages/ServiceDetail.jsx'], lastmod: '2026-12-06' },
  { path: '/guides/posting-crews-a1', changefreq: 'monthly', priority: '0.8', src: ['src/pages/ServiceDetail.jsx'], lastmod: '2026-12-06' },
  { path: '/track-record', changefreq: 'monthly', priority: '0.9', src: ['src/pages/TrackRecord.jsx'], lastmod: '2026-09-15' },
  { path: '/about', changefreq: 'monthly', priority: '0.8', src: ['src/pages/About.jsx'], lastmod: '2026-09-15' },
  { path: '/blog', changefreq: 'weekly', priority: '0.8', src: ['src/pages/Blog.jsx', 'content/blog/posts.json'], lastmod: '2026-09-15' },
  { path: '/team', changefreq: 'monthly', priority: '0.7', src: ['src/pages/Team.jsx'], lastmod: '2026-09-15' },
  { path: '/availability', changefreq: 'weekly', priority: '0.9', src: ['src/pages/Availability.jsx'], lastmod: '2026-09-18' },
  { path: '/contact', changefreq: 'monthly', priority: '0.8', src: ['src/pages/Contact.jsx'], lastmod: '2026-09-15' },
  { path: '/privacy', changefreq: 'yearly', priority: '0.3', src: ['src/pages/Privacy.jsx'], lastmod: '2026-12-05' },
];

// Date (YYYY-MM-DD) of the newest commit touching any of the files. Runs as root from
// the blog cron too, hence safe.directory on the command line.
const { execFileSync } = require('child_process');
function gitDate(files) {
  try {
    const out = execFileSync('git', ['-c', 'safe.directory=*', 'log', '-1', '--format=%cs', '--', ...files], {
      cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'],
    }).toString().trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : null;
  } catch (e) {
    return null;
  }
}
function lastmodFor(page, lang) {
  return gitDate([...page.src, 'src/seo/pages.json', `src/i18n/${lang}.json`]) || page.lastmod;
}

// Read blog posts
let blogPosts = [];
const postsPath = path.join(__dirname, 'content', 'blog', 'posts.json');
if (fs.existsSync(postsPath)) {
  blogPosts = JSON.parse(fs.readFileSync(postsPath, 'utf-8'));
}

// A blog post only exists in a locale if its <slug>.<lang>.md is on disk. Emitting
// /bg/blog/<slug> for a post that has no .bg.md makes the site serve an English body
// under a Bulgarian title, and tells Google the translation exists. (2026-08-10)
function localesFor(pagePath) {
  const m = /^\/blog\/(.+)$/.exec(pagePath);
  if (!m) return LANGS;
  const slug = m[1];
  return LANGS.filter((l) =>
    fs.existsSync(path.join(__dirname, 'content', 'blog', `${slug}.${l}.md`))
  );
}

function generateUrl(pagePath, changefreq, priority, lastmodOf) {
  let xml = '';
  const locales = localesFor(pagePath);
  for (const lang of locales) {
    const loc = `${BASE_URL}/${lang}${pagePath}`;
    const lastmod = lastmodOf(lang);
    xml += '  <url>\n';
    xml += `    <loc>${loc}</loc>\n`;
    // hreflang alternates: every existing translation + x-default, on EVERY entry
    for (const altLang of locales) {
      xml += `    <xhtml:link rel="alternate" hreflang="${altLang}" href="${BASE_URL}/${altLang}${pagePath}"/>\n`;
    }
    if (locales.includes('en')) {
      xml += `    <xhtml:link rel="alternate" hreflang="x-default" href="${BASE_URL}/en${pagePath}"/>\n`;
    }
    if (lastmod) xml += `    <lastmod>${lastmod}</lastmod>\n`;
    xml += `    <changefreq>${changefreq}</changefreq>\n`;
    xml += `    <priority>${lang === 'en' ? priority : (parseFloat(priority) - 0.1).toFixed(1)}</priority>\n`;
    xml += '  </url>\n';
  }
  return xml;
}

// Build sitemap
let sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n';
sitemap += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n';
sitemap += '        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n\n';

// Static pages
for (const page of staticPages) {
  sitemap += `  <!-- ${page.path || 'Homepage'} -->\n`;
  sitemap += generateUrl(page.path, page.changefreq, page.priority, (lang) => lastmodFor(page, lang));
  sitemap += '\n';
}

// Blog posts
if (blogPosts.length > 0) {
  sitemap += '  <!-- Blog posts -->\n';
  for (const post of blogPosts) {
    sitemap += generateUrl(`/blog/${post.slug}`, 'monthly', '0.7', () => post.lastUpdated || post.date || null);
  }
  sitemap += '\n';
}

sitemap += '</urlset>\n';

// Write sitemap
const outputPath = path.join(__dirname, 'public', 'sitemap.xml');
const distOutputPath = path.join(__dirname, 'dist', 'sitemap.xml');

fs.writeFileSync(outputPath, sitemap);
console.log(`Sitemap generated: ${outputPath} (${blogPosts.length} blog posts, ${staticPages.length} static pages)`);

// Also write to dist if it exists
if (fs.existsSync(path.join(__dirname, 'dist'))) {
  fs.writeFileSync(distOutputPath, sitemap);
  console.log(`Sitemap copied to: ${distOutputPath}`);
}
