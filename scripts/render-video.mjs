import { spawn } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startViteServer, launchBrowser } from './render-utils.mjs';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const outputDir = join(root, 'outputs');
const framesDir = join(outputDir, 'frames');
const outputFile = join(outputDir, 'stickman-stilt-walker-threejs.mp4');
const fps = 24;
const duration = 15;
const totalFrames = fps * duration;

await mkdir(outputDir, { recursive: true });
await rm(framesDir, { recursive: true, force: true });
await mkdir(framesDir, { recursive: true });

let server;
let browser;
try {
  server = await startViteServer(root);
  const launched = await launchBrowser();
  browser = launched.browser;
  console.log(`Rendering ${totalFrames} frames with ${launched.label}`);
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('console', msg => { if (msg.type() === 'error') console.error('[browser]', msg.text()); });
  page.on('pageerror', error => console.error('[pageerror]', error.message));
  await page.goto(`${server.url}/?render=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.renderAt === 'function', null, { timeout: 30000 });
  const canvas = page.locator('#stage canvas');
  for (let frame = 0; frame < totalFrames; frame++) {
    const t = frame / fps;
    await page.evaluate(time => window.renderAt(time), t);
    await canvas.screenshot({ path: join(framesDir, `frame_${String(frame).padStart(5, '0')}.png`) });
    if (frame % 60 === 0) console.log(`Rendered ${frame}/${totalFrames} frames`);
  }
  await browser.close();
  browser = undefined;

  const ffmpeg = spawn('ffmpeg', ['-y', '-framerate', String(fps), '-i', join(framesDir, 'frame_%05d.png'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputFile], { stdio: 'inherit' });
  const code = await new Promise((resolveCode, reject) => {
    ffmpeg.on('error', reject);
    ffmpeg.on('close', resolveCode);
  });
  if (code !== 0) throw new Error(`ffmpeg exited with code ${code}`);
  await rm(framesDir, { recursive: true, force: true });
  console.log(`Created ${outputFile}`);
} finally {
  if (browser) await browser.close();
  server?.stop();
}
