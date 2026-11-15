/** Promotions never replace the saved regular price. All consumers check the same time window. */
export const PROMOTION_DURATION_MS = 24 * 60 * 60 * 1000;
export const PROMOTION_MIN_DURATION_HOURS = 1;
export const PROMOTION_MAX_DURATION_HOURS = 24 * 30;
const PROMOTION_SCHEDULE_WINDOW_MS = 90 * PROMOTION_DURATION_MS;
export type Promotion = { price: number; startsAt: string; endsAt: string; durationHours?: number; colors: string[]; sizes: number[] };
export type PromotionVariant = { color?: string; size?: number };

export function promotionDurationHours(promotion: Promotion) {
  return promotion.durationHours ?? 24;
}

export function activePromotion(promotion: Promotion | null | undefined, regularPrice: number, now = Date.now(), variant: PromotionVariant = {}): Promotion | null {
  if (!promotion || !Number.isFinite(promotion.price) || promotion.price <= 0 || promotion.price >= regularPrice) return null;
  const start = Date.parse(promotion.startsAt), end = Date.parse(promotion.endsAt);
  const durationHours = promotionDurationHours(promotion);
  if (!Number.isInteger(durationHours) || durationHours < PROMOTION_MIN_DURATION_HOURS || durationHours > PROMOTION_MAX_DURATION_HOURS) return null;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end - start !== durationHours * 60 * 60 * 1000 || now < start || now >= end) return null;
  if (!Array.isArray(promotion.colors) || !Array.isArray(promotion.sizes)) return null;
  if (variant.color !== undefined && promotion.colors.length && !promotion.colors.includes(variant.color)) return null;
  if (variant.size !== undefined && promotion.sizes.length && !promotion.sizes.includes(variant.size)) return null;
  return promotion;
}

export function promotionPrice(regularPrice: number, promotion: Promotion | null | undefined, now = Date.now(), variant: PromotionVariant = {}) {
  return activePromotion(promotion, regularPrice, now, variant)?.price ?? regularPrice;
}

export function parsePromotion(input: unknown, product: {price: number; colors: {name: string}[]}, now = Date.now()): Promotion {
  const value = input as Record<string, unknown>;
  if (!value || typeof value !== 'object' || !/^\d{1,5}(\.\d{1,2})?$/.test(String(value.price)) || Number(value.price) <= 0 || Number(value.price) >= product.price) throw new Error('El precio promocional debe ser mayor que cero y menor que el precio de venta normal.');
  const durationHours = value.durationHours == null ? 24 : value.durationHours;
  if (typeof durationHours !== 'number' || !Number.isInteger(durationHours) || durationHours < PROMOTION_MIN_DURATION_HOURS || durationHours > PROMOTION_MAX_DURATION_HOURS) throw new Error(`La promoción debe durar entre ${PROMOTION_MIN_DURATION_HOURS} y ${PROMOTION_MAX_DURATION_HOURS} horas.`);
  const start = value.startsAt == null ? now : typeof value.startsAt === 'string' && /Z$/.test(value.startsAt) ? Date.parse(value.startsAt) : NaN;
  if (!Number.isFinite(start) || start < now - 60000 || start > now + PROMOTION_SCHEDULE_WINDOW_MS) throw new Error('Elige una fecha de inicio futura, dentro de los próximos 90 días.');
  if (!Array.isArray(value.colors) || !Array.isArray(value.sizes) || value.colors.length > 100 || value.sizes.length > 41) throw new Error('Revisa los colores y tallas participantes.');
  if (value.colors.some(color => typeof color !== 'string' || !product.colors.some(option => option.name === color))) throw new Error('Selecciona colores que pertenezcan al modelo.');
  if (value.sizes.some(size => typeof size !== 'number' || size < 30 || size > 50 || !Number.isInteger(size * 2))) throw new Error('Selecciona tallas válidas.');
  return {price: Math.round(Number(value.price) * 100) / 100, startsAt: new Date(start).toISOString(), endsAt: new Date(start + durationHours * 60 * 60 * 1000).toISOString(), durationHours, colors: [...new Set(value.colors)] as string[], sizes: [...new Set(value.sizes)] as number[]};
}

export function promotionScope(promotion: Promotion) {
  return `${promotion.colors.length ? `Colores: ${promotion.colors.join(', ')}` : 'Todos los colores'} · ${promotion.sizes.length ? `Tallas: ${promotion.sizes.join(', ')}` : 'Todas las tallas del modelo'}`;
}
