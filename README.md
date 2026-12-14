# 3D Stickman Video Studio

A code-first, premium-stylized 3D animation starter built with **Three.js + Vite**. The first proof-of-concept scene recreates the composition of the supplied reference: a warm yellow village house, terracotta roof, green shutters, flower boxes, a rooftop rotor, a leafy garden, and two simple rounded stick-characters standing on wooden stilts.

## What's included

- Real Three.js scene source (`src/scene/createVillageScene.js`)
- Browser preview studio with play/pause, timeline scrubbing, camera orbit and scene inspector
- Deterministic `window.renderAt(seconds)` timeline function for frame-accurate rendering
- Playwright + FFmpeg export script for a 15-second MP4 (`scripts/render-video.mjs`)
- 15-second storyboard (`storyboard/demo-15s.md`)
- User-supplied reference screenshot (`assets/reference/reference_scene.png`)
- Offline VTK fallback preview renderer (`scripts/render-preview-vtk.py`), used to produce the included preview video in this environment because the Three.js npm packages could not be downloaded here

## Requirements

- Node.js 20+
- npm
- FFmpeg available on PATH
- Chromium (installed by Playwright for the export script)
- Windows users can run `install-windows.bat`, then `start-windows.bat`; FFmpeg must also be installed and available on PATH.

## Run the Three.js studio

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. The scene is interactive: drag to orbit, scroll to zoom, use the timeline to scrub, and press Play to preview the 15-second motion.

## Export a 15-second MP4 from the actual Three.js project

```bash
npm install
npx playwright install chromium
npm run render
```

The export script renders 360 deterministic frames at 24 FPS and encodes:

```text
outputs/stickman-stilt-walker-threejs.mp4
```

The frame renderer opens a dedicated 1920 × 1080 render viewport and uses Chromium's software WebGL backend, so it can run without a dedicated GPU. For a production machine with a GPU, remove the SwiftShader launch flags in `scripts/render-video.mjs` if desired.

## Preview file in this handoff

`outputs/stickman-stilt-walker-threejs-preview.mp4` is the 15-second visual proof-of-concept generated with VTK in the current build environment. It is a 3D render of the same scene direction, but it is **not** a Three.js render. The fallback samples motion at 8 frames per second and encodes a 24 fps MP4 for convenient playback; the Three.js Playwright export renders every frame at the full 24 fps. The editable app and the production export path are Three.js. The preview fallback exists because this environment has no preinstalled Three.js package and outbound npm installation timed out.

## Project structure

```text
3d-stickman-video-studio/
├── assets/reference/reference_scene.png
├── outputs/
│   ├── preview-frame.png
│   └── stickman-stilt-walker-threejs-preview.mp4
├── scripts/
│   ├── render-preview-vtk.py
│   └── render-video.mjs
├── src/
│   ├── main.js
│   ├── styles.css
│   └── scene/createVillageScene.js
├── storyboard/demo-15s.md
├── index.html
├── install-windows.bat
├── start-windows.bat
├── render-windows.bat
└── package.json
```

## Current demo scope

This is the first environment + character + camera-motion prototype, not yet a full automatic script-to-video system. The next milestones are a reusable character rig, a larger motion library, scene JSON generated from narration, voice-over timing, reusable environment assets, and batch rendering.

## Character Rig + Motion Library (milestone 0.2)

A reusable articulated stickman rig is available:

- `src/character/stickmanRig.js` creates hips, torso, neck/head, shoulders, elbows, hips, knees and feet. Override jacket, pants, skin, hands, shoes and accent colors per character.
- `src/character/motionLibrary.js` provides deterministic procedural motions: `idle`, `walk`, `run`, `jump`, `fall`, `wave`, `point`, `panic`, `sit`, `climb`, and `stiltWalk`.
- `storyboard/motion-library.json` is the machine-readable catalogue for future script-to-scene generation.

Example:

```js
import { createStickmanRig } from './src/character/stickmanRig.js';
import { applyMotion } from './src/character/motionLibrary.js';
const hero = createStickmanRig(THREE, { jacket: '#1678e8' });
scene.add(hero);
applyMotion(THREE, hero, 'walk', 1.25, { speed: 1.1 });
```

The motion functions are deterministic: the same motion name and timestamp always reproduce the same pose, suitable for frame-by-frame video rendering and timeline scrubbing.

## Milestone 0.3 — Character Animation Playground

Run `npm run dev`, then open `http://localhost:5173/playground.html`.

