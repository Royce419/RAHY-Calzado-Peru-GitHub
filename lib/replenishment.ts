/**
 * FUNCIÓN PRINCIPAL: Cálculo de necesidades de reposición según ventas, existencias y cobertura.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
type Sale = { created_at: string|Date; status:string; shipping_status:string; items_json:string };
type Stock = {product_id:number;color:string;size:number;stock:number};
type CatalogItem = {id:number;code:string;model:string;gender:string};
export type ReplenishmentRow = {productId:number;code:string;model:string;gender:string;color:string;size:number;sold:number;stock:number|null;target:number;suggested:number|null};

const peruDay = new Intl.DateTimeFormat("en-CA",{timeZone:"America/Lima",year:"numeric",month:"2-digit",day:"2-digit"});
export function replenishmentReport(orders:Sale[],stock:Stock[],catalog:CatalogItem[],now:number,days:number,coverage:number,canonicalId:(id:number)=>number, colorName:(id:number,color:string,image?:string)=>string=(_id,color)=>color) {
  const through = peruDay.format(new Date(now));
  const since = new Date(Date.parse(through)-(days-1)*86400000).toISOString().slice(0,10);
  const catalogById = new Map(catalog.map(item=>[item.id,item]));
  const key = (id:number,color:string,size:number)=>JSON.stringify([id,color,size]);
  const stockByKey = new Map(stock.map(row=>[key(Number(row.product_id),colorName(Number(row.product_id),row.color),Number(row.size)),Number(row.stock)]));
  const rows = new Map<string,ReplenishmentRow>();
  let incomplete = 0;
  for (const order of orders) {
    const at = new Date(order.created_at).getTime();
    if (order.status === "Anulado" || order.shipping_status === "Retornado" || !Number.isFinite(at) || at>now || peruDay.format(new Date(at))<since) continue;
    let items:unknown;
    try { items=JSON.parse(order.items_json); } catch { incomplete++; continue; }
    if (!Array.isArray(items)) { incomplete++; continue; }
    for (const item of items) {
      const productId=canonicalId(Number(item?.productId)), product=catalogById.get(productId);
      const quantity=Number(item?.quantity),size=Number(item?.size),color=typeof item?.color === "string" ? colorName(productId,item.color.trim(),typeof item.image === "string" ? item.image : undefined) : "";
      if (!product || !color || color === "No especificado" || !Number.isInteger(quantity) || quantity<=0 || !Number.isInteger(size*2) || size<30 || size>50) { incomplete++; continue; }
      const rowKey=key(productId,color,size),existing=rows.get(rowKey);
      if (existing) existing.sold+=quantity;
      else {
        const available=stockByKey.get(rowKey);
        rows.set(rowKey,{productId,code:product.code,model:product.model,gender:product.gender,color,size,sold:quantity,
          stock:available!==undefined && Number.isInteger(available) && available>=0 ? available : null,target:0,suggested:null});
      }
    }
  }
  for (const row of rows.values()) {
    row.target=Math.ceil(row.sold/days*coverage);
    row.suggested=row.stock===null ? null : Math.max(0,row.target-row.stock);
  }
  return {since,through,days,coverage,incomplete,rows:[...rows.values()].sort((a,b)=>(b.suggested||0)-(a.suggested||0)||b.sold-a.sold||a.model.localeCompare(b.model,"es")||a.size-b.size)};
}
