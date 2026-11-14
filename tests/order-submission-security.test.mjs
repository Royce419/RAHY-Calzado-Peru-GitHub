import assert from 'node:assert/strict';
import test from 'node:test';
import { tsLoader } from './helpers/load-ts.mjs';

function endpoint({customer='buyer',owner='buyer',race=false}={}) {
  let reads=0,uploads=0,deletes=0,transactions=0;
  const sql=async(parts,...values)=>{
    const query=parts.join('?');
    if(query.includes('FROM rahy_customers'))return [{full_name:'Cliente Prueba',dni:'12345678',phone:'999999999'}];
    if(query.startsWith('SELECT id FROM rahy_orders')){
      // An unscoped lookup would return the other customer's code.
      const scoped=query.includes('AND customer_id=');
      return (!race||transactions>0)&&(!scoped||values[1]===owner)?[{id:'RAHY-EXISTING'}]:[];
    }
    if(query.includes('SELECT stock'))return [];
    if(query.startsWith('INSERT INTO rahy_orders'))return [];
    throw new Error('Unexpected query');
  };
  sql.transaction=async queries=>{transactions++;await Promise.all(queries);return [[]];};
  const route=tsLoader({
    '../../../lib/schedule-owner-push':{scheduleOwnerPush:()=>{}},
    db:{getDb:()=>sql,ensureCustomersTable:async()=>{},ensureOrdersTable:async()=>{},ensureInventoryTable:async()=>{}},
    '../../../lib/customer-auth':{customerIdFromRequest:async()=>customer},
    '../../../lib/request-security':{checkMutationRequest:()=>null,readFormBody:async request=>{reads++;return request.formData();}},
    '../../../db/catalog':{publishedCatalog:async()=>[],catalogSettings:async()=>[]},
    '../../../lib/receipt-storage':{putReceipt:async()=>{uploads++;return {url:'https://private.example/receipt'};},deleteReceipt:async()=>{deletes++;}},
    '../../../lib/receipt-validation':{validReceiptImage:async()=>true},
  })('app/api/orders/route.ts');
  const post=(agency='Agencia de prueba')=>{
    const form=new FormData();
    form.set('shalomAgency',agency);form.set('requestKey','12345678-1234-4321-8765-123456789012');
    form.set('items',JSON.stringify([{productId:5,quantity:1,size:38,color:'Arena',model:'CHELSE BOOST'}]));
    form.set('yapeProof',new File(['image'],'receipt.png',{type:'image/png'}));
    return route.POST(new Request('https://example.test/api/orders',{method:'POST',body:form}));
  };
  return {post,counts:()=>({reads,uploads,deletes,transactions})};
}

test('anonymous order submissions are rejected before reading multipart files',async()=>{
  const api=endpoint({customer:null});assert.equal((await api.post()).status,401);
  assert.deepEqual(api.counts(),{reads:0,uploads:0,deletes:0,transactions:0});
});

test('order retries disclose only the authenticated customer order, including concurrent retries',async t=>{
  const previous=process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;
  process.env.BLOB_PRIVATE_READ_WRITE_TOKEN='test-only';
  t.after(()=>{if(previous===undefined)delete process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;else process.env.BLOB_PRIVATE_READ_WRITE_TOKEN=previous;});
  const generic=endpoint();const genericResponse=await generic.post('SHALOM');
  assert.equal(genericResponse.status,400);assert.match((await genericResponse.json()).error,/agencia específica/i);
  assert.equal(generic.counts().uploads,0);
  for(const race of [false,true]){
    const own=endpoint({race});const ownResponse=await own.post();
    assert.equal(ownResponse.status,200);assert.deepEqual(await ownResponse.json(),{orderCode:'RAHY-EXISTING',duplicate:true});
    const other=endpoint({owner:'another-buyer',race});const response=await other.post();
    assert.equal(response.status,409);assert.equal((await response.json()).orderCode,undefined);
    assert.equal(other.counts().deletes,1);
  }
});
