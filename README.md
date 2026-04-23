# PolyGlot

A multilingual vocabulary learning app with SRS, AI tutoring (Ollama), and
Firebase-backed progress sync. Supports English, Japanese, Korean, Chinese,
German, Spanish, French, Italian, Portuguese, and Russian.

## Repository layout

This repo currently contains **two implementations** of the same app:

| Path | What it is | Status |
| ---- | ---------- | ------ |
| `/` (root) | Original vanilla JS + Vite prototype | Legacy — kept for reference |
| `/polyglot/` | React 19 + React Router 7 rewrite | Active development |

New work should target `polyglot/`. The root prototype still builds and runs
but will not receive new features. See [KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md)
for the full state of the project.

## Quick start (React app — recommended)

```bash
cd polyglot
cp .env.example .env   # then fill in Firebase values
npm install
npm run dev
```

Dev server listens on `http://localhost:64036` (auto-killed on restart via
the `predev` script).

## Quick start (vanilla JS root — legacy)

```bash
npm install
npm run dev
```

The root app reads data from the bundled `vocab041126-default-rtdb-export.json`
(an 8 MB Firebase export) and stores SRS progress in `localStorage` only — no
Firebase sync. AI features require a separately configured Ollama endpoint.

## Environment variables

Firebase credentials for the React app live in `polyglot/.env`. The repo ships
a template at `polyglot/.env.example`:

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_DATABASE_URL=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

The `.env` file is gitignored. `polyglot/src/firebase.js` will throw at startup
if any key is missing, so configuration errors surface immediately.

> **Note on Firebase keys:** Firebase web API keys are designed to be shipped
> in client code and are not secrets on their own — access is gated by Firebase
> security rules on the Realtime Database. Using `.env` here is about hygiene
> (separating config from code, easier rotation, not committing per-environment
> values) rather than secrecy. Make sure your RTDB rules enforce auth on writes.

## AI (Ollama) setup

Both apps can talk to a local or cloud Ollama endpoint:

- **Local** — install [Ollama](https://ollama.ai) desktop, or run
  `ollama-4-android` on a phone and point the app at its LAN address.
- **Cloud** — point at `https://chat.ollama.com` and provide an API key.

Configure via the in-app Settings page (React version) or the Settings
section of the vanilla app. The React app stores endpoint + API key + model
in Firebase per user; the vanilla app stores them in `localStorage`.

## Data

`vocab041126-default-rtdb-export.json` (8 MB, ~50k vocab rows + ~2k CJK
characters) is bundled into the build. It's a snapshot export of the
Firebase Realtime Database and is served as a static asset. See
[KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md) for why this is shipped as
a static file instead of fetched at runtime.

## Scripts

From `polyglot/`:

| Command | Purpose |
| ------- | ------- |
| `npm run dev` | Start Vite dev server (port 64036) |
| `npm run build` | Production build into `polyglot/dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint |

## License

Private project — no license granted.
