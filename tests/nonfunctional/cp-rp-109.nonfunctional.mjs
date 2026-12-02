// CP-RP-109 · Estrés: cargas de archivos cerca del límite sin agotar el servicio (RNF-04). Ejecuta: npm run test:nonfunctional
import test from 'node:test';
import {runK6Case} from './k6-runner.mjs';
test('CP-RP-109 · Estrés: cargas de archivos cerca del límite sin agotar el servicio', {timeout: 10*60*1000}, () => runK6Case({id: 'CP-RP-109', scenario: '060', title: 'Estrés: cargas de archivos cerca del límite sin agotar el servicio'}));
