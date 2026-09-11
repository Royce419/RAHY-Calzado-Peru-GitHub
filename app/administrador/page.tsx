import Link from "next/link";
import { headers } from "next/headers";
import { ensureCustomersTable, ensureOrdersTable, getDb } from "../../db";
import { customerIdFromRequest } from "../../lib/customer-auth";
import { isOwnerCustomer } from "../../lib/owner-access";
import { customerInsights, type InsightCustomer, type InsightOrder } from "../../lib/customer-insights";
import Dashboard from "./Dashboard";
import "./dashboard.css";

export const dynamic = "force-dynamic";
export const metadata = {title:"Administración",robots:{index:false,follow:false}};
export default async function OwnerPage(){
  const id=customerIdFromRequest(new Request("http://localhost",{headers:await headers()}));
  const denied=<main className="ownerPanel"><Link href="/">← Volver a RAHY</Link><h1>Acceso exclusivo del propietario</h1><p>Inicia sesión con tu cuenta de propietario desde Mi cuenta.</p></main>;
  if(!id)return denied;
  await ensureCustomersTable();
  const sql=getDb();
  const owner=await sql`SELECT id,email FROM rahy_customers WHERE id=${id} LIMIT 1` as {id:string;email:string}[];
  if(!owner[0]||!isOwnerCustomer(owner[0]))return denied;
  await ensureOrdersTable();
  const [customers,orders]=await Promise.all([
    sql`SELECT id,full_name,email,phone,created_at FROM rahy_customers ORDER BY created_at DESC`,
    sql`SELECT customer_id,total_cents,balance_cents,status,shipping_status,items_json,created_at FROM rahy_orders`,
  ]);
  const normalizedCustomers=customers.map(row=>({...row,created_at:new Date(row.created_at).toISOString()})) as InsightCustomer[];
  const normalizedOrders=orders.map(row=>({...row,created_at:new Date(row.created_at).toISOString()})) as InsightOrder[];
  return <Dashboard data={customerInsights(normalizedCustomers,normalizedOrders)}/>;
}
