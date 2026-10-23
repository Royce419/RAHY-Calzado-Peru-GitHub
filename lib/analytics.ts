/** Public storefront analytics. Never pass customer data or raw URLs here. */
export const GA_MEASUREMENT_ID = /^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "")
  ? process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID! : "";

export function isAnalyticsPath(path: string) { return path === "/" || path === "/compra-rapida"; }

type AnalyticsWindow = Window & { dataLayer?: unknown[] };
export function analyticsCommand(...args: unknown[]) {
  if (!args.length || !GA_MEASUREMENT_ID || typeof window === "undefined" || !isAnalyticsPath(window.location.pathname)) return;
  // Use the same Arguments shape as Google's gtag bootstrap.
  const target = window as AnalyticsWindow;
  target.dataLayer ||= [];
  // eslint-disable-next-line prefer-rest-params -- gtag queues Arguments objects.
  target.dataLayer.push(arguments);
}
export function trackEvent(name: string, parameters: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  analyticsCommand("event", name, { ...parameters, send_to: GA_MEASUREMENT_ID,
    page_location: window.location.origin + window.location.pathname, page_referrer: "", page_title: "RAHY Perú | Calzado" });
}
export function analyticsItem(product: { id: number; n: string; b: string; c: string; p: number }, size?: number, color?: string, quantity = 1) {
  return { item_id: String(product.id), item_name: product.n, item_brand: product.b,
    item_category: product.c, price: product.p, quantity,
    ...(size === undefined ? {} : { item_variant: `${color || ""} / ${size}` }) };
}
