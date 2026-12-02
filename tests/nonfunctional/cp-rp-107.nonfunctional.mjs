// CP-RP-107 · Estrés: punto de saturación del catálogo y recuperación (RNF-04). Ejecuta: npm run test:nonfunctional
import test from 'node:test';
import {runK6Case} from './k6-runner.mjs';
test('CP-RP-107 · Estrés: punto de saturación del catálogo y recuperación', {timeout: 10*60*1000}, () => runK6Case({id: 'CP-RP-107', scenario: '058', title: 'Estrés: punto de saturación del catálogo y recuperación'}));
