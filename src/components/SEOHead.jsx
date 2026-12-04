import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import pages from '../seo/pages.json';
import posts from '../../content/blog/posts.json';

// The prerendered HTML (prerender.cjs) already carries the full, correct <head> for every
// URL: title, description, canonical, hreflang, OpenGraph and JSON-LD. This component only
// keeps the few tags that matter for client-side navigation in step with the route, and it
// reads the SAME source as the prerender (src/seo/pages.json + posts.json), so it can never
// replace a good prerendered title with a shorter one. It no longer injects a second
// canonical, hreflang set or JSON-LD block. (2026-12-05)
const BASE_URL = 'https://gembaindustrial.com';
const LANGS = ['en', 'bg', 'es'];

export function metaFor(pathname) {
  const parts = pathname.split('/').filter(Boolean);
  const lang = LANGS.includes(parts[0]) ? parts[0] : 'en';
  const key = parts.slice(1).join('/') || 'home';
  if (parts[1] === 'blog' && parts[2]) {
    const post = posts.find((p) => p.slug === parts[2]);
    if (post) {
      return {
        lang,
        title: `${post.title?.[lang] || post.title?.en || post.slug} | GEMBA Industrial`,
        description: post.excerpt?.[lang] || post.excerpt?.en || '',
      };
    }
  }
  const page = pages[key] || pages.home;
  return { lang, title: page.title[lang], description: page.description[lang] };
}

function setMeta(selector, attr, value) {
  const el = document.head.querySelector(selector);
  if (el) el.setAttribute(attr, value);
}

export default function SEOHead() {
  const { pathname } = useLocation();
  useEffect(() => {
    const m = metaFor(pathname);
    document.documentElement.lang = m.lang;
    document.title = m.title;
    setMeta('meta[name="description"]', 'content', m.description);
    setMeta('link[rel="canonical"]', 'href', `${BASE_URL}${pathname.replace(/\/+$/, '') || '/en'}`);
    setMeta('meta[property="og:title"]', 'content', m.title);
    setMeta('meta[property="og:description"]', 'content', m.description);
    setMeta('meta[property="og:url"]', 'content', `${BASE_URL}${pathname}`);
  }, [pathname]);
  return null;
}
