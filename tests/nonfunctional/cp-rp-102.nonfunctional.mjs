// CP-RP-102 · Carga: seguimiento aislado con 100 consultas concurrentes (RNF-02). Ejecuta: npm run test:nonfunctional
import test from 'node:test';
import {runK6Case} from './k6-runner.mjs';
test('CP-RP-102 · Carga: seguimiento aislado con 100 consultas concurrentes', {timeout: 10*60*1000}, () => runK6Case({id: 'CP-RP-102', scenario: '053', title: 'Carga: seguimiento aislado con 100 consultas concurrentes'}));
