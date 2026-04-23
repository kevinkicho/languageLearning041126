# Known Limitations

An honest inventory of the rough edges in PolyGlot as it stands today.
Nothing here is a bug report — everything here is a known, lived-with trade-off.
If you're new to the codebase, read this before filing issues.

---

## 1. The app exists twice

There are two PolyGlots in this repo — a vanilla-JS prototype at the root and
a React 19 rewrite in `polyglot/`. They share no code and drift apart with
every commit. The React version is the one under active development; the root
version is preserved because it still works and occasionally gets poked at.

**Consequence:** any feature request has to be scoped to "which app?" first.
Bug fixes don't auto-propagate. `index.old.html` (64 KB) is a third, older
snapshot kept around purely as an archaeological reference.

**When this changes:** when the React version reaches parity and someone
summons the nerve to `rm -rf` the root app.

## 2. Firebase keys were in source until recently

Firebase web API keys aren't secrets by design — access is gated by RTDB
security rules, not by hiding the key. But until the most recent pass, the
config was hard-coded in `polyglot/src/firebase.js`, which meant every clone
of the repo shared the same project. The config now lives in `polyglot/.env`
and `.env` is gitignored.

**Consequence:** if this repo was ever public (or shared loosely), the old
key is effectively permanent — rotating it is the only real remediation.
Double-check that your RTDB rules require auth.

## 3. The vocabulary ships as an 8 MB static file

`vocab041126-default-rtdb-export.json` is a Firebase export containing ~50k
vocabulary entries and ~2k CJK dictionary characters. It's bundled into the
build and loaded eagerly on app start. This was simpler than paginating from
Firebase on first load, and it means the "Explore" view can search everything
client-side.

**Consequence:** first load is heavy on slow networks and mobile data. The
vocab set is frozen at the date of export (2025-04-11) — new entries added to
the live database don't show up until someone re-exports and rebuilds.

**When this changes:** when someone wires the React app to read from Firebase
directly with pagination or a search index.

## 4. Tailwind v4 and legacy CSS are cohabiting

`polyglot/src/index.css` is ~116 KB because the Tailwind v4 migration is
halfway done. New components use utility classes; older ones still rely on
the original hand-written CSS. Both styles are shipped.

**Consequence:** the CSS bundle is larger than it needs to be, and there are
two styling idioms to learn. Removing a legacy class is a grep-and-pray
operation because nothing enforces which rules are still referenced.

## 5. No TypeScript — but `@types/react` is installed

The React app is `.jsx`. `@types/react` and `@types/react-dom` are in
`devDependencies` because the editor's IntelliSense uses them, but there is
no `tsconfig.json` and nothing is type-checked at build time.

**Consequence:** typos in prop names, wrong argument orders, and null-access
bugs survive until runtime. The Context shapes (Auth, Data, SRS, Settings)
are documented only by reading them.

## 6. The SRS is a look-up table, not an algorithm

Review intervals are `[0, 1, 3, 7, 30]` days, hard-coded in `public/app.js`
(and mirrored in the React version's SRS context). There is no ease factor,
no SM-2, no FSRS. Rating a card "easy" jumps you two levels; "again" drops
you one. That's the whole system.

**Consequence:** scheduling is predictable but imprecise. Cards at level 4
(the terminal "mastered" state) never get scheduled again unless you demote
them manually. Users who want real spaced repetition will hit the ceiling.

## 7. AI is Ollama-or-nothing, and local-first

All AI features assume an Ollama-compatible endpoint — local desktop,
`ollama-4-android`, or Ollama's cloud. There is no OpenAI, Anthropic, or
Gemini fallback. If Ollama isn't reachable, AI-dependent activities
(Cloze generation, AI flashcards, tutor chat) silently no-op or show a
parse-failure warning in the console.

**Consequence:** the first-run experience on a device without Ollama is
confusing — features appear to exist but produce nothing. Error surfacing in
the AI-dependent pages is minimal (several pages `console.warn` and move on
without user-visible feedback).

## 8. `public/app.js` is 582 lines of one-letter variables

The legacy app is written in an aggressively terse style: variables named
`s`, `l`, `e`, `u`; helper functions like `esc`, `escA`, `cw`, `mst`, `sLv`;
globals hanging off `window`. Templates are built by string concatenation and
sanitized with hand-rolled escapers.

**Consequence:** reading it is a puzzle and editing it is risky. The
escapers cover the common cases but aren't a substitute for a real templating
layer — anyone introducing a new template needs to manually apply `esc()`.

## 9. The apps are offline-hostile and online-fragile

Everything is client-side. Offline: no service worker, no cache policy beyond
"tell the browser not to cache anything" (see `index.html` top of `<body>`).
Online: a Firebase outage breaks auth + sync; an Ollama outage breaks AI;
neither app degrades gracefully beyond "the feature doesn't work."

## 10. No automated tests, no CI

There is no test runner configured, no CI workflow, and the ESLint config
runs only manually via `npm run lint`. Pre-deploy verification is "does it
look right in the browser."

## 11. Mobile landscape is a custom layout, not a responsive one

The React app uses bespoke Tailwind variants (`mobile:`, `ls:`, `xs:`) rather
than relying on standard breakpoints. This produces a nice mobile experience
but means every new component needs to consider four layouts.

## 12. Accessibility is assumed, not audited

Semantic HTML is mostly present, but there's no formal a11y review. Focus
management around modal/sheet transitions (Onboarding, "More" sheet on
mobile) hasn't been traced end-to-end with a keyboard or screen reader.

---

## Things that are NOT limitations (despite looking like they might be)

- **The 64036 port choice** — it's arbitrary but deliberate; `predev` kills
  any existing process on it so restarts are clean.
- **No `.env.example` at the repo root** — the root vanilla app has no env
  vars; all config lives in `polyglot/.env.example`.
- **`service worker unregister` script in `index.html`** — intentional for
  dev. It nukes SWs and caches on every load so stale bundles don't haunt
  you during development.

---

Last updated: 2026-04-23.
