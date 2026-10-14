/** Additive migration for post-sale and cost records; does not edit existing orders. */
import {build} from 'esbuild';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {neon} from '@neondatabase/serverless';
async function main(){
 process.loadEnvFile('.env.local');
 if(!process.env.DATABASE_URL||new URL(process.env.DATABASE_URL).username==='rahy_web_runtime'||process.env.DATABASE_SCHEMA_MODE==='provisioned')throw new Error('Se requiere la conexión administrativa local.');
 const directory=resolve('.local-security/runtime');await mkdir(directory,{recursive:true,mode:0o700});
 await build({entryPoints:['scripts/provision-business.ts'],outfile:directory+'/business-migration.mjs',bundle:true,platform:'node',format:'esm',packages:'external'});
 const {provisionBusinessTables}=await import(pathToFileURL(directory+'/business-migration.mjs'));
 await provisionBusinessTables();const sql=neon(process.env.DATABASE_URL);
 const role=await sql`SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime'`;
 if(role.length){await sql.query('GRANT SELECT,INSERT,UPDATE ON public.rahy_order_finances,public.rahy_order_cases TO rahy_web_runtime');await sql.query('GRANT SELECT,INSERT ON public.rahy_business_events TO rahy_web_runtime');}
 try{
  const runtime=JSON.parse(await readFile(directory+'/cloudflare-runtime.json','utf8'));
  const limited=neon(runtime.DATABASE_URL);
  for(const table of ['rahy_order_finances','rahy_order_cases','rahy_business_events'])await limited.query(`SELECT * FROM public.${table} LIMIT 0`);
  const checks=await limited`SELECT has_table_privilege(current_user,'public.rahy_order_cases','DELETE') AS can_delete_cases,has_table_privilege(current_user,'public.rahy_business_events','UPDATE') AS can_edit_events`;
  if(Object.values(checks[0]).some(Boolean))throw new Error('Permisos inesperados.');
 }catch(error){if(error.code!=='ENOENT')throw error;}
 console.log('Tablas de costos, postventa e historial preparadas; acceso de la web verificado. No se modificaron ventas existentes.');
}
main().catch(()=>{console.error('No se completó la migración de postventa. No se publicaron credenciales.');process.exitCode=1;});