Includes an orbitable Three.js character preview, 11 procedural motions, playback controls, timeline scrubbing, speed control, and live jacket/pants/head colour customization. Source: `src/character/` and `src/playground.js`.


## Milestone 0.4 — World & Object Interaction

Run `npm run dev`, then open `http://localhost:5173/world-playground.html`.

This prototype adds a stylized village environment (house, roof, windows, garden, trees, path and bench), a blue-hoodie character, and selectable crate/ball/barrel props. Select a prop and try grab, push, pull, throw or kick. Prop motion includes basic gravity, bounce and friction. Drag to orbit the camera and scroll to zoom.

Note: this is a prototype interaction layer, not a full rigid-body physics engine. Grab is a short scripted handoff; other actions use simple velocity integration.


## Milestone 0.5 — Scene Director (prototype)

Run `npm install` then `npm run dev`, and open `http://localhost:5173/director.html`.

Features:
- Paste narration or import TXT/SRT/Markdown.
- Optional audio upload; browser reads its duration and uses it as the target timeline length.
- Splits paragraphs into scene beats and estimates timing by word count.
- Rule-assisted suggestions for character action, camera framing, environment and props.
- Select and inspect individual scenes.
- Export an editable `stickman-scene-plan.json` with narration, timing, action, camera, environment, props, fps and resolution.

Important limitation: v0.5 is a local rule-assisted storyboard generator, not a connected Claude/OpenAI agent. It does not yet generate 3D assets, animate each planned scene automatically, or render a final full-length video from the JSON. The exported JSON is the contract for the next renderer/AI integration milestone.


## Milestone 0.6 — Production Pipeline Utilities

New:
- `storyboard/scene-plan.schema.json` defines the stable scene-plan contract.
- `scripts/validate-scene-plan.mjs` checks scene fields, timeline overlaps, duration consistency and project duration.
- `scripts/mux-voiceover.mjs` muxes a rendered silent MP4 with a voiceover file using FFmpeg.

Commands:
```bash
npm run validate-plan -- storyboard/scene-plan.json
node scripts/validate-scene-plan.mjs path/to/your-scene-plan.json
node scripts/mux-voiceover.mjs outputs/silent-video.mp4 voiceover.wav outputs/final.mp4
```

This milestone adds production validation and audio-mux utilities. It does not yet provide an AI model connection or fully automated scene-specific 3D staging. The current Three.js renderer still uses the existing demo village scene; scene-plan action/camera/prop directives are validated and preserved for the next renderer integration.


## Milestone 0.7 — Scene-to-3D Renderer

Run `npm install` and `npm run dev`, then open `http://localhost:5173/scene-renderer.html`.

- Import a JSON scene plan exported by Scene Director.
- Builds a procedural 3D environment per scene (village house, street, school, or open yard).
- Adds simple props based on plan identifiers (crate, ball, ladder, car, phone).
- Creates a reusable stickman rig and applies the requested motion for each scene.
- Provides scene selection, timeline scrubbing, playback and camera presets.

Limitations: this is a procedural scene renderer prototype. It maps known scene/prop keywords to built-in geometry; it is not generative 3D asset creation. Complex interactions, exact voice synchronization, full timeline MP4 export from imported plans, and arbitrary free-form camera directions remain future work.


## Milestone 0.8 — Continuity & MP4 Export

New:
- The Scene-to-3D renderer keeps one hero rig alive across scene changes rather than recreating the character every time.
- A simple continuity ledger tracks character position and held-prop state using narration/action keywords such as grab, pick up, carry, drop, put down and throw.
- A held prop remains visible across subsequent scenes until a release/drop cue is detected.
- Added `scripts/render-scene-plan.mjs` to render an imported JSON scene plan frame-by-frame through the browser and encode MP4 with FFmpeg. Optional voiceover can be muxed in the same export.

Usage:
```bash
npm install
npm run dev
# in another terminal:
node scripts/render-scene-plan.mjs storyboard/renderer-demo-plan.json
# with narration audio:
node scripts/render-scene-plan.mjs storyboard/renderer-demo-plan.json voiceover.wav outputs/final.mp4
```

Limitations: continuity is currently rule-based and supports a small set of held-prop cues. Character hand attachment, physically accurate collisions, dialogue-aware lipsync, arbitrary object interaction, and production-level automatic camera direction remain future improvements. The export pipeline requires Playwright Chromium and FFmpeg installed and available.


