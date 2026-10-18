import {getDb} from '../db';
import {ensureCatalogTable,ensureCatalogSettingsTable} from '../db/catalog';
import {ownerRequest} from './owner-request';
import {customerIdFromRequest} from './customer-auth';
import {staffFromRequest} from './staff-auth';
export const CATALOG_AUDIT_SCHEMA=`
CREATE TABLE IF NOT EXISTS rahy_catalog_audit(id BIGSERIAL PRIMARY KEY,product_id INTEGER NOT NULL,at TIMESTAMPTZ NOT NULL DEFAULT NOW(),actor JSONB NOT NULL,action TEXT NOT NULL,before_data JSONB,after_data JSONB NOT NULL);
CREATE INDEX IF NOT EXISTS rahy_catalog_audit_product ON rahy_catalog_audit(product_id,id DESC);
CREATE OR REPLACE FUNCTION rahy_audit_catalog() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE previous_data jsonb; next_data jsonb; product integer; actor_data jsonb; label text;
BEGIN
 actor_data:=COALESCE(NULLIF(current_setting('rahy.catalog_actor',true),''),'{"name":"Sistema / origen no identificado"}')::jsonb;
 IF TG_TABLE_NAME='rahy_catalog_settings' THEN
  product:=NEW.product_id;next_data:=NEW.settings;
  IF TG_OP='UPDATE' THEN previous_data:=OLD.settings; END IF;
  label:=CASE WHEN COALESCE((next_data->>'deleted')::boolean,false) AND NOT COALESCE((previous_data->>'deleted')::boolean,false) THEN 'Retirado'
   WHEN NOT COALESCE((next_data->>'deleted')::boolean,false) AND COALESCE((previous_data->>'deleted')::boolean,false) THEN 'Restaurado' ELSE 'Edición' END;
 ELSE
  product:=NEW.id;next_data:=to_jsonb(NEW)-'colors';label:='Publicación';
  IF TG_OP='UPDATE' THEN previous_data:=to_jsonb(OLD)-'colors';label:='Edición'; END IF;
 END IF;
 IF previous_data IS DISTINCT FROM next_data THEN
 INSERT INTO rahy_catalog_audit(product_id,actor,action,before_data,after_data) VALUES(product,actor_data,label,previous_data,next_data);
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS rahy_catalog_settings_audit ON rahy_catalog_settings;
CREATE TRIGGER rahy_catalog_settings_audit AFTER INSERT OR UPDATE ON rahy_catalog_settings FOR EACH ROW EXECUTE FUNCTION rahy_audit_catalog();
DROP TRIGGER IF EXISTS rahy_catalog_products_audit ON rahy_catalog_products;
CREATE TRIGGER rahy_catalog_products_audit AFTER INSERT OR UPDATE ON rahy_catalog_products FOR EACH ROW EXECUTE FUNCTION rahy_audit_catalog();
`;
let ready:Promise<void>|null=null;
export async function ensureCatalogAudit(){
 if(!ready)ready=(async()=>{
  await ensureCatalogTable();await ensureCatalogSettingsTable();const sql=getDb();
  if(process.env.DATABASE_SCHEMA_MODE==='provisioned'){
   await sql`SELECT id,product_id,at,actor,action,before_data,after_data FROM rahy_catalog_audit LIMIT 0`;
   const triggers=await sql`SELECT tgname FROM pg_trigger WHERE (tgrelid='public.rahy_catalog_settings'::regclass AND tgname='rahy_catalog_settings_audit' OR tgrelid='public.rahy_catalog_products'::regclass AND tgname='rahy_catalog_products_audit') AND tgenabled IN ('O','A')`;
   if(triggers.length!==2)throw new Error('Falta la auditoría del catálogo.');
  }else await sql.transaction(CATALOG_AUDIT_SCHEMA.trim().split(/\n(?=CREATE |DROP )/).map(statement=>sql.query(statement)));
 })();
 try{await ready;}catch(cause){ready=null;throw cause;}
}
export async function catalogActor(request:Request){
 if(await ownerRequest(request))return {id:await customerIdFromRequest(request),name:'Propietario',role:'owner'};
 const staff=await staffFromRequest(request);
 if(!staff)throw new Error('No autorizado');
 return {id:staff.id,name:staff.name,role:staff.role};
}
