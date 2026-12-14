# v1.9 Full Workflow Audit Report

## Scope
Inspected the v1.9 ZIP source, ran Node syntax checks on all JavaScript/MJS files, checked HTML-to-JS selector references, ran the included scene-plan validator on three bundled demo plans, and attempted dependency installation to execute the browser render pipeline.

## Passed
- All JavaScript and MJS files pass `node --check`.
- No missing DOM IDs were found for selectors used by `src/director.js` and `src/scene-renderer.js`.
- Bundled plans pass `scripts/validate-scene-plan.mjs`:
  - `script-to-scene-demo-plan.json` (4 scenes, 24s, 30 FPS)
  - `dialogue-demo-plan.json` (4 scenes, 9.5s, 30 FPS)
  - `continuity-demo-plan.json` (4 scenes, 18s, 24 FPS)
- The Vite middleware source contains both `/api/scene-plan` and `/api/scene-review` endpoints and rejects non-loopback requests.
- The ZIP archive integrity check passes.

## Issues / limitations found
1. `package.json` still declared version `1.8.0` even though the delivered archive was labelled v1.9. Corrected to `1.9.1` in this patch.
2. A real end-to-end browser render could not be completed in this environment because `npm install` did not finish before the execution time limit. Therefore Vite, Three.js, Playwright Chromium and the MP4 export were not runtime-verified here.
3. The AI API paths were not called against OpenAI or Anthropic because no user API key was supplied. Provider response compatibility, account model access and billing remain unverified.
4. The AI continuity review is advisory. The user must inspect proposed corrections before applying them.
5. The lip-sync remains acoustic approximation, not phoneme-level alignment or speaker diarization.

## Required local test on Windows
1. Extract the ZIP.
2. Run `install-windows.bat` and wait for npm to finish.
3. Run `npm run audit`.
4. Run `npm run dev`.
5. Open `http://localhost:5173/director.html`, generate a plan (local rules or user's own API key), run local continuity audit, export JSON.
6. Open `http://localhost:5173/scene-renderer.html`, import the JSON and a voice-over.
7. Run `node scripts/render-scene-plan.mjs storyboard/script-to-scene-demo-plan.json voiceover.wav outputs/full-test.mp4`.
8. Confirm MP4 playback, audio duration, scene changes, character identity, props and mouth motion.

## Honest status
Source-level and data-level checks passed. Full runtime/video export is **not yet confirmed**. This report deliberately does not claim a rendered test video was produced.
