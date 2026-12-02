// CP-RP-108 · Estrés: saturación del pool rechazada sin transacciones parciales (RNF-04). Ejecuta: npm run test:nonfunctional
import test from 'node:test';
import {runK6Case} from './k6-runner.mjs';
test('CP-RP-108 · Estrés: saturación del pool rechazada sin transacciones parciales', {timeout: 10*60*1000}, () => runK6Case({id: 'CP-RP-108', scenario: '059', title: 'Estrés: saturación del pool rechazada sin transacciones parciales'}));
