# GEMBA Industrial Services — Reactor & Catalyst Changeout Specialists

Marketing site for **GEMBA Industrial Services** — specialist reactor technicians and
catalyst‑changeout crews operating across Europe.

🌐 **Live:** https://gembaindustrial.com

---

## Overview

GEMBA Industrial Services provides specialist reactor servicing and catalyst‑changeout
crews for refineries and petrochemical plants. With 10+ years on site at operators such
as Shell, ExxonMobil, BP, Neste and ORLEN, and SCC/VCA certification, the team delivers
safe, certified turnaround work across Europe. This repository holds the source of the
public site — a fast, bilingual (BG/EN), SEO‑optimised single‑page application.

## Tech stack

- **Frontend:** React 19 + Vite, Tailwind CSS
- **i18n:** in‑app BG/EN translations
- **Server:** Node.js (`server.cjs`) for static serving, prerendering and SEO endpoints
- **Quality:** ESLint, Vite production build

## Getting started

```bash
# prerequisites: Node.js 20+
npm install
npm run dev        # local dev server with HMR
npm run build      # production build → dist/
npm run preview    # preview the production build
```

Serve the built site:

```bash
node server.cjs    # serves dist/ + API/SEO routes
```

## Project structure

```
src/            UI components, pages, i18n
public/         static assets
dist/           production build (generated)
server.cjs      Node static + SEO/prerender server
vite.config.js  build configuration
```

## Deployment

The site is built to `dist/` and served by `server.cjs` behind Apache (reverse proxy)
with TLS terminated through Cloudflare (Full strict). Secrets live only in a local,
untracked `.env` file.

## Share cards (og:image)

Every page — each static page, each blog post, in every language — has its own
1200×630 share card under 100 KB, drawn automatically on every build:

- `prebuild` → `scripts/generate-og-images.mjs` (sharp only, no browser; fonts in
  `scripts/og-fonts/`, Outfit + IBM Plex Sans, OFL) writes `public/og/` (generated,
  not committed):
  - `og/<lang>/<page>.png` — flat card from `src/seo/pages.json` (title, description,
    address), palette PNG, ~10–20 KB;
  - `og/<lang>/blog/<slug>.jpg` — the post's own hero photo, darkened, with the exact
    title and the brand, mozjpeg, ~40–80 KB; a post without its own hero gets a flat
    `.png` card.
  Unchanged cards are skipped (`.cache/og-cards.json`); cards of removed pages are deleted.
- `prerender.cjs` points `og:image` / `twitter:image` at the page's card with `?v=2`
  (bump `OG_V` when the card design changes, so chat apps refresh their preview cache).
- `postbuild` ends with `scripts/check-og.cjs`: it walks `dist/` and **fails the build**
  if any page has no own card, shares one, or the file is not 1200×630 / is ≥ 100 KB.
- The weekly blog pipeline (`auto-blog.sh`) runs `npm run build` as the repo owner after
  the writer, so a new post ships with its card; a failed check emails an alert.

## Independence from the software business (2026-12-05)

GEMBA Industrial Services stands on its own. The site links to no software site:
no link to gembait.com / GEMBA IT or to any software product in the footer, header,
pages, JSON-LD, `llms.txt` or `llms-full.txt` (the latter is built from `llms.txt` +
the rendered pages). The only shared link is to the parent page, https://gembateam.com
(`parentOrganization` in JSON-LD, footer "GEMBA Team", `llms.txt` "Parent").
Do not add links to gembait.com or the software products here.

## Privacy policy (2026-12-05)

`/en/privacy`, `/bg/privacy`, `/es/privacy` — `src/pages/Privacy.jsx`, text in
`src/i18n/<lang>.json` → `privacy`, meta in `src/seo/pages.json` → `privacy` (so it is
prerendered with canonical/hreflang, gets its own share card, a sitemap entry and a section
in `llms-full.txt`; `llms.txt` lists it under Key Pages). Linked from the footer
(`footer.privacy`) and from a note under the contact form (`contact.form.privacy_note`).
The unused `footer.terms` key was removed — there is no terms page.

The text describes what the code does. **When you change any of these, update the policy
in all three languages and its date:** the fields `/api/contact` accepts or where it mails
them (`server.cjs`), the rate limit, the auto-reply, anything stored on disk or in a
database, third-party resources loaded by the pages (today: only Cloudflare Turnstile, and
only on `/<lang>/contact`), cookies/localStorage (today: only `gemba-theme`), the hosting, the Apache log
rotation (today: 14 days) or the journald limit.

## Fonts and Turnstile (2026-12-05)

