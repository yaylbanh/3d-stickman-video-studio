// Shared helpers for the frame-by-frame MP4 export scripts.
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { chromium } from 'playwright';

const stripAnsi = text => text.replace(/\x1b\[[0-9;]*m/g, '');

// Starts this project's Vite dev server as a direct child process (no npm/cmd wrapper), so stop()
// really ends it on Windows instead of leaving an orphaned server behind. Vite picks the next free
// port if the preferred one is busy; the URL it prints is the one returned.
export async function startViteServer(root, preferredPort = 5180) {
  const viteBin = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
  const proc = spawn(process.execPath, [viteBin, '--host', '127.0.0.1', '--port', String(preferredPort)], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  const url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Vite did not start within 30 s.\n${stripAnsi(log)}`)), 30000);
    const onData = chunk => {
      if (log.length < 20000) log += chunk.toString();
      const match = stripAnsi(log).match(/http:\/\/127\.0\.0\.1:(\d+)/);
      if (match) { clearTimeout(timer); resolve(`http://127.0.0.1:${match[1]}`); }
    };
    proc.stdout.on('data', onData);
    proc.stderr.on('data', onData);
    proc.on('error', err => { clearTimeout(timer); reject(err); });
    proc.on('exit', code => { clearTimeout(timer); reject(new Error(`Vite exited early (code ${code}).\n${stripAnsi(log)}`)); });
  });
  return { url, stop: () => { if (proc.exitCode === null) proc.kill(); } };
}

// Launches a headless browser for rendering. Tries Playwright's own Chromium first, then the
// Microsoft Edge / Google Chrome already installed on the machine, so export works on a normal
// Windows PC even before `npx playwright install chromium` has been run.
// WebGL runs on the CPU (SwiftShader) by default, which works everywhere; set STICKMAN_GPU=1 to
// let the browser use the graphics card instead.
export async function launchBrowser() {
  const useGpu = process.env.STICKMAN_GPU === '1';
  const args = ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'];
  if (!useGpu) args.push('--use-gl=angle', '--use-angle=swiftshader');
  const candidates = [
    { label: 'Playwright Chromium' },
    { label: 'Microsoft Edge', channel: 'msedge' },
    { label: 'Google Chrome', channel: 'chrome' },
  ];
  const failures = [];
  for (const candidate of candidates) {
    try {
      const browser = await chromium.launch({ headless: true, args, ...(candidate.channel ? { channel: candidate.channel } : {}) });
      return { browser, label: `${candidate.label} · ${useGpu ? 'GPU WebGL' : 'software WebGL'}` };
    } catch (error) {
      failures.push(`${candidate.label}: ${String(error.message).split('\n')[0]}`);
    }
  }
  throw new Error(`No browser available for rendering. Run "npx playwright install chromium" or install Microsoft Edge / Google Chrome.\n- ${failures.join('\n- ')}`);
}
