// Ejecuta un escenario de k6-cases.js contra el arnés local y lo convierte en una prueba node:test.
// Nunca apunta a producción: el arnés usa las rutas reales de la app sobre PGlite embebido.
// Uso desde cp-rp-XXX.nonfunctional.mjs: test(título, {timeout}, () => runK6Case({...})).
// El test() se declara en el archivo del caso para que el JUnit lo atribuya a ese archivo (trazabilidad).
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const root = fileURLToPath(new URL('../..', import.meta.url));
export const evidenceDir = join(root, process.env.NONFUNCTIONAL_OUTPUT || 'reportes/no-funcionales');

async function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer().listen(0, '127.0.0.1', () => { const {port} = server.address(); server.close(() => resolve(port)); });
    server.on('error', reject);
  });
}

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {cwd: root, ...options});
    let output = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { output += chunk; });
    child.on('error', reject);
    child.on('close', code => resolve({code, output}));
  });
}

/** Starts the harness on a free port and resolves once /health answers. */
export async function startHarness() {
  const port = await freePort();
  const child = spawn(process.execPath, ['tests/nonfunctional/harness.mjs'], {cwd: root, env: {...process.env, PORT: String(port)}, stdio: ['ignore', 'pipe', 'pipe']});
  let log = '';
  child.stdout.on('data', chunk => { log += chunk; });
  child.stderr.on('data', chunk => { log += chunk; });
  const url = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`El arnés terminó al iniciar:\n${log}`);
    try { if ((await fetch(`${url}/health`)).ok) return {url, stop: () => child.kill('SIGTERM'), log: () => log}; } catch { /* not ready yet */ }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  child.kill('SIGTERM');
  throw new Error(`El arnés no respondió en 60 s:\n${log}`);
}

const metric = (summary, name) => summary.metrics?.[name];
const round = value => typeof value === 'number' ? Math.round(value * 100) / 100 : value;

/** Runs one CP-RP case backed by a k6 scenario, writes its evidence and asserts its thresholds. */
export async function runK6Case({id, scenario, title}) {
  {
    const harness = await startHarness();
    await mkdir(evidenceDir, {recursive: true});
    const summaryPath = join(evidenceDir, `${id.toLowerCase()}-k6-summary.json`);
    let result;
    try {
      result = await run('k6', ['run', '--quiet', '--no-color', '--no-usage-report', '--summary-export', summaryPath,
        '-e', `CASE_ID=${scenario}`, '-e', `APP_URL=${harness.url}`, '-e', `HARNESS_URL=${harness.url}`,
        'tests/nonfunctional/k6-cases.js']);
    } finally { harness.stop(); }

    const summary = JSON.parse(await readFile(summaryPath, 'utf8').catch(() => '{}'));
    const thresholds = Object.entries(summary.metrics || {}).flatMap(([name, values]) =>
      Object.entries(values.thresholds || {}).map(([rule, failed]) => ({metric: name, rule, passed: !failed})));
    const checks = Object.values(summary.root_group?.checks || {}).map(check => ({name: check.name, passes: check.passes, fails: check.fails}));
    const duration = metric(summary, 'http_req_duration');
    const evidence = {
      caso: id, escenarioK6: scenario, titulo: title, ejecutado: new Date().toISOString(),
      entorno: 'Arnés local (rutas reales de la app + PGlite), sin producción', k6ExitCode: result.code,
      solicitudes: metric(summary, 'http_reqs')?.count ?? 0,
      tasaErrorHttp: round(metric(summary, 'http_req_failed')?.value ?? null),
      latenciaMs: duration && {p50: round(duration.med), p90: round(duration['p(90)']), p95: round(duration['p(95)']), max: round(duration.max)},
      umbrales: thresholds, verificaciones: checks,
      aprobado: result.code === 0 && thresholds.length > 0 && thresholds.every(item => item.passed),
    };
    await writeFile(join(evidenceDir, `${id.toLowerCase()}.json`), JSON.stringify(evidence, null, 2));

    const failedThresholds = thresholds.filter(item => !item.passed).map(item => `${item.metric} ${item.rule}`);
    assert.deepEqual(failedThresholds, [], `Umbrales incumplidos en ${id}:\n${result.output.slice(-3000)}`);
    assert.equal(result.code, 0, `k6 terminó con código ${result.code} en ${id}:\n${result.output.slice(-3000)}`);
    assert.ok(thresholds.length > 0, `${id} no evaluó ningún umbral`);
  }
}