## Milestone 0.9 — Performance & Acting Pass

New prototype behaviors in the Scene-to-3D renderer:
- Detects simple narration/action cues for reaching, holding, throwing, pushing and pointing, then poses the right arm.
- Adds a second character when the narration mentions a friend, partner, talking, arguing, or helping.
- Applies basic happy, sad and surprised body/head poses from narration keywords.
- Keeps the same lead character rig alive across scene transitions.
- Continues to use deterministic scene-plan rendering and optional voiceover muxing from v0.8.

Limitations: these are rule-triggered procedural acting cues, not full hand IK, grasp constraints, rigid-body simulation, facial blendshapes or semantic AI direction. Partner staging is a simple second-character placeholder. Test imported plans in the browser before relying on final export.


## Milestone 1.0 — Character Acting & Interaction

This release adds a first production-oriented interaction pass:
- The character rig exposes a named right-hand anchor with a simple palm/finger shape.
- Held props attach to the hand anchor, instead of floating beside the character.
- Narration/action cues for grab, pick up, hold and carry keep the prop attached across scene transitions.
- Drop/throw cues detach the prop into the 3D scene; a basic gravity/bounce/friction simulation moves it until it settles.
- Right-arm poses respond to grab, throw, push and point cues.
- A second character can be staged for basic talk/help/partner cues.
- Existing scene-plan MP4 renderer and voiceover mux workflow remain available.

Known limitations:
- Interaction cues are keyword/rule based, not semantic AI understanding.
- The hand grip is a procedural attachment point, not full inverse-kinematics grasping.
- Throw/drop physics are simplified and do not include general rigid-body collision between arbitrary objects.
- Secondary character blocking is a simple placeholder, not coordinated two-character acting.
- Browser playback should be tested locally before production rendering.


## Milestone 1.1 — RTX 3060 Performance & Render Controls

New:
- Scene renderer requests a high-performance WebGL context and exposes Performance / Balanced / Quality viewport presets.
- Pixel ratio and shadow-map size are configurable to balance GPU load and visual quality.
- Live HUD reports detected WebGL renderer string when available, FPS, draw calls and triangle count.
- MP4 export probes the local FFmpeg encoder list and prefers `h264_nvenc` when present; if NVENC fails it retries with `libx264`.
- Added an automatic CPU fallback so the render does not depend on a particular FFmpeg build exposing NVENC.

Notes:
- NVENC availability depends on the installed FFmpeg build, NVIDIA driver and GPU support. Check with `ffmpeg -encoders` and `ffmpeg -h encoder=h264_nvenc`.
- WebGL viewport rendering uses the browser/GPU driver. The export script captures browser-rendered frames, then FFmpeg encodes the MP4; NVENC accelerates the encoding stage, not Three.js scene rendering.
- Performance presets affect interactive preview quality; export resolution is still determined by the Playwright viewport in `scripts/render-scene-plan.mjs`.


## Milestone 1.2 — Character Library, Facial Acting & Camera Director

New:
- `src/character/characterLibrary.js` contains five reusable visual presets: blue-hoodie hero, red-jacket friend, green mentor, dark rival and yellow worker.
- Scene character IDs select the matching preset while the same character rig persists between consecutive scenes.
- Stickman rigs now include eyebrows, eyes and a mouth with expression controls: neutral, happy, sad, angry, surprised, scared and confused.
- Narration keyword cues select a basic facial expression in the Scene-to-3D renderer.
- Camera director recognizes wide, close/push-in, side/tracking, over-the-shoulder, low-angle and high-angle shot descriptions.
- Existing quality presets, performance HUD, NVENC-first export with x264 fallback and scene-plan export remain.

Use character IDs in a scene plan:
`hero_blue_hoodie`, `friend_red_jacket`, `mentor_green`, `rival_dark`, `worker_yellow`.

Limitations: expressions are simple geometric face poses rather than facial blendshapes/lip-sync. Camera shot selection uses text keyword matching and fixed presets; it is not yet semantic AI cinematography. Characters are stylized procedural rigs and not motion-captured.


## Milestone 1.3 — Voice-over Lip Sync

New:
- Added a voice-over upload control to the Scene-to-3D Renderer.
- Browser decodes the selected audio and builds a short-window RMS amplitude envelope.
- The character mouth opens/closes from the measured audio energy while previewing or rendering.
- Preview playback starts/stops the voice-over with the scene timeline; scrubbing seeks the audio.
- `scripts/render-scene-plan.mjs <plan.json> <voiceover.wav> <output.mp4>` now loads the same voice-over into the browser before frame capture, so the mouth animation is baked into the rendered frames and the audio is muxed into the MP4.
- Added `setMouthOpen()` to the character rig API.

