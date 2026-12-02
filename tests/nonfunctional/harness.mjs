import { createServer } from 'node:http';
import { PGlite } from '@electric-sql/pglite';
import { tsLoader } from '../helpers/load-ts.mjs';
import { guestOrderAccessCode } from '../../lib/guest-order-access.ts';

const port = Number(process.env.PORT || 3200);
process.env.BLOB_PRIVATE_READ_WRITE_TOKEN ||= 'nonfunctional-test-only';
const db = new PGlite();

await db.exec(`
  CREATE TABLE rahy_orders(
    id TEXT PRIMARY KEY,
    legacy_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    full_name TEXT NOT NULL,
    dni TEXT NOT NULL,
    phone TEXT NOT NULL,
    shalom_agency TEXT NOT NULL,
    destination_country TEXT NOT NULL DEFAULT '',
    destination_department TEXT NOT NULL DEFAULT '',
    destination_province TEXT NOT NULL DEFAULT '',
    destination_district TEXT NOT NULL DEFAULT '',
    destination_agency_id INTEGER,
    destination_latitude DOUBLE PRECISION,
    destination_longitude DOUBLE PRECISION,
    destination_source TEXT NOT NULL DEFAULT 'manual',
    proof_url TEXT NOT NULL DEFAULT '',
    proof_key TEXT NOT NULL DEFAULT '',
    proof_name TEXT NOT NULL DEFAULT '',
    proof_type TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL DEFAULT '[]',
    total_cents INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Debe',
    shipping_status TEXT NOT NULL DEFAULT 'Empacado',
    balance_cents INTEGER NOT NULL DEFAULT 0,
    pickup_code TEXT NOT NULL DEFAULT '',
    balance_status TEXT NOT NULL DEFAULT 'Pendiente',
    tracking_number TEXT NOT NULL DEFAULT '',
    status_history JSONB NOT NULL DEFAULT '[]'::jsonb,
    payments JSONB NOT NULL DEFAULT '[]'::jsonb,
    admin_notes TEXT NOT NULL DEFAULT '',
    seller TEXT NOT NULL DEFAULT '',
    preparation JSONB NOT NULL DEFAULT '{}'::jsonb,
    request_key TEXT,
    customer_id UUID
  );
  CREATE UNIQUE INDEX rahy_orders_request_key_idx ON rahy_orders(request_key) WHERE request_key IS NOT NULL;
  CREATE TABLE rahy_order_tracking_archive(order_id TEXT PRIMARY KEY);
  CREATE TABLE rahy_inventory(
    product_id INTEGER NOT NULL,
    color TEXT NOT NULL,
    size NUMERIC NOT NULL,
    stock INTEGER NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY(product_id,color,size)
  );
  CREATE TABLE pool_probe(id UUID PRIMARY KEY, marker TEXT NOT NULL, committed_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
  INSERT INTO rahy_inventory(product_id,color,size,stock) VALUES(5,'Arena',38,10000);
  -- Published catalog served by the real app/api/catalog route (CI has no Neon database).
  CREATE TABLE rahy_catalog_products(
    id INTEGER PRIMARY KEY, code TEXT NOT NULL, model TEXT NOT NULL, gender TEXT NOT NULL, category TEXT NOT NULL,
    price_cents INTEGER NOT NULL, original_price_cents INTEGER NOT NULL, description TEXT NOT NULL DEFAULT '',
    colors JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE rahy_catalog_settings(product_id INTEGER PRIMARY KEY, settings JSONB NOT NULL DEFAULT '{}'::jsonb);
  INSERT INTO rahy_catalog_products(id,code,model,gender,category,price_cents,original_price_cents,description,colors,created_at)
  SELECT 1000000 + value * 100, lpad(value::text,3,'0'), 'MODELO ' || value,
    CASE WHEN value % 2 = 0 THEN 'Hombre' ELSE 'Dama' END, 'Industriales', 11900 + value * 100, 22900 + value * 100,
    'Calzado de prueba para carga', jsonb_build_array(
      jsonb_build_object('name','Negro','hex','#242424','image','/catalog/prueba/' || value || '-negro.webp'),
      jsonb_build_object('name','Marrón','hex','#5e3e2e','image','/catalog/prueba/' || value || '-marron.webp')),
    NOW() - (value || ' minutes')::interval
  FROM generate_series(1,120) AS value;
  INSERT INTO rahy_catalog_settings(product_id,settings) VALUES(5,'{"featured":true}');
`);

