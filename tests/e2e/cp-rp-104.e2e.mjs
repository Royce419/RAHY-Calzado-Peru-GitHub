// CP-RP-104 · Rendimiento web (RNF-03): portada y catálogo cumplen LCP ≤ 2,5 s, INP ≤ 200 ms y CLS ≤ 0,1
// en perfil móvil (CPU ×4, 150 ms de latencia, 1,6 Mb/s), mediana de 3 ejecuciones en Chrome headless.
// Requiere la app compilada en ejecución. Ejecuta: npm run test:e2e
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {mkdir, readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';

const root = fileURLToPath(new URL('../..', import.meta.url));
const appPort = Number(process.env.E2E_APP_PORT || 3108);
const outputDir = join(root, process.env.E2E_OUTPUT_DIR || 'reportes/e2e');
const limits = {lcpMs: 2500, inpMs: 200, cls: 0.1};

test('CP-RP-104 · Web Vitals en perfil móvil: portada y catálogo dentro de los umbrales', {timeout: 10 * 60 * 1000}, async () => {
  await mkdir(outputDir, {recursive: true});
  const outputPath = join(outputDir, 'cp-rp-104-web-vitals.json');
  await promisify(execFile)(process.execPath, ['tests/nonfunctional/measure-web-vitals.mjs'], {
    cwd: root, maxBuffer: 10 * 1024 * 1024,
    env: {...process.env, APP_URL: `http://127.0.0.1:${appPort}`, OUTPUT_PATH: outputPath, RUNS: process.env.WEB_VITALS_RUNS || '3'},
  });
  const {summary} = JSON.parse(await readFile(outputPath, 'utf8'));
  for (const page of ['portada', 'catalogo']) {
    const values = summary[page];
    assert.ok(values, `Sin medición para ${page}`);
    assert.ok(values.medianLcpMs <= limits.lcpMs, `${page}: LCP ${values.medianLcpMs} ms > ${limits.lcpMs} ms`);
    assert.ok(values.medianInpMs <= limits.inpMs, `${page}: INP ${values.medianInpMs} ms > ${limits.inpMs} ms`);
    assert.ok(values.medianCls <= limits.cls, `${page}: CLS ${values.medianCls} > ${limits.cls}`);
  }
});
