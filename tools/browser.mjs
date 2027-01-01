// A small Chrome DevTools client, so the checks and the PDF export need no browser automation package.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const CANDIDATES = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function launch() {
  const executable = CANDIDATES.find((file) => existsSync(file));
  if (!executable) throw new Error('No Chrome or Edge found. Set CHROME_PATH to a Chromium-based browser.');
  const profile = mkdtempSync(path.join(tmpdir(), 'galadh-browser-'));
  const child = spawn(executable, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
    '--disable-extensions', '--hide-scrollbars', '--force-color-profile=srgb', ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe'] });
  const endpoint = await new Promise((resolve, reject) => {
    let text = '';
    const timer = setTimeout(() => reject(new Error('The browser did not start in 20 seconds.')), 20000);
    child.stderr.on('data', (chunk) => {
      text += chunk;
      const match = text.match(/ws:\/\/\S+/);
      if (match) { clearTimeout(timer); resolve(match[0]); }
    });
  });
  const socket = new WebSocket(endpoint);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let sequence = 0;
  const pending = new Map();
  const listeners = new Set();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (!message.id) { for (const listener of listeners) listener(message); return; }
    const waiting = pending.get(message.id);
    if (!waiting) return;
    const { resolve, reject } = waiting;
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`${method} did not answer in 30 seconds.`)); }, 30000);
    pending.set(id, { resolve: (value) => { clearTimeout(timer); resolve(value); }, reject: (error) => { clearTimeout(timer); reject(error); } });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });

  return {
    async page({ width = 1440, height = 900, scale = 1, reducedMotion = true } = {}) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const call = (method, params) => send(method, params, sessionId);
      const errors = [];
      const requests = [];
      let loaded = () => {};
      listeners.add((message) => {
        if (message.sessionId !== sessionId) return;
        const { method, params } = message;
        if (method === 'Page.loadEventFired') loaded();
        if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
        if (method === 'Runtime.consoleAPICalled' && params.type === 'error') errors.push(params.args.map((a) => a.value ?? a.description).join(' '));
        if (method === 'Network.requestWillBeSent') requests.push(params.request.url);
        if (method === 'Network.responseReceived' && params.response.status >= 400) errors.push(`${params.response.status} ${params.response.url}`);
      });
      await Promise.all(['Page', 'Runtime', 'Network'].map((domain) => call(`${domain}.enable`)));
      const size = (w, h) => call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
      await size(width, height);
      if (reducedMotion) await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      const evaluate = async (expression) => {
        const { result, exceptionDetails } = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
      };
      return {
        errors, requests, size, evaluate, call,
        async goto(url) {
          const done = new Promise((resolve) => { loaded = resolve; });
          await call('Page.navigate', { url });
          await Promise.race([done, wait(20000)]);
          await evaluate('document.fonts.ready.then(() => 1)');
        },
        async screenshot(options = {}) {
          await call('Page.bringToFront');
          const { data } = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, ...options });
          return Buffer.from(data, 'base64');
        },
        async press(key, code = key) {
          for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: { Enter: 13, Escape: 27 }[key], ...(key === 'Enter' && type === 'keyDown' ? { text: '\r' } : {}) });
        },
        async pdf(options) {
          const { data } = await call('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, ...options });
          return Buffer.from(data, 'base64');
        },
        close: () => send('Target.closeTarget', { targetId }),
      };
    },
    async close() {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      await send('Browser.close').catch(() => {});
      await Promise.race([exited, wait(5000)]);
      socket.close();
      try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the browser may still hold a file */ }
    },
  };
}
