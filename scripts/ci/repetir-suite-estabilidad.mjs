#!/usr/bin/env node
// Ejecuta la suite unitaria varias veces y conserva un JUnit independiente por corrida.
import {mkdir, writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';

const repeticiones = Math.max(2, Number.parseInt(process.env.REPETICIONES_ESTABILIDAD || '5', 10));
const salida = resolve(process.env.SALIDA_ESTABILIDAD || 'reportes/estabilidad');
await mkdir(salida, {recursive: true});

const resultados = [];
for (let numero = 1; numero <= repeticiones; numero++) {
  const junit = resolve(salida, `corrida-${numero}.xml`);
  const args = [
    '--import', './tests/helpers/register-ts.mjs',
    '--test', '--test-concurrency=4',
    '--test-reporter=junit',
    `--test-reporter-destination=${junit}`,
  ];
  const codigo = await new Promise((resolveCodigo, reject) => {
    const hijo = spawn(process.execPath, args, {stdio: 'inherit', env: process.env});
    hijo.once('error', reject);
    hijo.once('close', resolveCodigo);
  });
  resultados.push({corrida: numero, archivo: junit, codigoSalida: codigo});
}

await writeFile(resolve(salida, 'corridas.json'), JSON.stringify({repeticiones, resultados}, null, 2) + '\n');
const fallidas = resultados.filter(resultado => resultado.codigoSalida !== 0);
console.log(`Corridas de estabilidad: ${repeticiones}; con fallo: ${fallidas.length}`);
if (fallidas.length) process.exitCode = 1;
