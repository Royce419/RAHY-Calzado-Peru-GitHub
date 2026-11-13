#!/usr/bin/env node
// Consolida cobertura, complejidad, duplicación, automatización, estabilidad y defectos.
import {readFile, readdir, mkdir, writeFile} from 'node:fs/promises';
import {join, relative, resolve, extname} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {ESLint} from 'eslint';

const root = fileURLToPath(new URL('../..', import.meta.url));
const outputDir = resolve(process.env.SALIDA_METRICAS || 'reportes/metricas-calidad');
const coverageJsonPath = resolve(process.env.COBERTURA_JSON || 'coverage/coverage-final.json');
const coverageLcovPath = resolve(process.env.COBERTURA_LCOV || 'coverage/lcov.info');
const coverageTextPath = resolve(process.env.COBERTURA_TEXTO || 'evidencias_metricas/cobertura_ci_local.txt');
const casesPath = resolve(process.env.REGISTRO_CASOS || 'tests/casos/casos.json');
const defectsPath = resolve(process.env.REGISTRO_DEFECTOS || 'tests/semana-10/reportes/registro_defectos_incidencias.json');
const tracePath = resolve(process.env.TRAZABILIDAD_CI || 'reportes/trazabilidad');
const stabilityDir = resolve(process.env.DIRECTORIO_ESTABILIDAD || 'reportes/estabilidad');

async function readJson(path) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function findNamedFile(dir, name) {
  try {
    const direct = join(dir, name);
    await readFile(direct);
    return direct;
  } catch {}
  try {
    const entries = await readdir(dir, {recursive: true, withFileTypes: true});
    const match = entries.find(entry => entry.isFile() && entry.name === name);
    if (match) return join(match.parentPath || dir, match.name);
  } catch {}
  return null;
}

async function readText(path) {
  const bytes = await readFile(path);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return bytes.subarray(2).toString('utf16le');
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    const swapped = Buffer.from(bytes.subarray(2));
    for (let index = 0; index + 1 < swapped.length; index += 2) [swapped[index], swapped[index + 1]] = [swapped[index + 1], swapped[index]];
    return swapped.toString('utf16le');
  }
  return bytes.toString('utf8').replace(/^\uFEFF/, '');
}

