/** Administrative migration only. Never imported into the deployed application. */
import {getDb} from '../db/index';
import {BUSINESS_SCHEMA,POST_SALE_GUARD} from '../db/business-schema';
export async function provisionBusinessTables(){
 if(process.env.DATABASE_SCHEMA_MODE==='provisioned')throw new Error('Se requiere conexión administrativa.');
 const sql=getDb();
 await sql.transaction([...BUSINESS_SCHEMA.split(';').map(statement=>statement.trim()).filter(Boolean).map(statement=>sql.query(statement)),sql.query(POST_SALE_GUARD),sql.query('DROP TRIGGER IF EXISTS rahy_post_sale_order_guard ON rahy_orders'),sql.query('CREATE TRIGGER rahy_post_sale_order_guard BEFORE UPDATE ON rahy_orders FOR EACH ROW EXECUTE FUNCTION rahy_preserve_post_sale_order()')]);
}
