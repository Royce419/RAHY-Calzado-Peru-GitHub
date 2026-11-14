import {getDb} from "../db";
import {orderDestination} from "../lib/order-destination";

type DestinationRow={id:string;shalom_agency:string;destination_country:string;destination_department:string;destination_province:string;destination_district:string;destination_agency_id:number|null;destination_latitude:number|null;destination_longitude:number|null;destination_source:string};

export async function backfillOrderInsights(){
  const sql=getDb();
  const rows=await sql`SELECT id,shalom_agency,destination_country,destination_department,destination_province,destination_district,destination_agency_id,destination_latitude,destination_longitude,destination_source FROM rahy_orders WHERE cancelled_at IS NULL AND status<>'Anulado'` as DestinationRow[];
  const updates=[];
  for(const row of rows){
    const destination=orderDestination(row.shalom_agency);
    if(!["directory","country"].includes(destination.source))continue;
    if(row.destination_country===destination.country&&row.destination_department===destination.department&&row.destination_province===destination.province&&row.destination_district===destination.district&&row.destination_agency_id===destination.agencyId&&row.destination_latitude===destination.latitude&&row.destination_longitude===destination.longitude&&row.destination_source===destination.source)continue;
    updates.push(sql`UPDATE rahy_orders SET destination_country=${destination.country},destination_department=${destination.department},destination_province=${destination.province},destination_district=${destination.district},destination_agency_id=${destination.agencyId},destination_latitude=${destination.latitude},destination_longitude=${destination.longitude},destination_source=${destination.source} WHERE id=${row.id}`);
  }
  for(let index=0;index<updates.length;index+=100)await sql.transaction(updates.slice(index,index+100));
  const linked=await sql`UPDATE rahy_orders AS orders SET customer_id=customers.id FROM rahy_customers AS customers WHERE orders.customer_id IS NULL AND orders.cancelled_at IS NULL AND orders.status<>'Anulado' AND orders.dni=customers.dni AND customers.dni<>'' RETURNING orders.id`;
  return {destinations:updates.length,customers:linked.length};
}
