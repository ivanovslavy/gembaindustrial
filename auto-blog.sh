#!/bin/bash
# ============================================================
# Blog writer for gembaindustrial.com — CALENDAR-DRIVEN (method of 05.12.2026)
#   crontab (root): 0 9 * * 2  /gembaindustrial.com/auto-blog.sh >> /var/log/gembaindustrial-blog.log 2>&1
# Runs every Tuesday, but writes ONLY when the editorial calendar has a slot in the current
# ISO week (industrial = Tuesdays of odd ISO weeks). The slot (keyword, title, slug, angle)
# is handed to the writer; after a verified publish the slot is marked "published", so it
# never repeats. Calendar copy: /opt/blog-agent/briefs/gembaindustrial.calendar.json
# (master: google-search-indexing/data/editorial-calendar.json on the laptop).
#   DRY_RUN=1 ./auto-blog.sh   → only shows which slot would be written; no API call, no build.
# ============================================================

set -e

SITE_DIR="/gembaindustrial.com"
BLOG_DIR="$SITE_DIR/content/blog"
CAL="${CAL_OVERRIDE:-/opt/blog-agent/briefs/gembaindustrial.calendar.json}"   # override only for tests
ALERT="/home/slavy/bin/blog-alert.cjs"
LOG_PREFIX="[AUTO-BLOG-IND $(date '+%Y-%m-%d %H:%M')]"

echo "$LOG_PREFIX Starting..."

# Failure alert (owner rule 2026-07-05, kept 2026-12-05): any non-zero exit e-mails
# alerts@gembamail.com through blog-alert.cjs. Calendar errors exit non-zero on purpose.
trap 'rc=$?; if [ "$rc" -ne 0 ] && [ -z "$DRY_RUN" ]; then /usr/bin/node '"$ALERT"' "gembaindustrial.com" "exit=$rc; $(tail -c 900 /var/log/gembaindustrial-blog.log 2>/dev/null)" || true; fi' EXIT
cd "$SITE_DIR"

# ── the calendar slot for this ISO week ──────────────────────────────────────
# Exit codes of the picker: 0 = slot found (JSON on stdout) · 3 = normal week without a slot
# · 2 = ERROR (file missing/corrupt, calendar exhausted, a slot-week without a slot,
#   or an overdue unpublished slot) → alert.
set +e
SLOT=$(CAL="$CAL" BLOG_DIR="$BLOG_DIR" TODAY="${TODAY_OVERRIDE:-$(date +%F)}" /usr/bin/node - <<'JS'
const fs = require('fs');
const err = (m) => { console.error('CALENDAR ERROR: ' + m); process.exit(2); };
let cal;
try { cal = JSON.parse(fs.readFileSync(process.env.CAL, 'utf8')); }
catch (e) { err(`cannot read ${process.env.CAL}: ${e.message}`); }
if (!Array.isArray(cal) || !cal.length) err('calendar is not a non-empty array');
for (const s of cal) if (!s.date || !s.slug || !s.kw || !s.title) err('slot without date/slug/kw/title: ' + JSON.stringify(s).slice(0, 200));
const day = (s) => new Date(s + 'T12:00:00Z');
const today = day(process.env.TODAY);
const dow = (today.getUTCDay() + 6) % 7;                 // Monday = 0
const mon = new Date(today); mon.setUTCDate(today.getUTCDate() - dow);
const sun = new Date(mon);   sun.setUTCDate(mon.getUTCDate() + 6);
const iso = (d) => { const t = new Date(d); t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7));
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((t - y) / 864e5 - 3 + ((y.getUTCDay() + 6) % 7)) / 7); };
const open = cal.filter((s) => s.status !== 'published');
const overdue = open.filter((s) => day(s.date) < mon);
const week = open.filter((s) => day(s.date) >= mon && day(s.date) <= sun);
const done = cal.filter((s) => s.status === 'published' && day(s.date) >= mon && day(s.date) <= sun);
if (overdue.length) console.error('WARNING overdue slots (not published): ' + overdue.map((s) => s.date + ' ' + s.slug).join(', '));
if (week.length) {
  const s = week[0];
  if (fs.existsSync(`${process.env.BLOG_DIR}/${s.slug}.en.md`)) err(`slot ${s.date} ${s.slug}: the post already exists but the slot is not marked published`);
  process.stdout.write(JSON.stringify(s)); process.exit(overdue.length ? 4 : 0);
}
if (done.length) { console.error(`this week's slot is already published (${done[0].slug})`); process.exit(overdue.length ? 2 : 3); }
if (!open.length) err('calendar exhausted: no planned slots left — extend the editorial calendar');
if (overdue.length) err('overdue unpublished slot(s); nothing planned for this week');
// Rhythm check (22.12.2026): one post every two weeks. ISO-week parity cannot express that across a 53-week year
// (weeks 53 and 1 are both odd), so alarm on the GAP instead: more than 14 days since the last slot and none this week.
const past = cal.filter((s) => day(s.date) < mon).map((s) => day(s.date)).sort((a, b) => b - a);
if (past.length && (mon - past[0]) / 864e5 > 14 && day(open[0].date) > sun) {   // only once the calendar has started
  err(`more than two weeks since the last slot (${past[0].toISOString().slice(0, 10)}) and none this week; next is ${open[0].date}`);
}
console.error(`no slot this week (ISO week ${iso(today)}); next: ${open[0].date} ${open[0].slug}`);
process.exit(3);
JS
)
PICK=$?
set -e
if [ "$PICK" -eq 3 ]; then
  echo "$LOG_PREFIX No calendar slot this week — nothing to write. Done."
  exit 0
