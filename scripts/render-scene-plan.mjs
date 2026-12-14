// Renders a scene-plan JSON frame by frame through scene-renderer.html and encodes an MP4.
// Usage: node scripts/render-scene-plan.mjs <plan.json> [voiceover.wav] [output.mp4]
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, rm, access, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startViteServer, launchBrowser } from './render-utils.mjs';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const planPath = resolve(process.argv[2] || 'storyboard/renderer-demo-plan.json');
const audio = process.argv[3] ? resolve(process.argv[3]) : null;
const out = resolve(process.argv[4] || 'outputs/scene-plan-render.mp4');
await access(planPath);
if (audio) await access(audio);

const meta = JSON.parse(await readFile(planPath, 'utf8'));
if (!Array.isArray(meta.scenes) || !meta.scenes.length) throw new Error('Scene plan has no scenes.');
// H.264 / yuv420p needs even dimensions.
const even = n => Math.max(2, Math.round(n / 2) * 2);
const width = even(Number(meta.resolution?.width) || 1920);
const height = even(Number(meta.resolution?.height) || 1080);
const fps = Math.min(60, Math.max(1, Number(meta.fps) || 30));
const duration = Number(meta.duration) || Number(meta.scenes.at(-1).end);
const total = Math.ceil(fps * duration);

const probe = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' });
if (probe.error) throw new Error('FFmpeg was not found on PATH. Install FFmpeg first.');
const hasNvenc = /\bh264_nvenc\b/.test(probe.stdout || '');

const frames = join(root, 'outputs', 'plan-frames');
await rm(frames, { recursive: true, force: true });
await mkdir(frames, { recursive: true });
await mkdir(dirname(out), { recursive: true });

let server;
let browser;
try {
  server = await startViteServer(root);
  const launched = await launchBrowser();
  browser = launched.browser;
  console.log(`Rendering ${total} frames · ${width}x${height} · ${fps} FPS · ${launched.label}`);

  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(`${server.url}/scene-renderer.html?render=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.renderSceneAt === 'function');
  await page.locator('#plan-file').setInputFiles(planPath);
  await page.evaluate(() => window.planReady);
  if (audio) {
    await page.locator('#voice-file').setInputFiles(audio);
    await page.evaluate(() => window.lipSyncReady);
  }
  const [canvasWidth, canvasHeight] = await page.evaluate(() => {
    const canvas = document.querySelector('#stage canvas');
    return [canvas.width, canvas.height];
  });
  if (canvasWidth !== width || canvasHeight !== height) {
    throw new Error(`Render canvas is ${canvasWidth}x${canvasHeight}, expected ${width}x${height}.`);
  }

  const canvas = page.locator('#stage canvas');
  for (let i = 0; i < total; i++) {
    await page.evaluate(t => window.renderSceneAt(t), i / fps);
    // Stop on the first browser error instead of silently encoding broken frames.
    if (pageErrors.length) throw new Error(`Browser error at frame ${i} (${(i / fps).toFixed(2)}s): ${pageErrors[0]}`);
    await canvas.screenshot({ path: join(frames, `frame_${String(i).padStart(6, '0')}.png`) });
    if (i % 150 === 0) console.log(`Rendered ${i}/${total}`);
  }
  console.log(`Rendered ${total}/${total}`);
  await browser.close();
  browser = null;

  const encode = useNvenc => new Promise((resolveCode, reject) => {
    const args = ['-hide_banner', '-loglevel', 'warning', '-stats', '-y', '-framerate', String(fps), '-i', join(frames, 'frame_%06d.png')];
    if (audio) args.push('-i', audio, '-map', '0:v:0', '-map', '1:a:0');
    if (useNvenc) args.push('-c:v', 'h264_nvenc', '-preset', 'p5', '-tune', 'hq', '-rc', 'vbr', '-cq', '19', '-b:v', '0');
    else args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '18');
    if (audio) args.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
    args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', out);
    const proc = spawn('ffmpeg', args, { stdio: 'inherit' });
    proc.on('error', reject);
    proc.on('close', resolveCode);
  });
  let usedNvenc = hasNvenc;
  let code = await encode(hasNvenc);
  if (code !== 0 && hasNvenc) {
    console.warn('NVENC failed on this FFmpeg/driver build; retrying with CPU x264.');
    usedNvenc = false;
    code = await encode(false);
  }
  if (code !== 0) throw new Error(`ffmpeg exited ${code}`);
  console.log(`Created ${out} · ${width}x${height} · ${usedNvenc ? 'NVENC (GPU)' : 'libx264 (CPU)'} encoder`);
} finally {
  if (browser) await browser.close();
  server?.stop();
  await rm(frames, { recursive: true, force: true });
}
