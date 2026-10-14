export type CustomerHistoryOrder={id:string;createdAt:string;fullName:string;dni:string;phone:string;shalomAgency:string;total:number;balance:number;shippingStatus:string;products:{model:string;size:number|string;color:string;quantity:number}[]};
export function customerHistory(orders:CustomerHistoryOrder[],dni:string){
 if(!/^\d{8}$/.test(dni))return null;
 const purchases=orders.filter(order=>order.dni===dni).sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)||b.id.localeCompare(a.id));
 if(!purchases.length)return null;
 const sizes=new Map<string,number>(),agencies=new Map<string,number>();
 for(const order of purchases){
  if(order.shippingStatus==='Retornado')continue;
  if(order.shalomAgency.trim())agencies.set(order.shalomAgency,(agencies.get(order.shalomAgency)||0)+1);
  for(const item of order.products){const size=Number(item.size);if(Number.isFinite(size)&&size>=30&&size<=50)sizes.set(String(size),(sizes.get(String(size))||0)+item.quantity);}
 }
 const ranked=[...agencies].sort((a,b)=>b[1]-a[1]);
 return {purchases,name:purchases[0].fullName,orders:purchases.length,total:purchases.reduce((sum,order)=>sum+Math.round(order.total*100),0),balance:purchases.reduce((sum,order)=>sum+Math.round(order.balance*100),0),sizes:[...sizes].sort((a,b)=>b[1]-a[1]),usualAgency:ranked[0]?.[0]||''};
}