async function readCoverage() {
  const raw = await readJson(coverageJsonPath);
  if (raw && typeof raw === 'object') {
    const totals = {statements: [0, 0], branches: [0, 0], functions: [0, 0], lines: [0, 0]};
    for (const record of Object.values(raw)) {
      for (const [key, hits] of Object.entries(record.s || {})) {
        totals.statements[1]++;
        if (hits > 0) totals.statements[0]++;
      }
      for (const hits of Object.values(record.b || {})) for (const count of hits) {
        totals.branches[1]++;
        if (count > 0) totals.branches[0]++;
      }
      for (const hits of Object.values(record.f || {})) {
        totals.functions[1]++;
        if (hits > 0) totals.functions[0]++;
      }
      const seenLines = new Map();
      for (const [key, hit] of Object.entries(record.s || {})) {
        const line = record.statementMap?.[key]?.start?.line;
        if (line) seenLines.set(line, Math.max(seenLines.get(line) || 0, hit));
      }
      for (const [key, hits] of Object.entries(record.f || {})) {
        const line = record.fnMap?.[key]?.loc?.start?.line;
        if (line) seenLines.set(line, Math.max(seenLines.get(line) || 0, hits));
      }
      for (const [key, branches] of Object.entries(record.b || {})) {
        for (const hit of branches) {
          const line = record.branchMap?.[key]?.locations?.[branches.indexOf(hit)]?.start?.line;
          if (line) seenLines.set(line, Math.max(seenLines.get(line) || 0, hit));
        }
      }
      for (const hits of seenLines.values()) {
        totals.lines[1]++;
        if (hits > 0) totals.lines[0]++;
      }
    }
    const percent = ([covered, total]) => total ? Number((covered * 100 / total).toFixed(2)) : null;
    return {source: relative(root, coverageJsonPath), granularity: 'repo', ...Object.fromEntries(Object.entries(totals).map(([key, pair]) => [key, {covered: pair[0], total: pair[1], percent: percent(pair)}]))};
  }

  try {
    const lcov = await readText(coverageLcovPath);
    const totals = {lines: [0, 0], branches: [0, 0], functions: [0, 0]};
    for (const line of lcov.split(/\r?\n/)) {
      let match;
      if ((match = line.match(/^DA:\d+,(\d+)/))) {
        totals.lines[1]++;
        if (Number(match[1]) > 0) totals.lines[0]++;
      } else if ((match = line.match(/^FNF:(\d+)/))) totals.functions[1] += Number(match[1]);
      else if ((match = line.match(/^FNH:(\d+)/))) totals.functions[0] += Number(match[1]);
      else if ((match = line.match(/^BRF:(\d+)/))) totals.branches[1] += Number(match[1]);
      else if ((match = line.match(/^BRH:(\d+)/))) totals.branches[0] += Number(match[1]);
    }
    if (!totals.lines[1]) throw new Error('LCOV has no line records');
    const metric = ([covered, total]) => ({covered, total, percent: total ? Number((covered * 100 / total).toFixed(2)) : null});
    return {source: relative(root, coverageLcovPath), granularity: 'repo', lines: metric(totals.lines), branches: metric(totals.branches), functions: metric(totals.functions)};
  } catch {}

  try {
    const text = await readText(coverageTextPath);
    const match = text.match(/Statements\s*:\s*([\d.]+)%\s*\(\s*(\d+)\s*\/\s*(\d+)\s*\)[\s\S]*?Branches\s*:\s*([\d.]+)%\s*\(\s*(\d+)\s*\/\s*(\d+)\s*\)[\s\S]*?Functions\s*:\s*([\d.]+)%\s*\(\s*(\d+)\s*\/\s*(\d+)\s*\)[\s\S]*?Lines\s*:\s*([\d.]+)%\s*\(\s*(\d+)\s*\/\s*(\d+)\s*\)/);
    if (!match) return {status: 'no disponible', source: relative(root, coverageTextPath)};
    return {source: relative(root, coverageTextPath), granularity: 'repo', historicalEvidence: true, statements: {percent: Number(match[1]), covered: Number(match[2]), total: Number(match[3])}, branches: {percent: Number(match[4]), covered: Number(match[5]), total: Number(match[6])}, functions: {percent: Number(match[7]), covered: Number(match[8]), total: Number(match[9])}, lines: {percent: Number(match[10]), covered: Number(match[11]), total: Number(match[12])}};
  } catch {
    return {status: 'no disponible'};
  }
}

async function sourceFiles(dir) {
  const accepted = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.mts', '.cts']);
  const found = [];
  async function walk(path) {
    let entries;
    try { entries = await readdir(path, {withFileTypes: true}); }
    catch { return; }
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === '.next') continue;
      const full = join(path, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (accepted.has(extname(entry.name))) found.push(full);
    }
  }
  await walk(dir);
  return found;
}