Important accuracy note: this is amplitude-based mouth animation, not phoneme/viseme recognition. It approximates speech rhythm but does not yet form accurate lip shapes for individual sounds. The face has simple geometric features, not detailed facial blendshapes.


## Milestone 1.4 — Approximate Visemes & Dialogue Speaker Tracks

New:
- Voice audio analysis now builds a 40 ms acoustic feature track (RMS energy, zero-crossing rate and coarse low/mid/high energy buckets).
- Maps audio windows to approximate mouth-shape labels: closed, A, E, O, F, M and rest.
- Scene plans can specify `speaker: "hero"` or `speaker: "partner"` and `speakers: ["hero","partner"]`.
- A partner character is created for scenes with two speakers or a `partnerCharacter` preset.
- During playback/render, the selected speaker receives the active mouth-shape track while the other character stays closed.
- Renderer displays the active speaker and estimated viseme.
- Added `storyboard/dialogue-lipsync-demo-plan.json` to test alternating hero/partner turns.

Lip-sync accuracy note: these visemes are acoustic heuristics, not actual phoneme/word alignment. For accurate lip-sync, the next step is forced alignment or speech-to-phoneme timing from a dedicated speech model. For best speaker turns, each dialogue turn should be a separate scene with its `speaker` field set. A single mixed voiceover track cannot reliably identify which character is speaking by itself.


## Milestone 1.5 — Timestamped Dialogue & Speaker Alignment

New:
- Scene Director detects imported SRT and parses exact cue start/end timestamps.
- Each subtitle cue becomes a timed scene beat rather than being re-timed by paragraph word count.
- Explicit speaker labels `[Hero]`, `[Partner]`, or `Friend:` are recognized. Unlabeled cues alternate Hero / Partner as a fallback; this is a convenience heuristic, not diarization.
- Generated scene plans include `speaker`, `speakers`, and `speechWindows` with cue timing and text.
- Scene renderer chooses the active speaker from the current speech window; the non-speaking character's mouth stays closed.
- Added `storyboard/dialogue-demo.srt` and a corresponding `dialogue-demo-plan.json`.

Usage:
1. Open `director.html`.
2. Import an SRT file with Load script.
3. Click Generate scene plan.
4. Export JSON.
5. Open `scene-renderer.html`, import the JSON, load the matching voice-over, and preview/render.

Accuracy note: SRT timestamps align subtitle cues, not individual phonemes. If an SRT does not contain speaker labels, alternating speakers may be wrong. True speaker diarization and phoneme-level alignment require a dedicated speech model/tool and are not included in this local-only build.


## Milestone 1.6 — Dialogue Acting & Speaker Review

New:
- Scene Director now exposes a per-scene Speaker selector (Hero / Partner) and Gesture selector (Auto, Talk with hands, Nod, Shake head, Point, Shrug, Listen).
- Speaker and gesture assignments are editable before exporting the scene plan.
- SRT import continues to preserve subtitle cue timestamps and speaker labels; unlabeled cues still use an alternating fallback and should be reviewed.
- Added SRT export with explicit `[HERO]` / `[PARTNER]` labels from the edited scene plan.
- Scene renderer applies simple procedural conversational gestures and listening poses to the active and non-active speaker.
- Added a per-scene `gesture` field to scene plans.

Important limitation:
- This version does not perform true speaker diarization from a mixed audio track. It provides SRT-label parsing and a manual speaker review/edit workflow. Reliable automatic diarization requires a dedicated speech model or separate speaker audio stems.
- Gesture and gaze are procedural approximations, not motion capture or physically accurate acting.


## Milestone 1.7 — Script-to-Scene Director

New local, rule-assisted story analysis:
- Character cast editor accepts `character_id, Display Name` rows.
- Scene analysis detects known cast names and explicit speaker prefixes.
- Infers action, emotion, gesture, camera framing, environment and props from narration cues.
- Generates scene plans with character IDs, speaker, partner preset, emotion and gesture.
- SRT import keeps original cue timing while applying the same scene analysis to each cue.
- Per-scene editing now includes speaker, gesture and emotion controls before JSON export.
- Renderer reads scene emotion, gesture and partner character preset.

