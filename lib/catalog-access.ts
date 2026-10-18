/** Acceso al catálogo para el propietario y los encargados activos. */
import {ownerRequest} from "./owner-request";
import {staffFromRequest} from "./staff-auth";
import {staffAllowed} from "./staff-permissions";
export async function catalogRequest(request: Request) {
  if (await ownerRequest(request)) return true;
  const staff = await staffFromRequest(request);
  return Boolean(staff && staffAllowed(staff.role, request.method, new URL(request.url).pathname));
}
