export type GuestOrderLink={orderId:string;accessCode:string};
export function guestOrderLink(orderId:string,accessCode:string):string {
  return `/consulta-pedido#${new URLSearchParams({pedido:orderId,acceso:accessCode.replace(/[\s-]/g,'').toUpperCase()})}`;
}
/** Secrets stay in the fragment, never in query parameters or HTTP referrers. */
export function parseGuestOrderLink(value:string):GuestOrderLink|null {
  try {
    const url=new URL(value,'https://rahy-peru.com');
    if(url.pathname!=='/consulta-pedido')return null;
    const params=new URLSearchParams(url.hash.slice(1));
    const orderId=params.get('pedido')||'',accessCode=params.get('acceso')||'';
    if(!/^[A-Z0-9-]{1,50}$/.test(orderId)||!/^[A-F0-9]{32}$/.test(accessCode))return null;
    return {orderId,accessCode};
  }catch{return null;}
}
