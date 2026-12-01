# 🗺 Game Zone — v3 Roadmap: 100-Day Platform Plan

**Focus of v3:** a platform anyone can use — **zero errors, human-friendly UX, advanced
tooling** that finds bugs before players do. Every phase ships player-visible improvements
AND invisible quality infrastructure. One release per 10 days, quality > speed.

**Standing rules (apply to every phase):**
- Cost stays near zero — free tiers only, client-first compute, no idle servers
- Offline-first — every feature must work on a flaky 2G/3G connection
- Bangladesh-network budget — initial page < 300 KB JS, game chunk < 150 KB, images WebP
- Every phase ends with a **ship gate**: typecheck ✅ lint ✅ build ✅ E2E ✅ version bump ✅ SW bump ✅

> Archived: v2 roadmap (Phases 1–5, Day 1–90) is complete and shipped — see git history
> (`git log --oneline` tags v1.3 → v2.3). Racing, Quiz, 2048, Snake, Parking, coins, VIP,
> referral, push, cloud backup, global leaderboard all live.

---

## Phase 1 — Ship pipeline & zero-error baseline (Day 1–10) 🔧
> Goal: **every future bug is caught by a machine before a player sees it.**
- [ ] **Day 1–2:** Fix Vercel deploy pipeline (owner: create Vercel token → read failed-deploy logs → root-cause fix) — *blocked on owner token; bot + CI below already detect the outage*
- [x] **Day 2–3:** Post-deploy verification bot: `bun run verify:deploy` checks live sw.js version, `/api/version`, `/api/scores` health and the page footer against the local build; also runs as the CI `live-check` job (daily 03:00 UTC cron)
- [x] **Day 3–5:** GitHub Actions CI (free for public repos): frozen-lockfile install → strict typecheck → lint → **production build gate** on every push; daily live-site verification; badge in README
- [x] **Day 5–7:** Error sweep pass #1: `ignoreBuildErrors: false` (TS now FAILS the build), ESLint `no-unused-vars` gate re-enabled for `src/**`, 5 dead-code errors fixed (unused lang/ScoreRow/FOG_COLOR/actionTypes), leftover `src/lib/db.ts` + `prisma/` + `db/` + `tests/` dead files removed (v2.2 cleanup was incomplete)
- [x] **Day 8–10:** Version guard — `/api/version` (force-dynamic, no-store) serves the build version; `pwa-register` compares it to the bundled `APP_VERSION` every 30 min + on reconnect; if the server is newer the existing one-tap refresh card appears and reloads (stale phones self-heal)

**Milestone:** broken deploys become impossible to miss; stale phones self-heal.

## Phase 2 — User-friendly onboarding (Day 11–20) 🤝
> Goal: a first-time player (any age, any phone) understands everything in 30 seconds.
- [x] First-visit welcome tour: 3 steps — pick language → install PWA → play (dismissible, remembered)
- [x] How-to-play screen per game: one illustrated card, EN + বাংলা, reachable from menu AND hub
- [x] Friendlier failure copy: GameErrorBoundary cards rewritten ("We fixed nothing yet — tap reload"), recovery one-tap
- [x] Settings center: sound, vibration, data-saver (low graphics), language, reset progress — one dialog, all games
- [x] Touch-target & contrast audit: every button ≥ 44 px, WCAG AA contrast on all screens

**Milestone:** nobody needs a manual to play.

## Phase 3 — Advanced tooling I: automated QA (Day 21–30) 🤖
> Goal: all 5 games verified by robots on every commit.
- [x] Playwright E2E suite in CI: racing accelerates on touch, quiz answers advance, 2048/snake swipe, parking solves a level — mobile (375 px touch) + desktop profiles; hermetic (all `/api/*` blacked out → proves offline-first); every test fails on ANY console/page error — *suite + config + CI job definition done; the workflow file lands on GitHub the moment the owner's new token has the `workflow` scope (held on local branch `ci-workflow`)*
- [x] Lighthouse CI budgets: performance ≥ 85, accessibility ≥ 90, PWA installable (installable-manifest), bundle-size caps (script ≤ 500 KB, total ≤ 1.5 MB — Phase 4 tightens) — build fails if budget blown
- [x] CI screenshots artifact: hub + every game at 375 px, uploaded every run, reviewed on release
- [x] Fix every issue the robots find: language-toggle group aria changes with language (test now targets buttons directly), win-dialog move-count locator scoping, self-inflicted `net::ERR_FAILED` from the API blackout excluded from the error gate

**Milestone:** regressions die in CI, never on a player's phone.

