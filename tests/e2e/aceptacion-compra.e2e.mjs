// Aceptación de extremo a extremo (Selenium + Chrome headless) y accesibilidad automatizada (axe-core).
// Recorre la interfaz real compilada de RAHY; catálogo, sesión y confirmación se simulan en localhost (nunca producción).
// Requiere la app en ejecución: npm run build && npm run start -- -H 127.0.0.1 -p 3108
// Ejecuta: npm run test:e2e
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const appPort = Number(process.env.E2E_APP_PORT || 3108);
const fixturePort = Number(process.env.E2E_FIXTURE_PORT || 3109);
const output = join(root, process.env.E2E_OUTPUT || 'reportes/e2e/aceptacion');
const python = process.env.PYTHON || 'python3';
const axe = join(root, 'node_modules/axe-core/axe.min.js');

let result;
let exitCode;
let log = '';

test.before(async () => {
  const ready = await fetch(`http://127.0.0.1:${appPort}/`).then(response => response.ok).catch(() => false);
  assert.ok(ready, `La app no responde en 127.0.0.1:${appPort}. Ejecuta npm run build y npm run start -- -H 127.0.0.1 -p ${appPort}.`);
  await mkdir(output, {recursive: true});
  exitCode = await new Promise((resolve, reject) => {
    const args = ['tests/functional/field_practice_13_selenium.py', '--app-port', String(appPort), '--fixture-port', String(fixturePort), '--axe', axe, '--output', output];
    if (process.env.CHROME_BINARY) args.push('--chrome-binary', process.env.CHROME_BINARY);
    const child = spawn(python, args, {cwd: root});
    child.stdout.on('data', chunk => { log += chunk; });
    child.stderr.on('data', chunk => { log += chunk; });
    child.on('error', reject);
    child.on('close', resolve);
  });
  result = JSON.parse(await readFile(join(output, 'resultado.json'), 'utf8').catch(() => '{}'));
});

test('ACEP-01 · Compra completa en la interfaz real: detalle, talla, bolsa, cantidad, formulario, comprobante y confirmación', () => {
  assert.equal(exitCode, 0, `Selenium terminó con código ${exitCode}:\n${log.slice(-3000)}`);
  assert.equal(result.status, 'APROBADO', result.error || 'El recorrido no se aprobó');
  const steps = Object.fromEntries((result.steps || []).map(step => [step.step, step.status]));
  for (const step of ['01', '02', '03', '04', '05', '06', '07', '08', '09']) assert.equal(steps[step], 'APROBADO', `Paso ${step} no aprobado`);
});

test('ACEP-02 · Sin comprobante el formulario no se envía y la talla agotada queda deshabilitada', () => {
  const observed = Object.fromEntries((result.steps || []).map(step => [step.step, step.observed]));
  assert.match(observed['05'] || '', /no se envía/);
  assert.match(observed['09'] || '', /deshabilitada/);
});

test('ACEP-03 · Documento en español y sin desbordamiento horizontal a 320 px (WCAG 3.1.1 y 1.4.10)', () => {
  const inclusion = Object.fromEntries((result.inclusion || []).map(item => [item.id, item]));
  assert.equal(inclusion['S13-I01']?.status, 'APROBADO', JSON.stringify(inclusion['S13-I01']));
  assert.equal(inclusion['S13-I03']?.status, 'APROBADO', JSON.stringify(inclusion['S13-I03']));
});

test('A11Y-01 · axe-core en 6 pantallas sin violaciones de impacto crítico (las serias quedan como hallazgos)', async () => {
  const audits = result.accessibility || [];
  assert.equal(audits.length, 6, 'Se esperaban 6 auditorías axe');
  const findings = [];
  for (const audit of audits) {
    const data = JSON.parse(await readFile(join(output, audit.file), 'utf8'));
    for (const violation of data.violations) findings.push({pantalla: audit.state, regla: violation.id, impacto: violation.impact, nodos: violation.nodes.length, ayuda: violation.helpUrl});
  }
  const keyboard = (result.inclusion || []).find(item => item.id === 'S13-I02');
  const summary = {
    motor: audits[0]?.engine, pantallas: audits.length, normas: 'WCAG 2.0/2.1/2.2 A y AA',
    violaciones: findings, porImpacto: findings.reduce((acc, item) => (acc[item.impacto] = (acc[item.impacto] || 0) + 1, acc), {}),
    teclado: keyboard && {criterio: 'WCAG 2.1.1 Teclado', estado: keyboard.status, observado: typeof keyboard.observed === 'string' ? keyboard.observed : 'Bolsa alcanzada con Tab y Enter'},
    criterioDeSalida: 'Bloquea: impacto crítico. Reporta como hallazgo: serio, moderado y menor.',
  };
  await writeFile(join(output, 'resumen-accesibilidad.json'), JSON.stringify(summary, null, 2));
  const critical = findings.filter(item => item.impacto === 'critical');
  assert.deepEqual(critical, [], 'Violaciones críticas de accesibilidad');
});
