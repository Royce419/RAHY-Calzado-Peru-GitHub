/**
 * FUNCIÓN PRINCIPAL: Identificación de las cuentas con acceso al panel administrativo.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
const secondaryOwnerEmails = new Set([
  "esleytergomez@gmail.com",
]);

/** The primary owner: the only recipient of owner alert emails and of customer activity. */
export const PRIMARY_OWNER_EMAIL = "royceramirez0409@gmail.com";
export const OWNER_EMAILS = [PRIMARY_OWNER_EMAIL, ...secondaryOwnerEmails];

export function isReservedOwnerEmail(email:string){return secondaryOwnerEmails.has(email.trim().toLowerCase())||email.trim().toLowerCase()===PRIMARY_OWNER_EMAIL;}

export function isOwnerCustomer(customer: { id: string; email: string }) {
  const email = customer.email.trim().toLowerCase();
  if (customer.id && secondaryOwnerEmails.has(email)) return true;
  const ownerId = process.env.OWNER_CUSTOMER_ID?.trim();
  return Boolean(ownerId && customer.id === ownerId &&
    email === "royceramirez0409@gmail.com");
}
