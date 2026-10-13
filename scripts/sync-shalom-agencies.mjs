/** Refresh/check the national destination directory against Shalom's public source. */
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const sourceApi='https://newwebservices.shalomcontrol.com/api/v1/web/agencias/listar';
const output=new URL('../lib/data/shalom-agencies.json',import.meta.url);
const flag=value=>Number(value)===1;
const text=value=>typeof value==='string'?value.trim():'';
const peruvianDepartments=new Set(['AMAZONAS','ANCASH','APURIMAC','AREQUIPA','AYACUCHO','CAJAMARCA','CALLAO','CUSCO','HUANCAVELICA','HUANUCO','ICA','JUNIN','LA LIBERTAD','LAMBAYEQUE','LIMA','LORETO','MADRE DE DIOS','MOQUEGUA','PASCO','PIURA','PUNO','SAN MARTIN','TACNA','TUMBES','UCAYALI']);
const department=value=>text(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
export function buildShalomDirectory(response,updatedAt){
 if(response?.success!==true||!Array.isArray(response.data)||response.data.length<400)throw new Error('El catálogo oficial no es válido; se conserva el catálogo existente.');
 // ter_internacional describes a service, not the country of the branch.
 const domestic=response.data.filter(row=>peruvianDepartments.has(department(row.departamento)));
 const destinations=domestic.filter(row=>flag(row.destino));
 const agencies=destinations.map(row=>({id:Number(row.ter_id),name:text(row.lugar_over),location:text(row.nombre),address:text(row.direccion),latitude:Number(row.latitud)||0,longitude:Number(row.longitud)||0,category:text(row.ter_categoria),hours:text(row.hora_atencion)})).sort((a,b)=>a.location.localeCompare(b.location,'es')||a.name.localeCompare(b.name,'es'));
 if(agencies.length<400||new Set(agencies.map(row=>row.id)).size!==agencies.length||agencies.some(row=>!Number.isInteger(row.id)||!row.name||!row.location||!row.address))throw new Error('El catálogo de destinos está incompleto o contiene registros inválidos.');
 return {source:'https://shalom.com.pe/agencias',sourceApi,updatedAt,coverage:{sourceEntries:response.data.length,peruEntries:domestic.length,destinationAgencies:agencies.length,departments:new Set(destinations.map(row=>department(row.departamento))).size,nonDestinationEntries:domestic.length-destinations.length,outsidePeruEntries:response.data.length-domestic.length},agencies};
}
async function main(){
 const args=process.argv.slice(2);const inputIndex=args.indexOf('--input');
 let raw;
 if(inputIndex>=0){if(!args[inputIndex+1])throw new Error('Falta la ruta después de --input.');raw=JSON.parse(await readFile(args[inputIndex+1],'utf8'));}
 else {const response=await fetch(sourceApi,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(30000)});if(!response.ok)throw new Error(`Shalom respondió HTTP ${response.status}.`);raw=await response.json();}
 const updatedAt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const directory=buildShalomDirectory(raw,updatedAt);
 if(args.includes('--check')){
  const saved=JSON.parse(await readFile(output,'utf8'));const savedById=new Map(saved.agencies.map(row=>[row.id,JSON.stringify(row)]));
  const differences=directory.agencies.filter(row=>savedById.get(row.id)!==JSON.stringify(row));
  if(saved.agencies.length!==directory.agencies.length||differences.length)throw new Error(`El catálogo requiere actualización: ${differences.length} agencias nuevas o modificadas; fuente ${directory.agencies.length}, guardadas ${saved.agencies.length}.`);
 }else await writeFile(output,JSON.stringify(directory,null,2)+'\n');
 console.log(`${args.includes('--check')?'Verificado':'Actualizado'}: ${directory.coverage.destinationAgencies} destinos, ${directory.coverage.departments} departamentos, ${directory.coverage.nonDestinationEntries} registros peruanos sin destino excluidos.`);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(error=>{console.error(error.message);process.exitCode=1;});
