# Deployment Guide (Vercel & Static Hosting)

CUBEX is a static client-side single-page application (SPA) built with **Vite** and deployed on **Vercel**.

---

## 1. Vercel Production Configuration ([vercel.json](vercel.json))

| Setting | Value |
|---|---|
| Framework Preset | `vite` |
| Build Command | `npm run build` (`tsc -b && vite build`) |
| Output Directory | `dist` |
| Package Manager | `npm` (`package-lock.json`) |
| Node Runtime | Node.js `>= 20` |

---

## 2. Environment Variables

- **Production Requirements**: **None.** CUBEX executes completely in the browser (React UI + WebGL + ES Module Web Worker) with zero backend APIs, databases, or secret keys.
- **Optional Local Overrides**: Local `.env*` files are ignored by `.gitignore`; none are required to run `npm run dev`, `npm test`, or `npm run build`.

---

## 3. HTTP Security Headers (`vercel.json`)

`vercel.json` configures the following headers on `/(.*)`:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Content-Security-Policy`:
  ```text
  default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
  ```
  - Note `worker-src 'self' blob:` is required so the bundled ES Web Worker (`dist/assets/solver.worker-*.js`) loads cleanly under CSP.
  - Note `https://fonts.googleapis.com` and `https://fonts.gstatic.com` allow optional font loading declared in `index.html`.

---

## 4. Web Worker & `cubejs` ES Module Bundling (`vite.config.ts`)

`cubejs@1.1.0` ships CoffeeScript-compiled UMD/IIFE modules (`lib/cube.js` and `lib/solve.js`) referencing top-level `this.Cube` inside `}).call(this)`. In strict-mode Vite/Rollup ES bundles (both main bundle and `worker.format = 'es'`), top-level `this` is `undefined`.

`vite.config.ts` applies `cubejsGlobalThisPlugin()` (`enforce: 'pre'`) to both `plugins` and `worker.plugins` to rewrite `this.Cube` and `.call(this)` to `globalThis.Cube` / `.call(globalThis)`. Manual Rollup chunk splitting separates `three-vendor` and `react-vendor` from core application chunks and `solver.worker`.

---

## 5. Cross-Origin Isolation (`SharedArrayBuffer`) Note

CUBEX currently communicates between the main thread and `solver.worker.ts` using standard structured-cloning `postMessage`, and does **not** use `SharedArrayBuffer` or Atomics. Therefore, `Cross-Origin-Opener-Policy` (`COOP`) and `Cross-Origin-Embedder-Policy` (`COEP`) headers are **not required**.

If `SharedArrayBuffer` (e.g., WASM pthreads) is added in a future release, add to `vercel.json`:
```json
{ "key": "Cross-Origin-Opener-Policy", "value": "same-origin" },
{ "key": "Cross-Origin-Embedder-Policy", "value": "require-corp" }
```
(and mirror external font/asset CORS policies accordingly).

---

## 6. SPA Routing

CUBEX renders a single view rooted at `/` (`MainLayout`) with modal drawers rather than multi-path URL routes, so extra `rewrites` in `vercel.json` are unnecessary. If client-side path routing (`react-router`) is ever added later, add a fallback rewrite from `/((?!assets/).*)` to `/index.html`.

---

## 7. Verification & Troubleshooting

### Pre-Deploy Local Check
```bash
npm ci
npm test
npm run build
npm run preview
```

### Troubleshooting
- **Blank Screen on Production Deploy**:
  1. Check browser DevTools console for Web Worker / module errors (`this` undefined inside UMD dependencies) and verify `cubejsGlobalThisPlugin` is present in both `plugins` and `worker.plugins` in `vite.config.ts`.
  2. Check CSP violations if adding external fonts, scripts, or workers; `worker-src 'self' blob:` must stay intact for `solver.worker.ts`.
- **Three.js WebGL Context Failure**: On browsers or headless VMs without WebGL, `CubeScene.tsx` renders a non-blocking WebGL fallback panel rather than crashing the application.
