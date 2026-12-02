#!/usr/bin/env node
// Puerta de seguridad del pipeline: resume SAST (Semgrep), dependencias (npm audit) y DAST (OWASP ZAP)
// y decide qué bloquea según el criterio de salida documentado en docs/calidad/PIPELINE_CI_CD.md.
//   node scripts/ci/puerta-seguridad.mjs sast <semgrep.json> <npm-audit.json> <salida-dir>
//   node scripts/ci/puerta-seguridad.mjs dast <zap.json> <salida-dir>
// Bloquea: Semgrep ERROR, npm audit high/critical, ZAP riesgo alto. Lo demás se reporta como hallazgo.
import {readFile, writeFile, mkdir, appendFile} from 'node:fs/promises';
import {join} from 'node:path';

const [modo, ...rutas] = process.argv.slice(2);
const leer = async ruta => JSON.parse(await readFile(ruta, 'utf8'));
const celda = texto => String(texto ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ');
const owasp = meta => [meta?.owasp].flat().filter(Boolean).find(item => item.includes('2021')) || [meta?.owasp].flat().filter(Boolean)[0] || '—';

async function publicar(salida, nombre, resumen, md) {
  await mkdir(salida, {recursive: true});
  await writeFile(join(salida, `${nombre}.json`), JSON.stringify(resumen, null, 2));
  await writeFile(join(salida, `${nombre}.md`), md + '\n');
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  console.log(md);
}

if (modo === 'sast') {
  const [semgrepPath, auditPath, salida] = rutas;
  const semgrep = await leer(semgrepPath);
  const audit = await leer(auditPath);
  const hallazgos = semgrep.results.map(r => ({
    severidad: r.extra.severity, regla: r.check_id.split('.').at(-1), archivo: r.path, linea: r.start.line,
    owasp: owasp(r.extra.metadata), cwe: [r.extra.metadata?.cwe].flat()[0] || '—',
  }));
  const porSeveridad = hallazgos.reduce((acc, h) => (acc[h.severidad] = (acc[h.severidad] || 0) + 1, acc), {});
  const dependencias = Object.entries(audit.vulnerabilities || {}).map(([paquete, v]) => ({
    paquete, severidad: v.severity, rango: v.range,
    aviso: v.via.filter(item => typeof item === 'object').map(item => item.url)[0] || '—',
  }));
  const bloqueantes = [
    ...hallazgos.filter(h => h.severidad === 'ERROR').map(h => `Semgrep ${h.regla} en ${h.archivo}:${h.linea}`),
    ...dependencias.filter(d => ['high', 'critical'].includes(d.severidad)).map(d => `npm audit ${d.severidad}: ${d.paquete}`),
  ];
  const resumen = {fecha: new Date().toISOString(), archivosAnalizados: semgrep.paths?.scanned?.length ?? null,
    semgrep: {total: hallazgos.length, porSeveridad, hallazgos}, dependencias: {total: dependencias.length, detalle: dependencias},
    bloqueantes, aprobado: bloqueantes.length === 0};
  const agrupados = Object.values(hallazgos.reduce((acc, h) => {
    const clave = `${h.severidad}|${h.regla}`;
    acc[clave] ||= {...h, casos: 0, archivos: new Set()};
    acc[clave].casos++; acc[clave].archivos.add(h.archivo);
    return acc;
  }, {}));
  const md = ['## Seguridad estática (SAST) y dependencias', '',
    `Semgrep (reglas OWASP Top 10, JavaScript, TypeScript y React) analizó ${resumen.archivosAnalizados ?? '?'} archivos: ${hallazgos.length} hallazgos ${JSON.stringify(porSeveridad)}.`, '',
    '| Severidad | Regla | OWASP | Casos | Archivos |', '|---|---|---|---|---|',
    ...agrupados.map(g => `| ${g.severidad} | ${g.regla} | ${celda(g.owasp)} | ${g.casos} | ${celda([...g.archivos].slice(0, 3).join(', '))} |`), '',
    `npm audit (dependencias de producción): ${dependencias.length} vulnerabilidades.`, '',
    '| Paquete | Severidad | Rango afectado | Aviso |', '|---|---|---|---|',
    ...dependencias.map(d => `| ${d.paquete} | ${d.severidad} | ${celda(d.rango)} | ${d.aviso} |`), '',
    `**Criterio de salida:** bloquea Semgrep ERROR y dependencias high/critical. **Resultado: ${resumen.aprobado ? 'APROBADO' : 'BLOQUEADO'}**`,
    ...bloqueantes.map(b => `- ${b}`)].join('\n');
  await publicar(salida, 'seguridad-sast', resumen, md);
  process.exit(resumen.aprobado ? 0 : 1);
}

if (modo === 'dast') {
  const [zapPath, salida] = rutas;
  const zap = await leer(zapPath);
  const riesgo = {3: 'Alto', 2: 'Medio', 1: 'Bajo', 0: 'Informativo'};
  const alertas = (zap.site || []).flatMap(site => site.alerts || []).map(a => ({
    id: a.pluginid, alerta: a.name || a.alert, riesgo: riesgo[a.riskcode] || a.riskdesc, riskcode: Number(a.riskcode),
    instancias: Number(a.count || a.instances?.length || 0), cwe: a.cweid ? `CWE-${a.cweid}` : '—',
  })).sort((a, b) => b.riskcode - a.riskcode);
  const porRiesgo = alertas.reduce((acc, a) => (acc[a.riesgo] = (acc[a.riesgo] || 0) + 1, acc), {});
  const bloqueantes = alertas.filter(a => a.riskcode >= 3).map(a => `${a.alerta} (${a.instancias} instancias)`);
  const resumen = {fecha: new Date().toISOString(), objetivo: zap.site?.[0]?.['@name'], herramienta: `OWASP ZAP ${zap['@version'] || ''}`.trim(),
    alertas, porRiesgo, bloqueantes, aprobado: bloqueantes.length === 0};
  const md = ['## Seguridad dinámica (DAST) · OWASP ZAP baseline', '',
    `Objetivo: ${resumen.objetivo} (app compilada local, sin producción). Alertas: ${JSON.stringify(porRiesgo)}.`, '',
    '| Riesgo | Alerta | CWE | Instancias |', '|---|---|---|---|',
    ...alertas.map(a => `| ${a.riesgo} | ${celda(a.alerta)} | ${a.cwe} | ${a.instancias} |`), '',
    `**Criterio de salida:** bloquea riesgo Alto. **Resultado: ${resumen.aprobado ? 'APROBADO' : 'BLOQUEADO'}**`,
    ...bloqueantes.map(b => `- ${b}`)].join('\n');
  await publicar(salida, 'seguridad-dast', resumen, md);
  process.exit(resumen.aprobado ? 0 : 1);
}

console.error('Uso: puerta-seguridad.mjs sast <semgrep.json> <npm-audit.json> <salida> | dast <zap.json> <salida>');
process.exit(2);
