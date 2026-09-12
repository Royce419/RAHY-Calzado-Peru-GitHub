export function limaDay(value: string | Date) {
  const date=new Date(value);
  if(!Number.isFinite(date.getTime()))return "";
  return new Intl.DateTimeFormat("en-CA",{timeZone:"America/Lima",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
}
export function dailyCash(orders: {id:string;full_name:string;status:string;payments:unknown}[],day:string){
 const entries:{order:string;customer:string;at:string;cents:number;cancelled:boolean;kind:string}[]=[];
 let invalid=0;
 for(const order of orders){
  let payments=order.payments;
  if(typeof payments==="string"){try{payments=JSON.parse(payments);}catch{invalid++;continue;}}
  if(payments==null)continue;
  if(!Array.isArray(payments)){invalid++;continue;}
  for(const p of payments){
   if(!p||typeof p.at!=="string"||!limaDay(p.at)||typeof p.amount!=="number"||!Number.isFinite(p.amount)||p.amount<=0){invalid++;continue;}
   if(limaDay(p.at)!==day)continue;
   entries.push({order:order.id,customer:order.full_name,at:p.at,cents:Math.round(p.amount*100),cancelled:/anulad|cancelad/i.test(order.status),kind:p.kind === "Adelanto" ? "Adelanto" : "Abono"});
  }
 }
 entries.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 return {entries,total:entries.reduce((sum,p)=>sum+p.cents,0),invalid};
}
