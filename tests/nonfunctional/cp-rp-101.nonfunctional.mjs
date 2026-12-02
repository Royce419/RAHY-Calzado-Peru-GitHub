// CP-RP-101 · Carga: catálogo y búsqueda con 50 usuarios concurrentes (RNF-02). Ejecuta: npm run test:nonfunctional
import test from 'node:test';
import {runK6Case} from './k6-runner.mjs';
test('CP-RP-101 · Carga: catálogo y búsqueda con 50 usuarios concurrentes', {timeout: 10*60*1000}, () => runK6Case({id: 'CP-RP-101', scenario: '052', title: 'Carga: catálogo y búsqueda con 50 usuarios concurrentes'}));
