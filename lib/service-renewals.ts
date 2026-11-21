export const renewalCycles = ["monthly", "annual", "once"] as const;
export const renewalStatuses = ["active", "migrating", "planned", "cancelled"] as const;
export const renewalCurrencies = ["USD", "PEN"] as const;

export type RenewalCycle = typeof renewalCycles[number];
export type RenewalStatus = typeof renewalStatuses[number];
export type RenewalCurrency = typeof renewalCurrencies[number];
export type ServiceRenewalInput = {
  provider: string;
  category: string;
  nextChargeDate: string | null;
  cycle: RenewalCycle;
  amountCents: number | null;
  currency: RenewalCurrency;
  noticeDays: number;
  status: RenewalStatus;
  notes: string;
};
export type ServicePaymentInput = {
  paidOn: string;
  amountCents: number;
  currency: RenewalCurrency;
  reference: string;
};

export class ServiceRenewalValidationError extends Error {}

const clean = (value: unknown, maximum: number) => typeof value === "string" ? value.trim().slice(0, maximum) : "";
const allowed = <T extends readonly string[]>(value: unknown, values: T): value is T[number] => typeof value === "string" && values.includes(value);

export function validRenewalDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function parseServiceRenewal(value: unknown): ServiceRenewalInput {
  const input = value as Partial<ServiceRenewalInput> | null;
  const provider = clean(input?.provider, 80), category = clean(input?.category, 80), notes = clean(input?.notes, 500);
  if (provider.length < 2) throw new ServiceRenewalValidationError("Escribe el nombre del proveedor.");
  if (!category) throw new ServiceRenewalValidationError("Indica qué servicio mantiene.");
  const nextChargeDate = input?.nextChargeDate === null || input?.nextChargeDate === "" ? null : input?.nextChargeDate;
  if (nextChargeDate !== null && !validRenewalDate(nextChargeDate)) throw new ServiceRenewalValidationError("Revisa la próxima fecha de cobro.");
  if (!allowed(input?.cycle, renewalCycles)) throw new ServiceRenewalValidationError("Selecciona una frecuencia válida.");
  if (!allowed(input?.currency, renewalCurrencies)) throw new ServiceRenewalValidationError("Selecciona una moneda válida.");
  if (!allowed(input?.status, renewalStatuses)) throw new ServiceRenewalValidationError("Selecciona un estado válido.");
  const rawAmount = input?.amountCents;
  let amountCents: number | null;
  if (rawAmount === null) amountCents = null;
  else if (typeof rawAmount === "number" && Number.isSafeInteger(rawAmount) && rawAmount >= 0 && rawAmount <= 100_000_000) amountCents = rawAmount;
  else throw new ServiceRenewalValidationError("Revisa el importe estimado.");
  if (!Number.isSafeInteger(input?.noticeDays) || Number(input?.noticeDays) < 1 || Number(input?.noticeDays) > 60) throw new ServiceRenewalValidationError("El aviso debe estar entre 1 y 60 días.");
  return {provider, category, nextChargeDate, cycle: input!.cycle!, amountCents, currency: input!.currency!, noticeDays: Number(input!.noticeDays), status: input!.status!, notes};
}

export function parseServicePayment(value: unknown): ServicePaymentInput {
  const input = value as Partial<ServicePaymentInput> | null;
  if (!validRenewalDate(input?.paidOn)) throw new ServiceRenewalValidationError("Revisa la fecha real del pago.");
  if (!allowed(input?.currency, renewalCurrencies)) throw new ServiceRenewalValidationError("Selecciona una moneda válida.");
  if (typeof input?.amountCents !== "number" || !Number.isSafeInteger(input.amountCents) || input.amountCents < 0 || input.amountCents > 100_000_000) {
    throw new ServiceRenewalValidationError("Revisa el monto exacto pagado.");
  }
  return {paidOn: input.paidOn, amountCents: input.amountCents, currency: input.currency, reference: clean(input.reference, 160)};
}

export function limaDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit"}).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value || "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function renewalState(nextChargeDate: string | null, noticeDays: number, status: RenewalStatus, now = new Date()) {
  if (status === "cancelled") return {kind: "inactive" as const, days: null};
  if (!nextChargeDate || !validRenewalDate(nextChargeDate)) return {kind: "unconfigured" as const, days: null};
  const days = Math.round((Date.parse(`${nextChargeDate}T00:00:00Z`) - Date.parse(`${limaDate(now)}T00:00:00Z`)) / 86_400_000);
  return {kind: days < 0 ? "overdue" as const : days <= noticeDays ? "due" as const : "upcoming" as const, days};
}

export function advanceRenewalDate(value: string, cycle: RenewalCycle): string | null {
  if (!validRenewalDate(value) || cycle === "once") return null;
  const [year, month, day] = value.split("-").map(Number);
  const targetMonth = cycle === "monthly" ? month : month - 1;
  const targetYear = cycle === "monthly" ? year : year + 1;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(targetYear, targetMonth, Math.min(day, lastDay))).toISOString().slice(0, 10);
}
