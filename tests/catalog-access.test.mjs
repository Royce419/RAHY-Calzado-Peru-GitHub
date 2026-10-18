import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import {staffAllowed} from '../lib/staff-permissions.ts';
const source=await readFile(new URL('../lib/catalog-access.ts',import.meta.url),'utf8');
let owner=false, staff=null;
globalThis.catalogAccessMocks={ownerRequest:async()=>owner,staffFromRequest:async()=>staff,staffAllowed};
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText.replace(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["'];/g,(_,names)=>`const {${names}}=globalThis.catalogAccessMocks;`);
const {catalogRequest}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
test('catalog access permits owner and active manager, rejects operator and unauthenticated',async()=>{
 for(const [method,path] of [['GET','/administrador/calzados'],['POST','/api/owner/catalog'],['GET','/api/owner/catalog/manage'],['PATCH','/api/owner/catalog/manage']]){
  const request=new Request('https://example.test'+path,{method});
  owner=false;staff=null;assert.equal(await catalogRequest(request),false);
  staff={role:'operator'};assert.equal(await catalogRequest(request),false);
  staff={role:'manager'};assert.equal(await catalogRequest(request),true);
  staff=null;owner=true;assert.equal(await catalogRequest(request),true);
 }
});
