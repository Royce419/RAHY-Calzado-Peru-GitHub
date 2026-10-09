import * as requestSecurity from "../lib/request-security.ts";
import * as securityLog from "../lib/security-log.ts";
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as colors from '../lib/catalog-color.ts';
const {PGlite}=await import(process.env.PGLITE_TEST_MODULE||'@electric-sql/pglite');
const db=new PGlite();
await db.exec(`CREATE TABLE rahy_inventory(product_id INTEGER,color TEXT,size NUMERIC,stock INTEGER,updated_at TIMESTAMPTZ DEFAULT NOW(),PRIMARY KEY(product_id,color,size));INSERT INTO rahy_inventory VALUES(30,'Beige',40,3,NOW()),(6,'Beige',40,8,NOW());`);
const sql=async(parts,...values)=>(await db.query(parts.reduce((text,part,i)=>text+(i?'$'+i:'')+part,''),values)).rows;
const deps={...requestSecurity,...securityLog,...colors,ensureInventoryTable:async()=>{},getDb:()=>sql,isAdminRequest:async()=>true,isValidShoeSize:s=>s>=30&&s<=50&&s*2%1===0,fullCatalog:async()=>[{id:30,colors:[{name:'Arena'},{name:'Negro y blanco'}]},{id:6,colors:[{name:'Beige'}]}]};
function endpoint(path){const exports={};const code=ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInNewContext(code,{exports,require:()=>deps,Response,URL,console});return exports;}
const admin=endpoint('../app/api/admin/inventory/route.ts'),publicApi=endpoint('../app/api/inventory/route.ts');
const url='https://example.test/api/admin/inventory';
test('083 color rename preserves stock identities across public reads, admin writes and removal',async()=>{
 try{
  const publicRows=(await (await publicApi.GET()).json()).inventory;
  assert.equal(publicRows.find(r=>r.product_id===30).color,'Arena');assert.equal(publicRows.find(r=>r.product_id===6).color,'Beige');
  const response=await admin.PUT(new Request(url,{method:'PUT',body:JSON.stringify({productId:30,color:'Arena',size:40,stock:5})}));
  assert.equal(response.status,200);assert.equal((await response.json()).item.color,'Arena');
  assert.deepEqual(await sql`SELECT color,stock FROM rahy_inventory WHERE product_id=30`,[{color:'Beige',stock:5}]);
  const rows=(await (await admin.GET(new Request(url+'?productId=30'))).json()).inventory;
  assert.equal(rows.length,1);assert.equal(rows[0].color,'Arena');assert.equal(rows[0].stock,5);
  assert.equal((await admin.DELETE(new Request(url+'?productId=30&color=Arena&size=40',{method:'DELETE'}))).status,200);
  assert.equal((await sql`SELECT * FROM rahy_inventory WHERE product_id=30`).length,0);
  assert.equal((await sql`SELECT stock FROM rahy_inventory WHERE product_id=6`)[0].stock,8);
 }finally{await db.close();}
});