fi
if [ "$PICK" -eq 4 ]; then
  [ -n "$DRY_RUN" ] || /usr/bin/node "$ALERT" "gembaindustrial.com" "calendar warning: there are overdue unpublished slots; this week's slot is written anyway. See /var/log/gembaindustrial-blog.log" || true
  PICK=0
fi
if [ "$PICK" -ne 0 ]; then
  echo "$LOG_PREFIX CALENDAR ERROR (picker exit $PICK) — see the line above. Alerting." >&2
  exit 2
fi
SLUG=$(printf '%s' "$SLOT" | /usr/bin/node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>process.stdout.write(JSON.parse(d).slug))')
echo "$LOG_PREFIX Slot: $SLOT"

if [ -n "$DRY_RUN" ]; then
  echo "$LOG_PREFIX DRY_RUN: would write slug '$SLUG' — no API call, no build, no commit."
  exit 0
fi

if [ -f "$SITE_DIR/.env.blog" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$SITE_DIR/.env.blog"
  set +a
else
  echo "$LOG_PREFIX WARNING: .env.blog missing, hero-image generation will fail"
fi

TOPIC_HINT="CALENDAR SLOT (binding): $SLOT"

# shellcheck disable=SC2016
# 🔑 От 26.10.2026 писачът върви през Claude Agent SDK (API ключ, промоционалните кредити).
#    Брифът живее в /opt/blog-agent/briefs/gembaindustrial.md — там се редактира, не тук.
/usr/local/bin/blog-writer gembaindustrial "$TOPIC_HINT"   # as the unprivileged user blogwriter, not root (17.12.2026)
echo "$LOG_PREFIX Writer done."

# Verify the post really exists before the slot is closed; otherwise fail loudly (alert).
for L in en bg es; do
  [ -s "$BLOG_DIR/$SLUG.$L.md" ] || { echo "$LOG_PREFIX writer finished but $SLUG.$L.md is missing" >&2; exit 5; }
done
grep -q "\"slug\": *\"$SLUG\"" "$BLOG_DIR/posts.json" || { echo "$LOG_PREFIX $SLUG is not in posts.json" >&2; exit 5; }

# Mark the slot as published (atomic rewrite of the calendar copy).
CAL="$CAL" SLUG="$SLUG" /usr/bin/node -e '
const fs=require("fs");const c=JSON.parse(fs.readFileSync(process.env.CAL,"utf8"));
const s=c.find(x=>x.slug===process.env.SLUG);s.status="published";s.published_at=new Date().toISOString().slice(0,10);
fs.writeFileSync(process.env.CAL+".tmp",JSON.stringify(c,null,2)+"\n");fs.renameSync(process.env.CAL+".tmp",process.env.CAL);'
echo "$LOG_PREFIX Calendar: slot $SLUG marked published."


# Share cards + final build as the repo owner (2026-12-05). Since 17.12.2026 the writer runs as the
# unprivileged user blogwriter and does not build at all; this is the only build. `prebuild`
# draws the new post's og card (scripts/generate-og-images.mjs, hero photo + title) and
# `postbuild` ends with scripts/check-og.cjs, which fails if any page lacks its own
# 1200×630 card under 100 KB. Files the root-run writer left are handed back to slavy
# first, so the owner's build can overwrite them. A failure here does not stop the git
# push below, but the script exits non-zero at the end, so the trap emails Slavy.
BUILD_RC=0
chown -R slavy:slavy "$SITE_DIR/dist" "$SITE_DIR/.ssr-build" "$SITE_DIR/content/blog" \
  "$SITE_DIR/public" "$SITE_DIR/.prerender-base.html" 2>/dev/null || true
[ -d "$SITE_DIR/.cache" ] && chown -R slavy:slavy "$SITE_DIR/.cache"
if sudo -u slavy -H bash -c 'cd /gembaindustrial.com && npm run build' > /tmp/gembaindustrial-build.$$ 2>&1; then
  grep -E "^og: |^og check: " /tmp/gembaindustrial-build.$$ || true
else
  BUILD_RC=$?
  echo "$LOG_PREFIX BUILD / OG CHECK FAILED (exit $BUILD_RC):" >&2
  tail -n 40 /tmp/gembaindustrial-build.$$ >&2
fi
rm -f /tmp/gembaindustrial-build.$$
echo "$LOG_PREFIX Done."

# Auto commit+push of new blog content (owner rule 2026-07-05).
# 2026-12-05: git runs as the repo owner `slavy` (this script runs from root's crontab).
# As root the block used to stop silently: /gembaindustrial.com is not a root
# safe.directory, and root has no GitHub key — so 4 weekly posts stayed unpushed.
# The writer agent often commits by itself, so we push whenever main is ahead of
# origin/main, not only when this block made the commit. Push failure still emails Slavy.
(
  cd /gembaindustrial.com || exit 0
  G() { sudo -u slavy -H git -C /gembaindustrial.com "$@"; }
  G rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0
  G add content/blog public/images/blog public/sitemap.xml >/dev/null 2>&1 || true
  if ! G diff --cached --quiet; then
    if G diff --cached | grep -qiE "sk_live_|api[_-]?key *=|BEGIN (RSA |EC )?PRIVATE KEY|passwd|password *="; then
      echo "[auto-blog] SECRET SUSPECT in staged diff - NOT committing" >&2
      /usr/bin/node /home/slavy/bin/blog-alert.cjs "gembaindustrial.com" "auto-commit skipped: secret suspect in staged blog diff - review manually" || true
      exit 0
    fi
    G commit -q -m "blog: weekly auto-post $(date -I)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>" || true
  fi
  G fetch -q origin main || true
  ahead=$(G rev-list --count origin/main..main 2>/dev/null || echo 0)
  [ "$ahead" -gt 0 ] || { echo "[auto-blog] nothing to push"; exit 0; }
  if G push -q origin main; then
    echo "[auto-blog] blog content committed + pushed ($ahead commit(s))"
  else
    echo "[auto-blog] git push FAILED" >&2
    /usr/bin/node /home/slavy/bin/blog-alert.cjs "gembaindustrial.com" "weekly post published OK but git push FAILED - push manually from /gembaindustrial.com" || true
  fi
) || true

# Non-zero exit → the EXIT trap at the top emails Slavy with the log tail.
if [ "$BUILD_RC" -ne 0 ]; then
  echo "$LOG_PREFIX exiting $BUILD_RC: the build or the og-card check failed" >&2
  exit "$BUILD_RC"
fi
