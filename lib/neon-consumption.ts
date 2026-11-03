/** Billing telemetry only: never queries or wakes the application's database. */
export const NEON_METRICS = ['compute_unit_seconds','root_branch_bytes_month','child_branch_bytes_month','instant_restore_bytes_month','snapshot_storage_bytes_month','public_network_transfer_bytes','private_network_transfer_bytes','extra_branches_month','functions_active_capacity_microseconds','functions_waiting_capacity_microseconds','functions_invocations','functions_egress_bytes'];
export type ConsumptionDay = {date:string;computeHours:number;computeUsd:number;storageUsd:number;historyUsd:number;estimatedUsd:number;cumulativeUsd:number};
export type ConsumptionReport = {source:'billing'|'monitoring';month:string;updatedAt:string;through:string|null;budgetUsd:number;estimatedUsd:number;remainingUsd:number;percent:number;level:'normal'|'warning'|'over';computeRate:number;days:ConsumptionDay[];otherUsage:boolean;hasData:boolean};
function object(value:unknown):Record<string,unknown>{if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid telemetry');return value as Record<string,unknown>;}
function list(value:unknown):unknown[]{if(!Array.isArray(value))throw new Error('Invalid telemetry');return value;}
export function consumptionReport(payload:unknown, projectId:string, now=new Date(),computeRate=0.106200754):ConsumptionReport{
 const month=now.toISOString().slice(0,7),budgetUsd=5;
 const projects=list(object(payload).projects).map(object);
 const project=projects.find(row=>row.project_id===projectId);
 if(!project)throw new Error('Project missing from telemetry');
 const byDay=new Map<string,ConsumptionDay>();let through:string|null=null,otherUsage=false;
 const supported=new Set(['compute_unit_seconds','root_branch_bytes_month','child_branch_bytes_month','instant_restore_bytes_month','snapshot_storage_bytes_month']);
 for(const period of list(project.periods).map(object))for(const entry of list(period.consumption).map(object)){
  const start=String(entry.timeframe_start),end=String(entry.timeframe_end);
  if(!Number.isFinite(Date.parse(start))||!Number.isFinite(Date.parse(end)))throw new Error('Invalid telemetry date');
  if(!start.startsWith(month))continue;
  const date=start.slice(0,10),values:Record<string,number>={};
  for(const metric of list(entry.metrics).map(object)){
   const name=String(metric.metric_name),value=Number(metric.value);
   if(!Number.isFinite(value)||value<0)throw new Error('Invalid telemetry value');
   values[name]=(values[name]||0)+value;if(!supported.has(name)&&value>0)otherUsage=true;
  }
  const computeHours=(values.compute_unit_seconds||0)/3600;
  const computeUsd=computeHours*computeRate;
  const storageUsd=((values.root_branch_bytes_month||0)+(values.child_branch_bytes_month||0)+(values.snapshot_storage_bytes_month||0))/1e9*.35;
  const historyUsd=(values.instant_restore_bytes_month||0)/1e9*.2;
  const existing=byDay.get(date)||{date,computeHours:0,computeUsd:0,storageUsd:0,historyUsd:0,estimatedUsd:0,cumulativeUsd:0};
  existing.computeHours+=computeHours;existing.computeUsd+=computeUsd;existing.storageUsd+=storageUsd;existing.historyUsd+=historyUsd;existing.estimatedUsd+=computeUsd+storageUsd+historyUsd;byDay.set(date,existing);
  if(!through||end>through)through=end;
 }
 let estimatedUsd=0;const days=[...byDay.values()].sort((a,b)=>a.date.localeCompare(b.date)).map(day=>({...day,cumulativeUsd:estimatedUsd+=day.estimatedUsd}));
 return {source:'billing',month,updatedAt:now.toISOString(),through,budgetUsd,estimatedUsd,remainingUsd:Math.max(0,budgetUsd-estimatedUsd),percent:estimatedUsd/budgetUsd*100,level:estimatedUsd>=budgetUsd?'over':estimatedUsd>=budgetUsd*.8?'warning':'normal',computeRate,days,otherUsage,hasData:days.length>0};
}
/** Project-scoped keys cannot read organization billing history. These counters
 * are approximate monitoring, so expose a month total without inventing daily history. */
export function projectConsumptionReport(payload:unknown, projectId:string, now=new Date(),computeRate=0.106200754):ConsumptionReport{
 const project=object(object(payload).project);
 if(project.id!==projectId)throw new Error('Project mismatch');
 const start=String(project.consumption_period_start),end=String(project.consumption_period_end);
 const seconds=project.compute_time_seconds;
 if(typeof seconds!=='number'||!Number.isFinite(seconds)||seconds<0||!Number.isFinite(Date.parse(start))||!Number.isFinite(Date.parse(end))||now.getTime()<Date.parse(start)||now.getTime()>=Date.parse(end))throw new Error('Invalid monitoring period');
 const month=now.toISOString().slice(0,7);
 if(!start.startsWith(month))throw new Error('Monitoring period differs from calendar month');
 const computeHours=seconds/3600,estimatedUsd=computeHours*computeRate,budgetUsd=5;
 const through=typeof project.updated_at==='string'&&Number.isFinite(Date.parse(project.updated_at))?project.updated_at:null;
 return {source:'monitoring',month,updatedAt:now.toISOString(),through,budgetUsd,estimatedUsd,remainingUsd:Math.max(0,budgetUsd-estimatedUsd),percent:estimatedUsd/budgetUsd*100,level:estimatedUsd>=5?'over':estimatedUsd>=4?'warning':'normal',computeRate,otherUsage:false,hasData:true,days:[{date:now.toISOString().slice(0,10),computeHours,computeUsd:estimatedUsd,storageUsd:0,historyUsd:0,estimatedUsd,cumulativeUsd:estimatedUsd}]};
}
let cached:{scope:string;at:number;report:ConsumptionReport}|undefined;
let pending:{scope:string;promise:Promise<ConsumptionReport>}|undefined;
export async function readNeonConsumption(){
 const key=process.env.NEON_CONSUMPTION_API_KEY,org=process.env.NEON_CONSUMPTION_ORG_ID,project=process.env.NEON_CONSUMPTION_PROJECT_ID;
 if(!key||!org||!project)return null;
 const now=new Date(),month=now.toISOString().slice(0,7),scope=`${org}:${project}:${month}`;
 if(cached?.scope===scope&&Date.now()-cached.at<900_000)return cached.report;
 if(pending?.scope===scope)return pending.promise;
 const promise=(async()=>{
  const url=new URL('https://console.neon.tech/api/v2/consumption_history/v2/projects');
  for(const [name,value] of Object.entries({from:`${month}-01T00:00:00Z`,to:now.toISOString(),granularity:'daily',org_id:org,project_ids:project,metrics:NEON_METRICS.join(','),limit:'1'}))url.searchParams.set(name,value);
  const response=await fetch(url,{headers:{Authorization:`Bearer ${key}`,Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(12000)});
  const rate=Number(process.env.NEON_CONSUMPTION_COMPUTE_RATE||'0.106200754');
  if(!Number.isFinite(rate)||rate<=0)throw new Error('Invalid rate');
  let report:ConsumptionReport;
  const rejection=!response.ok?await response.clone().json().catch(()=>null):null;
  if(response.status===403||rejection?.message==='not allowed to perform actions outside the project this key is scoped to'){
   const monitoring=await fetch(`https://console.neon.tech/api/v2/projects/${encodeURIComponent(project)}`,{headers:{Authorization:`Bearer ${key}`,Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(12000)});
   if(!monitoring.ok)throw new Error('Monitoring unavailable');
   report=projectConsumptionReport(await monitoring.json(),project,now,rate);
  }else{
   if(!response.ok)throw new Error('Telemetry unavailable');
   report=consumptionReport(await response.json(),project,now,rate);
  }
  cached={scope,at:Date.now(),report};return report;
 })();
 pending={scope,promise};try{return await promise;}finally{if(pending?.promise===promise)pending=undefined;}
}