const trackingKey = `q-${'b'.repeat(64)}`;
const trackingCode = guestOrderAccessCode('701533', trackingKey);
await db.query(`INSERT INTO rahy_orders(
  id,request_key,full_name,dni,phone,shalom_agency,items_json,total_cents,balance_cents,
  status,shipping_status,balance_status,tracking_number,pickup_code
) VALUES($1,$2,'Cliente de carga','12345678','999999999','Agencia de prueba',$3,18900,13900,
  'Debe','En destino','Pendiente','GUIA-CARGA','SECRETO-RETIRO')`, [
  '701533', trackingKey,
  JSON.stringify([{model:'TUNDRA',color:'Olivo',size:43,quantity:1,price:189,adminNote:'SECRETO-INTERNO'}]),
]);

const sql = (parts, ...values) => ({
  text: parts.reduce((text, part, index) => text + (index ? `$${index}` : '') + part, ''),
  values,
  then(resolve, reject) {
    return db.query(this.text, this.values).then(result => result.rows).then(resolve, reject);
  },
});
let transactionTail = Promise.resolve();
sql.transaction = queries => {
  const run = transactionTail.then(() => db.transaction(async transaction => {
    const results = [];
    for (const query of queries) results.push((await transaction.query(query.text, query.values)).rows);
    return results;
  }));
  transactionTail = run.catch(() => undefined);
  return run;
};

let uploads = 0;
let deletes = 0;
let poolActive = 0;
let poolAttempts = 0;
let poolAccepted = 0;
let poolRejected = 0;
const poolCapacity = 4;

const orderLoader = tsLoader({
  db: {getDb: () => sql, ensureCustomersTable: async () => {}, ensureOrdersTable: async () => {}, ensureInventoryTable: async () => {}},
  '../../../db/catalog': {publishedCatalog: async () => [], catalogSettings: async () => []},
  '../../../lib/customer-auth': {customerIdFromRequest: async () => { throw new Error('La carga aislada usa compra rápida'); }},
  '../../../lib/login-rate-limit': {reserveLoginAttempt: async () => ({blocked:false,retryAfter:300})},
  '../../../lib/request-security': {checkMutationRequest: () => null, readFormBody: request => request.formData()},
  '../../../lib/receipt-storage': {
    putReceipt: async key => { uploads += 1; return {url:`https://storage.test/${key}`}; },
    deleteReceipt: async () => { deletes += 1; },
  },
  '../../../lib/receipt-validation': {validReceiptImage: async () => true},
  '../../../lib/schedule-owner-push': {scheduleOwnerPush: () => {}},
});
const { POST: saveOrder } = orderLoader('app/api/orders/route.ts');
const product = orderLoader('lib/manual-order-catalog.ts').manualOrderCatalog.find(item => item.id === 5);

const trackingLoader = tsLoader({
  db: {getDb: () => sql},
  '../../../../lib/login-rate-limit': {reserveLoginAttempt: async () => ({blocked:false,retryAfter:300})},
  '../../../../lib/order-tracking-archive': {ensureOrderTrackingArchive: async () => {}},
});
const { POST: trackOrder } = trackingLoader('app/api/orders/guest/route.ts');

// Real catalog route and cache, reading the seeded PGlite catalog instead of Neon.
const catalogLoader = tsLoader({'./index': {getDb: () => sql}});
const { GET: catalogRoute } = catalogLoader('app/api/catalog/route.ts');

const searchLoader = tsLoader();
const { catalogSearchCode, catalogSearchScore } = searchLoader('lib/catalog-search.ts');
const searchCatalog = Array.from({length:2000}, (_, index) => ({
  code:String(index + 1).padStart(3, '0'),
  name:`Modelo ${index + 1}`,
  fields:[index % 2 ? 'Rojo' : 'Negro', index % 3 ? 'Hombre' : 'Mujer'],
}));
searchCatalog.push({code:'084',name:'Modelo 084 Rojo',fields:['Rojo','Hombre']});

function json(response, status = 200) {
  return new Response(JSON.stringify(response), {status, headers:{'Content-Type':'application/json'}});
}

