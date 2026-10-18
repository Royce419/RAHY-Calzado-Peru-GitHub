import {getDb,ensureInventoryTable} from '../../../../db';
import {managedCatalog} from '../../../../db/catalog';
import {ownerRequest} from '../../../../lib/owner-request';
import {attentionOrders,type AttentionOrder} from '../../../../lib/store-attention';
import {baseProductId} from '../../../../lib/catalog-prices';
import {catalogColorName} from '../../../../lib/catalog-color';
const headers={'Cache-Control':'private, no-store',Vary:'Cookie'};
export async function GET(request:Request){
  try{
    if(!await ownerRequest(request))return Response.json({error:'Acceso exclusivo del propietario.'},{status:403,headers});
    await ensureInventoryTable();const sql=getDb();
    const [orders,stock,catalog]=await Promise.all([
      sql`SELECT id,full_name,created_at,shipping_status,balance_status,balance_proof_key,preparation,status_history FROM rahy_orders WHERE status <> 'Anulado' AND (shipping_status IN ('Empacado','Enviado') OR balance_status='En revisión' OR (balance_proof_key IS NOT NULL AND balance_proof_key<>'' AND balance_status<>'Confirmado')) ORDER BY created_at,id`,
      sql`SELECT product_id,color,size::float8 AS size,stock FROM rahy_inventory`,managedCatalog(),
    ]);
    const variants=new Map<string,{productId:number;model:string;color:string;size:number;stock:number}>();
    for(const row of stock){
      const productId=baseProductId(Number(row.product_id)),product=catalog.find(item=>baseProductId(item.id)===productId);
      if(!product)continue;
      const color=catalogColorName(Number(row.product_id),String(row.color)),size=Number(row.size),key=JSON.stringify([productId,color,size]);
      const entry=variants.get(key)||{productId,model:`${product.code} · ${product.model}`,color,size,stock:0};
      entry.stock+=Number(row.stock);variants.set(key,entry);
    }
    const low=[...variants.values()].filter(item=>item.stock<=3).sort((a,b)=>a.stock-b.stock||a.model.localeCompare(b.model)||a.size-b.size);
    return Response.json({groups:attentionOrders(orders as AttentionOrder[]),lowStock:low.slice(0,30),lowStockCount:low.length,threshold:3,updatedAt:new Date().toISOString()},{headers});
  }catch{return Response.json({error:'No se pudieron consultar los pendientes y el inventario.'},{status:503,headers});}
}
