import {createServer} from 'node:net';
import WebSocket,{createWebSocketStream} from 'ws';

// PostgreSQL remains the backup format; only its transport changes. The external
// link is TLS-verified WSS; plaintext traffic is restricted to loopback.
export async function startNeonBackupTunnel(host,{timeoutMs=20000}={}) {
 if(!/^[a-z0-9-]+\.[a-z0-9-]+\.aws\.neon\.tech$/.test(host))throw new Error('Servidor Neon no válido para el respaldo.');
 const sockets=new Set();
 let accepted=false;
 const server=createServer(socket=>{
  if(accepted){socket.destroy();return;}
  accepted=true;
  sockets.add(socket);socket.pause();
  const ws=new WebSocket(`wss://${host}/v2`,{handshakeTimeout:timeoutMs,rejectUnauthorized:true,perMessageDeflate:false});
  const stream=createWebSocketStream(ws);
  sockets.add(stream);
  const stop=()=>{socket.destroy();stream.destroy();};
  socket.on('error',stop);stream.on('error',stop);
  socket.on('close',()=>{sockets.delete(socket);stream.destroy();});
  stream.on('close',()=>{sockets.delete(stream);socket.destroy();});
  ws.once('open',()=>{socket.pipe(stream).pipe(socket);socket.resume();});
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return {host:'127.0.0.1',port:String(server.address().port),async close(){for(const socket of sockets)socket.destroy();await new Promise(resolve=>server.close(resolve));}};
}
