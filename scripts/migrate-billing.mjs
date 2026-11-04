import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {neonConfig} from '@neondatabase/serverless';

async function main(){
 process.loadEnvFile('.env.local');
 const connection=process.env.DATABASE_URL_UNPOOLED||process.env.DATABASE_URL;
 if(!connection)throw new Error('No administrative connection');
 const url=new URL(connection);
 if(url.username==='rahy_web_runtime')throw new Error('Administrative connection required');
 // Neon direct endpoint: same branch and database, bypassing PgBouncer for DDL.
 if(url.hostname.endsWith('.neon.tech'))url.hostname=url.hostname.replace('-pooler.','.');
 process.env.DATABASE_URL=url.toString();
 neonConfig.fetchFunction=(target,options)=>fetch(target,{...options,signal:AbortSignal.timeout(30000)});
 const directory=resolve('.local-security/runtime');
 await mkdir(directory,{recursive:true,mode:0o700});
 const output=directory+'/billing-migration.mjs';
 await build({entryPoints:['scripts/provision-billing.ts'],outfile:output,bundle:true,platform:'node',format:'esm',packages:'external'});
 const {provisionBilling}=await import(pathToFileURL(output));
 await provisionBilling();
 console.log('Tabla de borradores de facturación y permisos preparados. No se modificaron ventas.');
}
main().catch(error=>{
 console.error('No se completó la migración de facturación. Código:',/^[A-Z0-9]{5}$/.test(error?.code||'')?error.code:'MIGRATION_FAILED');
 process.exitCode=1;
});
