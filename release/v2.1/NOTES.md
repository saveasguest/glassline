# GLASSLINE 2.1 review

Extract the ZIP. Open **release/v2.1/GLASSLINE-V2.1.html** for an immediate offline review, or run the commands in the root README from the folder containing package.json to connect a local repository. The app labels Forma Supply as demo history.

## Start with the Product comparison

Select Product and revision 05. Compare 8b2e4f1 with a97c3de. The inspector reports 8,427 changed pixels out of 744,000 (1.13%). Choose the lower-right region marked **Touches right edge**. Both panes show region 2 at x 1142, y 406, width 58 and height 42 in the original 1200 × 620 captures. The earlier image shows more of the purchase control. Its right portion is clipped in the later image. The fixture intentionally introduces this change. The measured rectangle describes changed pixels. Confirm any component association in source.

- **product-regression.png** shows the final capture in After mode.
- **product-edge-focus.png** shows the same numbered region in both images. Return to view restores the previous camera.
- **product-agent-review.zip** is the actual UI export. Give this smaller archive to a coding agent for the focused review. It includes original before, after and diff PNGs, a Markdown brief, a manifest and related file leads.
- **workspace-1920.png**, **workspace-1440.png**, **workspace-1280.png** and **workspace-390.png** show the workspace at each requested width.
- **glassline-motion.mp4** shows the pointer scrubbing and reversing, playback, Product inspection and downloading the review. Recorded in real time from headed Chromium on an isolated Linux virtual display, with a visible cursor overlay. The 1280 × 720 recording spans 17.55 s and contains 1,051 frames at a nominal 60 fps (59.89 fps average).
- The artwork directory in the archive contains the generated PNG originals and WebP derivatives. See **glass-assets.md** for placement, artwork prompts and slot behavior. This pass reuses the V2 art.

## Results

A clean Linux directory with Node 24.22.3 completed npm ci, npm run build and npm run dev. Chromium opened the demo, exercised all six modes and downloaded the review. Build runs TypeScript checking. Additional checks covered the production server, the self-contained offline demo with external requests blocked, delayed route responses, empty and single-commit Git histories, mobile navigation, resize, dock and inspector toggles, reduced motion, keyboard navigation, playback, fullscreen and export. A fixture with 18 actual Git commits was captured using detached worktrees. The Product export test matched all three image files byte for byte and checked route, hash pair, dimensions and selected bounds. The privacy test exercised query strings and common credential filenames. Screenshot content and commit messages still require human review before sharing.

At 1440 × 900 the initial 55.11 px cap-to-card discrepancy fell to 0 px. Alignment stayed within 2 CSS px across all four tested widths and after tested layout changes. The active After material stayed on its button across 15 sampled animation frames. Capture readiness and export eligibility follow the displayed pair. Stale requests from a previous route could not re-enable baseline export.

| Linux Chromium run at 1440 × 900 | p95 interval | Over 25 ms | Requests / metadata | Input → thumb p95 | Target → capture p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| V2 reference | 16.8 ms | 1 / 231 | see previous release | — | — |
| V2.1 original three 36-step round trips | 16.8 ms | 0 / 219 | 2 / 1 | — | — |
| V2.1 demo with instrumentation | 16.8 ms | 0 / 224 | 2 / 1 | 13.8 ms | 16.4 ms |
| V2.1 18-commit repo with edge-scroll holds | 16.8 ms | 0 / 403 | 22 / 11 | 14.2 ms | 10.1 ms |

Input delay measures event timestamp to observed thumb style mutation, with 181 demo and 214 long-history samples. Capture delay measures a target change to a matching displayed capture for completed transitions, with 25 and 48 samples respectively. These browser measurements exclude physical display latency. Timing varies by machine. The cold comparison test measured 341 ms total with a 321 ms concurrent project-list request before isolation. With the bounded worker queue, the cold job took 489 ms and the slowest concurrent request took 19 ms across 43 probes. The tradeoff here was worker startup time for a responsive API. The JSON files alongside this report contain the measurements.

## Implementation inventory

- **src/Filmstrip.tsx** measures centers once per layout and uses them for drawing, hit testing and scroll. It handles interpolated replay, pointer capture, immediate drag, keyboard input and thumb settling.
- **src/App.tsx**, **src/Canvas.tsx**, **src/aqua.css** update the review toolbar, export gating, status, inspector order, focus camera, selected modes and responsive layout.
- **src/regions.ts**, **src/export.ts**, **src/portable.ts** translate selected bounds into original-image coordinates and package review evidence.
- **server/api.ts**, **server/comparison-queue.ts**, **server/comparison-worker.mjs**, **server/diff.ts**, **server/diff-kernel.mjs**, **server/diff-kernel.d.mts** isolate comparison work and report bounds derived from changed pixels. **server/git.ts** supports empty history.
- **public/demo/** contains refreshed comparison metadata for Collection, Product and About. The original capture and diff PNGs are preserved.
- **scripts/qa-v2.mjs**, **scripts/qa-layout.mjs**, **scripts/qa-readiness.mjs**, **scripts/offline.mjs**, the package manifests, README and asset guide cover validation and packaging.

## Release status

Windows installation and first review still need verification on a clean Windows machine. macOS and physical touch input were also untested in this pass. Native capture currently assumes compatible installed dependencies in trusted root-level Vite projects. The working-server option supports manual capture of the current clean HEAD. Suggested launch priorities are Windows first-run validation, clearer project-specific capture readiness settings, and optional verified DOM evidence for component-level explanations.