## Phase 4 — Performance & data economy (Day 31–40) ⚡
> Goal: fastest game hub in Bangladesh on a ৳150/day data pack.
- [x] Lazy-load every game chunk (hub stays tiny; game code loads on tap) — *games were already route-split (v2 Phase 5); this phase added the same treatment to the hub dialogs: leaderboard/achievements/profile/shop/VIP chunks now load on FIRST open, then stay mounted for animations*
- [x] Asset diet: banners → WebP/AVIF, icons recompressed, audit all fonts — *deleted dead racing-banner.png/quiz-banner.png/icon-master.png (−300 KB repo), parking banner 135→62 KB (resized 1200→800px), icons palette-recompressed (icon-512 68→60 KB, favicon-64 8.5→4 KB); fonts already self-hosted via next/font (Geist + Geist Mono — both used); heavy shadcn components (carousel/chart/calendar) verified unimported = never shipped*
- [x] FPS overlay (dev builds only) + quality-governor tuning from real numbers — *racing engine emits smoothed fps + adaptive-quality %, overlay rendered only when NODE_ENV=development (statically eliminated in prod); governor already adaptive (steps down DPR/draw-distance/particles under 36 fps)*
- [x] Storage manager UI: "how much space do I use", clear-cache without losing scores (queue-safe) — *Settings → Storage: app-data bytes (localStorage) + Cache Storage usage, pending score-sync badge, "Clear cached files" (online-only guard) — touches ONLY Cache Storage, scores/coins/queue untouched*
- [x] Offline completeness check: full catalog + leaderboard cache + profile — airplane-mode certified — *E2E robot: online warm-up pass → context.setOffline(true) → reload → open all 5 games + leaderboard offline; runs against the production build in CI (dev chunks are no-store by design)*

**Milestone:** < 300 KB to first play; everything works offline. *(exact KB verified by the Lighthouse CI budget job the moment the CI workflow lands on GitHub — owner token needs `workflow` scope)*

