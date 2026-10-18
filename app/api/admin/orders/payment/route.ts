import {scheduleOwnerPush} from '../../../../../lib/schedule-owner-push';
import { logServerError } from "../../../../../lib/security-log";
import { checkMutationRequest, readFormBody } from "../../../../../lib/request-security";
import { validReceiptImage } from "../../../../../lib/receipt-validation";
/**
 * FUNCIÓN PRINCIPAL: Registra abonos con comprobante y actualiza el saldo y el historial del pedido.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {auditedOrderDb} from "../../../../../lib/order-audit";
import { deleteReceipt, putReceipt } from "../../../../../lib/receipt-storage";
import { findOrder, ensureOrdersTable, type OrderRow } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";

export async function POST(request:Request){
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if(!await isAdminRequest(request))return Response.json({error:"No autorizado"},{status:403});
  const uploadedKeys:string[]=[];
  try{
    const form=await readFormBody(request);let orderId=String(form.get("orderId")||"").trim();const amount=Number(form.get("amount"));const proofs=form.getAll("proof");
    if(!orderId||!Number.isFinite(amount)||amount<=0)return Response.json({error:"Monto inválido."},{status:400});
    if(!proofs.length||proofs.length>10||proofs.some(proof=>!(proof instanceof File)||!proof.size||!["image/jpeg","image/png","image/webp"].includes(proof.type)||proof.size>5*1024*1024))return Response.json({error:"Adjunta entre 1 y 10 capturas JPG, PNG o WEBP de hasta 5 MB cada una."},{status:400});
    if((await Promise.all((proofs as File[]).map(validReceiptImage))).some(valid=>!valid))return Response.json({error:"Una captura no contiene una imagen válida. Adjunta JPG, PNG o WEBP."},{status:400});
    await ensureOrdersTable();orderId=(await findOrder(orderId))?.id||orderId;const sql=await auditedOrderDb(request);const found=await sql`SELECT balance_cents FROM rahy_orders WHERE id=${orderId} LIMIT 1` as Array<{balance_cents:number}>;
    const cents=Math.round(amount*100);if(!found.length)return Response.json({error:"Pedido no encontrado."},{status:404});if(cents>found[0].balance_cents)return Response.json({error:"El abono supera el saldo pendiente."},{status:400});
    const paymentId=crypto.randomUUID();
    const attachments:Array<{proofKey:string;proofUrl:string;proofType:string}>=[];
    for(const [index,proof] of (proofs as File[]).entries()){
      const ext=proof.type==="image/png"?"png":proof.type==="image/webp"?"webp":"jpg";
      const key=`pagos/${orderId}/${paymentId}-${index}.${ext}`;uploadedKeys.push(key);
      const blob=await putReceipt(key, proof);
      attachments.push({proofKey:key,proofUrl:blob.url,proofType:proof.type});
    }
    const event={kind:"Abono",id:paymentId,amount:cents/100,at:new Date().toISOString(),...attachments[0],proofs:attachments};const label=`Pago parcial recibido: S/ ${amount.toFixed(2)}`;
    const rows=await sql`UPDATE rahy_orders SET balance_cents=balance_cents-${cents},status=CASE WHEN balance_cents-${cents}=0 THEN 'Pago concluido' ELSE 'Debe' END,balance_status='Confirmado',payments=COALESCE(payments,'[]'::jsonb)||${JSON.stringify(event)}::jsonb,status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${label}::text,'at',NOW()::text)) WHERE id=${orderId} AND balance_cents>=${cents} AND cancelled_at IS NULL RETURNING *` as OrderRow[];
    if(!rows.length){await Promise.all(uploadedKeys.map(key=>deleteReceipt(key).catch(()=>undefined)));return Response.json({error:"El saldo cambió o el pedido fue anulado. Actualiza antes de registrar el abono."},{status:409});}
    scheduleOwnerPush(orderId);
    const row=rows[0];return Response.json({balance:row.balance_cents/100,paymentStatus:row.status,statusHistory:row.status_history,payments:row.payments});
  }catch(cause){await Promise.all(uploadedKeys.map(key=>deleteReceipt(key).catch(()=>undefined)));logServerError("Unable to register payment",cause);return Response.json({error:"No se pudo registrar el abono."},{status:500});}
}
