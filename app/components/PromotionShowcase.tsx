"use client";
import Image from 'next/image';
import Link from 'next/link';
import {applyCatalogSettings, type CatalogSetting} from '../../lib/catalog-management';
import {activePromotion, promotionScope} from '../../lib/promotions';
import type {ManualCatalogProduct} from '../../lib/manual-order-catalog';
import {catalogDisplayImage} from '../../lib/catalog-display-image';
import PromotionCountdown from './PromotionCountdown';
import styles from './promotions.module.css';

export default function PromotionShowcase({products, settings, now}: {products: ManualCatalogProduct[]; settings: CatalogSetting[]; now: number}) {
  const promotions = applyCatalogSettings(products, settings).flatMap(product => {
    const promotion = activePromotion(product.promotion, product.price, now);
    return promotion ? [{product, promotion}] : [];
  });
  if (!promotions.length) return null;
  return <section className={styles.showcase} id="promociones" aria-labelledby="promotions-title"><div className={styles.heading}><div><small>SOLO POR 24 HORAS</small><h2 id="promotions-title">Tu próximo par, a un precio especial.</h2></div><p>Elige tu modelo antes de que termine la cuenta regresiva.</p></div>
    <div className={styles.grid}>{promotions.map(({product, promotion}) => {
      const photo = (promotion.colors.length ? product.colors.find(color => promotion.colors.includes(color.name))?.image : null) || product.image;
      const link = `/?producto=${product.id}&foto=${encodeURIComponent(photo)}`;
      return <article key={product.id} className={styles.card}><Link href={link} className={styles.photo}><Image src={catalogDisplayImage(photo)} alt={product.model} width={520} height={380} sizes="(max-width: 640px) 90vw, 32vw" unoptimized/><span>AHORRA S/ {(product.price - promotion.price).toFixed(2)}</span></Link><div className={styles.info}><small>{product.category} · {product.gender}</small><h3><Link href={link}>{product.model}</Link></h3><p className={styles.prices}><strong>S/ {promotion.price.toFixed(2)}</strong><del>S/ {product.price.toFixed(2)}</del></p><PromotionCountdown endsAt={promotion.endsAt}/><p className={styles.scope}>{promotionScope(promotion)}. Sujeto a existencias; confirma tu talla en la tienda.</p><Link className={styles.buy} href={link}>Elegir talla y comprar ↗</Link><a className={styles.share} href={`https://wa.me/?text=${encodeURIComponent(`${product.model} en RAHY Perú: S/ ${promotion.price.toFixed(2)}. ${promotionScope(promotion)}. Válido hasta ${new Date(promotion.endsAt).toLocaleString('es-PE',{timeZone:'America/Lima'})} (Perú), sujeto a existencias. https://rahy-peru.com${link}`)}`} target="_blank" rel="noopener noreferrer">Compartir promoción por WhatsApp</a></div></article>;
    })}</div>
  </section>;
}