## Phase 5 — Accessibility & localization deep pass (Day 41–50) 🌐
> Goal: playable by everyone — screen readers, low-end phones, Bangla-first users.
- [x] Screen-reader pass: aria-live score updates, labeled controls in all 5 games — *new shared `SrLive` component (visually-hidden `aria-live` channel): racing announces a throttled score/time summary every 5 s + countdown/checkpoint/pause/final score; quiz announces each question (polite) and each correct/wrong verdict (assertive) + result summary; 2048 announces score on every merge and got role=dialog win/lose overlays (tile layer now aria-hidden — 16 mutating nodes replaced by one calm channel); snake announces each orb eaten; parking moves counter is a polite status region; racing canvas marked aria-hidden*
- [x] `prefers-reduced-motion` support: animations calm down automatically — *three layers: (1) global CSS kill-switch for every animation/transition under `prefers-reduced-motion: reduce`, (2) `<MotionConfig reducedMotion="user">` wraps the whole app in the root layout (framer-motion pieces), (3) the 3D racing engine drops particles/eye-candy via its data-saver path when the OS asks; E2E robot plays 2048 under emulated reduce-motion*
- [x] 100% string coverage audit: EN + বাংলা including error messages, push text, ads — *fixed the last hardcoded strings: racing `+Ns CHECKPOINT` toast, `DAILY CIRCUIT · date` line and `GO!`; quiz option letters A B C D → ক খ গ ঘ, timer `{n}s` → `{n} সে`, 50:50 aria-label, keyboard hint; all 10 quiz categories now fully translated (`quizCat` section, enforced by the `Dict` type); parking win dialog `+N ×2 VIP` → `t.coins.*`; daily push notification now written in the player's language (new `lang` column on push_subs, bilingual fallback for old rows; idempotent ALTER migration in subscribe + cron + init script); bonus: fixed the pre-existing Turbopack `web-push` default-import build error with named imports*
- [x] Bangla numerals toggle (৳ score display mode) — *new `numerals: 'en'|'bn'` setting in the Settings Center (segmented 123 / ১২৩ control); central `formatNum()` in `bn.ts` (bn-BD grouping via `toLocaleString('bn-BD-u-nu-beng')` + toBn fallback) applied to every score surface: hub stats & coin chip, racing HUD (per-frame ref writes)/menu/result, quiz scores/timer/accuracy, 2048 tiles & HUD, snake score/speed, parking moves/par/levels, leaderboard rows, profile bests, shop prices & balance, storage sizes; `fmt()` auto-formats numeric template vars (Question ১/১০, rank #৩, streaks…); hydration-safe by design — SSR + first paint always render Latin digits, then flip (E2E-verified: a `formatNum` that read localStorage during render crashed hydration and the robot caught it)*
- [x] Keyboard-only play for desktop (tab order, visible focus) — *quiz: keys 1–4 answer questions, F fires the 50:50 (hint shown on desktop viewports); focus outline selector extended to `[tabindex]`; parking car/dot buttons + arrow-key slide, snake pads, 2048 arrows, racing WASD/arrows all tab-reachable; aria-invalid `role="grid"` on parking level select corrected to `role="group"`; E2E robot completes a full 10-question round using only the keyboard*

**Milestone:** nobody is excluded by language, ability, or device. *(v2.8.0 · SW v15 · E2E 31 pass / 0 fail across mobile+desktop profiles — 6 new accessibility robots in `e2e/09-a11y.spec.ts`)*

## Phase 6 — Advanced tooling II: observability (Day 51–60) 📡
> Goal: the owner sees problems before players report them — $0 tooling.
- [x] Tiny error reporter: `window.onerror` + `unhandledrejection` → POST `/api/log` → Turso table (rate-limited, no third-party service) — *new `src/lib/observer.ts` agent armed in PwaRegister: catches uncaught exceptions + promise rejections with stacks, sendBeacon-first (survives tab close) with fetch-keepalive fallback, hard budget per session (12 sends · 2 s pacing · max 3 per distinct message), stacks clipped 1.6 KB; `/api/log` validates with zod, 30 req/min sliding-window per-IP limit, writes `client_logs` (kind/message/detail/page/ua/device_class/version/session), always 204 so logging can never nag clients; errors are filtered to real exceptions (resource-load noise skipped) and the agent is structurally incapable of throwing*
- [x] Web Vitals collection via the same endpoint (LCP/INP/CLS per device class) — *official `web-vitals` package (+~2 KB gzip): TTFB/FCP/CLS/LCP/INP each POST once per page with `rating` (good/needs-improvement/poor) and a cheap honest device tier (`deviceMemory`/cores → low/mid/high); vitals skip the burst gap (one-shot senders) while sharing the session budget — the admin page aggregates medians/p75/poor-counts per metric*
- [x] Owner admin page (secret path): recent errors, live version, DB row counts, sync-queue health — *`/owner` (noindex, never linked, renders only after key unlock; `?key=` is accepted then stripped from the URL bar, sessionStorage keeps it per-tab): `GET /api/owner/status?key=$OWNER_KEY` returns everything in one round-trip — DB up/down, row counts for all 8 tables (null-safe for older DBs), plays/errors 24 h + 7 d, last 25 errors with expandable stacks, vitals aggregates, queue events, uptime history; sync-queue health is instrumented client-side (offline-queued scores, flush failures, stuck >10 min) via the same observer pipe; auto-refresh 60 s when visible, honest offline/401 states; English-only by design (ops tool, keeps player bundle clean)*
- [x] Daily uptime cron: health ping; if unhealthy → Web Push alert to the owner's own device — *`/api/cron/uptime` (Vercel cron 04:00 UTC = 10:00 Dhaka, Bearer CRON_SECRET): probes `SELECT 1` + counts 24 h player errors, records an `uptime_log` row (pruned to last 400), alerts owner-flagged subscriptions via `sendOwnerPush` on DB-down or error spike (>50/day); owner devices are registered through the admin console ("Enable owner alerts" → push subscribe with `owner: 1`, gated by `OWNER_KEY` server-side — players can never self-flag; SW notification tags now honor payload `tag` so `gz-alert` never overwrites a daily reminder)*
- [x] Weekly digest: plays/coins/errors summary as a push to owner (Sunday) — *`/api/cron/digest` (Sundays 09:00 UTC = 15:00 Dhaka): 7 aggregates over the free DB (plays + unique devices, top games, coin ledger earned/spent incl. ad coins, error count + top-3 messages, new subs, uptime score) composed into one ≤4 KB push (`gz-digest` tag) to owner devices; both crons are also readable JSON endpoints for manual checks*

**Milestone:** "it's broken" reports become "we knew before you did". *(v2.9.0 · SW v16 · 3 new observability robots in `e2e/10-observability.spec.ts` — errors/vitals interception, admin-page live-data render, key-gate resilience; still $0: Turso rows + Vercel cron + Web Push, no third-party service)*

## Phase 7 — Content & fairness (Day 61–70) 🎯
> Goal: more to do, and everyone trusts the leaderboard.
- [x] Parking: +20 levels (graduated difficulty), star ratings per level — *levels 41-60 with exact pars 22-31 continuing the curve (par 2 → 31); boards harvested with exact-A* + solution-path extraction + local-search perturbation (`scripts/tmp/gen-parking-60.ts`, `harvest-parking.ts`), every one re-verified (60/60 pars reproduced, boards bounds/overlap-checked); star ratings per level already shipped in Phase 5 — pool badge now reads 0/180*
- [x] Quiz: +60 questions (Bangladesh GK emphasis), difficulty tags, per-category leaderboards — *bank grew 90 → 150 (BD GK 10 → 30); every question tagged easy/medium/hard with a live chip in play + EN/BN labels; `scores` table gained a `cat` column (runtime ALTER, offline-queue carries it too), quiz submits its category, and the leaderboard's quiz tab grew scrollable category chips (All + 9) that work through the offline cache*
- [x] Anti-cheat #2: server-side outlier detection (score distribution per device), shadow-flag + review list in admin page — *shadow-only (never rejects): device-jump (score > 2× device max beyond 4σ of its own history, n ≥ 5), cold-outlier (6σ beyond the game's global distribution on a device with < 5 rows, global stats cached 10 min), burst (≥ 5 rows/device in 60 s); flags land in `score_flags` and surface in the Owner Console "Fairness review" section with reason chips + 24 h/7 d counts*
- [x] Monthly season badges (replaces plain weekly crowns) + hall-of-fame screen — *`GET /api/season` computes top-3 podiums per game for the current month (live) + the last 6 completed months straight from `scores` (SQL window functions, one query per month, edge-cached 5 min — no cron, no table, $0); new Hall of Fame dialog (opened from the leaderboard) renders live standings + frozen seasons and survives offline via the local cache; profile card swapped weekly crowns → season badges with medal chips; device match = pure client-side filter*

**Milestone:** deeper content, tournament integrity. *(v2.10.0 · SW v17 · 4 new robots in `e2e/11-content.spec.ts` — 60-level grid, difficulty chips, category chips + offline-safe Hall of Fame, season-badge profile; parking star math unchanged, pars exact across all 60 levels)*

## Phase 8 — New game #1: Bangla Word Puzzle (Day 71–80) 🔤
> Goal: viral, zero-asset, fully offline daily habit (Wordle-style, Bangla words).
- [ ] 5-letter Bangla word list (500+ curated words), daily seeded word + free practice mode
- [ ] Emoji-grid share result (Wordle-style spoiler-free share → WhatsApp/Facebook growth)
- [ ] Achievements, streaks, leaderboard category integration
- [ ] On-screen Bangla keyboard (mobile-first), hint system (uses coins — connects economy)

**Milestone:** a shareable daily habit that costs zero server money.

## Phase 9 — New game #2 + hub evolution (Day 81–90) 🧠
> Goal: memory game + a hub that feels like a console, not a list.
- [ ] Memory Match: icon-pair flipping, difficulty tiers, zero assets (SVG icons), offline
- [ ] Hub redesign: favorites, "continue playing" row, search/filter, recently-played
- [ ] App shortcuts: long-press icon → direct to daily challenge / specific game
- [ ] Richer install prompt: PWA screenshots for the install sheet (Android Chrome)

**Milestone:** 7 games, console-grade hub, home-screen-first experience.

## Phase 10 — Release engineering & v3.0 launch (Day 91–100) 🚀
> Goal: launch v3.0.0 like a product, not a push.
- [ ] QA marathon matrix: 2 low-end Androids + 1 mid phone + tablet + desktop, each online/offline
- [ ] API load sanity test (self-scripted, gentle — respect free tier)
- [ ] Docs: PLAYER_GUIDE.md (players, EN/বাংলা) + OWNER_GUIDE.md (VIP codes, DB ops, deploy runbook, incident playbook)
- [ ] Final sweep: robots green (CI + Lighthouse + E2E), version 3.0.0, SW v-final, celebration update card
- [ ] Launch: tag v3.0.0, release notes (EN+বাংলা), push notification to all opted-in devices

**Milestone:** v3.0.0 — a fast, friendly, self-monitoring platform that fixes itself.

---

## Owner manual actions (outside my reach)
1. **Vercel token** → unblock the deploy pipeline fix (Phase 1, Day 1–2) — *the current blocker*
2. **GitHub token reset** (security hygiene — old token exposed in chat) — when issuing the new token grant **`repo` + `workflow` scopes**; `workflow` is required to push `.github/workflows/ci.yml` (the robots' CI). Then say the word and I push the `ci-workflow` branch
3. **OWNER_KEY env var** (Phase 6) — set it on Vercel (any long random string) to lock the admin console; then open `game-zone-pwa.vercel.app/owner?key=<that key>`, and tap **Enable owner alerts** so uptime alerts + the Sunday digest reach your phone. Without it the console is key-open (dev convenience, same as CRON_SECRET)
4. Optional: custom domain (৳/year) for a branded URL
5. Optional: real ad-network account approval (adapter is ready — one constant swap)
