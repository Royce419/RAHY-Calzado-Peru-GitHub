export function isOwnerCustomer(customer: { id: string; email: string }) {
  const ownerId = process.env.OWNER_CUSTOMER_ID?.trim();
  return Boolean(ownerId && customer.id === ownerId &&
    customer.email.trim().toLowerCase() === "royceramirez0409@gmail.com");
}