Important limitation: this is a local heuristic director, not a connected LLM/AI service. It cannot truly understand arbitrary story semantics, identify speakers from mixed audio, or reliably infer every character/action. Always review scene assignments before rendering. No API key or external model call is used.


## Milestone 1.8 — Optional AI Provider Integration

The Scene Director now supports an optional real AI storyboard request:
- OpenAI via the Responses API (`POST https://api.openai.com/v1/responses`).
- Anthropic Claude via the Messages API (`POST https://api.anthropic.com/v1/messages`).
- Select provider, enter the model ID and paste an API key in the Scene Director.
- Click **Analyze with AI** to send the script, cast, tone and target duration to the provider.
- The response is parsed and normalized into the Studio scene-plan structure. Invalid/missing scene fields receive safe defaults.
- The local heuristic **Generate with local rules** remains available without an API key.
- API key is not stored in browser localStorage or written to a file. It is sent only in the request body to the local Vite middleware, used in memory for the upstream request, and not logged. The API middleware rejects non-loopback requests.

Setup:
1. Run `npm install`.
2. Run `npm run dev`.
3. Open `http://localhost:5173/director.html`.
4. Choose OpenAI or Anthropic, enter the model ID and API key, then click Analyze with AI.
5. Review the generated scenes before exporting JSON.

Provider requirements:
- You must have your own active provider account, API key, and billing/quota configured. ChatGPT/Claude subscriptions do not automatically include API credits.
- Model IDs vary by provider account and availability. Enter a model ID supported by your account.
- Sending a script to a provider transmits that script to the provider and may incur API charges. Do not submit confidential material unless permitted.

The integration uses OpenAI's Responses API and Anthropic's Messages API. This is an optional user-initiated API connection; it is not a built-in ChatGPT/Claude subscription connection. AI output must be reviewed. The local rule-based generator continues to work offline.


## v1.9.2 — Bug fixes

Fixed:
- **Scene switching crash** in the Scene-to-3D Renderer (`ReferenceError: m is not defined` when leaving the first scene). Multi-scene plans now preview and export correctly; removed characters/props are disposed to avoid GPU memory leaks.
- **MP4 export framing**: `scene-renderer.html?render=1` is a dedicated export view. The canvas fills the browser viewport, which the export script sizes from the plan's `resolution` (default 1920×1080), and the scene label / time / performance overlays are no longer burned into the video. The script checks the canvas size before rendering.
- **Export reliability**: each frame is drawn before it is captured; thrown/dropped props move with timeline time, so two exports of the same plan give identical frames; the export stops on the first browser error instead of encoding broken frames; the script starts and stops its own Vite server (no orphaned server on Windows, no need to run `npm run dev` first).
- **NVENC detection**: `h264_nvenc` is now actually used when FFmpeg lists it (falls back to libx264 if encoding fails).
- **Speaker assignment** in Scene Director: plain narration is spoken by the hero (it was always assigned to the partner), and a partner is only staged when the scene needs one. The first cast row is the main character; `Name:` / `[Name]` at the start of a line marks the speaker.
- **Default cast list** now has one character per line (it was a single line with literal `\n`).
- SRT labels containing the letter "b" (e.g. "Bob") are no longer forced to the partner.
- `npm run audit` works on Windows; `validate-scene-plan` prints one error per line.

Export notes:
- If Playwright's Chromium is not installed, the export uses the Microsoft Edge or Google Chrome already on the PC.
- WebGL renders on the CPU (SwiftShader) by default. To try the graphics card, set `STICKMAN_GPU=1` before running the export, e.g. in PowerShell: `$env:STICKMAN_GPU='1'; node scripts/render-scene-plan.mjs plan.json`.

Not changed yet: the local rule-based Director only understands English keywords; Vietnamese scripts need the AI provider path for now.


## v1.9.3 — Characters face the camera

Fixed:
- **Characters had their backs to the camera** in every Scene-to-3D Renderer shot, so faces, expressions and lip-sync were never visible. Characters now face the viewer; during walk/run/stilt-walk scenes the hero faces the direction of travel (no more sideways sliding); in dialogue the speaker and listener turn slightly towards each other. Thrown props leave from the hero's side in the direction the hero is facing.
- **"Analyze with AI" failed when the AI response had no scene `title`** ("Cannot read properties of undefined"), even though the provider call had succeeded. The server now derives a title from the first words of the narration (or "Scene N"), and the Director no longer crashes on missing text fields.
