/**
 * FUNCIÓN PRINCIPAL: Página propia de cada modelo para buscadores y enlaces compartidos (WhatsApp, Facebook).
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { productPageCatalog } from "../../../db/product-pages";
import { catalogDisplayImage } from "../../../lib/catalog-display-image";
import {
  absoluteUrl, productAudience, productDescription, productIdFromSlug, productJsonLd, productOffer, productPath, productTitle,
  safeJsonForScript, type ProductPageProduct,
} from "../../../lib/product-pages";
import styles from "./modelo.module.css";

// Precios, modelos ocultos y modelos nuevos cambian desde el panel: se leen en cada visita.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

async function findProduct(slug: string) {
  const id = productIdFromSlug(slug);
  if (!id) return null;
  const { pages: catalog, canonicalId } = await productPageCatalog();
  const pageId = canonicalId.get(id);
  const product = catalog.find((item) => item.id === pageId);
  return product ? { product, catalog } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await findProduct((await params).slug);
  if (!found) return { title: "Modelo no disponible", robots: { index: false } };
  const { product } = found;
  const title = productTitle(product), description = productDescription(product), path = productPath(product);
  const image = catalogDisplayImage(product.image);
  return {
    title, description,
    alternates: { canonical: path },
    openGraph: { title: `${title} | RAHY Perú`, description, url: path, type: "website", locale: "es_PE", siteName: "RAHY Calzado Perú", images: [{ url: absoluteUrl(image), alt: `${product.model} · RAHY Perú` }] },
    twitter: { card: "summary_large_image", title: `${title} | RAHY Perú`, description, images: [absoluteUrl(image)] },
  };
}

const money = (value: number) => `S/ ${value.toFixed(2)}`;
const genderLabel = (product: ProductPageProduct) => product.gender === "Dama" ? "Dama" : "Hombre";

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const found = await findProduct(slug);
  if (!found) notFound();
  const { product, catalog } = found;
  const canonical = productPath(product);
  if (`/modelo/${slug}` !== canonical) permanentRedirect(canonical);

  const offer = productOffer(product);
  const colors = product.colors.filter((color) => color.image);
  const storeLink = `/?producto=${product.id}`;
  const whatsapp = `https://wa.me/51912512980?text=${encodeURIComponent(`Hola RAHY Perú, quiero el modelo ${product.model} (código ${product.code}). ${absoluteUrl(canonical)}`)}`;
  const related = catalog.filter((item) => item.id !== product.id && item.gender === product.gender && item.category === product.category).slice(0, 4);
  const categoryLink = `/?genero=${encodeURIComponent(product.gender)}&categoria=${encodeURIComponent(product.category)}`;

  return (
    <main className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonForScript(productJsonLd(product)) }} />
      <header className={styles.header}>
        <Link href="/" aria-label="RAHY Perú, ir a la tienda"><Image src="/rahy-navbar-logo.webp" alt="RAHY Perú" width={180} height={60} priority unoptimized /></Link>
        <Link className={styles.headerShop} href="/#catalogo">Ver toda la tienda <span aria-hidden="true">↗</span></Link>
      </header>

      <nav className={styles.breadcrumb} aria-label="Ruta">
        <Link href="/">Inicio</Link><span aria-hidden="true">/</span>
        <Link href={`/?genero=${encodeURIComponent(product.gender)}`}>{genderLabel(product)}</Link><span aria-hidden="true">/</span>
        <Link href={categoryLink}>{product.category}</Link><span aria-hidden="true">/</span>
        <span aria-current="page">{product.model}</span>
      </nav>

      <article className={styles.product}>
        <div className={styles.gallery}>
          <div className={styles.mainPhoto}>
            <Image src={catalogDisplayImage(product.image)} alt={`${product.model}, calzado ${product.category.toLowerCase()} para ${product.gender.toLowerCase()}`} width={900} height={720} priority sizes="(max-width: 860px) 100vw, 55vw" unoptimized />
          </div>
          {colors.length > 1 && (
            <ul className={styles.thumbs} aria-label="Colores disponibles">
              {colors.map((color) => (
                <li key={color.image}>
                  <Image src={catalogDisplayImage(color.image!)} alt={`${product.model} color ${color.name}`} width={150} height={120} loading="lazy" unoptimized />
                  <span>{color.name}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={styles.info}>
          <p className={styles.eyebrow}>{productAudience(product)}</p>
          <h1>{product.model}</h1>
          <p className={styles.code}>Código {product.code}</p>

          <div className={styles.price}>
            {product.price > 0 ? <>
              <strong>{money(offer.price)}</strong>
              {offer.before && <del aria-label={`Precio anterior ${money(offer.before)}`}>{money(offer.before)}</del>}
              {offer.promotionEndsAt && <span className={styles.promo}>Promoción por tiempo limitado</span>}
            </> : <strong>Consultar precio</strong>}
          </div>

          {product.description?.trim() && <p className={styles.description}>{product.description}</p>}

          {colors.length > 0 && (
            <div className={styles.colors}>
              <h2>{colors.length > 1 ? `${colors.length} colores` : "Color"}</h2>
              <ul>{colors.map((color) => <li key={color.image}><span style={{ background: color.hex }} aria-hidden="true" />{color.name}</li>)}</ul>
            </div>
          )}

          <div className={styles.actions}>
            <Link className={styles.buy} href={storeLink}>Elegir talla y comprar <span aria-hidden="true">→</span></Link>
            <a className={styles.whatsapp} href={whatsapp} target="_blank" rel="noopener noreferrer">Consultar por WhatsApp <span aria-hidden="true">↗</span></a>
          </div>

          <ul className={styles.trust}>
            <li><b>Envíos a todo el Perú</b>Por agencia Shalom. Coordinamos el costo contigo por WhatsApp.</li>
            <li><b>Separa con S/ 50</b>Por Yape. El saldo se paga cuando el pedido llega a destino.</li>
            <li><b>Cambios de talla</b>Según nuestra <Link href="/informacion/terminos">política de cambios</Link>.</li>
          </ul>
        </div>
      </article>

      {related.length > 0 && (
        <section className={styles.related} aria-labelledby="relacionados">
          <h2 id="relacionados">Más modelos · {productAudience(product)}</h2>
          <ul>
            {related.map((item) => (
              <li key={item.id}>
                <Link href={productPath(item)}>
                  <Image src={catalogDisplayImage(item.image)} alt={`${item.model}, ${item.category.toLowerCase()} ${item.gender.toLowerCase()}`} width={320} height={260} loading="lazy" unoptimized />
                  <span>{item.model}</span>
                  <b>{item.price > 0 ? money(productOffer(item).price) : "Consultar precio"}</b>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className={styles.footer}>
        <span>© RAHY Perú · Calzado industrial y sport</span>
        <Link href="/libro-de-reclamaciones">Libro de Reclamaciones</Link>
        <Link href="/informacion/privacidad">Política de privacidad</Link>
      </footer>
    </main>
  );
}
