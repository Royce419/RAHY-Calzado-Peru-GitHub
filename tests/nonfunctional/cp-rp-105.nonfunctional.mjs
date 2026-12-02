// CP-RP-105 · Rendimiento: catálogo en arranque frío y caliente (RNF-03). Ejecuta: npm run test:nonfunctional
import test from 'node:test';
import {runK6Case} from './k6-runner.mjs';
test('CP-RP-105 · Rendimiento: catálogo en arranque frío y caliente', {timeout: 12*60*1000}, () => runK6Case({id: 'CP-RP-105', scenario: '056', title: 'Rendimiento: catálogo en arranque frío y caliente'}));
