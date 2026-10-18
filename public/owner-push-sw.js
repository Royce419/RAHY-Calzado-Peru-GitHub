/* Notifications only; storefront requests are never cached or intercepted. */
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
 let message=null;
 try{message=event.data?.json();}catch{/* Older empty pushes keep a generic notice. */}
 const valid=message?.version===1&&['order','payment','receipt'].includes(message.kind)&&/^[A-Za-z0-9-]{1,80}$/.test(message.orderId)&&typeof message.title==='string'&&typeof message.body==='string';
 const orderId=valid?message.orderId:null;
 event.waitUntil(self.registration.showNotification(valid?message.title.slice(0,120):'RAHY Perú · Actividad de tu tienda',{
  body:valid?message.body.slice(0,650):'Abre el panel de pedidos para revisar la actividad.',
  tag:orderId?`rahy-${message.kind}-${orderId}`:'rahy-store-activity',
  data:{orderId},
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const orderId=event.notification.data?.orderId;
 const pathname='/admin-pedidos'+(typeof orderId==='string'&&/^[A-Za-z0-9-]{1,80}$/.test(orderId)?`?pedido=${encodeURIComponent(orderId)}`:'');
 const url=new URL(pathname,self.location.origin).href;
 event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async windows=>{
  const panel=windows.find(client=>new URL(client.url).origin===self.location.origin&&new URL(client.url).pathname==='/admin-pedidos');
  if(panel){await panel.navigate(url);return panel.focus();}
  return self.clients.openWindow(url);
 }));
});
