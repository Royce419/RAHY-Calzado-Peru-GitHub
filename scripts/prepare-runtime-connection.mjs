import {build} from 'esbuild';
import {neon} from '@neondatabase/serverless';
import {randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {RUNTIME_ROLE,runtimePrivilegesSql} from './helpers/database-runtime-role.mjs';
async function main() {
process.loadEnvFile('.env.local');
if(process.env.DATABASE_SCHEMA_MODE==='provisioned')throw new Error('La conexión local debe ser administrativa.');
const ownerUrl=process.env.DATABASE_URL;
if(!ownerUrl)throw new Error('Falta conexión administrativa.');
const directory=resolve('.local-security/runtime');
await mkdir(directory,{recursive:true,mode:0o700});
await build({entryPoints:['scripts/provision-database.ts'],outfile:directory+'/provision.mjs',bundle:true,platform:'node',format:'esm',packages:'external'});
const {provisionDatabase}=await import(pathToFileURL(directory+'/provision.mjs'));
await provisionDatabase();
const sql=neon(ownerUrl);
const existing=await sql`SELECT 1 FROM pg_roles WHERE rolname=${RUNTIME_ROLE}`;
if(existing.length)throw new Error('La cuenta ya existe; no se cambia su clave automáticamente.');
const password=randomBytes(48).toString('base64url');
// Generated password contains only base64url characters; fixed role name is not user input.
await sql.query(`CREATE ROLE ${RUNTIME_ROLE} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS`);
try {
 await sql.transaction(runtimePrivilegesSql.split(';').map(statement=>statement.trim()).filter(Boolean).map(statement=>sql.query(statement)));
 const runtimeUrl=new URL(ownerUrl);runtimeUrl.username=RUNTIME_ROLE;runtimeUrl.password=password;
 const runtime=neon(runtimeUrl.toString());
 const roles=await runtime`SELECT current_user,rolcreaterole,rolcreatedb,rolbypassrls,rolsuper FROM pg_roles WHERE rolname=current_user`;
 if(roles.length!==1||Object.values(roles[0]).some(value=>value===true))throw new Error('Permisos inesperados.');
 for(const table of ['rahy_orders','rahy_customers','rahy_inventory','rahy_staff','rahy_device_sessions','rahy_catalog_products','rahy_quotes','rahy_complaints','rahy_order_audit','rahy_team_files','rahy_team_calls','rahy_owner_mail','rahy_service_renewals','rahy_service_payments'])await runtime.query(`SELECT * FROM public.${table} LIMIT 0`);
 const check=await runtime`SELECT has_schema_privilege(current_user,'public','CREATE') AS ddl,has_table_privilege(current_user,'public.rahy_order_audit','DELETE') AS audit_delete,has_table_privilege(current_user,'public.rahy_order_counter','UPDATE') AS counter_update`;
 if(Object.values(check[0]).some(Boolean))throw new Error('Permisos de escritura excesivos.');
 await writeFile(directory+'/cloudflare-runtime.json',JSON.stringify({DATABASE_URL:runtimeUrl.toString(),DATABASE_SCHEMA_MODE:'provisioned'}),{mode:0o600});
 await writeFile(directory+'/cloudflare-rollback.json',JSON.stringify({DATABASE_URL:ownerUrl,DATABASE_SCHEMA_MODE:'automatic'}),{mode:0o600});
 console.log('Cuenta limitada preparada; conexión y reversión guardadas en archivos locales restringidos. No se ha cambiado la web.');
} catch {
 console.error('Preparación incompleta. La conexión de producción permanece igual.');
 throw new Error('Revisar la preparación administrativa antes de activar la cuenta.',{cause:undefined});
}

}
main().catch(()=>{console.error("No se completó la preparación. Revisa la conexión administrativa y el estado de la cuenta; no se publicaron credenciales.");process.exitCode=1;});
