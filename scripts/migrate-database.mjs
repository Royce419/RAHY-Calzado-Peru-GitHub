// Administrative CLI, kept outside the deployed application.
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {RUNTIME_ROLE} from './helpers/database-runtime-role.mjs';
async function main() {
 process.loadEnvFile('.env.local');
 if(!process.env.DATABASE_URL || new URL(process.env.DATABASE_URL).username===RUNTIME_ROLE || process.env.DATABASE_SCHEMA_MODE==='provisioned')throw new Error('Se requiere conexión administrativa.');
 const directory=resolve('.local-security/runtime');
 await mkdir(directory,{recursive:true,mode:0o700});
 await build({entryPoints:['scripts/provision-database.ts'],outfile:directory+'/migration.mjs',bundle:true,platform:'node',format:'esm',packages:'external'});
 const {provisionDatabase}=await import(pathToFileURL(directory+'/migration.mjs'));
 await provisionDatabase();
 console.log('Migraciones administrativas completadas.');
}
main().catch(()=>{console.error('No se completó la migración administrativa; no se publicaron credenciales.');process.exitCode=1;});
