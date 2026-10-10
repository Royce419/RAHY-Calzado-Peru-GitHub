/**
 * FUNCIÓN PRINCIPAL: Acceso a base de datos con contexto de auditoría de las operaciones administrativas.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {ensureOrdersTable,getDb} from "../db";
import {staffFromRequest} from "./staff-auth";
import {ownerRequest} from "./owner-request";
import {customerIdFromRequest} from "./customer-auth";
let ready:Promise<void>|null=null;
export async function ensureOrderAudit(){
 if(!ready)ready=(async()=>{
 await ensureOrdersTable();const sql=getDb();
 if (process.env.DATABASE_SCHEMA_MODE === "provisioned") {
  await sql`SELECT cancelled_at,cancellation_reason FROM rahy_orders LIMIT 0`;
  await sql`SELECT id,order_id,at,actor,action,before_data,after_data FROM rahy_order_audit LIMIT 0`;
  const triggers=await sql`SELECT 1 FROM pg_trigger WHERE tgrelid='public.rahy_orders'::regclass AND tgname='rahy_order_audit_trigger' AND tgenabled IN ('O','A')`;
  if(!triggers.length)throw new Error("Falta la auditoría del esquema de pedidos.");
  return;
 }
 await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ`;
 await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS cancellation_reason TEXT`;
 await sql`CREATE TABLE IF NOT EXISTS rahy_order_audit(id BIGSERIAL PRIMARY KEY,order_id TEXT NOT NULL,at TIMESTAMPTZ NOT NULL DEFAULT NOW(),actor JSONB NOT NULL,action TEXT NOT NULL,before_data JSONB,after_data JSONB)`;
 await sql`CREATE INDEX IF NOT EXISTS rahy_order_audit_order_idx ON rahy_order_audit(order_id,id DESC)`;
 await sql.query(`CREATE OR REPLACE FUNCTION rahy_audit_order() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
 DECLARE previous_data jsonb; next_data jsonb; actor_data jsonb;
 BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Los pedidos deben anularse, no eliminarse'; END IF;
 IF TG_OP='UPDATE' AND OLD.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'El pedido está anulado'; END IF;
 actor_data := COALESCE(NULLIF(current_setting('rahy.actor',true),''),'{"name":"Sistema / origen no identificado"}')::jsonb;
 IF TG_OP='UPDATE' THEN previous_data:=jsonb_build_object('cliente',OLD.full_name,'dni',OLD.dni,'telefono',OLD.phone,'agencia',OLD.shalom_agency,'productos',OLD.items_json,'total_centimos',OLD.total_cents,'saldo_centimos',OLD.balance_cents,'pago',OLD.status,'envio',OLD.shipping_status,'validacion',OLD.balance_status,'guia',OLD.tracking_number,'vendedor',OLD.seller,'notas',OLD.admin_notes,'anulado',OLD.cancelled_at,'motivo',OLD.cancellation_reason,'codigo_recojo',OLD.pickup_code,'preparacion',to_jsonb(OLD)->'preparation'); END IF;
 next_data:=jsonb_build_object('cliente',NEW.full_name,'dni',NEW.dni,'telefono',NEW.phone,'agencia',NEW.shalom_agency,'productos',NEW.items_json,'total_centimos',NEW.total_cents,'saldo_centimos',NEW.balance_cents,'pago',NEW.status,'envio',NEW.shipping_status,'validacion',NEW.balance_status,'guia',NEW.tracking_number,'vendedor',NEW.seller,'notas',NEW.admin_notes,'anulado',NEW.cancelled_at,'motivo',NEW.cancellation_reason,'codigo_recojo',NEW.pickup_code,'preparacion',to_jsonb(NEW)->'preparation');
 IF previous_data IS DISTINCT FROM next_data THEN
 INSERT INTO rahy_order_audit(order_id,actor,action,before_data,after_data) VALUES(NEW.id,actor_data,CASE WHEN NEW.cancelled_at IS NOT NULL THEN 'Anulación' WHEN TG_OP='INSERT' THEN 'Registro' ELSE 'Actualización' END,previous_data,next_data);
 END IF;
 RETURN NEW;
 END $$`);
 // Replacing the trigger in one transaction avoids a gap in auditing.
 await sql.transaction([
 sql.query("DROP TRIGGER IF EXISTS rahy_order_audit_trigger ON rahy_orders"),
 sql.query("CREATE TRIGGER rahy_order_audit_trigger BEFORE INSERT OR UPDATE OR DELETE ON rahy_orders FOR EACH ROW EXECUTE FUNCTION rahy_audit_order()")
 ]);
 })();
 try{await ready;}catch(e){ready=null;throw e;}
}
export async function auditedOrderDb(request:Request){
 await ensureOrderAudit();
 const staff=await staffFromRequest(request);
 const actor=await ownerRequest(request)?{id:await customerIdFromRequest(request),name:"Propietario",role:"owner"}:staff?{id:staff.id,name:staff.name,role:staff.role}:{name:"Acceso con clave administrativa compartida",role:"legacy"};
 const sql=getDb();
 type Query=ReturnType<typeof sql>;
 const originals=new WeakMap<object,Query>();
 const context=()=>sql`SELECT set_config('rahy.actor',${JSON.stringify(actor)},true)`;
 const tagged=((strings:TemplateStringsArray,...values:unknown[])=>{
   const query=sql(strings,...values);
   const lazy={then:(resolve: (value:unknown)=>unknown,reject:(reason:unknown)=>unknown)=>sql.transaction([context(),query]).then(results=>results[1]).then(resolve,reject)};
   originals.set(lazy,query);
   return lazy;
 }) as unknown as typeof sql;
 tagged.transaction=((queries:Query[])=>sql.transaction([context(),...queries.map(query=>originals.get(query)||query)]).then(results=>results.slice(1))) as typeof sql.transaction;
 return tagged;
}