**Fonts are self-hosted** — the site loads nothing from Google (no fonts.googleapis.com /
fonts.gstatic.com, no preconnect). `public/fonts/` holds the exact woff2 files Google Fonts
served (variable fonts, one file per subset): `dm-sans-latin(-ext).woff2` (DM Sans, used at
400/500) and `outfit-latin(-ext).woff2` (Outfit, 300–700), with their licences
`OFL-DMSans.txt` / `OFL-Outfit.txt` (SIL OFL 1.1, from github.com/google/fonts). The
`@font-face` rules are at the top of `src/index.css` — the same weights, `unicode-range`s and
`font-display: swap` as Google's CSS, so the look is unchanged. `index.html` and
`prerender.cjs` preload the two latin files. Neither family has Cyrillic (Google offers only
latin + latin-ext), so Bulgarian text uses the system sans-serif fallback, exactly as before.
(The unused `src/App.css` — imported nowhere — had an old `@import` of Syne from Google;
that line was removed.)

**Cloudflare Turnstile only on the form page.** It is no longer in `index.html`.
`prerender.cjs` adds `api.js?render=explicit` only to `/<lang>/contact` (`FORM_PAGE_RE`), and
`src/pages/Contact.jsx` adds the same script on client-side navigation if it is missing, then
renders the widget explicitly as before. If a new page gets a form, add it to `FORM_PAGE_RE`
and load Turnstile from that component the same way — and update the privacy policy.

## Blog: method and editorial calendar (2026-12-05)

Owner's decision: targeted posts with the author's own thinking, not extracts from other sites.
- **Rules for every post** (new and rewritten): `content/blog/CLAUDE.md` (git-ignored; backups in
  `/root/gembaindustrial-blog-bak-20261205.tgz`). One question, one keyword from the calendar,
  600–900 EN words, two images (hero + mid) with the keyword in the alt text, links to the service
  page and 1–2 related posts, EN/BG/ES, no invented experience. First-person facts only from the
  company's anonymised field notes.
- **Calendar-driven auto-blog.** `auto-blog.sh` (root cron, Tuesdays 09:00) runs every week but
  writes only when `/opt/blog-agent/briefs/gembaindustrial.calendar.json` has a slot in the current
  ISO week (industrial = Tuesdays of odd ISO weeks, 26 slots Dec 2026 – Nov 2027). The slot is
  passed to the writer (`/opt/blog-agent/run.mjs`, brief `/opt/blog-agent/briefs/gembaindustrial.md`),
  the post is verified on disk and the slot is marked `published`, so it never repeats.
  `DRY_RUN=1 ./auto-blog.sh` shows the slot without any API call. A missing/corrupt calendar, an
  exhausted calendar, a slot week without a slot or an overdue slot e-mails alerts@ (the EXIT trap with
  `/home/slavy/bin/blog-alert.cjs` is kept). The master calendar lives in the private
  google-search-indexing project (`data/editorial-calendar.json`).
- `posts.json` entries carry `kw {en,bg,es}` and `heroAlt {en,bg,es}`; `BlogPost.jsx` uses `heroAlt`
  for the hero image. Rewritten posts keep slug and `date`, and get `lastUpdated` = rewrite date
  (→ `dateModified` and sitemap `lastmod`).
- **E2E:** `npm run test:e2e` (`scripts/e2e-blog.mjs`, plain node + fetch) checks /blog and the
  newest posts (or `SLUGS=a,b`) in en/bg/es: 200, H1, description, canonical, hreflang, BlogPosting
  JSON-LD with publisher GEMBA Industrial, ≥ 2 loaded images with alt text, share card, sitemap entry.
  `BASE=` points it at another host.

## Service sub-pages and guides (2026-12-06)
Four pages by the target keywords of the google-search-indexing project, EN/BG/ES:
- `/<lang>/services/reactor-crews/catalyst-changeout` (catalyst changeout crew: unloading, screening, sock/dense loading)
- `/<lang>/services/reactor-crews/inert-entry` (inert entry technicians, nitrogen entry crew)
- `/<lang>/guides/licensor-inspection-vs-owner-oversight` (owner's representative turnaround)
- `/<lang>/guides/posting-crews-a1` (turnaround crew supply Europe: A1, posting, mobilisation)

One component, `src/pages/ServiceDetail.jsx` (`k` = changeout | inert | licensor | posting); the copy
is in `src/i18n/<lang>.json` under `detail.<k>` (what / who it is for / how we work / out of scope /
FAQ / related posts / CTA to availability and contact). Title/description in `src/seo/pages.json`.
`prerender.cjs` (`DETAIL_PAGES`) adds BreadcrumbList (Home › Services › parent › page), Service with
provider GEMBA Industrial Services, FAQPage, and Article on the guides. Linked from /services,
/services/reactor-crews, /services/reactor-oversight and from 11 related blog posts (last line).
Facts come only from the company's anonymised field notes; catalyst washing/regeneration is
explicitly out of scope. `npm run test:e2e` now also runs `scripts/e2e-pages.mjs`
(`npm run test:e2e:pages` alone). The `/en` title/description now lead with "GEMBA Industrial".

## License

Released under the [MIT License](./LICENSE).

---

© 2026 GEMBA Industrial Services · Varna, Bulgaria
