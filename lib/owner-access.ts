/**
 * FUNCIÓN PRINCIPAL: Identificación de la cuenta del propietario a partir de su configuración.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
export function isOwnerCustomer(customer: { id: string; email: string }) {
  const ownerId = process.env.OWNER_CUSTOMER_ID?.trim();
  return Boolean(ownerId && customer.id === ownerId &&
    customer.email.trim().toLowerCase() === "royceramirez0409@gmail.com");
}
