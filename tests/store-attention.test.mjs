import test from 'node:test';
import assert from 'node:assert/strict';
import {attentionOrders} from '../lib/store-attention.ts';
const base={id:'701500',full_name:'Ana',created_at:'2026-10-14T12:00:00Z',shipping_status:'Empacado',balance_status:'Pendiente',balance_proof_key:null,preparation:{},status_history:[]};
test('attention reuses warehouse/transit dates and allows overlapping priorities',()=>{
 const result=attentionOrders([{...base,balance_proof_key:'receipt'},{...base,id:'701501',shipping_status:'Enviado',status_history:[{status:'Envío: Enviado',at:'2026-10-17T12:00:00Z'}]},{...base,id:'701502',shipping_status:'Enviado',status_history:[]}],Date.parse('2026-10-18T16:00:00Z'));
 assert.deepEqual(result.map(group=>group.count),[1,1,1]);assert.equal(result[2].items[0].id,base.id);
 assert.equal(attentionOrders([{...base,balance_proof_key:'receipt',balance_status:'Confirmado',preparation:{separated:true,at:'2026-10-18T12:00:00Z'}}],Date.parse('2026-10-18T16:00:00Z'))[0].count,0);
});
test('attention counts all rows but bounds previews and encodes links',()=>{
 const groups=attentionOrders(Array.from({length:35},(_,i)=>({...base,id:i?'id'+i:'x&admin=true'})));
 assert.equal(groups[1].count,35);assert.equal(groups[1].items.length,20);assert.equal(groups[1].items[0].href,'/admin-pedidos?pedido=x%26admin%3Dtrue');
});
