// CP-RP-103 · Carga: 50 reintentos con la misma request_key crean un solo pedido (RNF-02). Ejecuta: npm run test:nonfunctional
import test from 'node:test';
import {runK6Case} from './k6-runner.mjs';
test('CP-RP-103 · Carga: 50 reintentos con la misma request_key crean un solo pedido', {timeout: 10*60*1000}, () => runK6Case({id: 'CP-RP-103', scenario: '054', title: 'Carga: 50 reintentos con la misma request_key crean un solo pedido'}));
