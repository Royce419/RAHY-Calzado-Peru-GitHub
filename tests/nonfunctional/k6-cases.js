import http from 'k6/http';
import { check } from 'k6';

const caseId = __ENV.CASE_ID || '052';
const app = __ENV.APP_URL || 'http://127.0.0.1:3100';
const harness = __ENV.HARNESS_URL || 'http://127.0.0.1:3200';

const configurations = {
  '052': {
    scenarios:{catalog:{executor:'constant-vus',vus:50,duration:'20s',exec:'catalogLoad'}},
    thresholds:{'http_req_duration{case_id:052}':['p(95)<=800'],'http_req_failed{case_id:052}':['rate<0.01'],'checks{case_id:052}':['rate>0.99']},
  },
  '053': {
    scenarios:{tracking:{executor:'per-vu-iterations',vus:100,iterations:1,maxDuration:'30s',exec:'trackingLoad'}},
    thresholds:{'http_req_duration{case_id:053}':['p(95)<=1000'],'http_req_failed{case_id:053}':['rate<0.01'],'checks{case_id:053}':['rate>0.99']},
  },
  '054': {
    scenarios:{retry:{executor:'per-vu-iterations',vus:50,iterations:1,maxDuration:'30s',exec:'idempotencyLoad'}},
    thresholds:{'http_req_duration{case_id:054}':['p(95)<=1500'],'http_req_failed{case_id:054}':['rate<0.01'],'checks{case_id:054}':['rate>0.99']},
  },
  '056': {
    scenarios:{
      cold:{executor:'shared-iterations',vus:1,iterations:30,maxDuration:'45s',exec:'catalogCold'},
      hot:{executor:'constant-arrival-rate',rate:100,timeUnit:'1m',duration:'5m',preAllocatedVUs:20,maxVUs:40,startTime:'50s',exec:'catalogHot'},
    },
    thresholds:{
      'http_req_duration{phase:cold}':['p(95)<=1500'],
      'http_req_duration{phase:hot}':['p(95)<=500'],
      'http_req_failed{case_id:056}':['rate<0.01'],
      'checks{case_id:056}':['rate>0.99'],
    },
  },
  '058': {
    scenarios:{
      load_50:{executor:'constant-vus',vus:50,duration:'8s',exec:'catalogStress'},
      load_100:{executor:'constant-vus',vus:100,duration:'8s',startTime:'8s',exec:'catalogStress'},
      load_200:{executor:'constant-vus',vus:200,duration:'8s',startTime:'16s',exec:'catalogStress'},
      load_400:{executor:'constant-vus',vus:400,duration:'8s',startTime:'24s',exec:'catalogStress'},
      recovery:{executor:'constant-vus',vus:20,duration:'8s',startTime:'40s',exec:'catalogRecovery'},
    },
    thresholds:{
      'http_req_duration{scenario:load_50}':['p(95)<60000'],
      'http_req_duration{scenario:load_100}':['p(95)<60000'],
      'http_req_duration{scenario:load_200}':['p(95)<60000'],
      'http_req_duration{scenario:load_400}':['p(95)<60000'],
      'http_req_duration{scenario:recovery}':['p(95)<=800'],
      'http_req_failed{scenario:recovery}':['rate<0.01'],
      'checks{scenario:recovery}':['rate>0.99'],
    },
  },
  '059': {
    scenarios:{
      saturation:{executor:'per-vu-iterations',vus:40,iterations:1,maxDuration:'15s',exec:'poolLoad'},
      recovery:{executor:'per-vu-iterations',vus:1,iterations:1,startTime:'3s',maxDuration:'10s',exec:'poolRecovery'},
    },
    thresholds:{'checks{case_id:059}':['rate>0.99']},
  },
  '060': {
    scenarios:{
      valid:{executor:'per-vu-iterations',vus:20,iterations:1,maxDuration:'30s',exec:'validUpload'},
      oversized:{executor:'per-vu-iterations',vus:10,iterations:1,maxDuration:'30s',exec:'oversizedUpload'},
      invalid:{executor:'per-vu-iterations',vus:10,iterations:1,maxDuration:'30s',exec:'invalidUpload'},
    },
    thresholds:{'checks{case_id:060}':['rate>0.99'],'http_req_failed{expected_success:true}':['rate<0.01']},
  },
};

export const options = configurations[caseId];

export function setup() {
  if (caseId === '056') {
    const response = http.get(`${app}/api/catalog`);
    check(response, {'caché caliente preparada': value => value.status === 200}, {case_id:caseId});
  }
  if (['053','054','059','060'].includes(caseId)) {
    const response = http.post(`${harness}/reset`, null);
    check(response, {'arnés reiniciado': value => value.status === 200}, {case_id:caseId});
  }
}

