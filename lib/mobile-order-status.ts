export const mobileShippingStatuses = ["Empacado", "Enviado", "En destino", "Entregado", "Retornado"] as const;
export const mobilePaymentStatuses = ["Debe", "Pago concluido"] as const;

export type MobileStatusChange = {
  kind: "shipping" | "payment";
  value: string;
  expectedShipping: string;
  expectedPayment: string;
};

export function validMobileStatusChange(value: unknown): value is MobileStatusChange {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const body = value as Record<string, unknown>;
  if (Object.keys(body).some(key => !["kind", "value", "expectedShipping", "expectedPayment"].includes(key))) return false;
  const allowed: readonly string[] = body.kind === "shipping" ? mobileShippingStatuses : body.kind === "payment" ? mobilePaymentStatuses : [];
  return typeof body.value === "string" && allowed.includes(body.value) &&
    typeof body.expectedShipping === "string" && mobileShippingStatuses.includes(body.expectedShipping as typeof mobileShippingStatuses[number]) &&
    typeof body.expectedPayment === "string" && mobilePaymentStatuses.includes(body.expectedPayment as typeof mobilePaymentStatuses[number]);
}
