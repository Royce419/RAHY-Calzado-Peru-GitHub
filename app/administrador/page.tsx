/**
 * FUNCIÓN PRINCIPAL: Entrada al panel del propietario y carga de información de clientes y ventas.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import Link from "next/link";
import { headers } from "next/headers";
import { ensureOrdersTable, getDb } from "../../db";
import { ownerRequest } from "../../lib/owner-request";

import { customerInsights, type InsightCustomer, type InsightOrder } from "../../lib/customer-insights";
import Dashboard from "./Dashboard";
import "./dashboard.css";

export const dynamic = "force-dynamic";
export const metadata = {title:"Administración",robots:{index:false,follow:false}};
export default async function OwnerPage(){
  const denied=<main className="ownerPanel"><Link href="/">← Volver a RAHY</Link><h1>Acceso exclusivo del propietario</h1><p>Inicia sesión con tu cuenta de propietario desde Mi cuenta.</p></main>;
  if(!await ownerRequest(new Request("http://localhost",{headers:await headers()})))return denied;
  const sql=getDb();
  const read=()=>Promise.all([
    sql`SELECT id,full_name,email,dni,phone,created_at FROM rahy_customers ORDER BY created_at DESC`,
    sql`SELECT customer_id,dni,total_cents,balance_cents,status,shipping_status,items_json,shalom_agency,created_at,destination_country,destination_department,destination_province,destination_district,destination_agency_id,destination_latitude,destination_longitude,destination_source FROM rahy_orders`,
  ]);
  const [customers,orders]=await read().catch(async(error:{code?:string})=>{
    if(!["42P01","42703"].includes(error.code||""))throw error;
    await ensureOrdersTable();return read();
  });
  const normalizedCustomers=customers.map(row=>({...row,created_at:new Date(row.created_at).toISOString()})) as InsightCustomer[];
  const normalizedOrders=orders.map(row=>({...row,created_at:new Date(row.created_at).toISOString()})) as InsightOrder[];
  return <Dashboard data={customerInsights(normalizedCustomers,normalizedOrders)}/>;
}
