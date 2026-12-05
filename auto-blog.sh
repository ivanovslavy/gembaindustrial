#!/bin/bash
# ============================================================
# Automated blog writer for gembaindustrial.com
# 2026 community-problem SEO strategy: one grounded industrial problem
# retold per week (CSB / HSE UK / OSHA / industry publications / Reddit).
#   crontab: 0 9 * * 5  /gembaindustrial.com/auto-blog.sh >> /var/log/gembaindustrial-blog.log 2>&1
# ============================================================

set -e

SITE_DIR="/gembaindustrial.com"
BLOG_DIR="$SITE_DIR/content/blog"
LOG_PREFIX="[AUTO-BLOG-IND $(date '+%Y-%m-%d %H:%M')]"

echo "$LOG_PREFIX Starting..."

# Failure alert (owner-approved 2026-07-05): email Slavy if this run exits non-zero
# (auth error, crash, skipped week). Sender: /home/slavy/bin/blog-alert.cjs.
trap 'rc=$?; if [ "$rc" -ne 0 ]; then /usr/bin/node /home/slavy/bin/blog-alert.cjs "gembaindustrial.com" "exit=$rc; $(tail -c 900 /var/log/gembaindustrial-blog.log 2>/dev/null)" || true; fi' EXIT
cd "$SITE_DIR"

TOPIC_HINT="${1:-}"   # по желание: тема от оператора

if [ -f "$SITE_DIR/.env.blog" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$SITE_DIR/.env.blog"
  set +a
else
  echo "$LOG_PREFIX WARNING: .env.blog missing, hero-image generation will fail"
fi

# shellcheck disable=SC2016
# 🔑 От 26.10.2026 писачът върви през Claude Agent SDK, а НЕ през Claude Code.
#    Причината: SDK се удостоверява САМО с ANTHROPIC_API_KEY (няма връщане към
#    абонаментната OAuth сесия), затова харчи ПРОМОЦИОНАЛНИТЕ кредити, а не купените,
#    и отпада режимът на провал „тих OAuth logout“ от 03.08.2026.
#    Брифът живее в /opt/blog-agent/briefs/gembaindustrial.md — там се редактира, не тук.
/usr/bin/node /opt/blog-agent/run.mjs gembaindustrial "$TOPIC_HINT"
echo "$LOG_PREFIX Writer done."

# Share cards + final build as the repo owner (2026-12-05). The writer runs `npm run build`
# itself, but as root and only if it remembers; this step is deterministic. `prebuild`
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
