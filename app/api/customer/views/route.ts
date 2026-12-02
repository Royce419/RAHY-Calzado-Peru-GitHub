/**
 * FUNCIÓN PRINCIPAL: Registro de los modelos que abre un cliente con sesión iniciada.
 * Visitantes sin sesión no se registran aquí (solo cuentan en Google Analytics, de forma anónima).
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {checkMutationRequest} from "../../../../lib/request-security";
import {customerIdFromRequest} from "../../../../lib/customer-auth";
import {baseProductId} from "../../../../lib/catalog-prices";
import {recordCustomerView} from "../../../../db/customer-views";
import {logServerError} from "../../../../lib/security-log";

const done = () => new Response(null, {status: 204, headers: {"Cache-Control": "no-store"}});

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  let productId: unknown;
  try { productId = (await request.json())?.productId; } catch { return Response.json({error: "Solicitud inválida."}, {status: 400}); }
  if (!Number.isSafeInteger(productId) || (productId as number) <= 0 || (productId as number) > 10_000_000) return Response.json({error: "Modelo inválido."}, {status: 400});
  try {
    const customerId = await customerIdFromRequest(request);
    if (!customerId) return done();
    await recordCustomerView(customerId, baseProductId(productId as number));
  } catch (cause) {
    // Missing table before the migration, or a transient database error: browsing must go on.
    if ((cause as {code?: string})?.code !== "42P01") logServerError("Customer view not recorded", cause);
  }
  return done();
}