export function catalogLoad() {
  const catalog = http.get(`${app}/api/catalog`, {tags:{case_id:'052'}});
  const search = http.get(`${harness}/search?q=084%20rojo`, {tags:{case_id:'052'}});
  check(catalog, {'catálogo correcto': response => response.status === 200 && response.json('products') !== undefined}, {case_id:'052'});
  check(search, {'búsqueda exacta correcta': response => response.status === 200 && response.json('matches.0.code') === '084'}, {case_id:'052'});
}

export function trackingLoad() {
  const mode = __VU % 10 === 0 ? 'wrong' : (__VU % 17 === 0 ? 'other' : 'valid');
  const response = http.post(`${harness}/tracking`, JSON.stringify({mode}), {
    headers:{'Content-Type':'application/json'}, tags:{case_id:'053'}, responseCallback:http.expectedStatuses(200,404),
  });
  const text = response.body || '';
  check(response, {
    'respuesta esperada': value => mode === 'valid' ? value.status === 200 : value.status === 404,
    'sin datos internos': () => !text.includes('request_key') && !text.includes('SECRETO-INTERNO') && !text.includes(trackingKey),
  }, {case_id:'053'});
}

const trackingKey = `q-${'b'.repeat(64)}`;
const retryKey = '11111111-1111-4111-8111-111111111111';

export function idempotencyLoad() {
  const response = http.post(`${harness}/order`, JSON.stringify({requestKey:retryKey,size:1024,type:'image/png'}), {
    headers:{'Content-Type':'application/json'}, tags:{case_id:'054'},
  });
  check(response, {'respuesta coherente': value => value.status === 200 || value.status === 201}, {case_id:'054'});
}

export function catalogCold() {
  const response = http.get(`${app}/api/catalog?fresh=1&sample=${__ITER}`, {tags:{case_id:'056',phase:'cold'}});
  check(response, {
    'catálogo frío correcto': value => value.status === 200,
    'lectura fría omite caché': value => value.headers['X-Catalog-Cache'] === 'BYPASS',
  }, {case_id:'056'});
}

export function catalogHot() {
  const response = http.get(`${app}/api/catalog`, {tags:{case_id:'056',phase:'hot'}});
  check(response, {
    'catálogo caliente correcto': value => value.status === 200,
    'lectura caliente usa caché': value => value.headers['X-Catalog-Cache'] === 'HIT',
  }, {case_id:'056'});
}

export function catalogStress() {
  const response = http.get(`${app}/api/catalog`, {tags:{case_id:'058'}});
  check(response, {'respuesta funcional': value => value.status === 200 && value.json('products') !== undefined}, {case_id:'058'});
}

export function catalogRecovery() {
  const response = http.get(`${app}/api/catalog`, {tags:{case_id:'058'}});
  check(response, {'servicio recuperado': value => value.status === 200 && value.json('products') !== undefined}, {case_id:'058'});
}

export function poolLoad() {
  const response = http.post(`${harness}/pool`, null, {tags:{case_id:'059'}});
  check(response, {'aceptación o rechazo controlado': value => value.status === 201 || (value.status === 503 && value.json('controlled') === true)}, {case_id:'059'});
}

export function poolRecovery() {
  const response = http.post(`${harness}/pool`, null, {tags:{case_id:'059'}});
  check(response, {'base recuperada': value => value.status === 201}, {case_id:'059'});
}

function upload(size, type, expected, suffix) {
  const tail = String(__VU).padStart(12, '0');
  const requestKey = `00000000-0000-4000-8000-${tail}`;
  const response = http.post(`${harness}/order`, JSON.stringify({requestKey,size,type,name:`${suffix}-${__VU}.bin`}), {
    headers:{'Content-Type':'application/json'}, tags:{case_id:'060',expected_success:String(expected === 201)},
  });
  check(response, {[`estado ${expected}`]: value => value.status === expected}, {case_id:'060'});
}

export function validUpload() { upload(5 * 1024 * 1024 - 1024, 'image/png', 201, 'valido'); }
export function oversizedUpload() { upload(5 * 1024 * 1024 + 1, 'image/png', 400, 'grande'); }
export function invalidUpload() { upload(1024, 'text/plain', 400, 'invalido'); }

export function teardown() {
  if (caseId === '054') {
    const state = http.get(`${harness}/control`);
    check(state, {
      'un solo pedido': value => value.json('orders') === 1,
      'un solo descuento': value => value.json('stock') === 9999,
    }, {case_id:'054'});
  }
  if (caseId === '059') {
    const state = http.get(`${harness}/control`);
    check(state, {
      'hubo saturación controlada': value => value.json('poolRejected') > 0,
      'sin transacciones parciales': value => value.json('poolRows') === value.json('poolAccepted'),
      'pool liberado': value => value.json('poolActive') === 0,
    }, {case_id:'059'});
  }
  if (caseId === '060') {
    const state = http.get(`${harness}/control`);
    check(state, {
      'solo válidos persistidos': value => value.json('orders') === 20,
      'sin duplicados ni descuentos extra': value => value.json('stock') === 9980,
      'inválidos no llegaron al almacenamiento': value => value.json('uploads') === 20,
    }, {case_id:'060'});
  }
}
