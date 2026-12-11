# GLASSLINE 2.1

A local-first editing workspace for reviewing frontend changes across Git revisions. Follow a route through the commit filmstrip, compare its actual captures, focus a changed region, and export the evidence for a coding agent. The review happens on your machine and requires no account or paid service.

[Watch “Spot the Bug” · 22 seconds](https://github.com/saveasguest/glassline/releases/download/v2.1.0/GLASSLINE-Spot-the-Bug.mp4) · [Get the release](https://github.com/saveasguest/glassline/releases/tag/v2.1.0)

## Try the demo

Download [the offline demo from GitHub Releases](https://github.com/saveasguest/glassline/releases/tag/v2.1.0), then open the standalone HTML in a modern browser. The four-route Forma Supply project, screenshots, diff metadata and artwork are embedded. The offline edition supports scrub, replay, inspection and ZIP export. Repository capture runs in the locally served edition.

## Run the full application

Use Node 22.12+ or Node 24, npm, and Git. Extract the source ZIP and open a terminal **in the folder containing package.json**.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, normally **http://localhost:3000**. Demo review works immediately. Before capturing your own project, install Chromium with `npx playwright install chromium`. On Linux, run `npx playwright install --with-deps chromium` if system libraries are missing. An existing Chromium installation can be selected with `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

For a built local installation, use `npm run build` followed by `npm start`. Both dev and preview include the local API. Serving only the static build supports neither repository access nor capture.

## Review and replay

- Select a route in the left dock. Toggle the dock label control and the Inspector independently.
- Drag the filmstrip playhead, click a thumbnail, or use the arrow keys. With the slider focused, Home and End jump to the endpoints.
- Play forward or backward and choose 0.5×, 1×, 2× or 4×. Playback skips missing captures and stops at the end. Present hides secondary panels. Esc exits presentation.
- Switch among Before, After, Split, Wipe, Diff and Heatmap, or press 1–6. Wipe opens by default. Drag its handle or use the focused slider's arrow keys.
- Fit contains the evidence, Fill crops the edges to fill the viewport, and Actual size maps one source pixel to one CSS pixel at 100%. Drag the image to pan. Zoom, reset and fullscreen are in the viewer header. Split panes share scale and pan.
- Select an inspector region to inspect its numbered bounds in both captures. Use Return to view to restore your previous camera. The heatmap highlights **changes in local edge contrast** over the after capture. Amber cells emphasize detail changes relative to the strongest cell in that image. Dashed boxes show annotated or detected regions.
- Export review downloads a ZIP with original before, after and pixel-diff PNGs, a portable manifest, a changed-file list and an actionable Markdown brief. Images retain their capture resolution. The bundle includes no project source or environment-file contents. Review visible screenshot content before sharing.

## Connect and capture

Choose **Connect repository**, enter an absolute local Git path, a loopback server URL and one route per line. Refresh history reads the latest 18 first-parent commits.

**Selected commit pair** creates temporary detached worktrees, runs each revision using Vite, and captures each configured route with Playwright. This supports trusted root-level Vite apps with compatible dependencies installed in the project's root. Worktrees are removed after capture. Each image is keyed by project, revision and route.

**Running dev server** captures a clean current HEAD from a server you run yourself. It is useful for other frameworks. The user must ensure that server serves the checkout being recorded. The first available history entry is a baseline. A comparison requires captures for the selected and preceding revisions.

## Architecture and storage

| Area                                                          | Files                                                                 |
| ------------------------------------------------------------- | --------------------------------------------------------------------- |
| Workspace, project config and inspector                       | `src/App.tsx`                                                         |
| Filmstrip, transport, accessible continuous scrubbing         | `src/Filmstrip.tsx`                                                   |
| Synchronized canvas, wipe, zoom and region focus              | `src/Canvas.tsx`                                                      |
| Evidence requests, decode and adjacent preload                | `src/evidence.ts`                                                     |
| AQUA 2000 design and motion tokens                            | `src/aqua-tokens.css`, `src/aqua.css`                                 |
| Portable agent handoff                                        | `src/export.ts`, `src/portable.ts`                                    |
| Git, configuration, screenshots, worktrees and pixel analysis | `server/git.ts`, `store.ts`, `capture.ts`, `historical.ts`, `diff.ts` |
| Demo layouts and seed capture                                 | `scripts/storefront.ts`, `scripts/seed.ts`                            |

Project metadata, screenshots, diffs and comparison caches live under `.glassline/`. Override with `GLASSLINE_DATA`. The default service binds to loopback. Use one server per data directory. New captures invalidate the comparison cache via source timestamps and sizes.

## Rebuild the evidence

```sh
npm run seed
npm run build
npm start
```

In a second terminal run `npm run qa` for browser checks and screenshots. Set `GLASSLINE_TEST_URL` for a non-default origin. `node scripts/profile.mjs http://127.0.0.1:3000 after` measures the scrub scenario. After building, `node scripts/offline.mjs` writes the standalone HTML under `release/v2.1/`.

## Limits and next steps

Forma Supply's five revisions and changed-file associations are simulated. The PNGs are real Playwright renders of the fixture at 1200 × 620. The product detail route deliberately clips the purchase button on the final revision. Real projects use Git metadata, 1440 × 1000 viewport captures and image-space regions. Component attribution requires source inspection.

The MVP uses manual refresh, explicit routes, one capture viewport and normal page-load readiness. Dependency changes, authentication, asynchronous data and long pages need project-specific setup. Cold pixel comparisons run in a bounded worker queue. The roadmap prioritizes Windows installation testing, capture profiles, queued capture on commit, and verified DOM-to-source attribution.

See the [release checks](release/v2.1/NOTES.md) and [artwork inventory](docs/glass-assets.md).

The review archive includes the standalone demo, current screenshots, motion recording and an example Product agent handoff under `release/v2.1/`. The full application and npm lockfile are at the archive root. See `release/v2.1/NOTES.md` for the test matrix, performance measurements and platform limits.
