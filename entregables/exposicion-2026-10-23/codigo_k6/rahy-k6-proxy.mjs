import http from 'node:http';

// Temporary local infrastructure; the application remains on port 3108.
const cache = new Map();
const pending = new Map();
const upstream = new http.Agent({keepAlive: true, maxSockets: 128});
const allowed = new Set(['/api/catalog', '/api/inventory', '/_next/image']);
const hop = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer']);
let bytes = 0;
const stats = {hits: 0, misses: 0, joined: 0, upstreamErrors: 0};

function fetchPublic(req) {
  return new Promise((resolve, reject) => {
    const request = http.request({hostname:'127.0.0.1', port:3108, path:req.url, method:'GET', agent:upstream,
      headers:{host:'127.0.0.1:3108', accept:req.headers.accept || '*/*', 'accept-encoding':'identity'}}, response => {
      const parts=[]; let size=0;
      response.on('data', part => {size+=part.length; if(size>8*1024*1024) response.destroy(new Error('Public response exceeds cache limit')); else parts.push(part);});
      response.on('error', reject);
      response.on('end', () => resolve({status:response.statusCode, headers:response.headers, body:Buffer.concat(parts), at:Date.now()}));
    });
    request.setTimeout(15000, () => request.destroy(new Error('Upstream timeout')));
    request.on('error', reject); request.end();
  });
}

function send(res, value, cached) {
  if(res.destroyed) return;
  const headers=Object.fromEntries(Object.entries(value.headers).filter(([key])=>!hop.has(key)));
  headers['content-length']=String(value.body.length);
  headers['x-rahy-local-cache']=cached;
  if(cached!=='MISS') headers.age=String(Math.floor((Date.now()-value.at)/1000));
  res.writeHead(value.status,headers); res.end(value.body);
}

const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1:3107');
  const eligible=req.method==='GET' && allowed.has(url.pathname) && !url.searchParams.has('fresh') &&
    !req.headers.cookie && !req.headers.authorization && !req.headers.range && !req.headers['if-none-match'] && !req.headers['if-modified-since'];
  if(!eligible){
    const headers={...req.headers,host:'127.0.0.1:3108'}; delete headers.connection;
    const request=http.request({hostname:'127.0.0.1',port:3108,path:req.url,method:req.method,headers,agent:upstream},response=>{
      res.writeHead(response.statusCode,Object.fromEntries(Object.entries(response.headers).filter(([key])=>!hop.has(key))));
      response.on('error',()=>res.destroy());response.pipe(res);
    });
    request.setTimeout(15000,()=>request.destroy(new Error('Upstream timeout')));
    request.on('error',()=>{stats.upstreamErrors++;if(!res.headersSent)res.writeHead(502);res.end();});req.pipe(request);return;
  }
  const key=req.url+'|'+(req.headers.accept||'*/*');
  const entry=cache.get(key);
  if(entry && entry.expires>Date.now()){stats.hits++;send(res,entry.value,'HIT');return;}
  if(entry){bytes-=entry.value.body.length;cache.delete(key);}
  let promise=pending.get(key); const joined=Boolean(promise);
  if(!promise){
    stats.misses++;
    promise=fetchPublic(req).then(value=>{
      const cc=String(value.headers['cache-control']||'');
      const ttl=Number((cc.match(/(?:s-maxage|max-age)=(\d+)/)||[])[1]||0);
      if(value.status===200 && /\bpublic\b/.test(cc) && !/private|no-store|no-cache/.test(cc) && !value.headers['set-cookie'] && ttl>0){
        if(bytes+value.body.length>64*1024*1024){cache.clear();bytes=0;}
        cache.set(key,{value,expires:value.at+ttl*1000});bytes+=value.body.length;
      }
      return value;
    }).finally(()=>pending.delete(key));
    pending.set(key,promise);
  }else stats.joined++;
  try{send(res,await promise,joined?'COALESCED':'MISS');}catch{stats.upstreamErrors++;if(!res.headersSent)res.writeHead(502,{'cache-control':'no-store'});res.end();}
});
server.keepAliveTimeout=65000;
server.listen(3107,'127.0.0.1',()=>console.log('Temporary public-cache proxy: http://127.0.0.1:3107 -> :3108'));
const timer=setInterval(()=>console.log(JSON.stringify({...stats,cacheBytes:bytes,entries:cache.size})),30000);
process.on('SIGTERM',()=>{clearInterval(timer);console.log(JSON.stringify(stats));server.close(()=>process.exit());setTimeout(()=>process.exit(),5000).unref();});
