/** Generate locally; never print the private VAPID key to logs. */
import {generateKeyPairSync} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
const directory=new URL('../.local-security/',import.meta.url);
await mkdir(directory,{recursive:true,mode:0o700});
const {privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
try{
 await writeFile(new URL('web-push-private-jwk.json',directory),JSON.stringify(privateKey.export({format:'jwk'})),{mode:0o600,flag:'wx'});
 console.log('Clave guardada en .local-security/web-push-private-jwk.json. No la publiques ni la añadas a Git.');
}catch(cause){if(cause.code==='EEXIST')console.log('La clave ya existe; se conserva para no invalidar los dispositivos registrados.');else throw cause;}