async function body(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

async function reset() {
  await db.exec(`DELETE FROM rahy_orders WHERE id <> '701533'; DELETE FROM pool_probe; UPDATE rahy_inventory SET stock=10000;`);
  uploads = 0;
  deletes = 0;
  poolActive = 0;
  poolAttempts = 0;
  poolAccepted = 0;
  poolRejected = 0;
}

async function orderResponse(payload) {
  const size = Math.max(0, Math.min(Number(payload.size ?? 1024), 6 * 1024 * 1024));
  const type = typeof payload.type === 'string' ? payload.type : 'image/png';
  const requestKey = String(payload.requestKey || crypto.randomUUID());
  const form = new FormData();
  for (const [key, value] of Object.entries({
    fullName:'Cliente de carga', dni:'12345678', phone:'999999999',
    shalomAgency:'Shalom · agencia de prueba', requestKey,
  })) form.set(key, value);
  form.set('items', JSON.stringify([{productId:5,color:'Arena',size:38,quantity:1,price:product.price,model:product.model}]));
  form.set('yapeProof', new File([new Uint8Array(size)], payload.name || 'carga.png', {type}));
  return saveOrder(new Request('https://test.local/api/orders/quick', {method:'POST', body:form}));
}

async function control() {
  const orders = (await db.query(`SELECT count(*)::int AS count FROM rahy_orders WHERE id <> '701533'`)).rows[0].count;
  const stock = (await db.query(`SELECT stock FROM rahy_inventory WHERE product_id=5 AND color='Arena' AND size=38`)).rows[0].stock;
  const poolRows = (await db.query(`SELECT count(*)::int AS count FROM pool_probe`)).rows[0].count;
  return {orders,stock,uploads,deletes,poolRows,poolActive,poolAttempts,poolAccepted,poolRejected,poolCapacity};
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://127.0.0.1:${port}`);
    let result;
    if (url.pathname === '/health') result = json({ok:true});
    else if (url.pathname === '/reset' && request.method === 'POST') { await reset(); result = json({ok:true}); }
    else if (url.pathname === '/control') result = json(await control());
    else if (url.pathname === '/api/catalog' && request.method === 'GET') result = await catalogRoute(new Request(`https://test.local${url.pathname}${url.search}`));
    else if (url.pathname === '/search') {
      const query = url.searchParams.get('q') || '084 rojo';
      const exact = catalogSearchCode(query, searchCatalog.map(item => item.code));
      const matches = searchCatalog
        .map(item => ({...item,score:catalogSearchScore(query,item.code,item.name,item.fields)}))
        .filter(item => item.score >= 0)
        .sort((a,b) => b.score - a.score)
        .slice(0,24);
      result = json({exact,matches:matches.map(({code,name}) => ({code,name}))});
    } else if (url.pathname === '/tracking' && request.method === 'POST') {
      const payload = JSON.parse((await body(request)) || '{}');
      const mode = payload.mode || 'valid';
      const data = mode === 'wrong'
        ? {orderId:'701533',dni:'12345678',accessCode:'0'.repeat(32)}
        : mode === 'other'
          ? {orderId:'701533',dni:'87654321',accessCode:trackingCode}
          : {orderId:'701533',dni:'12345678',accessCode:trackingCode};
      result = await trackOrder(new Request('https://test.local/api/orders/guest', {
        method:'POST', headers:{origin:'https://test.local','Content-Type':'application/json'}, body:JSON.stringify(data),
      }));
    } else if (url.pathname === '/order' && request.method === 'POST') {
      result = await orderResponse(JSON.parse((await body(request)) || '{}'));
    } else if (url.pathname === '/pool' && request.method === 'POST') {
      poolAttempts += 1;
      if (poolActive >= poolCapacity) {
        poolRejected += 1;
        result = json({error:'pool_saturated',controlled:true}, 503);
      } else {
        poolActive += 1;
        try {
          await new Promise(resolve => setTimeout(resolve, 120));
          await db.transaction(async transaction => {
            await transaction.query('INSERT INTO pool_probe(id,marker) VALUES($1,$2)', [crypto.randomUUID(),'committed']);
          });
          poolAccepted += 1;
          result = json({ok:true}, 201);
        } finally {
          poolActive -= 1;
        }
      }
    } else result = json({error:'not_found'}, 404);

    response.writeHead(result.status, Object.fromEntries(result.headers.entries()));
    response.end(Buffer.from(await result.arrayBuffer()));
  } catch (error) {
    response.writeHead(500, {'Content-Type':'application/json'});
    response.end(JSON.stringify({error:error instanceof Error ? error.message : String(error)}));
  }
});

server.listen(port, '127.0.0.1', () => console.log(`nonfunctional-harness ready http://127.0.0.1:${port}`));

for (const signal of ['SIGINT','SIGTERM']) process.on(signal, async () => {
  server.close();
  await db.close();
  process.exit(0);
});
