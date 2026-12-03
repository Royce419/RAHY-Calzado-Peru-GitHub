/**
 * FUNCIÓN PRINCIPAL: Direcciones, textos y datos para buscadores de la página propia de cada modelo (/modelo/...).
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { activePromotion, type Promotion } from "./promotions";

export const SITE_URL = "https://rahy-peru.com";

export type ProductPageColor = { name: string; hex: string; image?: string };
export type ProductPageProduct = {
  id: number; code: string; model: string; gender: "Hombre" | "Dama"; category: string;
  price: number; originalPrice?: number; description?: string; image: string;
  colors: ProductPageColor[]; promotion?: Promotion | null;
};

export function slugify(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** «/modelo/185-raptor-carubi-850-d-dama»: el id manda; el resto es texto legible para personas y buscadores. */
export function productPath(product: Pick<ProductPageProduct, "id" | "model" | "code" | "gender">) {
  const model = slugify(product.model), code = slugify(product.code), gender = slugify(product.gender);
  const parts = [String(product.id), model];
  if (code && !model.split("-").join("").includes(code.split("-").join(""))) parts.push(code);
  if (!model.split("-").includes(gender)) parts.push(gender);
  return `/modelo/${parts.join("-")}`;
}

export function productIdFromSlug(slug: string) {
  const match = /^(\d{1,9})(?:-|$)/.exec(slug);
  const id = match ? Number(match[1]) : NaN;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * El catálogo base registra algunos modelos una vez por color (p. ej. INTRUDER DAMA 255 D).
 * Si coinciden código, género, nombre y precio son el mismo zapato: una sola página con todos
 * sus colores, para que Google no vea páginas duplicadas. `canonicalId` lleva cada id a esa página.
 */
export function groupProductPages<T extends ProductPageProduct>(catalog: T[]) {
  const groups = new Map<string, T>();
  const canonicalId = new Map<number, number>();
  for (const product of catalog) {
    const key = [slugify(product.code), product.gender, slugify(product.model), product.price].join("|");
    const page = groups.get(key);
    if (!page) {
      groups.set(key, { ...product, colors: [...product.colors] });
      canonicalId.set(product.id, product.id);
      continue;
    }
    canonicalId.set(product.id, page.id);
    for (const color of product.colors) if (!page.colors.some((known) => known.image === color.image || slugify(known.name) === slugify(color.name))) page.colors.push(color);
  }
  return { pages: [...groups.values()], canonicalId };
}

/** Precio que ve el cliente hoy. Las promociones limitadas a ciertos colores o tallas se muestran en la tienda. */
export function productOffer(product: ProductPageProduct, now = Date.now()) {
  const regular = product.price;
  const promotion = activePromotion(product.promotion, regular, now);
  const general = promotion && !promotion.colors.length && !promotion.sizes.length ? promotion : null;
  const price = general?.price ?? regular;
  const before = general ? regular : product.originalPrice && product.originalPrice > regular ? product.originalPrice : undefined;
  return { price, before, promotionEndsAt: general?.endsAt };
}

/** «Industrial dama» ya dice el género: no se repite como «Industrial dama · Dama». */
export function productAudience(product: Pick<ProductPageProduct, "category" | "gender">) {
  return slugify(product.category).split("-").includes(slugify(product.gender)) ? product.category : `${product.category} · ${product.gender}`;
}

export function productTitle(product: ProductPageProduct) {
  const code = product.model.toUpperCase().includes(product.code.toUpperCase()) ? "" : ` ${product.code}`;
  return `${product.model}${code} · ${productAudience(product)}`;
}

export function productDescription(product: ProductPageProduct, price = productOffer(product).price) {
  const colors = product.colors.map((color) => color.name).filter(Boolean);
  const own = product.description?.trim();
  const base = own || `Calzado ${product.category.toLowerCase()} para ${product.gender === "Dama" ? "dama" : "caballero"}, modelo ${product.model} (código ${product.code}).`;
  const colorText = colors.length > 1 ? ` Disponible en ${colors.length} colores: ${colors.slice(0, 5).join(", ")}${colors.length > 5 ? " y más" : ""}.` : "";
  return `${base}${colorText} S/ ${price.toFixed(2)}. Envíos a todo el Perú por Shalom.`.slice(0, 300);
}

export function absoluteUrl(path: string) {
  return new URL(path.split("/").map(encodeURIComponent).join("/"), SITE_URL).toString();
}

/** Datos estructurados schema.org/Product para resultados enriquecidos de Google. */
export function productJsonLd(product: ProductPageProduct, now = Date.now()) {
  const offer = productOffer(product, now);
  const images = [...new Set([product.image, ...product.colors.map((color) => color.image)].filter((image): image is string => Boolean(image)))];
  const brand = product.category === "Originales CAT" ? "CAT" : "RAHY";
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: productTitle(product),
    sku: product.code,
    brand: { "@type": "Brand", name: brand },
    category: `${product.gender} > ${product.category}`,
    description: productDescription(product, offer.price),
    image: images.slice(0, 8).map(absoluteUrl),
    ...(product.colors.length > 1 ? { color: product.colors.map((color) => color.name).join(", ") } : {}),
    offers: {
      "@type": "Offer",
      url: absoluteUrl(productPath(product)),
      priceCurrency: "PEN",
      price: offer.price.toFixed(2),
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      ...(offer.promotionEndsAt ? { priceValidUntil: offer.promotionEndsAt.slice(0, 10) } : {}),
      seller: { "@type": "Organization", name: "RAHY Perú" },
      shippingDetails: { "@type": "OfferShippingDetails", shippingDestination: { "@type": "DefinedRegion", addressCountry: "PE" } },
    },
  };
}

/** JSON dentro de <script>: evita que un texto con «</script>» cierre la etiqueta. */
export function safeJsonForScript(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
