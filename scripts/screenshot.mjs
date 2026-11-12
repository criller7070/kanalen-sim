#!/usr/bin/env node
/**
 * Real-time screenshots for the visual check, through headless Chrome over the DevTools protocol.
 * No virtual time, so web fonts and map tiles get to load during the wait.
 *
 *   node scripts/screenshot.mjs <waitMs> <w> <h> <url> <out.png> [<url> <out.png> ...]
 *
 * Uses Chrome (or Edge) from the usual install paths; set CHROME to override. Needs Node 22 or newer (global WebSocket).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const [waitArg, wArg, hArg, ...pairs] = process.argv.slice(2);
if (!waitArg || !wArg || !hArg || pairs.length < 2 || pairs.length % 2) {
  console.error('usage: node scripts/screenshot.mjs <waitMs> <w> <h> <url> <out.png> [<url> <out.png> ...]');
  process.exit(2);
}
const wait = Number(waitArg);
const width = Number(wArg);
const height = Number(hArg);

const CANDIDATES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].filter(Boolean);
const chrome = CANDIDATES.find((p) => existsSync(p));
if (!chrome) {
  console.error('No Chrome found; set CHROME to its path.');
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), 'kanalen-shot-'));
const proc = spawn(chrome, [
  '--headless=new',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
  `--window-size=${width},${height}`,
  'about:blank'
]);

async function devtoolsUrl() {
  const file = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100; i++) {
    if (existsSync(file)) {
      const [port, path] = readFileSync(file, 'utf8').split('\n');
      if (port && path) return `ws://127.0.0.1:${port}${path}`;
    }
    await sleep(100);
  }
  throw new Error('Chrome did not open a DevTools port');
}

function connect(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { ok, fail } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? fail(new Error(msg.error.message)) : ok(msg.result);
    }
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((ok, fail) => {
      pending.set(++id, { ok, fail });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  return new Promise((ok, fail) => {
    ws.addEventListener('open', () => ok({ send, close: () => ws.close() }));
    ws.addEventListener('error', fail);
  });
}

let failed = false;
try {
  const cdp = await connect(await devtoolsUrl());
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => cdp.send(m, p, sessionId);
  await s('Page.enable');
  await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  for (let i = 0; i < pairs.length; i += 2) {
    const [url, out] = [pairs[i], resolve(pairs[i + 1])];
    await s('Page.navigate', { url });
    await sleep(wait);
    const { data } = await s('Page.captureScreenshot', { format: 'png' });
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, Buffer.from(data, 'base64'));
    console.log(out);
  }
  cdp.close();
} catch (e) {
  console.error(e.message);
  failed = true;
} finally {
  proc.kill();
  await sleep(300);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // Chrome may still hold the profile on Windows; it is in the temp folder.
  }
}
process.exit(failed ? 1 : 0);