async function staticMetrics() {
  const roots = ['app', 'lib', 'db', 'scripts'].map(path => resolve(root, path));
  const files = (await Promise.all(roots.map(sourceFiles))).flat();
  let duplicates = [];
  const functions = new Map();
  let sourceLines = 0;
  for (const file of files) {
    const text = await readText(file);
    const scriptKind = /\.tsx$/.test(file) ? ts.ScriptKind.TSX : /\.[cm]?jsx?$/.test(file) ? ts.ScriptKind.JSX : ts.ScriptKind.TS;
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind);
    sourceLines += source.getLineAndCharacterOfPosition(source.end).line + 1;
    const visit = node => {
      const isFunction = (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isConstructorDeclaration(node) || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) && node.body;
      if (isFunction) {
        const body = ts.createPrinter({removeComments: true}).printNode(ts.EmitHint.Unspecified, node.body, source).replace(/\s+/g, ' ').trim();
        const lines = node.body.getEndLineNumber ? node.body.getEndLineNumber() - node.body.getStartLineNumber() + 1 : source.getLineAndCharacterOfPosition(node.body.end).line - source.getLineAndCharacterOfPosition(node.body.getStart()).line + 1;
        if (body.length >= 120 && lines >= 5) {
          const hash = createHash('sha256').update(body).digest('hex');
          const list = functions.get(hash) || [];
          list.push({file: relative(root, file), line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1, lines});
          functions.set(hash, list);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  for (const copies of functions.values()) if (copies.length > 1) duplicates.push(copies);
  const duplicateCopies = duplicates.reduce((sum, copies) => sum + copies.length - 1, 0);
  const duplicatedLines = duplicates.reduce((sum, copies) => sum + copies.slice(1).reduce((n, copy) => n + copy.lines, 0), 0);

  let complexity = {threshold: 10, violations: null, filesAnalyzed: files.length, status: 'no disponible'};
  try {
    const eslint = new ESLint({overrideConfig: [{rules: {complexity: ['warn', {max: 10, variant: 'classic'}]}}]});
    const results = await eslint.lintFiles(roots);
    const findings = results.flatMap(result => result.messages.filter(message => message.ruleId === 'complexity').map(message => ({file: relative(root, result.filePath), line: message.line, message: message.message})));
    complexity = {threshold: 10, violations: findings.length, filesAnalyzed: files.length, findings, status: 'medido'};
  } catch (error) {
    complexity = {...complexity, error: error.message};
  }
  return {filesAnalyzed: files.length, linesAnalyzed: sourceLines, cyclomaticComplexity: complexity, exactDuplicateFunctions: {groups: duplicates.length, duplicateCopies, duplicatedLines, duplicateLinePercent: sourceLines ? Number((duplicatedLines * 100 / sourceLines).toFixed(2)) : null, method: 'cuerpos de función idénticos tras normalizar formato y comentarios'}};
}

function parseXmlAttributes(text) {
  return Object.fromEntries([...text.matchAll(/([\w:-]+)="([^"]*)"/g)].map(match => [match[1], match[2].replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&apos;', "'")]));
}

async function readJUnit(dir) {
  let files = [];
  try { files = (await readdir(dir, {recursive: true, withFileTypes: true})).filter(entry => entry.isFile() && entry.name.endsWith('.xml')).map(entry => join(entry.parentPath || dir, entry.name)); }
  catch { return {runs: 0, testCases: null, flakyCases: null, flakyRatePercent: null, status: 'sin reportes JUnit'}; }
  const outcomes = new Map();
  const runs = [];
  for (const file of files) {
    const xml = await readFile(file, 'utf8');
    const cases = [];
    for (const match of xml.matchAll(/<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)) {
      const attrs = parseXmlAttributes(match[1]);
      if (!attrs.name) continue;
      const body = match[2] || '';
      const outcome = /<(failure|error)\b/.test(body) ? 'failed' : /<skipped\b/.test(body) ? 'skipped' : 'passed';
      const id = `${attrs.classname || attrs.file || ''}::${attrs.name}`;
      const seen = outcomes.get(id) || [];
      seen.push(outcome);
      outcomes.set(id, seen);
      cases.push(outcome);
    }
    const run = {file: relative(root, file), testCases: cases.length, passed: cases.filter(x => x === 'passed').length, failed: cases.filter(x => x === 'failed').length, skipped: cases.filter(x => x === 'skipped').length};
    run.suitePassed = run.testCases > 0 && run.failed === 0;
    runs.push(run);
  }
  const repeated = [...outcomes.values()].filter(values => values.length > 1);
  const flaky = repeated.filter(values => values.includes('passed') && values.includes('failed')).length;
  const uniqueCases = outcomes.size;
  const suiteRunsPassed = runs.filter(run => run.suitePassed).length;
  return {runs: runs.length, suiteRunsPassed, suitePassRatePercent: runs.length ? Number((suiteRunsPassed * 100 / runs.length).toFixed(2)) : null, testCases: uniqueCases, repeatedCases: repeated.length, flakyCases: flaky, flakyRatePercent: repeated.length ? Number((flaky * 100 / repeated.length).toFixed(2)) : null, runDetails: runs, status: repeated.length ? 'medido por resultado individual en JUnit' : 'no hay repeticiones por caso para medir inestabilidad'};
}

async function readStability() {
  const junit = await readJUnit(stabilityDir);
  if (junit.runs) return junit;
  const evidenceDir = resolve(process.env.EVIDENCIA_ESTABILIDAD || 'evidencias_metricas');
  const runs = [];
  for (let number = 1; number <= 5; number++) {
    const path = join(evidenceDir, `estabilidad_${number}.txt`);
    let text;
    try { text = await readText(path); }
    catch { continue; }
    const value = label => Number((text.match(new RegExp(`${label}\\s+(\\d+)`, 'i')) || [])[1] || 0);
    const tests = value('tests');
    const passed = value('pass');
    const failed = value('fail');
    if (tests) runs.push({file: relative(root, path), testCases: tests, passed, failed});
  }
  const passedRuns = runs.filter(run => run.failed === 0 && run.passed === run.testCases).length;
  const suitePassRatePercent = runs.length ? Number((passedRuns * 100 / runs.length).toFixed(2)) : null;
  return {
    runs: runs.length,
    suiteRunsPassed: passedRuns,
    suitePassRatePercent,
    testCases: runs.length ? Math.max(...runs.map(run => run.testCases)) : null,
    flakyCases: null,
    flakyRatePercent: null,
    runDetails: runs,
    status: runs.length ? 'evidencia agregada de suite; el análisis por caso se calculará con JUnit en CI' : 'sin evidencia de repeticiones',
  };
}

const [caseRows, defectsData] = await Promise.all([readJson(casesPath), readJson(defectsPath)]);
const traceFile = await findNamedFile(tracePath, 'trazabilidad.json');
const traceData = traceFile ? await readJson(traceFile) : null;
const cases = Array.isArray(caseRows) ? caseRows : [];
const automatedCases = cases.filter(item => item.ejecucion === 'automatizada' && Array.isArray(item.archivos) && item.archivos.length > 0).length;
const historicalCases = cases.filter(item => item.ejecucion === 'historica').length;
const pendingCases = cases.filter(item => item.ejecucion === 'pendiente').length;
const traceCases = Array.isArray(traceData?.casos) ? traceData.casos : [];
const ciRunStates = new Set(['Aprobado', 'Lógica aprobada · UI pendiente']);
const ciExecutedCases = traceCases.filter(item => ciRunStates.has(item.estadoCI)).length;
const ciFailedCases = traceCases.filter(item => item.estadoCI === 'Fallido').length;
const ciUnexecutedCases = traceCases.filter(item => ['No ejecutado', 'Pendiente'].includes(item.estadoCI)).length;
const defectRows = Array.isArray(defectsData?.defectos_producto) ? defectsData.defectos_producto : [];
const severities = Object.fromEntries(['Crítica', 'Alta', 'Media', 'Baja'].map(value => [value, defectRows.filter(item => item.severidad === value || item.severity === value).length]));
const severityComplete = defectRows.every(item => item.severidad || item.severity);
const escapedFieldsComplete = defectRows.every(item => typeof item.escapoProduccion === 'boolean' || typeof item.escapedToProduction === 'boolean');
const escaped = defectRows.filter(item => item.escapoProduccion === true || item.escapedToProduction === true).length;
const defectsMetrics = {
  source: relative(root, defectsPath),
  registeredProductDefects: defectRows.length,
  severity: defectRows.length && severityComplete ? severities : null,
  severityStatus: !defectRows.length ? 'no calculable: no hay defectos de producto registrados en la fuente' : severityComplete ? 'medido' : 'incompleto: registrar severidad en cada defecto',
  escapedToProduction: defectRows.length && escapedFieldsComplete ? escaped : null,
  defectLeakagePercent: defectRows.length && escapedFieldsComplete ? Number((escaped * 100 / defectRows.length).toFixed(2)) : null,
  defectLeakageStatus: !defectRows.length ? 'no calculable: no hay defectos registrados para formar el denominador' : escapedFieldsComplete ? 'medido' : 'incompleto: registrar escapoProduccion true/false por defecto',
};

const result = {
  generatedAt: new Date().toISOString(),
  commit: process.env.GITHUB_SHA || 'local',
  metrics: {
    codeCoverage: await readCoverage(),
    static: await staticMetrics(),
    testAutomation: {totalCases: cases.length, automatedCases, automationRatePercent: cases.length ? Number((automatedCases * 100 / cases.length).toFixed(2)) : null, historicalCases, pendingCases, ci: {source: traceCases.length ? relative(root, traceFile) : null, totalCases: traceCases.length, executedCases: traceCases.length ? ciExecutedCases : null, executionRatePercent: traceCases.length && automatedCases ? Number((ciExecutedCases * 100 / automatedCases).toFixed(2)) : null, failedCases: traceCases.length ? ciFailedCases : null, unexecutedCases: traceCases.length ? ciUnexecutedCases : null}},
    testStability: await readStability(),
    defects: defectsMetrics,
  },
};
const percent = value => value === null || value === undefined ? 'N/D' : `${value}%`;
const coverage = result.metrics.codeCoverage;
const coverageMain = coverage.statements || coverage.lines;
const coverageMainLabel = coverage.statements ? 'Cobertura global de sentencias' : 'Cobertura global de líneas';
const md = [
  '# Métricas de calidad de software', '',
  `Fecha de generación: ${result.generatedAt} · Commit: \`${result.commit}\``, '',
  '## Resultados', '',
  '| Métrica | Resultado | Base / fórmula |', '|---|---:|---|',
  `| ${coverageMainLabel} | ${percent(coverageMain?.percent)} | Repositorio completo; fuente: \`${coverage.source || 'N/D'}\` |`,
  `| Cobertura global de ramas | ${percent(coverage.branches?.percent)} | Repositorio completo |`,
  `| Cobertura global de funciones | ${percent(coverage.functions?.percent)} | Repositorio completo |`,
  `| Complejidad ciclomática sobre umbral 10 | ${result.metrics.static.cyclomaticComplexity.violations ?? 'N/D'} funciones | ESLint; archivos: ${result.metrics.static.filesAnalyzed} |`,
  `| Funciones duplicadas exactas | ${result.metrics.static.exactDuplicateFunctions.duplicateCopies} copias (${percent(result.metrics.static.exactDuplicateFunctions.duplicateLinePercent)} de líneas) | AST TypeScript; cuerpos idénticos de al menos 5 líneas |`,
  `| Casos de prueba automatizados | ${result.metrics.testAutomation.automatedCases}/${result.metrics.testAutomation.totalCases} (${percent(result.metrics.testAutomation.automationRatePercent)}) | Casos con archivos de prueba asociados |`,
  `| Casos ejecutados en CI | ${result.metrics.testAutomation.ci.executedCases ?? 'N/D'} (${percent(result.metrics.testAutomation.ci.executionRatePercent)}) | ${result.metrics.testAutomation.ci.failedCases ?? 'N/D'} fallidos; ${result.metrics.testAutomation.ci.unexecutedCases ?? 'N/D'} sin ejecución; ${result.metrics.testAutomation.historicalCases} históricos y ${result.metrics.testAutomation.pendingCases} pendientes en el registro |`,
  `| Corridas completas aprobadas | ${result.metrics.testStability.suiteRunsPassed ?? 'N/D'}/${result.metrics.testStability.runs} (${percent(result.metrics.testStability.suitePassRatePercent)}) | Resultado de cada suite repetida |`,
  `| Casos inestables | ${result.metrics.testStability.flakyCases ?? 'N/D'} (${percent(result.metrics.testStability.flakyRatePercent)}) | Casos que alternan aprobación y fallo en JUnit repetidos |`,
  `| Severidad de defectos | ${result.metrics.defects.severity ? JSON.stringify(result.metrics.defects.severity) : 'N/D'} | ${result.metrics.defects.severityStatus} |`,
  `| Defect leakage | ${percent(result.metrics.defects.defectLeakagePercent)} | ${result.metrics.defects.defectLeakageStatus} |`,
  '', '## Lectura de resultados', '',
  '- Una métrica marcada N/D requiere datos reales en el registro; no se interpreta como cero.',
  '- El porcentaje de automatización usa todos los casos del registro como denominador e informa aparte los casos históricos y pendientes.',
  '- La tasa de inestabilidad se calcula solo con casos identificables en dos o más reportes JUnit.',
  `- Estabilidad disponible: ${result.metrics.testStability.status}.`,
  '- Para calcular severidad y defect leakage, cada defecto debe tener `severidad` y `escapoProduccion` (booleano).',
].join('\n');

await mkdir(outputDir, {recursive: true});
await writeFile(join(outputDir, 'metricas-calidad.json'), JSON.stringify(result, null, 2) + '\n');
await writeFile(join(outputDir, 'metricas-calidad.md'), md + '\n');
console.log(md);
