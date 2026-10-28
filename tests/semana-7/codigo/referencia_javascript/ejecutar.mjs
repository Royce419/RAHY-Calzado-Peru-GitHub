import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

// Puede ejecutarse desde la raíz del repositorio o desde la carpeta semana-7.
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const out = fileURLToPath(new URL('../../evidencias/referencia_javascript/', import.meta.url));
mkdirSync(out, {recursive: true});
const args = [
  '--experimental-test-coverage',
  '--test-coverage-include=lib/shoe-size.ts',
  '--test-coverage-include=lib/order-registration.ts',
  '--import', './tests/helpers/register-ts.mjs',
  '--test', 'tests/semana-7/codigo/referencia_javascript/unitarias.test.mjs',
];
const started = new Date().toISOString();
const result = spawnSync(process.execPath, args, {
  cwd: root, encoding: 'utf8', env: {...process.env, NO_COLOR: '1'},
});
const log = (result.stdout ?? '') + (result.stderr ?? '');
process.stdout.write(log);
if (result.error) console.error(result.error.message);
writeFileSync(join(out, '01_unitarias_y_cobertura.txt'), log);
const count = label => {
  const match = log.match(new RegExp(`(?:^|\\n)[^\\n]*?\\b${label} (\\d+)(?:\\r?\\n|$)`));
  return match ? Number(match[1]) : null;
};
const files = ['lib/shoe-size.ts', 'lib/order-registration.ts',
  'tests/semana-7/codigo/referencia_javascript/unitarias.test.mjs'];
const coverage = log.split('\n').filter(line =>
  /(?:order-registration|shoe-size)\.ts\s*\|/.test(line));
const summary = {
  inicioUTC: started, finUTC: new Date().toISOString(),
  fechaLima: new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima', dateStyle: 'full', timeStyle: 'medium',
  }).format(new Date()),
  node: process.version, plataforma: process.platform, arquitectura: process.arch,
  estado: result.status === 0 && !result.error ? 'APROBADO' : 'FALLIDO',
  codigoSalida: result.status, error: result.error?.message ?? null,
  pruebas: count('tests'), aprobadas: count('pass'), fallidas: count('fail'),
  omitidas: count('skipped'),
  comando: [process.execPath, ...args],
  archivosMedidos: files.slice(0, 2), coberturaSalidaNode: coverage,
  sha256: Object.fromEntries(files.map(file => [file,
    createHash('sha256').update(readFileSync(join(root, file))).digest('hex')])),
  alcance: 'Tres funciones puras. Sin navegador, red, base de datos ni credenciales.',
};
writeFileSync(join(out, '00_resumen.json'), JSON.stringify(summary, null, 2) + '\n');
process.exitCode = result.status ?? 1;
