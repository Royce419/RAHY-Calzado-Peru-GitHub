/**
 * FUNCIÓN PRINCIPAL: Identificación de las cuentas con acceso al panel administrativo.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
const administratorEmails = new Set([
  "esleytergomez@gmail.com",
  "luzmariavegabermudo@gmail.com",
]);

export function isReservedOwnerEmail(email:string){return administratorEmails.has(email.trim().toLowerCase())||email.trim().toLowerCase()==="royceramirez0409@gmail.com";}

export function isOwnerCustomer(customer: { id: string; email: string }) {
  const email = customer.email.trim().toLowerCase();
  if (customer.id && administratorEmails.has(email)) return true;
  const ownerId = process.env.OWNER_CUSTOMER_ID?.trim();
  return Boolean(ownerId && customer.id === ownerId &&
    email === "royceramirez0409@gmail.com");
}
