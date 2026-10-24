import http from 'k6/http';
import {check,sleep} from 'k6';
import {Counter} from 'k6/metrics';
import exec from 'k6/execution';

const users=Number(__ENV.USERS || 1500);
const base=__ENV.BASE_URL || 'http://127.0.0.1:3107';
const conexion=new Counter('fallos_sin_respuesta_http');
const errores=new Counter('respuestas_http_no_200');
export const options={
  scenarios:{navegacion:{executor:'ramping-vus',startVUs:0,
    stages:[{duration:'30s',target:users},{duration:'120s',target:users},{duration:'15s',target:0}],
    gracefulRampDown:'7s',gracefulStop:'7s'}},
  discardResponseBodies:true,
  thresholds:{'http_req_failed{fase:sostenida}':['rate<0.01'],
    'http_req_duration{fase:sostenida}':['p(95)<2000'],
    'checks{fase:sostenida}':['rate>0.99']},
};
function get(path,paso,key){
  const elapsed=Date.now()-exec.scenario.startTime;
  const fase=elapsed>=30000&&elapsed<150000?'sostenida':'transicion';
  const r=http.get(base+path,{timeout:'5s',headers:paso==='imagen'?{Accept:'image/webp'}:{},
    tags:{name:paso,fase},responseType:paso==='imagen'?'none':'text'});
  conexion.add(r.status===0?1:0);errores.add(r.status!==0&&r.status!==200?1:0);
  let ok=r.status===200;
  if(ok&&key){try{ok=Array.isArray(r.json(key));}catch{ok=false;}}
  if(ok&&!key&&paso!=='imagen')ok=(r.body||'').includes('RAHY');
  if(ok&&paso==='imagen')ok=(r.headers['Content-Type']||'').startsWith('image/');
  check(r,{[paso+': respuesta valida']:()=>ok},{fase});
}
export default function(){
  get('/','portada');get('/api/catalog','catalogo','products');get('/api/inventory','inventario','inventory');sleep(1);
  const m=(__VU+__ITER)%2===0;
  get(m?'/?producto=182':'/?producto=183','modelo');
  const image=m?'/catalog/perfil/182.webp':'/catalog/hombre-perfil/5661.webp';
  get('/_next/image?url='+encodeURIComponent(image)+'&w=1080&q=75','imagen');sleep(2);
}
