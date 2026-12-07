// Screenshot a page with headless Chrome (no npm packages; Node 22+).
//
//   node tools/screenshot.mjs <url> <out.png|out.jpg> [width=1440] [height=900] [waitMs=8000]
//
// Optional: EVAL="js expression" runs in the page just before the capture;
// DPR=2 captures at twice the pixel density (e.g. 1200x750 -> 2400x1500).
// The social preview image (assets/og.jpg) is made with:
//   python -m http.server 8765          (in the repo root, separate terminal)
//   node tools/screenshot.mjs http://127.0.0.1:8765/ assets/og.jpg 1200 630 12000
//
// Set CHROME to the browser path if Chrome is not in the default location.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, out, w = '1440', h = '900', wait = '8000'] = process.argv.slice(2);
if (!url || !out) {
    console.error('usage: node tools/screenshot.mjs <url> <out.png> [width] [height] [waitMs]');
    process.exit(1);
}
const chromePath = process.env.CHROME || ({
    win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
}[process.platform] ?? 'google-chrome');

const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), 'shot-'));
const chrome = spawn(chromePath, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    // Software WebGL, so the 3D scene renders without a GPU.
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--hide-scrollbars', '--no-first-run', `--window-size=${w},${h}`, 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 50 && !ws; i++) {
    try {
        const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
        if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
    } catch { /* not up yet */ }
    if (!ws) await sleep(200);
}
if (!ws) { console.error('Chrome did not start'); chrome.kill(); process.exit(1); }
await new Promise((r) => { ws.onopen = r; });

let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
    if (d.method === 'Runtime.exceptionThrown') console.log('page error:', d.params.exceptionDetails.exception?.description);
};
const send = (method, params = {}) => new Promise((r) => {
    const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params }));
});

await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: +(process.env.DPR || 1), mobile: +w < 768 });
await send('Page.navigate', { url });
await sleep(+wait);
if (process.env.EVAL) {
    await send('Runtime.evaluate', { expression: process.env.EVAL });
    await sleep(500);
}
const jpeg = /\.jpe?g$/i.test(out);
const shot = await send('Page.captureScreenshot', jpeg ? { format: 'jpeg', quality: 86 } : { format: 'png' });
writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log('saved', out);
ws.close();
chrome.kill();
setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }); } catch { } process.exit(0); }, 500);
