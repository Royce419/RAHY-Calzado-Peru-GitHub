import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chromePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const appUrl = process.env.APP_URL || 'http://127.0.0.1:3100';
const outputPath = process.env.OUTPUT_PATH || '/private/tmp/cp-rp-055-web-vitals.json';
const runs = Number(process.env.RUNS || 3);
const profile = {
  width: 412,
  height: 823,
  deviceScaleFactor: 1.75,
  mobile: true,
  cpuSlowdownMultiplier: 4,
  latencyMs: 150,
  downloadBytesPerSecond: 1_600_000 / 8,
  uploadBytesPerSecond: 750_000 / 8,
};

const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

async function waitForPort(profileDirectory) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const [port] = (await readFile(join(profileDirectory, 'DevToolsActivePort'), 'utf8')).split('\n');
      if (port) return Number(port);
    } catch {}
    await delay(100);
  }
  throw new Error('Chrome did not expose its DevTools port.');
}

async function connect(webSocketUrl) {
  const socket = new WebSocket(webSocketUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let nextId = 0;
  const pending = new Map();
  const listeners = new Map();
  socket.addEventListener('message', event => {
    const message = JSON.parse(String(event.data));
    if (message.id) {
      const operation = pending.get(message.id);
      if (!operation) return;
      pending.delete(message.id);
      if (message.error) operation.reject(new Error(message.error.message));
      else operation.resolve(message.result);
      return;
    }
    for (const listener of listeners.get(message.method) || []) listener(message.params);
  });
  return {
    send(method, params = {}) {
      const id = ++nextId;
      socket.send(JSON.stringify({ id, method, params }));
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
    },
    once(method) {
      return new Promise(resolve => {
        const listener = params => {
          listeners.set(method, (listeners.get(method) || []).filter(item => item !== listener));
          resolve(params);
        };
        listeners.set(method, [...(listeners.get(method) || []), listener]);
      });
    },
    close() { socket.close(); },
  };
}

const observerScript = `(() => {
  window.__rahyVitals = { lcp: 0, cls: 0, interactions: {} };
  new PerformanceObserver(list => {
    const entries = list.getEntries();
    const last = entries[entries.length - 1];
    if (last) window.__rahyVitals.lcp = last.startTime;
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__rahyVitals.cls += entry.value;
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      if (!entry.interactionId) continue;
      const key = String(entry.interactionId);
      window.__rahyVitals.interactions[key] = Math.max(window.__rahyVitals.interactions[key] || 0, entry.duration);
    }
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
})();`;

async function click(send, expression) {
  const result = await send('Runtime.evaluate', {
    expression: `(() => { const element = ${expression}; if (!element) return null; const rect = element.getBoundingClientRect(); return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }; })()`,
    returnByValue: true,
  });
  const point = result.result.value;
  if (!point) throw new Error(`Interaction target not found: ${expression}`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await delay(750);
}

async function measure(port, page) {
  console.log(`Abriendo ${page.name}...`);
  const response = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(page.url)}`, { method: 'PUT' });
  const target = await response.json();
  const client = await connect(target.webSocketDebuggerUrl);
  const send = client.send;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Network.clearBrowserCache');
  await send('Emulation.setDeviceMetricsOverride', {
    width: profile.width,
    height: profile.height,
    deviceScaleFactor: profile.deviceScaleFactor,
    mobile: profile.mobile,
  });
  await send('Emulation.setCPUThrottlingRate', { rate: profile.cpuSlowdownMultiplier });
  await send('Network.emulateNetworkConditions', {
    offline: false,
    latency: profile.latencyMs,
    downloadThroughput: profile.downloadBytesPerSecond,
    uploadThroughput: profile.uploadBytesPerSecond,
    connectionType: 'cellular4g',
  });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: observerScript });
  const loaded = client.once('Page.loadEventFired');
  await send('Page.navigate', { url: page.url });
  await Promise.race([
    loaded,
    delay(30_000).then(() => { throw new Error(`Timeout de carga en ${page.name}`); }),
  ]);
  console.log(`Página cargada: ${page.name}`);
  await delay(3500);
  for (const expression of page.interactions) await click(send, expression);
  const result = await send('Runtime.evaluate', {
    expression: `(() => { const values = Object.values(window.__rahyVitals.interactions); return { lcpMs: window.__rahyVitals.lcp, cls: window.__rahyVitals.cls, inpMs: values.length ? Math.max(...values) : 16, observedInteractions: values.length }; })()`,
    returnByValue: true,
  });
  client.close();
  await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`);
  return result.result.value;
}

const pages = [
  {
    name: 'portada',
    url: `${appUrl}/`,
    interactions: [
      `document.querySelector('button[aria-label="Abrir menú"]')`,
      `document.querySelector('button[aria-label="Cerrar menú"]')`,
      `document.querySelector('button[aria-label^="Abrir bolsa"]')`,
    ],
  },
  {
    name: 'catalogo',
    url: `${appUrl}/compra-rapida`,
    interactions: [
      `[...document.querySelectorAll('button')].find(element => element.textContent.trim() === 'Hombre')`,
      `[...document.querySelectorAll('button[aria-pressed]')].find(element => element.offsetParent !== null)`,
    ],
  },
];

const profileDirectory = await mkdtemp(join(tmpdir(), 'rahy-vitals-'));
const chrome = spawn(chromePath, [
  '--headless=new',
  '--remote-debugging-port=0',
  `--user-data-dir=${profileDirectory}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  '--disable-component-update',
  '--disable-dev-shm-usage',
], { stdio: 'ignore' });

try {
  const port = await waitForPort(profileDirectory);
  const results = {};
  for (const page of pages) {
    results[page.name] = [];
    for (let run = 0; run < runs; run++) {
      console.log(`${page.name}: ejecución ${run + 1}/${runs}`);
      results[page.name].push(await measure(port, page));
    }
  }
  const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const summary = Object.fromEntries(Object.entries(results).map(([name, values]) => [name, {
    runs: values,
    medianLcpMs: median(values.map(value => value.lcpMs)),
    medianInpMs: median(values.map(value => value.inpMs)),
    medianCls: median(values.map(value => value.cls)),
  }]));
  await writeFile(outputPath, `${JSON.stringify({ executedAt: new Date().toISOString(), profile, summary }, null, 2)}\n`);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  if (chrome.exitCode === null) {
    chrome.kill('SIGTERM');
    await Promise.race([
      new Promise(resolve => chrome.once('exit', resolve)),
      delay(5_000),
    ]);
  }
  if (chrome.exitCode === null) chrome.kill('SIGKILL');
  await delay(250);
  await rm(profileDirectory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
