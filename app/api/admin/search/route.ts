import {listOrders} from "../../../../db";
import {adminOrderData} from "../../../../lib/admin-order-data";
import {isAdminRequest} from "../../../../lib/admin-auth";
import {normalizeOrderSearch} from "../../../../lib/admin-order-view";

const headers={"Cache-Control":"private, no-store"};

export async function GET(request:Request){
  if(!await isAdminRequest(request))return Response.json({error:"Tu sesión terminó. Vuelve a iniciar sesión."},{status:403,headers});
  const query=normalizeOrderSearch(new URL(request.url).searchParams.get("q")||"").slice(0,100);
  if(query.length<2)return Response.json({orders:[]},{headers});
  try{
    const matches=adminOrderData(await listOrders()).map(order=>{
      const id=normalizeOrderSearch(`${order.id} ${order.legacyId||""}`),dni=normalizeOrderSearch(order.dni),phone=normalizeOrderSearch(order.phone),name=normalizeOrderSearch(order.fullName);
      const text=normalizeOrderSearch([order.id,order.legacyId||"",order.fullName,order.dni,order.phone,order.items,order.shalomAgency,order.seller,order.trackingNumber].join(" "));
      const score=id===query?100:id.includes(query)?80:dni===query||phone===query?70:name.startsWith(query)?60:text.includes(query)?20:-1;
      return {order,score};
    }).filter(result=>result.score>=0).sort((a,b)=>b.score-a.score||b.order.createdAt.localeCompare(a.order.createdAt)).slice(0,8).map(({order})=>({id:order.id,fullName:order.fullName,dni:order.dni,phone:order.phone,items:order.items,paymentStatus:order.paymentStatus,shippingStatus:order.shippingStatus}));
    return Response.json({orders:matches},{headers});
  }catch{return Response.json({error:"No se pudo realizar la búsqueda. Inténtalo nuevamente."},{status:500,headers});}
}
