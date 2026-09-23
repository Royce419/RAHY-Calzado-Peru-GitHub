/**
 * FUNCIÓN PRINCIPAL: Calcula sugerencias de reposición para el inventario.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { listReplenishmentOrders, ensureInventoryTable, getDb } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";
import { fullCatalog } from "../../../../../db/catalog";
import { baseProductId } from "../../../../../lib/catalog-prices";
import { catalogColorName } from "../../../../../lib/catalog-color";
import { replenishmentReport } from "../../../../../lib/replenishment";

export async function GET(request:Request) {
  if (!await isAdminRequest(request)) return Response.json({error:"No autorizado"},{status:403});
  const params=new URL(request.url).searchParams;
  const days=Number(params.get("days")||30),coverage=Number(params.get("coverage")||14);
  if (![7,30,60,90].includes(days) || !Number.isInteger(coverage) || coverage<1 || coverage>90) return Response.json({error:"Selecciona un periodo válido."},{status:400});
  try {
    await ensureInventoryTable();
    const sql=getDb();
    const now = Date.now();
    const [orders,stock]=await Promise.all([listReplenishmentOrders(days,now),sql`SELECT product_id,color,size::float8 AS size,stock FROM rahy_inventory`]);
    const report=replenishmentReport(orders,stock as {product_id:number;color:string;size:number;stock:number}[],await fullCatalog(),now,days,coverage,baseProductId,catalogColorName);
    return Response.json(report,{headers:{"Cache-Control":"private, no-store"}});
  } catch { return Response.json({error:"No se pudo calcular la reposición."},{status:500}); }
}
