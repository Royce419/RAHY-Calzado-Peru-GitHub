import test from 'node:test';
import assert from 'node:assert/strict';
import {consumptionReport,readNeonConsumption} from '../lib/neon-consumption.ts';
const project='test-project',now=new Date('2026-11-03T12:00:00Z');
const entry=(date,metrics)=>({timeframe_start:`${date}T00:00:00Z`,timeframe_end:`${date}T23:00:00Z`,metrics:Object.entries(metrics).map(([metric_name,value])=>({metric_name,value}))});
const payload=consumption=>({projects:[{project_id:project,periods:[{consumption}]}]});
test('converts billing units, orders days and sums plan periods without inventing missing days',()=>{
 const result=consumptionReport(payload([entry('2026-11-02',{compute_unit_seconds:7200,root_branch_bytes_month:1e9,instant_restore_bytes_month:1e9}),entry('2026-10-31',{compute_unit_seconds:999999}),entry('2026-11-01',{compute_unit_seconds:3600})]),project,now,.1);
 assert.deepEqual(result.days.map(d=>d.date),['2026-11-01','2026-11-02']);
 assert.ok(Math.abs(result.estimatedUsd-.85)<1e-9);assert.equal(result.days[1].computeHours,2);assert.equal(result.level,'normal');assert.equal(result.hasData,true);
});
test('budget warnings, overspend and excluded categories remain explicit',()=>{
 for(const [hours,level] of [[39,'normal'],[40,'warning'],[50,'over'],[60,'over']]){
 const result=consumptionReport(payload([entry('2026-11-01',{compute_unit_seconds:hours*3600,public_network_transfer_bytes:20})]),project,now,.1);
 assert.equal(result.level,level);assert.equal(result.otherUsage,true);assert.equal(result.remainingUsd,Math.max(0,5-hours*.1));
 }
});
test('empty telemetry differs from zero usage; malformed values fail closed',()=>{
 assert.equal(consumptionReport(payload([]),project,now).hasData,false);
 assert.equal(consumptionReport(payload([entry('2026-11-01',{})]),project,now).hasData,true);
 assert.throws(()=>consumptionReport({projects:[]},project,now));
 for(const value of [-1,'invalid',Infinity])assert.throws(()=>consumptionReport(payload([entry('2026-11-01',{compute_unit_seconds:value})]),project,now));
});
test('missing credential never calls the provider',async()=>{
 const old=process.env.NEON_CONSUMPTION_API_KEY;delete process.env.NEON_CONSUMPTION_API_KEY;
 try{assert.equal(await readNeonConsumption(),null);}finally{if(old!==undefined)process.env.NEON_CONSUMPTION_API_KEY=old;}
});
test('owner endpoint denies access before provider call and does not cache private responses',async()=>{
 const {readFile}=await import('node:fs/promises');const {default:ts}=await import('typescript');let allowed=false,calls=0;
 globalThis.consumptionMocks={ownerRequest:async()=>allowed,readNeonConsumption:async()=>{calls++;return null;}};
 const source=await readFile(new URL('../app/api/owner/consumption/route.ts',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText.replace(/import\s*\{([^}]+)\}\s*from\s*['"][^'"]+['"];?/g,(_,names)=>`const {${names}}=globalThis.consumptionMocks;`);
 const {GET}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
 const request=new Request('https://example.test/api/owner/consumption');assert.equal((await GET(request)).status,403);assert.equal(calls,0);
 allowed=true;const response=await GET(request);assert.deepEqual(await response.json(),{configured:false});assert.equal(response.headers.get('Cache-Control'),'private, no-store');
});
test('provider requests are shared and cached; only project-filtered telemetry is requested',async()=>{
 const names=['NEON_CONSUMPTION_API_KEY','NEON_CONSUMPTION_ORG_ID','NEON_CONSUMPTION_PROJECT_ID'];const old=names.map(name=>process.env[name]);const originalFetch=globalThis.fetch;let calls=0;
 process.env.NEON_CONSUMPTION_API_KEY='test-key';process.env.NEON_CONSUMPTION_ORG_ID='test-org';process.env.NEON_CONSUMPTION_PROJECT_ID=project;
 globalThis.fetch=async(url,options)=>{calls++;assert.equal(url.hostname,'console.neon.tech');assert.equal(url.searchParams.get('project_ids'),project);assert.equal(url.searchParams.get('org_id'),'test-org');assert.equal(options.headers.Authorization,'Bearer test-key');assert.equal(options.cache,'no-store');return Response.json(payload([entry(new Date().toISOString().slice(0,10),{compute_unit_seconds:3600})]));};
 try{const [a,b]=await Promise.all([readNeonConsumption(),readNeonConsumption()]);assert.equal(a,b);assert.equal(calls,1);assert.equal(await readNeonConsumption(),a);assert.equal(calls,1);assert.ok(!JSON.stringify(a).includes('test-key'));}
 finally{globalThis.fetch=originalFetch;names.forEach((name,index)=>{if(old[index]===undefined)delete process.env[name];else process.env[name]=old[index];});}
});
test('project monitoring is marked approximate month-only and rejects stale billing periods',async()=>{
 const {projectConsumptionReport}=await import('../lib/neon-consumption.ts');
 const data={project:{id:project,compute_time_seconds:32823,consumption_period_start:'2026-11-01T00:00:00Z',consumption_period_end:'2026-12-01T00:00:00Z',updated_at:'2026-11-03T12:45:46Z'}};
 const report=projectConsumptionReport(data,project,now,.1);
 assert.equal(report.source,'monitoring');assert.equal(report.days.length,1);assert.equal(report.days[0].computeHours,32823/3600);assert.equal(report.estimatedUsd,32823/3600*.1);
 assert.throws(()=>projectConsumptionReport(data,project,new Date('2026-12-01T00:00:00Z')));
 assert.throws(()=>projectConsumptionReport(data,'wrong',now));
});
test('scope rejection falls back to project monitoring without expanding access',async()=>{
 const names=['NEON_CONSUMPTION_API_KEY','NEON_CONSUMPTION_ORG_ID','NEON_CONSUMPTION_PROJECT_ID'];const old=names.map(name=>process.env[name]);const originalFetch=globalThis.fetch;const scoped='scoped-project';let calls=0;
 process.env.NEON_CONSUMPTION_API_KEY='scoped-key';process.env.NEON_CONSUMPTION_ORG_ID='scoped-org';process.env.NEON_CONSUMPTION_PROJECT_ID=scoped;
 const at=new Date(),start=new Date(Date.UTC(at.getUTCFullYear(),at.getUTCMonth(),1)),end=new Date(Date.UTC(at.getUTCFullYear(),at.getUTCMonth()+1,1));
 globalThis.fetch=async(url)=>{calls++;if(calls===1)return Response.json({message:'not allowed to perform actions outside the project this key is scoped to'},{status:400});assert.equal(String(url),`https://console.neon.tech/api/v2/projects/${scoped}`);return Response.json({project:{id:scoped,compute_time_seconds:3600,consumption_period_start:start.toISOString(),consumption_period_end:end.toISOString(),updated_at:at.toISOString()}});};
 try{const report=await readNeonConsumption();assert.equal(calls,2);assert.equal(report.source,'monitoring');assert.equal(report.days[0].computeHours,1);}
 finally{globalThis.fetch=originalFetch;names.forEach((name,index)=>{if(old[index]===undefined)delete process.env[name];else process.env[name]=old[index];});}
});
