import { checkMutationRequest, readJsonBody } from "../../../../lib/request-security";
/**
 * FUNCIÓN PRINCIPAL: Operaciones de cotizaciones protegidas para el propietario, con validación de datos y versiones.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { ownerRequest } from "../../../../lib/owner-request";
import { getDb } from "../../../../db";
import { ensureQuotesTable,listQuotes,quoteData,type QuoteRow } from "../../../../db/quotes";
import { fullCatalog } from "../../../../db/catalog";
import { parseQuote,quoteId,quoteStates,type QuoteState } from "../../../../lib/quotes";
const noStore={"Cache-Control":"private, no-store"};
export async function GET(request:Request){
  if(!await ownerRequest(request))return Response.json({error:"Acceso exclusivo del propietario."},{status:403});
  try{return Response.json({quotes:await listQuotes()},{headers:noStore});}
  catch{return Response.json({error:"No se pudieron cargar las cotizaciones."},{status:500});}
}
export async function POST(request:Request){
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if(!await ownerRequest(request))return Response.json({error:"Acceso exclusivo del propietario."},{status:403});
  const body=await readJsonBody(request).catch(()=>null);
  const id=quoteId(body?.id);
  if(!id)return Response.json({error:"Actualiza el formulario para guardar la cotización."},{status:400});
  let quote;
  try{quote=parseQuote(body,await fullCatalog());}catch(cause){return Response.json({error:cause instanceof Error?cause.message:"Revisa la cotización."},{status:400});}
  try{
    await ensureQuotesTable();const sql=getDb();
    const rows=await sql`INSERT INTO rahy_quotes(id,client_name,document,phone,agency,valid_until,notes,items,total_cents)
      VALUES(${id}::uuid,${quote.clientName},${quote.document},${quote.phone},${quote.agency},${quote.validUntil}::date,${quote.notes},${JSON.stringify(quote.items)}::jsonb,${quote.totalCents})
      ON CONFLICT(id) DO NOTHING RETURNING *` as QuoteRow[];
    if(!rows.length){const existing=await sql`SELECT * FROM rahy_quotes WHERE id=${id}::uuid` as QuoteRow[];return Response.json({quote:quoteData(existing[0]),alreadySaved:true},{headers:noStore});}
    return Response.json({quote:quoteData(rows[0])},{status:201,headers:noStore});
  }catch{return Response.json({error:"No se pudo guardar la cotización."},{status:500});}
}
export async function PATCH(request:Request){
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if(!await ownerRequest(request))return Response.json({error:"Acceso exclusivo del propietario."},{status:403});
  const body=await readJsonBody(request).catch(()=>null),id=quoteId(body?.id);
  if(!id||!Number.isInteger(body?.version)||body.version<1)return Response.json({error:"Actualiza la cotización antes de modificarla."},{status:400});
  let draft;
  if(body.action==="edit"){
    try{draft=parseQuote(body,await fullCatalog());}catch(cause){return Response.json({error:cause instanceof Error?cause.message:"Revisa la cotización."},{status:400});}
  }else if(body.action!=="status"||!quoteStates.includes(body.status as QuoteState)||body.status==="Convertida")return Response.json({error:"Elige un estado válido."},{status:400});
  try{
    await ensureQuotesTable();const sql=getDb();let rows:QuoteRow[];
    if(draft)rows=await sql`UPDATE rahy_quotes SET client_name=${draft.clientName},document=${draft.document},phone=${draft.phone},agency=${draft.agency},valid_until=${draft.validUntil}::date,notes=${draft.notes},items=${JSON.stringify(draft.items)}::jsonb,total_cents=${draft.totalCents},status='Borrador',version=version+1,updated_at=NOW() WHERE id=${id}::uuid AND version=${body.version} AND order_id IS NULL RETURNING *` as QuoteRow[];
    else rows=await sql`UPDATE rahy_quotes SET status=${body.status},version=version+1,updated_at=NOW() WHERE id=${id}::uuid AND version=${body.version} AND order_id IS NULL AND (${body.status}::text IN ('Borrador','Rechazada') OR valid_until >= (NOW() AT TIME ZONE 'America/Lima')::date) RETURNING *` as QuoteRow[];
    if(!rows.length)return Response.json({error:"La cotización cambió, venció o ya tiene un pedido. Actualiza la lista."},{status:409});
    return Response.json({quote:quoteData(rows[0])},{headers:noStore});
  }catch{return Response.json({error:"No se pudo actualizar la cotización."},{status:500});}
}
