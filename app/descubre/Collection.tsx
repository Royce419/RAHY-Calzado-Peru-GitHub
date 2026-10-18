"use client";

import Image from "next/image";
import Link from "next/link";
import { usePublishedCatalog } from "../../lib/use-catalog";
import { manualOrderCatalog } from "../../lib/manual-order-catalog";
import { applyCatalogSettings } from "../../lib/catalog-management";
import { catalogDisplayImage } from "../../lib/catalog-display-image";
import styles from "./descubre.module.css";
import {usePromotionTime} from '../../lib/use-promotion-time';
import {activePromotion} from '../../lib/promotions';
import PromotionShowcase from '../components/PromotionShowcase';

export default function Collection() {
  const { products, settings, error, loaded } = usePublishedCatalog();
  const now = usePromotionTime(settings.map(setting => setting.promotion));
  // Wait for server settings so withdrawn products never appear during initial load.
  const selection = loaded && !error ? applyCatalogSettings([...manualOrderCatalog, ...products], settings)
    .filter(product=>!activePromotion(product.promotion,product.price,now))
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
    .slice(0, 6) : [];

  return <>{loaded && !error && <PromotionShowcase products={[...manualOrderCatalog,...products]} settings={settings} now={now}/>}<div className={styles.selection}>
    <div className={styles.selectionHead}><h3>Modelos para descubrir</h3><p>Consulta las tallas y disponibilidad en la tienda.</p></div>
    {error ? <p role="status">No pudimos actualizar los modelos. <Link href="/#catalogo">Visita el catálogo de la tienda ↗</Link></p>
      : !loaded ? <p role="status">Cargando modelos del catálogo…</p>
      : !selection.length ? <p><Link href="/#catalogo">Explorar todos los modelos de la tienda ↗</Link></p>
      : <div className={styles.products}>{selection.map(product => <Link key={product.id} href={`/?producto=${product.id}`} className={styles.product}>
        <div className={styles.productPhoto}><Image src={catalogDisplayImage(product.image)} alt={`${product.model}, calzado para ${product.gender.toLowerCase()}`} width={460} height={380} sizes="(max-width: 540px) 90vw, (max-width: 800px) 45vw, 30vw" unoptimized /></div>
        <div className={styles.productInfo}><span>{product.category} · {product.gender}</span><h4>{product.model}</h4><p>{product.price > 0 ? `S/ ${product.price.toFixed(2)}` : "Consultar precio"}<b>Ver modelo ↗</b></p></div>
      </Link>)}</div>}
  </div></>;
}
