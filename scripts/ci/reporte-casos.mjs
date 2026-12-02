#!/usr/bin/env node
// Cruza los reportes JUnit de node:test con el registro de casos CP-RP y genera la evidencia por caso.
// Uso: node scripts/ci/reporte-casos.mjs [carpeta-reportes] [carpeta-salida]
import {readFile, readdir, writeFile, mkdir, appendFile} from 'node:fs/promises';
import {join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const raiz = fileURLToPath(new URL('../..', import.meta.url));
const posicionales = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
const carpetaReportes = resolve(posicionales[0] || 'reportes');
const carpetaSalida = resolve(posicionales[1] || 'reportes');
// --sin-navegador: entornos sin Chrome (contenedor Docker). Los casos que solo se prueban en navegador
// (tests/e2e/) se informan como fuera de alcance en lugar de fallar; la etapa 4 los exige completos.
const sinNavegador = process.argv.includes('--sin-navegador');
const casos = JSON.parse(await readFile(join(raiz, 'tests/casos/casos.json'), 'utf8'));

let archivosXml;
try {
  archivosXml = (await readdir(carpetaReportes, {recursive: true})).filter(f => f.endsWith('.xml'));
} catch {
  console.error(`No existe la carpeta de reportes: ${carpetaReportes}`);
  process.exit(2);
}
if (!archivosXml.length) {
  console.error(`No hay reportes JUnit (.xml) en ${carpetaReportes}`);
  process.exit(2);
}

const atributo = (etiqueta, nombre) => (etiqueta.match(new RegExp(`\\s${nombre}="([^"]*)"`)) || [])[1];
const porArchivo = new Map();
const totales = {pruebas: 0, fallidas: 0};
for (const xml of archivosXml) {
  const contenido = await readFile(join(carpetaReportes, xml), 'utf8');
  totales.pruebas += Number((contenido.match(/<!-- tests (\d+) -->/) || [])[1] || 0);
  totales.fallidas += Number((contenido.match(/<!-- fail (\d+) -->/) || [])[1] || 0);
  for (const [bloque, apertura] of contenido.matchAll(/(<testcase\b[^>]*?)(?:\/>|>[\s\S]*?<\/testcase>)/g)) {
    const archivo = atributo(apertura, 'file');
    if (!archivo) continue;
    const ruta = relative(raiz, archivo.startsWith('/') ? archivo : join(raiz, archivo)).replaceAll('\\', '/');
    const r = porArchivo.get(ruta) || {pruebas: 0, fallidas: 0, omitidas: 0};
    r.pruebas++;
    if (/<failure\b/.test(bloque)) r.fallidas++;
    else if (/<skipped\b/.test(bloque)) r.omitidas++;
    porArchivo.set(ruta, r);
  }
}

const resultados = casos.map(caso => {
  if (caso.ejecucion === 'historica') return {...caso, estadoCI: 'Histórico', detalle: 'Evidencia TDD de la semana 7 (no se repite en CI).'};
  if (caso.ejecucion === 'pendiente') return {...caso, estadoCI: 'Pendiente', detalle: `Requiere ${caso.herramientaPendiente} en un ambiente desplegado.`};
  if (sinNavegador && caso.archivos.every(f => f.startsWith('tests/e2e/'))) return {...caso, estadoCI: 'Fuera de alcance (sin navegador)', detalle: 'Se ejecuta en la etapa de aceptación con Chrome.'};
  const archivos = caso.archivos.map(f => ({archivo: f, ...(porArchivo.get(f) || {pruebas: 0, fallidas: 0, omitidas: 0})}));
  const faltantes = archivos.filter(a => a.pruebas === 0);
  const fallidos = archivos.filter(a => a.fallidas > 0);
  let estadoCI, detalle;
  if (fallidos.length) { estadoCI = 'Fallido'; detalle = fallidos.map(a => `${a.archivo}: ${a.fallidas} fallida(s)`).join('; '); }
  else if (faltantes.length) { estadoCI = 'No ejecutado'; detalle = `Sin resultados para ${faltantes.map(a => a.archivo).join(', ')}`; }
  else if (caso.requiereUI) { estadoCI = 'Lógica aprobada · UI pendiente'; detalle = 'La lógica pasó en CI; falta la aceptación en navegador.'; }
  else { estadoCI = 'Aprobado'; detalle = archivos.map(a => `${a.archivo} (${a.pruebas} pruebas)`).join('; '); }
  return {...caso, estadoCI, detalle, archivosEjecutados: archivos};
});

const conteo = resultados.reduce((acc, r) => (acc[r.estadoCI] = (acc[r.estadoCI] || 0) + 1, acc), {});
const totalPruebas = totales.pruebas;
const totalFallidas = totales.fallidas;
const meta = {
  fecha: new Date().toISOString(),
  commit: process.env.GITHUB_SHA || 'local',
  ejecucion: process.env.GITHUB_RUN_ID ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : 'local',
  reportes: archivosXml,
  pruebasEjecutadas: totalPruebas,
  pruebasFallidas: totalFallidas,
  resumen: conteo
};

const celda = t => String(t ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ');
const md = [
  '## Trazabilidad de casos CP-RP',
  '',
  `Commit \`${meta.commit}\` · ${meta.fecha} · ${totalPruebas} pruebas ejecutadas, ${totalFallidas} fallidas`,
  '',
  '| Estado | Casos |', '|---|---|',
  ...Object.entries(conteo).map(([e, n]) => `| ${e} | ${n} |`),
  '',
  '| Caso | Requisito | Funcionalidad | Estado CI | Detalle |', '|---|---|---|---|---|',
  ...resultados.map(r => `| ${r.codigo} | ${r.requisito} | ${celda(r.funcionalidad)} | ${r.estadoCI} | ${celda(r.detalle)} |`)
].join('\n');
const csv = ['codigo,requisito,criterio,tipo,prioridad,estado_ci,detalle',
  ...resultados.map(r => [r.codigo, r.requisito, r.criterio, r.tipo, r.prioridad, r.estadoCI, r.detalle].map(v => `"${String(v ?? '').replaceAll('"', '""')}"`).join(','))].join('\n');

await mkdir(carpetaSalida, {recursive: true});
await writeFile(join(carpetaSalida, 'trazabilidad.json'), JSON.stringify({meta, casos: resultados}, null, 1));
await writeFile(join(carpetaSalida, 'trazabilidad.md'), md + '\n');
await writeFile(join(carpetaSalida, 'trazabilidad.csv'), '\ufeff' + csv + '\n');
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, md + '\n');

console.log(`Casos: ${resultados.length} · ${Object.entries(conteo).map(([e, n]) => `${e}: ${n}`).join(' · ')}`);
console.log(`Pruebas: ${totalPruebas} ejecutadas, ${totalFallidas} fallidas · salida en ${relative(process.cwd(), carpetaSalida) || '.'}`);
if (conteo['Fallido'] || conteo['No ejecutado'] || totalFallidas) {
  console.error('Hay pruebas fallidas o casos automatizados sin resultados.');
  process.exit(1);
}
