// Adaptador sin aserciones: Python evalúa las funciones reales de RAHY.
import {createInterface} from 'node:readline';
import {isValidShoeSize} from '../../../lib/shoe-size.ts';
import {registrationItemsKey, availableForRegistration} from '../../../lib/order-registration.ts';

function decode(value) {
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === 'object') {
    if (Object.keys(value).length === 1 && '$js' in value) {
      switch (value.$js) {
        case 'NaN': return NaN;
        case 'Infinity': return Infinity;
        case '-Infinity': return -Infinity;
        case 'undefined': return undefined;
        case 'symbol': return Symbol('40');
        case 'numericObject': return {valueOf: () => 40};
        default: throw new Error('Tipo de prueba desconocido');
      }
    }
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, decode(v)]));
  }
  return value;
}

const functions = {isValidShoeSize, registrationItemsKey, availableForRegistration};
for await (const line of createInterface({input: process.stdin})) {
  try {
    const request = JSON.parse(line);
    if (!Object.hasOwn(functions, request.function)) throw new Error('Función no permitida');
    const args = decode(request.args);
    const value = functions[request.function](...args);
    // Devolver los argumentos permite verificar ausencia de mutación desde Python.
    process.stdout.write(JSON.stringify({ok: true, value, args}) + '\n');
  } catch (error) {
    process.stdout.write(JSON.stringify({ok: false, error: String(error)}) + '\n');
  }
}
