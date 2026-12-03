"use client";
import {SALES_MAILBOX_DISPLAY} from "../lib/sales-mail";
import { infiCatalog, infiDamaCatalog } from "../lib/infi-catalog";
import Link from "next/link";
import dynamic from "next/dynamic";
import GoogleAnalytics from "./components/GoogleAnalytics";
import { analyticsItem, trackEvent } from "../lib/analytics";
import { intruderDamaPhotoColor, flexDamaPhotoColor, crossDamaPhotoColor, timAjaDPhotoColor, timAjaDImages, timAjaIColors, timAjaIIColors, timAjaIIIColors } from "../lib/catalog-color";
import { catOriginalProducts, originalCatalogCode } from "../lib/cat-original-catalog";
import { catalogSearchCode, catalogSearchScore, normalizeCatalogSearch } from "../lib/catalog-search";
import { scheduleStoreScroll } from "../lib/store-navigation";
import { SHIPPING_POLICY, EXCHANGE_POLICY } from "../lib/store-policies";
import { maxusCatalog } from "../lib/maxus-catalog";
import { versage525Catalog } from "../lib/versage-525-catalog";
import { botinVersage556Catalog } from "../lib/botin-versage-556-catalog";
import { oufusenCatalog } from "../lib/oufusen-catalog";
import { invaderColors } from "../lib/invader-colors";
import { flexHombreColors } from "../lib/flex-hombre-colors";
import { crailLowColors } from "../lib/crail-low-colors";
import { timTbrDamaCatalog } from "../lib/tim-tbr-dama-catalog";
import { timTbrColors, timTbrImages } from "../lib/tim-tbr-colors";
import { botinIntruderColors, botinIntruderImages } from "../lib/botin-intruder-colors";
import { chelse083Colors, chelse083Images } from "../lib/chelse-083-colors";
import { chelse050Colors } from "../lib/chelse-050-colors";
import { intruderBlancoRojo } from "../lib/intruder-blanco-rojo";
import { k3Catalog } from "../lib/k3-catalog";
import { keneddyCatalog } from "../lib/keneddy-catalog";
/**
 * FUNCIÓN PRINCIPAL: Tienda pública: portada, catálogo por categorías, variantes, carrito y formulario de compra.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */

import { usePublishedCatalog } from "../lib/use-catalog";
import {activePromotion, promotionScope, type Promotion} from '../lib/promotions';
import {usePromotionTime} from '../lib/use-promotion-time';
import {manualOrderCatalog} from '../lib/manual-order-catalog';
import {groupProductPages, productPath, SITE_URL} from '../lib/product-pages';
import PromotionShowcase from './components/PromotionShowcase';
import PromotionCountdown from './components/PromotionCountdown';
import type { PublishedProduct } from "../lib/dynamic-catalog";
import { ecot485Catalog } from "../lib/ecot-485-catalog";
import { botin028HombreCatalog, botin028DamaCatalog } from "../lib/botin-028-catalog";
import { tundraCatalog } from "../lib/tundra-catalog";
import { raptorDamaCatalog } from "../lib/raptor-dama-catalog";

const MenuShoeCarousel = dynamic(() => import("./components/MenuShoeCarousel"));
const ProductGallery = dynamic(() => import("./components/ProductGallery"));
import { raptorProDamaCatalog } from "../lib/raptor-pro-dama-catalog";
import { maxus886DamaCatalog } from "../lib/maxus-886-dama-catalog";
import { blezz852DamaCatalog } from "../lib/blezz-852-dama-catalog";
import { readApiJson } from "../lib/read-api-json";
import Image from "next/image";
import CatalogShoeImage from "./CatalogShoeImage";
import { catalogDisplayImage, catalogHasProfile } from "../lib/catalog-display-image";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";
import { baseProductId } from "../lib/catalog-prices";
import CustomerAccount from "./CustomerAccount";
import TextSearchButton from "./components/TextSearchButton";
import {rotatingFeaturedSelection} from "../lib/featured-rotation";
import {useFeaturedRotation} from "../lib/use-featured-rotation";
const ShalomAgencyInput = dynamic(() => import("./components/ShalomAgencyInput"), {
  ssr: false,
  loading: () => <span role="status">Cargando buscador de agencias…</span>,
});
type P = {
  promotion?: Promotion | null;
  regularPrice?: number;
  regularOriginalPrice?: number;
  promoActive?: boolean;
  featured?: boolean;
  published?: PublishedProduct;
  id: number;
  n: string;
  b: string;
  g: "Hombre" | "Dama";
  c: string;
  p: number;
  op?: number;
  r: number;
  im: string;
  d: string;
};
type C = P & { q: number; s: number; co: string; cn: string };
type PublicStock = { product_id: number; color: string; size: number; stock: number };
const co = ["#111", "#75452f", "#d1ad7d", "#415d76", "#aaa69d"];
// CATÁLOGO BASE: productos de la tienda y sus datos comerciales.
const baseProducts: P[] = [
  {
    id: infiDamaCatalog.id, n: infiDamaCatalog.model, b: "GOLDPIERS", g: "Dama", c: "Sport",
    p: infiDamaCatalog.price, op: infiDamaCatalog.originalPrice, r: 0, im: infiDamaCatalog.colors[0].image,
    d: "Calzado INFI para dama con cordones, costuras laterales y suela de relieve. Disponible en cinco colores.",
  },
  {
    id: infiCatalog.id, n: infiCatalog.model, b: "GOLDPIERS", g: "Hombre", c: "Sport",
    p: infiCatalog.price, op: infiCatalog.originalPrice, r: 0, im: infiCatalog.colors[0].image,
    d: "Calzado INFI con cordones, costuras laterales y suela de relieve. Disponible en distintos colores.",
  },
  {
    id: botin028HombreCatalog.id, n: botin028HombreCatalog.model, b: "RAHY", g: "Hombre", c: "Construcción",
    p: botin028HombreCatalog.price, op: botin028HombreCatalog.originalPrice, r: 0,
    im: botin028HombreCatalog.colors[0].image,
    d: "Botín con cordones, cuello acolchado y suela bicolor. Disponible en siete colores.",
  },
  {
    id: k3Catalog.id, n: k3Catalog.model, b: "RAHY", g: "Hombre", c: "Sport",
    p: k3Catalog.price, op: k3Catalog.originalPrice, r: 0, im: k3Catalog.colors[0].image,
    d: "Calzado K3 de la colección Sport para hombre, de caña baja, con cordones, costura central en la punta y suela segmentada. Disponible en cinco colores y acabados.",
  },
  {
    id: keneddyCatalog.id, n: keneddyCatalog.model, b: "RAHY", g: "Hombre", c: "Sport",
    p: keneddyCatalog.price, op: keneddyCatalog.originalPrice, r: 0, im: keneddyCatalog.colors[0].image,
    d: "Botín KENEDDY de la colección Sport para hombre, con cordones, costuras laterales y suela segmentada. Disponible en siete colores y acabados.",
  },
  {
    id: botinVersage556Catalog.id, n: botinVersage556Catalog.model, b: "RAHY", g: "Hombre", c: "Sport",
    p: botinVersage556Catalog.price, op: botinVersage556Catalog.originalPrice, r: 0, im: botinVersage556Catalog.colors[0].image,
    d: "Botín VERSAGE código 556 de la colección Sport para hombre, con cordones, caña acolchada y suela segmentada. Disponible en siete combinaciones de color.",
  },
  {
    id: versage525Catalog.id, n: versage525Catalog.model, b: "RAHY", g: "Hombre", c: "Sport",
    p: versage525Catalog.price, op: versage525Catalog.originalPrice, r: 0, im: versage525Catalog.colors[0].image,
    d: "Calzado VERSAGE código 525 de la colección Sport para hombre, con cordones, cuello acolchado y detalles laterales. Disponible en siete combinaciones de color.",
  },
  {
    id: maxusCatalog.id, n: maxusCatalog.model, b: "CARUBI PRO", g: "Hombre", c: "Construcción",
    p: maxusCatalog.price, op: maxusCatalog.originalPrice, r: 0, im: maxusCatalog.colors[0].image,
    d: "Botín MAXUS código 900 para hombre con punta de acero. Disponible en distintos colores y acabados.",
  },
  {
    id: ecot485Catalog.id, n: ecot485Catalog.model, b: "RAHY", g: "Hombre", c: "Construcción",
    p: ecot485Catalog.price, op: ecot485Catalog.originalPrice, r: 0, im: ecot485Catalog.colors[0].image,
    d: "Botín ECOT código 485 con lengüeta de cuero, punta de acero y suela de EVA y caucho. Disponible en los acabados de la colección.",
  },
  {
    id: tundraCatalog.id,
    n: tundraCatalog.model,
    b: "GOLDPIERS",
    g: "Hombre",
    c: "Construcción",
    p: tundraCatalog.price,
    op: tundraCatalog.originalPrice,
    r: 0,
    im: tundraCatalog.colors[0].image,
    d: "Botín TUNDRA para hombre con caña acolchada, cordones y diseño robusto. Disponible en seis colores.",
  },
  {
    id: 1,
    n: "GP Anti Clavo",
    b: "RAHY",
    g: "Hombre",
    c: "Industriales",
    p: 209,
    op: 229,
    r: 0,
    im: "/catalog/industrial/page-02.jpg",
    d: "Calzado industrial water resistant con lengüeta murciélago, punta de acero y suela EVA + caucho.",
  },
  {
    id: 2,
    n: "RAPTOR",
    b: "RAHY",
    g: "Hombre",
    c: "Industriales",
    p: 199,
    op: 219,
    r: 0,
    im: "/catalog/industrial/page-03.jpg",
    d: "Botín industrial con lengüeta murciélago, punta de acero y construcción resistente al agua.",
  },
  {
    id: 3,
    n: "Tacoma",
    b: "RAHY",
    g: "Hombre",
    c: "Industriales",
    p: 179,
    op: 199,
    r: 0,
    im: "/catalog/industrial/page-04.jpg",
    d: "Botín industrial con lengüeta de castor, punta de acero y suela EVA + caucho.",
  },
  {
    id: 4,
    n: "Jaguar",
    b: "RAHY",
    g: "Hombre",
    c: "Industriales",
    p: 189,
    op: 199,
    r: 0,
    im: "/catalog/industrial/page-05.jpg",
    d: "Calzado industrial en varios colores, con punta de acero y suela resistente.",
  },
  {
    id: 5,
    n: "Chelse Boost",
    b: "RAHY",
    g: "Hombre",
    c: "Soldadores",
    p: 189,
    op: 209,
    r: 0,
    im: "/catalog/industrial/page-07.jpg",
    d: "Botín para soldadores con lengüeta de cuero, punta de acero y suela EVA + caucho.",
  },
  {
    id: 6,
    n: "Chelse Boost",
    b: "RAHY",
    g: "Hombre",
    c: "Soldadores",
    p: 179,
    r: 0,
    im: "/catalog/industrial/page-08.jpg",
    d: "Botín para soldadores con paneles elásticos, lengüeta de cuero, punta de acero y suela EVA + caucho. Disponible en siete colores.",
  },
  {
    id: 7,
    n: "Colorado",
    b: "RAHY",
    g: "Hombre",
    c: "Soldadores",
    p: 179,
    op: 199,
    r: 0,
    im: "/catalog/industrial/page-09.jpg",
    d: "Calzado para soldadores con lengüeta murciélago y punta composite.",
  },
  {
    id: 8,
    n: "Raichu 18K Electric",
    b: "RAHY",
    g: "Hombre",
    c: "Dieléctricos",
    p: 179,
    op: 199,
    r: 0,
    im: "/catalog/industrial/page-11.jpg",
    d: "Botín dieléctrico para electricistas con ojalillos aislantes y punta de baquelita.",
  },
  {
    id: 9,
    n: "Renur 18K Electric",
    b: "RAHY",
    g: "Hombre",
    c: "Dieléctricos",
    p: 179,
    op: 199,
    r: 0,
    im: "/catalog/industrial/page-12.jpg",
    d: "Calzado dieléctrico con ojalillos aislantes, punta de baquelita y suela EVA + caucho.",
  },
  {
    id: 10,
    n: "Robot",
    b: "RAHY",
    g: "Hombre",
    c: "Construcción",
    p: 159,
    op: 169,
    r: 0,
    im: "/catalog/industrial/page-14.jpg",
    d: "Botín para construcción con lengüeta de cuero, punta de acero y diseño resistente.",
  },
  {
    id: 11,
    n: "Robot",
    b: "RAHY",
    g: "Hombre",
    c: "Construcción",
    p: 169,
    op: 179,
    r: 0,
    im: "/catalog/industrial/page-15.jpg",
    d: "Botín industrial para obra, disponible en varios colores y con punta de acero.",
  },
  {
    id: 12,
    n: "EQT",
    b: "RAHY",
    g: "Hombre",
    c: "Construcción",
    p: 169,
    op: 179,
    r: 0,
    im: "/catalog/industrial/page-16.jpg",
    d: "Botín de construcción con lengüeta de cuero y punta de acero.",
  },
  {
    id: 13,
    n: "Holton",
    b: "RAHY",
    g: "Hombre",
    c: "Construcción",
    p: 179,
    op: 189,
    r: 0,
    im: "/catalog/industrial/page-17.jpg",
    d: "Botín de trabajo con punta de acero, suela EVA + caucho y varias combinaciones.",
  },
  {
    id: 14,
    n: "Expies",
    b: "RAHY",
    g: "Hombre",
    c: "Construcción",
    p: 159,
    op: 169,
    r: 0,
    im: "/catalog/industrial/page-18.jpg",
    d: "Calzado industrial para obra con lengüeta de cuero y punta de acero.",
  },
  {
    id: 15,
    n: "Ken",
    b: "RAHY",
    g: "Hombre",
    c: "Zapatillas industriales",
    p: 169,
    op: 179,
    r: 0,
    im: "/catalog/industrial/page-20.jpg",
    d: "Zapatilla industrial water resistant con punta de acero y suela EVA + caucho.",
  },
  {
    id: 16,
    n: "Wuldu",
    b: "RAHY",
    g: "Hombre",
    c: "Zapatillas industriales",
    p: 159,
    op: 169,
    r: 0,
    im: "/catalog/industrial/page-21.jpg",
    d: "Zapatilla industrial de perfil bajo con lengüeta de cuero y punta de acero.",
  },
  {
    id: 17,
    n: "Calu",
    b: "RAHY",
    g: "Hombre",
    c: "Zapatillas industriales",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/industrial/page-22.jpg",
    d: "Zapatilla industrial compacta con punta de acero y suela de alta resistencia.",
  },
  {
    id: 18,
    n: "TNT Sander",
    b: "RAHY",
    g: "Hombre",
    c: "Templarios",
    p: 359,
    op: 379,
    r: 0,
    im: "/catalog/industrial/page-23.jpg",
    d: "TNT Sander en cuero vacuno hidrofugado, puntera de fibra de vidrio y suela PU/TPU.",
  },
  {
    id: 19,
    n: "Tempest",
    b: "RAHY",
    g: "Hombre",
    c: "Templarios",
    p: 359,
    op: 379,
    r: 0,
    im: "/catalog/industrial/page-24.jpg",
    d: "Calzado dieléctrico 18KV, cuero vacuno hidrofugado, puntera de fibra de vidrio y protección antiperforación.",
  },
  {
    id: 20,
    n: "Intruder",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 159,
    op: 169,
    r: 0,
    im: "/catalog/sport/page-02.jpg",
    d: "Zapatilla Intruder para hombre disponible en diferentes combinaciones de color.",
  },
  {
    id: 21,
    n: "Zapatillas Intruder II",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 159,
    op: 169,
    r: 0,
    im: "/catalog/sport/page-03.jpg",
    d: "Zapatilla sport Intruder para uso urbano en múltiples colores.",
  },
  {
    id: 22,
    n: "Zapatillas Intruder III",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 159,
    op: 169,
    r: 0,
    im: "/catalog/sport/page-04.jpg",
    d: "Zapatillas Intruder para hombre con diseño urbano y varias combinaciones.",
  },
  {
    id: 23,
    n: "Zapatillas Intruder IV",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 159,
    op: 169,
    r: 0,
    im: "/catalog/sport/page-05.jpg",
    d: "Colección sport Intruder de perfil urbano.",
  },
  {
    id: 24,
    n: "Zapatillas Intruder V",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 159,
    op: 169,
    r: 0,
    im: "/catalog/sport/page-06.jpg",
    d: "Modelos Intruder para hombre en colores clásicos y modernos.",
  },
  {
    id: 25,
    n: "Oufusen",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 159.9,
    op: 169,
    r: 0,
    im: oufusenCatalog.colors[0].image,
    d: "Botines sport Oufusen en varias tonalidades.",
  },
  {
    id: 26,
    n: "Invader I",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 159,
    op: 169,
    r: 0,
    im: "/catalog/sport/page-08.jpg",
    d: "Colección Invader para hombre con diseños urbanos robustos.",
  },
  {
    id: 27,
    n: "Invader II",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 159,
    op: 169,
    r: 0,
    im: "/catalog/sport/page-09.jpg",
    d: "Modelo sport Invader en combinaciones oscuras.",
  },
  {
    id: 28,
    n: "FLEX",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 159,
    op: 169,
    r: 0,
    im: "/catalog/sport/page-10.jpg",
    d: "Botines FLEX para hombre en seis colores.",
  },
  {
    id: 30,
    n: "CHELSE BOOST",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 159,
    op: 169,
    r: 0,
    im: "/catalog/sport/page-12.jpg",
    d: "Chelse Boost para hombre con opciones de color.",
  },
  {
    id: 31,
    n: "Cross Hombre",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 169,
    op: 179,
    r: 0,
    im: "/catalog/sport/page-13.jpg",
    d: "Botín Cross para hombre en cinco combinaciones.",
  },
  {
    id: 32,
    n: "Crail Low",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/sport/page-14.jpg",
    d: "Zapatilla Crail Low de perfil bajo en distintos colores.",
  },
  {
    id: 33,
    n: "Tim Aja I",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 169,
    r: 0,
    im: "/catalog/sport/page-15.jpg",
    d: "Botín Tim Aja de estilo urbano.",
  },
  {
    id: 34,
    n: "Tim Aja II",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 169,
    op: 189,
    r: 0,
    im: "/catalog/sport/page-16.jpg",
    d: "Colección Tim Aja para hombre en tonos oscuros y tierra.",
  },
  {
    id: 35,
    n: "Tim Aja III",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 169,
    op: 189,
    r: 0,
    im: "/catalog/sport/page-17.jpg",
    d: "Modelos Tim Aja para uso casual y urbano.",
  },
  {
    id: 36,
    n: "Tim TBR",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 179,
    op: 199,
    r: 0,
    im: "/catalog/sport/page-18.jpg",
    d: "Botín Tim TBR en amarillo, negro y tonos neutros.",
  },
  {
    id: 176,
    n: "BOTIN INTRUDER",
    b: "RAHY SPORT",
    g: "Hombre",
    c: "Sport",
    p: 169,
    op: 189,
    r: 0,
    im: "/catalog/intruder-botin/download.webp",
    d: "Botín Intruder sport para hombre, disponible en once variantes de color y diseño.",
  },
  {
    id: 37,
    n: "Intruder Dama",
    b: "RAHY SPORT",
    g: "Dama",
    c: "Sport",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/intruder-dama-2026/blanco beige.png",
    d: "Colección Intruder para dama en varias combinaciones de color y una silueta moderna de uso diario.",
  },
  {
    id: 38,
    n: "Intruder Dama",
    b: "RAHY SPORT",
    g: "Dama",
    c: "Sport",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/intruder-dama-2026/azul.webp",
    d: "Colección Intruder para dama en varias combinaciones de color y una silueta moderna de uso diario.",
  },
  {
    id: 39,
    n: "Intruder Dama",
    b: "RAHY SPORT",
    g: "Dama",
    c: "Sport",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/intruder-dama-2026/camuflado.jpeg",
    d: "Colección Intruder para dama en varias combinaciones de color y una silueta moderna de uso diario.",
  },
  {
    id: 40,
    n: "Intruder Dama",
    b: "RAHY SPORT",
    g: "Dama",
    c: "Sport",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/intruder-dama-2026/negro entero.jpeg",
    d: "Colección Intruder para dama en varias combinaciones de color y una silueta moderna de uso diario.",
  },
  {
    id: 41,
    n: "Intruder Dama",
    b: "RAHY SPORT",
    g: "Dama",
    c: "Sport",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/intruder-dama-2026/blanco naranja.jpeg",
    d: "Colección Intruder para dama en varias combinaciones de color y una silueta moderna de uso diario.",
  },
  {
    id: 42,
    n: "Flex Dama",
    b: "RAHY SPORT",
    g: "Dama",
    c: "Sport",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/sport/page-25.jpg",
    d: "Modelo Flex para dama en varias tonalidades.",
  },
  {
    id: 43,
    n: "Intruder Dama",
    b: "RAHY SPORT",
    g: "Dama",
    c: "Sport",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/intruder-dama-2026/amarillo blanco.jpeg",
    d: "Colección Intruder para dama en varias combinaciones de color y una silueta moderna de uso diario.",
  },
  {
    id: 44,
    n: "Cross Dama I",
    b: "RAHY SPORT",
    g: "Dama",
    c: "Sport",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/sport/page-27.jpg",
    d: "Botín Cross para dama en cinco colores.",
  },
  {
    id: 45,
    n: "TIM AJA D",
    b: "RAHY SPORT",
    g: "Dama",
    c: "Sport",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/sport/page-28.jpg",
    d: "Botín TIM AJA D para dama en ocho combinaciones de color.",
  },
  {
    id: timTbrDamaCatalog.id,
    n: timTbrDamaCatalog.model,
    b: "RAHY SPORT",
    g: "Dama",
    c: "Sport",
    p: timTbrDamaCatalog.price,
    r: 0,
    im: timTbrDamaCatalog.colors[0].image,
    d: "Botín TIM TBR D para dama con cuello acolchado, cordones y suela robusta. Disponible en seis colores.",
  },
  {
    id: 177,
    n: "Botín Intruder Dama",
    b: "RAHY SPORT",
    g: "Dama",
    c: "Sport",
    p: 159,
    r: 0,
    im: "/catalog/dama-intruder-botin/pink.webp",
    d: "Botín Intruder para dama con suela robusta, diseño urbano y nueve colores disponibles.",
  },
];
const damaIndustrial: P[] = [
  {
    id: botin028DamaCatalog.id, n: botin028DamaCatalog.model, b: "RAHY", g: "Dama", c: "Trekking dama",
    p: botin028DamaCatalog.price, op: botin028DamaCatalog.originalPrice, r: 0,
    im: botin028DamaCatalog.colors[0].image,
    d: "Botín con cordones, cuello acolchado y suela bicolor. Disponible en siete colores.",
  },
  {
    id: raptorProDamaCatalog.id,
    n: raptorProDamaCatalog.model,
    b: "CARUBI",
    g: "Dama",
    c: "Industrial dama",
    p: raptorProDamaCatalog.price,
    op: raptorProDamaCatalog.originalPrice,
    r: 0,
    im: raptorProDamaCatalog.colors[0].image,
    d: "Botín RAPTOR CARUBI para dama con cordones, cuello acolchado, refuerzos exteriores y suela antideslizante. Disponible en cinco colores.",
  },
  {
    id: maxus886DamaCatalog.id,
    n: maxus886DamaCatalog.model,
    b: "CARUBI",
    g: "Dama",
    c: "Industrial dama",
    p: maxus886DamaCatalog.price,
    op: maxus886DamaCatalog.originalPrice,
    r: 0,
    im: maxus886DamaCatalog.colors[0].image,
    d: "Botín MAXUS CARUBI dieléctrico para dama con cordones, cuello acolchado, paneles de malla y suela antideslizante. Disponible en cuatro colores.",
  },
  {
    id: blezz852DamaCatalog.id,
    n: blezz852DamaCatalog.model,
    b: "CARUBI",
    g: "Dama",
    c: "Industrial dama",
    p: blezz852DamaCatalog.price,
    op: blezz852DamaCatalog.originalPrice,
    r: 0,
    im: blezz852DamaCatalog.colors[0].image,
    d: "Botín BLEZZ CARUBI Outdoor Pro dieléctrico para dama con cordones, cuello acolchado y suela antideslizante. Disponible en tres colores.",
  },
  {
    id: raptorDamaCatalog.id,
    n: raptorDamaCatalog.model,
    b: "GOLDPIERS",
    g: "Dama",
    c: "Industrial dama",
    p: raptorDamaCatalog.price,
    op: raptorDamaCatalog.originalPrice,
    r: 0,
    im: raptorDamaCatalog.colors[0].image,
    d: "Botín RAPTOR para dama con cordones, cuello acolchado y refuerzos exteriores. Disponible en varios colores.",
  },
  {
    id: 46,
    n: "Strong Dama",
    b: "RAHY INDUSTRIAL",
    g: "Dama",
    c: "Industrial dama",
    p: 179,
    op: 199,
    r: 0,
    im: "/catalog/dama-industrial/page-02.jpg",
    d: "Calzado industrial para dama water resistant, punta composite, cuero austral y planta EVA + caucho.",
  },
  {
    id: 47,
    n: "Chelse Boost Dama",
    b: "RAHY INDUSTRIAL",
    g: "Dama",
    c: "Industrial dama",
    p: 179,
    op: 199,
    r: 0,
    im: "/catalog/dama-industrial/page-04.jpg",
    d: "Botín industrial para dama con capellada de cuero austral, puntera de caucho + acero y planta EVA + caucho.",
  },
  {
    id: 48,
    n: "RBT Dama",
    b: "RAHY INDUSTRIAL",
    g: "Dama",
    c: "Industrial dama",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/dama-industrial/page-05.jpg",
    d: "Botín industrial femenino de cuero nobuck, punta de acero y planta de caucho.",
  },
  {
    id: 49,
    n: "Budu Dama",
    b: "RAHY INDUSTRIAL",
    g: "Dama",
    c: "Industrial dama",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/dama-industrial/page-06.jpg",
    d: "Calzado industrial de dama en cuero nobuck con punta de acero y planta de caucho.",
  },
  {
    id: 50,
    n: "Winni Dama",
    b: "RAHY INDUSTRIAL",
    g: "Dama",
    c: "Industrial dama",
    p: 149,
    op: 159,
    r: 0,
    im: "/catalog/dama-industrial/page-07.jpg",
    d: "Botín Winni para dama, cuero nobuck, protección de acero y planta de caucho.",
  },
  {
    id: 51,
    n: "Chelse Boost CAT Dama",
    b: "RAHY INDUSTRIAL",
    g: "Dama",
    c: "Industrial dama",
    p: 169,
    op: 179,
    r: 0,
    im: "/catalog/dama-industrial/page-08.jpg",
    d: "Botín Chelse Boost CAT de dama con cuero nobuck y punta de acero.",
  },
  {
    id: 52,
    n: "Wolfi Trekking Dama",
    b: "RAHY INDUSTRIAL",
    g: "Dama",
    c: "Trekking dama",
    p: 169,
    op: 179,
    r: 0,
    im: "/catalog/dama-industrial/page-10.jpg",
    d: "Calzado de trekking para dama water resistant, cuero austral impermeable y planta EVA + caucho.",
  },
];
const catOriginal: P[] = catOriginalProducts;
const maleVariantImages: Record<number, string[]> = {
  [infiCatalog.id]: infiCatalog.colors.map(color => color.image),
  [botin028HombreCatalog.id]: botin028HombreCatalog.colors.map(color => color.image),
  [k3Catalog.id]: k3Catalog.colors.map(color => color.image),
  [keneddyCatalog.id]: keneddyCatalog.colors.map(color => color.image),
  [botinVersage556Catalog.id]: botinVersage556Catalog.colors.map(color => color.image),
  [versage525Catalog.id]: versage525Catalog.colors.map(color => color.image),
  [maxusCatalog.id]: maxusCatalog.colors.map(color => color.image),
  [ecot485Catalog.id]: ecot485Catalog.colors.map(color => color.image),
  [tundraCatalog.id]: tundraCatalog.colors.map((color) => color.image),
  6: ["negro", "amarillo", "azul-marino", "marron-claro", "beige", "habano", "marron"].map((color) => `/catalog/chelse-084/${color}.webp`),
  "1": [
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
  ],
  "2": [
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
  ],
  "3": ["/undefined"],
  "4": ["/undefined", "/undefined"],
  "5": [
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
  ],
  "7": ["/undefined", "/undefined", "/undefined", "/undefined", "/undefined"],
  "8": ["/undefined", "/undefined", "/undefined", "/undefined", "/undefined"],
  "9": ["/undefined", "/undefined", "/undefined", "/undefined"],
  "10": ["/undefined", "/undefined", "/undefined", "/undefined", "/undefined"],
  "11": [
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
  ],
  "12": ["/undefined", "/undefined"],
  "13": ["/undefined", "/undefined", "/undefined", "/undefined", "/undefined"],
  "14": [],
  "15": [],
  "16": [],
  "17": ["/undefined", "/undefined", "/undefined", "/undefined"],
  "18": ["/undefined", "/undefined"],
  "19": [],
  "20": [
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
  ],
  "21": [
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
  ],
  "22": [
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
  ],
  "23": [
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
  ],
  "24": ["/undefined", "/undefined", "/undefined", "/undefined"],
  "25": [
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
  ],
  "26": [
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
  ],
  "27": ["/undefined", "/undefined"],
  "28": [
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
  ],
  "29": [
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
  ],
  "30": ["/undefined", "/undefined"],
  "31": [],
  "32": [],
  "33": ["/undefined", "/undefined", "/undefined", "/undefined", "/undefined"],
  "34": ["/undefined", "/undefined", "/undefined", "/undefined", "/undefined"],
  "35": ["/undefined", "/undefined", "/undefined"],
  "36": [
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
    "/undefined",
  ],
};
const shoePaths = (folder: string, page: number, variants: number[]) =>
  variants.map(
    (v) => `/catalog/hombre-individual/${folder}/p${page}-v${v}.webp`,
  );
const sportPaths = (page: number, variants: number[]) =>
  variants.map((v) => `/catalog/hombre-sport-white/p${page}-v${v}.webp`);
Object.assign(maleVariantImages, {
  3: ["/catalog/hombre-white/tacoma-white.webp", ...["negro", "marron-claro", "amarillo"].map(color => `/catalog/tacoma/${color}.webp`)],
  1: [
    "/catalog/hombre-white/gp-white.webp?v=47",
    "/catalog/hombre-white/gp-negro.webp?v=47",
    "/catalog/hombre-white/gp-marron.webp?v=47",
    "/catalog/hombre-white/gp-plomo.webp?v=47",
    "/catalog/hombre-white/gp-gris-claro.webp?v=47",
    "/catalog/hombre-white/gp-amarillo.webp?v=47",
  ],
  2: shoePaths("industrial", 3, [9, 11, 13, 15, 17, 19]),
  4: shoePaths("industrial", 5, [5, 11]),
  5: shoePaths("industrial", 7, [5, 7, 9, 11, 13, 15, 17]),
  7: shoePaths("industrial", 9, [3, 5, 7, 9, 13]),
  8: shoePaths("industrial", 11, [3, 5, 7, 9, 11]),
  9: shoePaths("industrial", 12, [3, 9, 11, 13]),
  10: shoePaths("industrial", 14, [5, 6, 7, 9, 10]),
  11: shoePaths("industrial", 15, [5, 6, 7, 8, 9, 10]),
  12: shoePaths("industrial", 16, [5, 7]),
  13: shoePaths("industrial", 17, [3, 5, 6, 7, 8]),
  17: shoePaths("industrial", 22, [5, 6, 7, 8]),
  18: shoePaths("industrial", 23, [1, 3]),
  20: [...["blanco","blanco-gris-naranja","blanco-negro","negro-completo","negro-blanco-entresuela","gris-olivo","arena-amarillo","negro-blanco","negro-amarillo","amarillo-multicolor","marron-olivo","negro-rojo","blanco-amarillo","habano","azul","amarillo","negro-entero"].map((name) => `/catalog/intruder-hombre-2026/${name}.webp`), intruderBlancoRojo.image],
  25: oufusenCatalog.colors.map(color => color.image),
  26: sportPaths(8, [1, 2, 3, 4, 5, 6]),
  27: sportPaths(9, [1, 2]),
  28: sportPaths(10, [1, 2, 3, 4, 5, 6]),
  30: chelse083Images,
  31: sportPaths(13, [1, 2, 3, 4, 5]),
  32: sportPaths(14, [1, 2, 3, 4, 5, 6]),
  33: sportPaths(15, [1, 2, 3, 4, 5]),
  34: sportPaths(16, [1, 2, 3, 4, 5]),
  35: sportPaths(17, [1, 2, 3, 4, 5, 6]),
  36: timTbrImages,
  176: botinIntruderImages,
});
Object.assign(maleVariantImages, {
  2: [
    "/catalog/hombre-white/rayker-white.webp",
    "/catalog/hombre-variants/rayker/negro-completo.webp",
    "/catalog/hombre-variants/rayker/marron.webp",
    "/catalog/hombre-variants/rayker/plomo-completo.webp",
    "/catalog/hombre-variants/rayker/gris-claro.webp",
    "/catalog/hombre-variants/rayker/amarillo.webp",
    "/catalog/raptor/marron-claro.webp",
    "/catalog/raptor/beige.webp",
    "/catalog/raptor/verde-olivo.webp",
  ],
  4: [
    "/catalog/hombre-white/jaguar-white.webp",
    "/catalog/hombre-variants/jaguar/negro.webp",
    "/catalog/hombre-variants/jaguar/marron.webp",
    "/catalog/hombre-variants/jaguar/plomo.webp",
    "/catalog/hombre-variants/jaguar/gris-claro.webp",
    "/catalog/hombre-variants/jaguar/amarillo.webp",
  ],
  5: chelse050Colors.map(color => color.image),
  7: [
    "/catalog/hombre-white/colorado-white.webp",
    "/catalog/hombre-variants/colorado/negro-completo.webp",
    "/catalog/hombre-variants/colorado/marron.png",
    "/catalog/hombre-variants/colorado/plomo-completo.webp",
    "/catalog/hombre-variants/colorado/gris-claro.webp",
    "/catalog/hombre-variants/colorado/amarillo.webp",
  ],
  8: [
    "/catalog/hombre-white/raichu-white.webp",
    "/catalog/hombre-variants/raichu/negro-completo.webp",
    "/catalog/hombre-variants/raichu/marron.webp",
    "/catalog/hombre-variants/raichu/plomo.webp",
    "/catalog/hombre-variants/raichu/gris-claro.webp",
    "/catalog/hombre-variants/raichu/amarillo.webp",
    "/catalog/hombre-variants/raichu/habano.webp",
  ],
  9: [
    "/catalog/hombre-white/renur-white.webp",
    "/catalog/hombre-variants/renur/negro.webp",
    "/catalog/hombre-variants/renur/marron.webp",
    "/catalog/hombre-variants/renur/plomo.webp",
    "/catalog/hombre-variants/renur/gris-claro.webp",
    "/catalog/hombre-variants/renur/amarillo.webp",
  ],
  18: [
    "/catalog/hombre-white/templarios-white.webp",
    "/catalog/hombre-variants/templarios/negro-completo.webp",
    "/catalog/hombre-variants/templarios/marron.webp",
    "/catalog/hombre-variants/templarios/plomo.webp",
    "/catalog/hombre-variants/templarios/gris-claro.webp",
    "/catalog/hombre-variants/templarios/amarillo.webp",
  ],
  19: [
    "/catalog/hombre-variants/tempest/arena.webp",
    "/catalog/hombre-variants/tempest/negro.webp",
    "/catalog/hombre-variants/tempest/marron.webp",
    "/catalog/hombre-variants/tempest/plomo.webp",
    "/catalog/hombre-variants/tempest/gris-claro.webp",
    "/catalog/hombre-variants/tempest/amarillo.webp",
  ],
});
[2, 5, 7, 8, 9].forEach((id) => {
  maleVariantImages[id] = maleVariantImages[id].map((path) => `${path}?v=52`);
});
Object.assign(maleVariantImages, {
  10: [
    "/catalog/hombre-variants/robot/arena.webp",
    "/catalog/hombre-variants/robot/negro.webp",
    "/catalog/hombre-variants/robot/marron.webp",
    "/catalog/hombre-variants/robot/plomo.webp",
    "/catalog/hombre-variants/robot/gris-claro.webp",
    "/catalog/hombre-variants/robot/amarillo.webp",
    "/catalog/hombre-variants/robot/azul-marino.webp",
    "/catalog/hombre-perfil/robot-arena-claro.webp",
  ],
  11: [
    "/catalog/hombre-variants/ecot/arena.webp",
    "/catalog/hombre-variants/ecot/negro.webp",
    "/catalog/hombre-variants/ecot/marron.webp",
    "/catalog/hombre-variants/ecot/plomo.webp",
    "/catalog/hombre-variants/ecot/gris-claro.webp",
    "/catalog/hombre-variants/ecot/amarillo.webp",
  ],
  12: [
    "/catalog/hombre-white/eqt-white.webp",
    "/catalog/hombre-variants/eqt/negro.webp",
    "/catalog/hombre-variants/eqt/marron.webp",
    "/catalog/hombre-variants/eqt/plomo.webp",
    "/catalog/hombre-variants/eqt/gris-claro.webp",
    "/catalog/hombre-variants/eqt/amarillo.webp",
    "/catalog/eqt/beige.webp",
    "/catalog/eqt/habano.webp",
  ],
  13: [
    "/catalog/hombre-white/holton-white.webp",
    "/catalog/hombre-variants/holton/negro.webp",
    "/catalog/hombre-variants/holton/marron.webp",
    "/catalog/hombre-variants/holton/plomo.webp",
    "/catalog/hombre-variants/holton/gris-claro.webp",
    "/catalog/hombre-variants/holton/amarillo.webp",
    "/catalog/hombre-variants/holton/habano.webp",
  ],
  14: [
    "/catalog/hombre-variants/expies/arena.webp",
    "/catalog/hombre-variants/expies/negro.webp",
    "/catalog/hombre-variants/expies/marron.webp",
    "/catalog/hombre-variants/expies/plomo.webp",
    "/catalog/hombre-variants/expies/gris-claro.webp",
    "/catalog/hombre-variants/expies/amarillo.webp",
    "/catalog/hombre-variants/expies/habano.webp",
  ],
  15: [
    "/catalog/hombre-variants/ken/arena.webp",
    "/catalog/hombre-variants/ken/negro.webp",
    "/catalog/hombre-variants/ken/marron.webp",
    "/catalog/hombre-variants/ken/plomo.webp",
    "/catalog/hombre-variants/ken/gris-claro.webp",
    "/catalog/hombre-variants/ken/amarillo.webp",
  ],
  16: [
    "/catalog/hombre-variants/wuldu/arena.webp",
    "/catalog/hombre-variants/wuldu/negro.webp",
    "/catalog/hombre-variants/wuldu/marron.webp",
    "/catalog/hombre-variants/wuldu/plomo.webp",
    "/catalog/hombre-variants/wuldu/gris-claro.webp",
    "/catalog/hombre-variants/wuldu/amarillo.webp",
  ],
  17: [
    "/catalog/hombre-variants/calu/arena.webp",
    "/catalog/hombre-variants/calu/negro.webp",
    "/catalog/hombre-variants/calu/marron.webp",
    "/catalog/hombre-variants/calu/plomo.webp",
    "/catalog/hombre-variants/calu/gris-claro.webp",
    "/catalog/hombre-variants/calu/amarillo.webp",
  ],
});
const whiteTechnicalPrimary: Record<number, string> = {
  1: "/catalog/hombre-white/gp-white.webp?v=47",
  2: "/catalog/hombre-white/rayker-white.webp?v=50",
  3: "/catalog/hombre-white/tacoma-white.webp",
  4: "/catalog/hombre-white/jaguar-white.webp",
  5: chelse050Colors[0].image,
  7: "/catalog/hombre-white/colorado-white.webp?v=50",
  8: "/catalog/hombre-white/raichu-white.webp?v=50",
  9: "/catalog/hombre-white/renur-white.webp?v=50",
  12: "/catalog/hombre-white/eqt-white.webp",
  13: "/catalog/hombre-white/holton-white.webp",
  18: "/catalog/hombre-white/templarios-white.webp",
};
const damaSportPaths = (page: number, count: number) =>
  Array.from(
    { length: count },
    (_, i) => `/catalog/dama-sport-white/p${page}-v${i + 1}.webp`,
  );
const damaSportVariantImages: Record<number, string[]> = {
  [infiDamaCatalog.id]: infiDamaCatalog.colors.map(color => color.image),
  [timTbrDamaCatalog.id]: timTbrDamaCatalog.colors.map(color => color.image),
  37: [...damaSportPaths(20, 6), intruderBlancoRojo.image],
  38: damaSportPaths(21, 6),
  39: damaSportPaths(22, 6),
  40: damaSportPaths(23, 6),
  41: damaSportPaths(24, 5),
  42: damaSportPaths(25, 7),
  43: damaSportPaths(26, 3),
  44: damaSportPaths(27, 5),
  45: timAjaDImages,
  177: [
    "/catalog/dama-intruder-botin/pink.webp",
    "/catalog/dama-intruder-botin/brown.webp",
    "/catalog/dama-intruder-botin/white-orange.webp",
    "/catalog/dama-intruder-botin/yellow.webp",
    "/catalog/dama-intruder-botin/black.webp",
    "/catalog/dama-intruder-botin/black-yellow.webp",
    "/catalog/dama-intruder-botin/white-black.webp",
    "/catalog/dama-intruder-botin/olive.webp",
    "/catalog/dama-intruder-botin/white-yellow.webp",
  ],
};
const displayBase = baseProducts.map((p) =>
  whiteTechnicalPrimary[p.id]
    ? { ...p, im: whiteTechnicalPrimary[p.id] }
    : damaSportVariantImages[p.id]?.length
      ? { ...p, im: damaSportVariantImages[p.id][0] }
      : maleVariantImages[p.id]?.length
        ? { ...p, im: maleVariantImages[p.id][0] }
        : p,
);
const maleExtraVariants: P[] = baseProducts
  .filter((p) => p.g === "Hombre" && ![21, 22, 23, 24].includes(p.id))
  .flatMap((p) =>
    (maleVariantImages[p.id] || []).slice(1).map((im, i) => ({
      ...p,
      id: 2000 + p.id * 20 + i,
      im,
      n: p.c === "Sport" ? p.n : p.n.replace(/\s+(I|II|III|IV|V|VI)$/, ""),
    })),
  );
const damaSportExtraVariants: P[] = baseProducts
  .filter((p) => p.g === "Dama" && p.c === "Sport" && p.id !== 38)
  .flatMap((p) =>
    (damaSportVariantImages[p.id] || [])
      .slice(1)
      .map((im, i) => ({ ...p, id: 3000 + p.id * 20 + i, im })),
  );
const damaPaths = (page: number, count: number) =>
  Array.from(
    { length: count },
    (_, i) => `/catalog/dama-white/p${page}-v${i + 1}.webp`,
  );
const damaVariantImages: Record<number, string[]> = {
  [botin028DamaCatalog.id]: botin028DamaCatalog.colors.map(color => color.image),
  [raptorProDamaCatalog.id]: raptorProDamaCatalog.colors.map(color => color.image),
  [maxus886DamaCatalog.id]: maxus886DamaCatalog.colors.map(color => color.image),
  [blezz852DamaCatalog.id]: blezz852DamaCatalog.colors.map(color => color.image),
  [raptorDamaCatalog.id]: raptorDamaCatalog.colors.map(color => color.image),
  46: damaPaths(2, 4),
  47: damaPaths(4, 7),
  48: damaPaths(5, 6),
  49: damaPaths(6, 5),
  50: damaPaths(7, 5),
  51: damaPaths(8, 3),
  52: damaPaths(10, 5),
};
const displayDama = damaIndustrial.map((p) => ({
  ...p,
  im: damaVariantImages[p.id][0],
}));
const damaExtraVariants: P[] = damaIndustrial.flatMap((p) =>
  damaVariantImages[p.id]
    .slice(1)
    .map((im, i) => ({ ...p, id: 4000 + p.id * 20 + i, im })),
);
const displayCat = catOriginal;
const ps: P[] = [
  ...displayBase.filter((p) => p.id !== 38 && ![21, 22, 23, 24, 30].includes(p.id)),
  ...maleExtraVariants,
  ...damaSportExtraVariants,
  ...displayDama,
  ...damaExtraVariants,
  ...displayCat,
];
const cleanModelName = (p: P) =>
  p.n.replace(/\s+(I|II|III|IV|V|VI)$/, "").trim();
const isMaleIntruderCollection = (p: P) =>
  p.g === "Hombre" && /^Zapatillas Intruder (I|II|III|IV|V)$/.test(p.n);
const isMaleInvaderCollection = (p: P) =>
  p.g === "Hombre" && p.c === "Sport" && /^Invader (I|II)$/.test(p.n);
const isMaleTimAjaCollection = (p: P) =>
  p.g === "Hombre" && p.c === "Sport" && /^Tim Aja (I|II|III)$/.test(p.n);
const modelName = (p: P) =>
  p.published ? p.n : isMaleTimAjaCollection(p) ? "TIM AJA" : isMaleInvaderCollection(p) ? "Invader" : isMaleIntruderCollection(p) ? "Intruder" : p.c === "Sport" ? p.n : cleanModelName(p);
const damaCodes: Record<string, string> = {
  "Flex Dama": "405",
  "Cross Dama I": "CROSS D",
  "TIM AJA D": "AJÁ D",
  [timTbrDamaCatalog.model]: timTbrDamaCatalog.code,
  "Strong Dama": "154 D",
  "Chelse Boost Dama": "050D",
  "RBT Dama": "326D",
  "Budu Dama": "770D",
  "Winni Dama": "450D",
  "Chelse Boost CAT Dama": "084D",
  "Wolfi Trekking Dama": "ATUK D",
};
const hombreCodes: Record<string, string> = {
  "GP Anti Clavo": "090",
  RAPTOR: "070",
  "Tacoma": "010",
  "Jaguar": "040",
  "Chelse Boost": "050",
  "Colorado": "156",
  "Raichu 18K Electric": "030",
  "Renur 18K Electric": "040",
  "Robot": "325",
  "EQT": "505",
  "Holton": "055",
  "Expies": "770",
  "Ken": "080",
  "Wuldu": "775",
  "Calu": "450",
  "TNT Sander": "TEMPLARIOS",
  "Tempest": "TEMPEST",
  "Zapatillas Intruder I": "255",
  "Zapatillas Intruder II": "255",
  "Zapatillas Intruder III": "255",
  "Zapatillas Intruder IV": "255",
  "Zapatillas Intruder V": "255",
  Intruder: "255",
  "Oufusen": "430",
  "Invader": "500",
  "Invader I": "500",
  "Invader II": "500",
  "FLEX": "405",
  "CHELSE BOOST": "083",
  "Cross Hombre": "CROSS",
  "Crail Low": "CRAIL",
  "TIM AJA": "AJÁ",
  "Tim Aja I": "AJÁ",
  "Tim Aja II": "AJÁ",
  "Tim Aja III": "AJÁ",
  "Tim TBR": "TBR",
  "BOTIN INTRUDER": "250",
};
const productCode = (p: P) =>
  baseProductId(p.id) === infiDamaCatalog.id ? infiDamaCatalog.code :
  baseProductId(p.id) === infiCatalog.id ? infiCatalog.code :
  baseProductId(p.id) === botin028HombreCatalog.id ? botin028HombreCatalog.code :
  baseProductId(p.id) === botin028DamaCatalog.id ? botin028DamaCatalog.code :
  baseProductId(p.id) === k3Catalog.id ? k3Catalog.code :
  baseProductId(p.id) === keneddyCatalog.id ? keneddyCatalog.code :
  baseProductId(p.id) === botinVersage556Catalog.id ? botinVersage556Catalog.code :
  baseProductId(p.id) === versage525Catalog.id ? versage525Catalog.code :
  p.c === "Originales CAT" && !p.published ? originalCatalogCode(p.d) :
  p.published ? p.published.code : baseProductId(p.id) === maxusCatalog.id ? maxusCatalog.code : baseProductId(p.id) === ecot485Catalog.id ? ecot485Catalog.code : baseProductId(p.id) === tundraCatalog.id ? tundraCatalog.code :
  baseProductId(p.id) === raptorProDamaCatalog.id ? raptorProDamaCatalog.code :
  baseProductId(p.id) === maxus886DamaCatalog.id ? maxus886DamaCatalog.code :
  baseProductId(p.id) === blezz852DamaCatalog.id ? blezz852DamaCatalog.code :
  baseProductId(p.id) === raptorDamaCatalog.id ? raptorDamaCatalog.code :
  baseProductId(p.id) === 30 ? "083" :
  baseProductId(p.id) === 6 ? "084" :
  p.g === "Dama" && p.n.includes("Intruder")
    ? (p.n === "Botín Intruder Dama" ? "250 D" : "255 D")
    : p.g === "Dama"
      ? damaCodes[modelName(p)] || ""
      : hombreCodes[modelName(p)] || "";
const normalizedTerm = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "").toLocaleLowerCase("es-PE");
// The two ROBOT 325 references have different prices and keep their own variants.
const modelKey = (p: P) => p.published ? `published-${p.published.id}` :
  // CAT codes identify individual color references, not separate models.
  p.c === "Originales CAT" ? `${p.c}|${normalizedTerm(modelName(p))}` :
  p.g + "|" + p.c + "|" + modelName(p) + "|" + productCode(p) + (productCode(p) === "325" ? `|${baseProductId(p.id)}` : "");
const variantsByModel = new Map<string, P[]>();
ps.forEach((p) => {
  const key = modelKey(p),
    items = variantsByModel.get(key);
  if (items) items.push(p);
  else variantsByModel.set(key, [p]);
});
const publishedVariants = (product: PublishedProduct): P[] => product.colors.map((color, index) => ({id: product.id + index, n: product.model, b: "RAHY", g: product.gender, c: product.category, p: product.price, op: product.originalPrice > product.price ? product.originalPrice : undefined, r: 0, im: color.image || product.image, d: product.description, published: product}));
const rawVariantsFor = (p: P) => p.published ? publishedVariants(p.published) : (variantsByModel.get(modelKey(p)) || [p]).map(variant => ({...variant, p: p.regularPrice ?? p.p, op: p.regularPrice !== undefined ? p.regularOriginalPrice : p.op}));
const variantsFor = (p: P) => rawVariantsFor(p).map(variant => pricedProduct({...variant, regularPrice:p.regularPrice, regularOriginalPrice:p.regularOriginalPrice, promotion:p.promotion}));
const gpColors = [
  { name: "Arena", hex: "#c89f63" },
  { name: "Negro", hex: "#111111" },
  { name: "Marrón", hex: "#553525" },
  { name: "Plomo", hex: "#55595d" },
  { name: "Gris claro", hex: "#c8c8c5" },
  { name: "Amarillo", hex: "#f2b900" },
  { name: "Habano", hex: "#b7753c" },
];
const sportPalette: Record<string, string[]> = {
  "Zapatillas Intruder I": [
    "#dfdedc",
    "#dfb41c",
    "#292929",
    "#322c26",
    "#1c232f",
    "#282828",
  ],
  "Zapatillas Intruder II": [
    "#343434",
    "#404146",
    "#282728",
    "#f06e53",
    "#ae7b30",
    "#4b4a3f",
  ],
  "Zapatillas Intruder III": [
    "#454443",
    "#d26338",
    "#dddbd7",
    "#ae7b26",
    "#2b303a",
    "#393939",
  ],
  "Zapatillas Intruder IV": ["#704e3d", "#373737", "#30373e", "#e6e6e6"],
  "Zapatillas Intruder V": [
    "#252323",
    "#dcdcdd",
    "#232323",
    "#d2d2d3",
    "#363633",
    "#7f6348",
  ],
  Oufusen: oufusenCatalog.colors.map(color => color.hex),
  "Invader I": [
    "#603c25",
    "#323641",
    "#2b2727",
    "#7d7269",
    "#4c3831",
    "#be8c41",
  ],
  "Invader II": ["#2b2b2b", "#34302a"],
  "FLEX": flexHombreColors.map(color => color.hex),
  "CHELSE BOOST": ["#313030", "#dfb335", "#ae783c", "#734b42", "#294777", "#686044", "#cbb994", "#242424"],
  "Cross Hombre": ["#d9942a", "#333334", "#874c2e", "#67584e", "#796242"],
  "Crait Low": [
    "#c8921a",
    "#845f38",
    "#252625",
    "#2c2e35",
    "#836831",
    "#403836",
  ],
  "Tim Aja I": ["#5e543b", "#7d5230", "#e6a920", "#292a2a", "#3c2e25"],
  "Tim Aja II": ["#65605c", "#695a51", "#2e2f2f", "#9d6635", "#343333"],
  "Tim Aja III": [
    "#3d3d3d",
    "#d1c2b1",
    "#745342",
    "#49442e",
    "#c08a3a",
    "#875737",
  ],
  "Tim TBR": timTbrColors.map(color => color.hex),
  "BOTIN INTRUDER": ["#f4f0df", "#f0c719", "#242424", "#776446", "#17489f", "#292929", "#f3f3f1", "#e5ae21", "#242424", "#f2744d", "#d62828"],
  "Intruder Dama": [
    "#f4b7b0",
    "#f2744d",
    "#2d2d2d",
    "#e8e2dc",
    "#d3a04f",
    "#6a6d70",
  ],
  "Flex Dama": [
    "#d99e3b",
    "#292d3d",
    "#584936",
    "#b9b0ac",
    "#2a2b2d",
    "#88572f",
    "#c38492",
  ],
  "Cross Dama I": ["#cb8d33", "#262626", "#864d31", "#695950", "#715e47"],
  "TIM AJA D": ["#cb8480", "#95847c", "#b69e8a"],
  "Botín Intruder Dama": ["#d76f83", "#86512e", "#f4f2ed", "#e5a417", "#171719", "#171719", "#f4f2ed", "#6f5735", "#f5f3e9"],
};
const sportColorNames: Record<string, string[]> = {
  FLEX: flexHombreColors.map(color => color.name),
  Oufusen: oufusenCatalog.colors.map(color => color.name),
  "Tim Aja I": timAjaIColors.map(({ name }) => name),
  "Tim Aja II": timAjaIIColors.map(({ name }) => name),
  "Tim Aja III": timAjaIIIColors.map(({ name }) => name),
  "CHELSE BOOST": ["Negro y rojo", "Amarillo", "Habano", "Marrón", "Azul marino", "Verde olivo", "Arena", "Negro y blanco"],
  "BOTIN INTRUDER": botinIntruderColors.map(color => color.name),
};
const damaPalette: Record<string, string[]> = {
  "Strong Dama": ["#242424", "#de8c28", "#a95e33", "#25272f"],
  "Chelse Boost Dama": [
    "#3e3e48",
    "#c98646",
    "#7a3b1d",
    "#5c3a2f",
    "#706152",
    "#615143",
    "#a76a39",
  ],
  "RBT Dama": [
    "#c87e88",
    "#665233",
    "#d89d2c",
    "#a88972",
    "#62402e",
    "#35373a",
  ],
  "Budu Dama": ["#3d3d3c", "#e6a01d", "#724e32", "#e8969e", "#ba9c7a"],
  "Winni Dama": ["#343331", "#4a3530", "#ab9172", "#c2882a", "#815131"],
  "Chelse Boost CAT Dama": ["#505356", "#946c51", "#d2af85"],
  "Wolfi Trekking Dama": [
    "#333232",
    "#dc9634",
    "#473c31",
    "#8b5e45",
    "#282728",
  ],
};
const uniformColorModels = new Set([
  "GP Anti Clavo",
  "RAPTOR",
  "Jaguar",
  "Chelse Boost",
  "Colorado",
  "Raichu 18K Electric",
  "Renur 18K Electric",
  "Robot",
  "EQT",
  "Holton",
  "Expies",
  "Ken",
  "Wuldu",
  "Calu",
  "TNT Sander",
  "Tempest",
]);
const chelse084Colors = [
  { name: "Negro", hex: "#242424" },
  { name: "Amarillo", hex: "#e5ae21" },
  { name: "Azul marino", hex: "#17243d" },
  { name: "Marrón claro", hex: "#9a8063" },
  { name: "Beige", hex: "#cbb994" },
  { name: "Habano", hex: "#b7753c" },
  { name: "Marrón", hex: "#704e3d" },
];
const intruder2026Colors = [
  { name: "BLANCO ENTERO", hex: "#f3f3f1" },
  { name: "BLANCO TRANSFORMER", hex: "#f2744d" },
  { name: "BLANCO PLOMO", hex: "#e7e4df" },
  { name: "NEGRO HUESO", hex: "#242424" },
  { name: "Negro y blanco", hex: "#333333" },
  { name: "PLOMO CAMUFLADO", hex: "#6d6b5c" },
  { name: "Arena y amarillo", hex: "#d49b29" },
  { name: "BLANCO NEGRO", hex: "#e7e4df" },
  { name: "NEGRO AMARILLO", hex: "#e5ae21" },
  { name: "NEGRO TRANSFORMERS", hex: "#e5ae21" },
  { name: "VERDE TRANSFORMER", hex: "#665642" },
  { name: "NEGRO ROJO", hex: "#d62828" },
  { name: "BLANCO AMARILLO", hex: "#e5ae21" },
  { name: "HABANO", hex: "#9a6a45" },
  { name: "AZULINO", hex: "#315b86" },
  { name: "AMARILLO", hex: "#e5ae21" },
  { name: "Negro entero", hex: "#242424" },
  intruderBlancoRojo,
];
const robotColors = [
  ...gpColors.slice(0, 6),
  { name: "Azul marino", hex: "#17243d" },
  { name: "Arena claro", hex: "#d4bd96" },
];
const raptorColors = [
  ...gpColors.slice(0, 6),
  { name: "Marrón claro", hex: "#9a6f56" },
  { name: "Beige", hex: "#c6a27c" },
  { name: "Verde olivo", hex: "#797652" },
];
const variantColor = (p: P, i: number) => {
  if (baseProductId(p.id) === botin028HombreCatalog.id || baseProductId(p.id) === botin028DamaCatalog.id) return botin028HombreCatalog.colors[i % botin028HombreCatalog.colors.length];
  if (!p.published && p.n === timTbrDamaCatalog.model) return timTbrDamaCatalog.colors.find(color => color.image === p.im) || timTbrDamaCatalog.colors[0];
  if (p.im === intruderBlancoRojo.image) return intruderBlancoRojo;
  const intruderDamaColor = !p.published && p.n === "Intruder Dama" ? intruderDamaPhotoColor(p.im) : undefined;
  if (intruderDamaColor) return intruderDamaColor;
  const flexDamaColor = !p.published && p.n === "Flex Dama" ? flexDamaPhotoColor(p.im) : undefined;
  if (flexDamaColor) return flexDamaColor;
  const crossDamaColor = !p.published && p.n === "Cross Dama I" ? crossDamaPhotoColor(p.im) : undefined;
  if (crossDamaColor) return crossDamaColor;
  const timAjaDColor = !p.published && p.n === "TIM AJA D" ? timAjaDPhotoColor(p.im) : undefined;
  if (timAjaDColor) return timAjaDColor;
  if (baseProductId(p.id) === k3Catalog.id) return k3Catalog.colors[i % k3Catalog.colors.length];
  if (baseProductId(p.id) === infiDamaCatalog.id) return infiDamaCatalog.colors[i % infiDamaCatalog.colors.length];
  if (baseProductId(p.id) === infiCatalog.id) return infiCatalog.colors[i % infiCatalog.colors.length];
  if (baseProductId(p.id) === keneddyCatalog.id) return keneddyCatalog.colors[i % keneddyCatalog.colors.length];
  if (baseProductId(p.id) === botinVersage556Catalog.id) return botinVersage556Catalog.colors[i % botinVersage556Catalog.colors.length];
  if (baseProductId(p.id) === versage525Catalog.id) return versage525Catalog.colors[i % versage525Catalog.colors.length];
  if (p.c === "Originales CAT" && !p.published) return {name:`Según ficha ${productCode(p)}`,hex:"#777777"};
  if (baseProductId(p.id) === maxusCatalog.id) return maxusCatalog.colors[i % maxusCatalog.colors.length];
  if (baseProductId(p.id) === ecot485Catalog.id) return ecot485Catalog.colors[i % ecot485Catalog.colors.length];
  if (baseProductId(p.id) === 3) return [{ name: "Habano", hex: "#b7753c" }, { name: "Negro", hex: "#242424" }, { name: "Marrón claro", hex: "#9a8063" }, { name: "Amarillo", hex: "#e5ae21" }][i];
  if (baseProductId(p.id) === 5) return chelse050Colors[i];
  if (baseProductId(p.id) === 8) return [...gpColors.slice(0, 6), { name: "Habano", hex: "#b7753c" }][i];
  if (baseProductId(p.id) === 12) return [...gpColors.slice(0, 6), { name: "Beige", hex: "#cbb994" }, { name: "Habano", hex: "#9a6a45" }][i];
  if (baseProductId(p.id) === 13) return [...gpColors.slice(0, 6), { name: "Habano", hex: "#9a6a45" }][i];
  if (p.published) return p.published.colors[p.id - p.published.id] || p.published.colors[0];
  if (baseProductId(p.id) === raptorProDamaCatalog.id) return raptorProDamaCatalog.colors[i % raptorProDamaCatalog.colors.length];
  if (baseProductId(p.id) === maxus886DamaCatalog.id) return maxus886DamaCatalog.colors[i % maxus886DamaCatalog.colors.length];
  if (baseProductId(p.id) === blezz852DamaCatalog.id) return blezz852DamaCatalog.colors[i % blezz852DamaCatalog.colors.length];
  if (baseProductId(p.id) === raptorDamaCatalog.id) return raptorDamaCatalog.colors[i % raptorDamaCatalog.colors.length];
  if (baseProductId(p.id) === 2) return raptorColors[i % raptorColors.length];
  if (baseProductId(p.id) === tundraCatalog.id) return tundraCatalog.colors[i % tundraCatalog.colors.length];
  if (baseProductId(p.id) === 6) return chelse084Colors[i % chelse084Colors.length];
  if (baseProductId(p.id) === 10) return robotColors[i % robotColors.length];
  if (baseProductId(p.id) === 28) return flexHombreColors[i % flexHombreColors.length];
  if (baseProductId(p.id) === 32) return crailLowColors[i % crailLowColors.length];
  if (baseProductId(p.id) === 36) return timTbrColors[i % timTbrColors.length];
  if (baseProductId(p.id) === 30) return chelse083Colors[chelse083Images.indexOf(p.im.split("?")[0])] || chelse083Colors[i % chelse083Colors.length];
  if (baseProductId(p.id) === 176) return botinIntruderColors[i % botinIntruderColors.length];
  if (baseProductId(p.id) === oufusenCatalog.id) return oufusenCatalog.colors[i % oufusenCatalog.colors.length];
  if (baseProductId(p.id) === 20) return intruder2026Colors[i % intruder2026Colors.length];
  const sportColors = sportPalette[p.n];
  if (sportColors) {
    const ownVariants = ps.filter((item) => item.g === p.g && item.c === p.c && item.n === p.n);
    const ownIndex = Math.max(0, ownVariants.findIndex((item) => item.id === p.id));
    const invaderId = baseProductId(p.id);
    if (invaderId === 26 || invaderId === 27) return invaderColors[invaderId][ownIndex];
    return { name: sportColorNames[p.n]?.[ownIndex] || `Color ${ownIndex + 1}`, hex: sportColors[ownIndex % sportColors.length] };
  }
  if (damaPalette[modelName(p)]?.[i]) return { name: `Color ${i + 1}`, hex: damaPalette[modelName(p)][i] };
  if (uniformColorModels.has(modelName(p))) return gpColors[i];
  return { name: `Color ${i + 1}`, hex: co[i % co.length] };
};
const belongsToGender = (p: P, g: string) =>
  g === "Hombre"
    ? p.g === "Hombre" && p.c !== "Originales CAT"
    : g === "Dama"
      ? p.g === "Dama"
      : p.c !== "Originales CAT";
const variedMaleCategories = new Set([
  "Industriales",
  "Soldadores",
  "Dieléctricos",
  "Construcción",
  "Zapatillas industriales",
  "Templarios",
]);
const cardVariantIndex: Record<string, number> = {
  Oufusen: 4,
  "GP Anti Clavo": 1,
  RAPTOR: 2,
  Tacoma: 0,
  Jaguar: 3,
  "Chelse Boost": 1,
  Colorado: 2,
  "Raichu 18K Electric": 3,
  "Renur 18K Electric": 4,
  Robot: 1,
  EQT: 3,
  Holton: 4,
  Expies: 1,
  Ken: 2,
  Wuldu: 3,
  Calu: 4,
  "TNT Sander": 1,
  Tempest: 2,
};
const cardProduct = (p: P) => {
  if (p.g !== "Hombre" || p.c === "Originales CAT") return p;
  const variants = variantsFor(p);
  const index = baseProductId(p.id) === 11 ? 2 : cardVariantIndex[modelName(p)] ?? 0;
  const preferred = baseProductId(p.id) === 6 ? variants[0] || p
    : baseProductId(p.id) === oufusenCatalog.id || variedMaleCategories.has(p.c) ? variants[index % variants.length] || p : p;
  // Keep the card's image and color together when choosing a reviewed side view.
  return catalogHasProfile(preferred.im) ? preferred
    : variants.find(variant => catalogHasProfile(variant.im)) || preferred;
};
const productColor = (p: P) => {
  const variants = rawVariantsFor(p),
    index = Math.max(
      0,
      variants.findIndex((v) => v.id === p.id),
    );
  return variantColor(p, index).hex;
};
const productTone = (p: P) => {
  const variants = rawVariantsFor(p),
    index = Math.max(
      0,
      variants.findIndex((v) => v.id === p.id),
    );
  return variantColor(p, index);
};
const displayedColor = (p: P) => {
  const tone=productTone(p);
  return /^Color \d+$/.test(tone.name) ? `Variante ${tone.name.slice(6)} · confirmar color` : tone.name;
};
const customerGender = (p: P) =>
  p.c === "Originales CAT" ? "CAT Original" : p.g;
const customerColor = (p: P) => {
  const tone = productTone(p);
  return tone.name.startsWith("Color ")
    ? `Tono ${tone.hex.toUpperCase()}`
    : tone.name;
};
function pricedProduct(product: P, size?: number, now = Date.now()): P {
  const regular = product.regularPrice ?? product.p;
  const promotion = activePromotion(product.promotion, regular, now, {color:customerColor(product), size});
  return {...product, p:promotion?.price ?? regular, op:promotion ? regular : product.regularPrice !== undefined ? product.regularOriginalPrice : product.op, promoActive:Boolean(promotion)};
}
function FeaturedProducts({ products, onOpen }: { products: P[]; onOpen: (product: P) => void }) {
  return (
    <section className="featuredProducts" aria-labelledby="featured-title">
      <div className="featuredHeading">
        <div><small>SELECCIÓN RAHY</small><h2 id="featured-title">Destacados RAHY</h2></div>
        <p>Modelos de hombre y dama seleccionados para ti. Renovamos esta vitrina cada 3 días.</p>
      </div>
      <div className="featuredGrid" tabIndex={0} role="region" aria-label="Modelos destacados">
        {products.map((product) => (
          <article className="featuredCard" key={product.id}>
            <button type="button" onClick={() => onOpen(product)} aria-label={`Ver ${modelName(product)}`}>
              <CatalogShoeImage unoptimized={Boolean(product.published)} src={product.im} alt={modelName(product)} sizes="(max-width: 540px) 50vw, (max-width: 900px) 50vw, 25vw" />
              <span className="featuredCategory">{customerGender(product)} · {product.c}</span>
              <h3>{modelName(product).toLocaleLowerCase("es-PE").replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase("es-PE"))}</h3>
              <span className="featuredPrice">{product.p > 0 ? `S/ ${product.p.toFixed(2)}` : "Consultar"}</span>
              <span className="featuredLink">Ver modelo <span aria-hidden="true">→</span></span>
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

// ENTRADA A LA TIENDA: combina el catálogo base con los modelos publicados desde administración.

const sharedModelPages = groupProductPages(manualOrderCatalog);
// Shared links open the model's own page, whose preview shows the shoe instead of the store cover.
function shareUrl(product: P) {
  const id = product.published?.id ?? baseProductId(product.id);
  const page = product.published ?? sharedModelPages.pages.find((item) => item.id === sharedModelPages.canonicalId.get(id));
  return page ? `${SITE_URL}${productPath(page)}` : `${SITE_URL}/?producto=${product.id}`;
}
export default function Home() {
  const {products: published, settings, error: catalogError} = usePublishedCatalog();
  const now = usePromotionTime(settings.map(setting=>setting.promotion));
  const products = useMemo(() => [...ps, ...published.flatMap(publishedVariants)].filter(product => !settings.find(setting => setting.id === baseProductId(product.id))?.deleted).map(product => {
    const setting = settings.find(setting => setting.id === baseProductId(product.id));
    return pricedProduct({...product, regularPrice:setting?.price ?? product.p, regularOriginalPrice:setting?.originalPrice ?? product.op, promotion:setting?.promotion, featured: setting?.featured ?? [versage525Catalog.id, maxusCatalog.id, raptorProDamaCatalog.id, tundraCatalog.id, 2].includes(baseProductId(product.id)), published: product.published ? {...product.published, price: setting?.price ?? product.p, originalPrice: setting?.originalPrice ?? product.published.originalPrice} : undefined}, undefined, now);
  }), [published, settings, now]);
  return <StoreHome products={products} catalogError={catalogError} promotionSection={!catalogError && <PromotionShowcase products={[...manualOrderCatalog,...published]} settings={settings} now={now}/>}/>;
}
// INTERACCIÓN DEL CLIENTE: navegación, filtros, detalle, carrito y compra.
function StoreHome({products: ps, catalogError, promotionSection}: {products: P[]; catalogError: string; promotionSection: ReactNode}) {
  const featuredRotation = useFeaturedRotation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [menuGender, setMenuGender] = useState<"Hombre" | "Dama" | null>(null);
  const menuShoes = useMemo(() => {
    if (!menuGender) return [];
    return Array.from(new Map(ps.filter(product => belongsToGender(product, menuGender) && product.c !== "Originales CAT").map(product => [modelKey(product), product])).values()).slice(0, 10);
  }, [ps, menuGender]);
  const [navigation, setNavigation] = useState<{target: "catalogo" | "productos" | "inicio"} | null>(null);
  useEffect(() => {
    if (!navigation) return;
    return scheduleStoreScroll(navigation.target);
  }, [navigation]);
  const [g, setG] = useState("Todos"),
    [cat, setCat] = useState("Todos"),
    [hasCatalogSelection, setHasCatalogSelection] = useState(false),
    [selectedProduct, setSel] = useState<P | null>(null),
    [storedCart, setCart] = useState<C[]>([]),
    [cartLoaded, setCartLoaded] = useState(false),
    [open, setOpen] = useState(false),
    [check, setCheck] = useState(false),
    [guide, setGuide] = useState(false),
    [size, setSize] = useState(38),
    [color, setColor] = useState(co[0]),
    [search, setSearch] = useState(""),
    [priceRange, setPriceRange] = useState("Todos"),
    [sortOrder, setSortOrder] = useState("Destacados"),
    [sending, setSending] = useState(false),
    [checkoutError, setCheckoutError] = useState(""),
    [orderSuccess, setOrderSuccess] = useState(""),
    [addNotice, setAddNotice] = useState(""),
    [proofPreview, setProofPreview] = useState(""),
    [checkoutAgency, setCheckoutAgency] = useState(""),
    [authMessage, setAuthMessage] = useState("");
  const sel = selectedProduct ? (() => {const current=ps.find(p=>p.id===selectedProduct.id);return current ? pricedProduct(current,size) : null;})() : null;
  const cart = useMemo(()=>storedCart.map(item=>{const current=ps.find(p=>p.id===item.id);return current ? {...item,...pricedProduct(current,item.s)} : item;}),[storedCart,ps]);
  const viewedAnalyticsProduct = useRef<number | null>(null);
  useEffect(() => {
    const product = selectedProduct;
    if (product && viewedAnalyticsProduct.current !== product.id) {
      trackEvent("view_item", { currency: "PEN", value: product.p, items: [analyticsItem(product)] });
    }
    viewedAnalyticsProduct.current = product?.id ?? null;
  }, [selectedProduct]);
  const [customer, setCustomer] = useState<{ name: string; email: string } | null>(null);
  // Signed-in customers only: the owner sees which models they open. Anonymous visits stay in Analytics.
  const recordedCustomerView = useRef<number | null>(null);
  useEffect(() => {
    const product = selectedProduct;
    if (!product) { recordedCustomerView.current = null; return; }
    if (!customer || recordedCustomerView.current === product.id) return;
    recordedCustomerView.current = product.id;
    fetch("/api/customer/views", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({productId: product.id}), keepalive: true}).catch(() => {});
  }, [customer, selectedProduct]);
  const [publicStock, setPublicStock] = useState<PublicStock[]>([]);
  const [visibleCount, setVisibleCount] = useState(24);
  const catalogSentinelRef = useRef<HTMLDivElement>(null);
  const updateStoreUrl = (
    next: { gender?: string | null; category?: string | null; product?: number | null },
    mode: "push" | "replace" = "push",
  ) => {
    const url = new URL(window.location.href);
    const setParam = (key: string, value: string | number | null | undefined) => {
      if (value === null || value === undefined || value === "Todos") url.searchParams.delete(key);
      else url.searchParams.set(key, String(value));
    };
    if ("gender" in next) setParam("genero", next.gender);
    if ("category" in next) setParam("categoria", next.category);
    if ("product" in next) { setParam("producto", next.product); url.searchParams.delete("foto"); }
    url.hash = "";
    window.history[mode === "replace" ? "replaceState" : "pushState"]({}, "", `${url.pathname}${url.search}`);
  };
  const applyStoreUrl = useEffectEvent(() => {
    const params = new URLSearchParams(window.location.search);
    const productId = Number(params.get("producto"));
    const linkedModel = productId ? ps.find((product) => product.id === (productId === 30 ? 2600 : productId)) : null;
    const linkedPhoto = params.get("foto");
    const linkedProduct = linkedModel && (variantsFor(linkedModel).find(variant => variant.im === linkedPhoto) || linkedModel);
    const linkedGender = params.get("genero");
    const linkedCategory = params.get("categoria");
    if (linkedProduct) {
      setG(linkedProduct.c === "Originales CAT" ? "CAT" : linkedProduct.g);
      setCat(linkedProduct.c);
      setHasCatalogSelection(true);
      setSel(linkedProduct);
      setSize(current => selectedProduct?.id === linkedProduct.id ? current : linkedProduct.g === "Dama" ? 35 : 38);
      setColor(productColor(linkedProduct));
      return;
    }
    setSel(null);
    if (linkedCategory) {
      setG(linkedCategory === "Originales CAT" ? "CAT" : linkedGender === "Dama" ? "Dama" : "Hombre");
      setCat(linkedCategory);
      setHasCatalogSelection(true);
    } else if (linkedGender === "Hombre" || linkedGender === "Dama") {
      setG(linkedGender);
      setCat("Todos");
      setHasCatalogSelection(false);
    } else {
      setG("Todos");
      setCat("Todos");
      setHasCatalogSelection(false);
    }
  });
  useEffect(() => {
    // CustomerAccount loads the session and publishes login/logout changes.
    const syncCustomer = (event: Event) => {
      const detail = event instanceof CustomEvent
        ? (event.detail as { customer?: { name: string; email: string } | null } | undefined)
        : undefined;
      const nextCustomer = detail?.customer ?? null;
      setCustomer(nextCustomer);
    };
    window.addEventListener("rahy:customer-changed", syncCustomer);
    fetch("/api/inventory").then((response)=>response.json()).then((result:{inventory?:PublicStock[]})=>setPublicStock(result.inventory||[])).catch(()=>undefined);
    return () => window.removeEventListener("rahy:customer-changed", syncCustomer);
  }, []);
  useEffect(() => {
    const restoreFromAddress = () => applyStoreUrl();
    queueMicrotask(restoreFromAddress);
    window.addEventListener("popstate", restoreFromAddress);
    return () => window.removeEventListener("popstate", restoreFromAddress);
  }, [ps]);
  useEffect(() => {
    let restored: C[] = [];
    try {
      const saved = window.localStorage.getItem("rahy-cart");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) restored = (parsed as C[]).filter(item => item.id !== 30).map(item => item.id === 2606 && item.cn === "Beige" ? {...item, cn:"Arena"} : item);
      }
    } catch {
      window.localStorage.removeItem("rahy-cart");
    }
    queueMicrotask(() => {
      setCart(restored);
      setCartLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (!cartLoaded) return;
    window.localStorage.setItem("rahy-cart", JSON.stringify(cart));
  }, [cart, cartLoaded]);
  const closeProductOnEscape = useEffectEvent(() => closeProduct());
  useEffect(() => {
    const hasDialog = Boolean(sel || guide || check || open);
    if (!hasDialog) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (guide) setGuide(false);
      else if (check) setCheck(false);
      else if (sel) closeProductOnEscape();
      else setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [sel, guide, check, open]);
  const normalizedSearch = search.trim().toLocaleLowerCase("es-PE");
  const normalizedCodeSearch = normalizedTerm(search);
  const isSearching = normalizedSearch.length > 0;
  const searchCode = useMemo(
    () => catalogSearchCode(search, ps.map(productCode)),
    [search, ps],
  );
  const locatedProduct = useMemo(() => {
    if (normalizedSearch.length < 3) return null;
    const uniqueModels = Array.from(
      new Map(ps.map((product) => [modelKey(product), product])).values(),
    );
    return (
      uniqueModels.find(
        (product) =>
          modelName(product).toLocaleLowerCase("es-PE") === normalizedSearch || normalizedTerm(productCode(product)) === normalizedCodeSearch,
      ) ||
      uniqueModels.find((product) =>
        modelName(product)
          .toLocaleLowerCase("es-PE")
          .startsWith(normalizedSearch),
      ) ||
      uniqueModels.find((product) =>
        modelName(product).toLocaleLowerCase("es-PE").includes(normalizedSearch),
      ) ||
      null
    );
  }, [normalizedSearch, normalizedCodeSearch, ps]);
  const categories = Array.from(
    new Set(
      ps
        .filter(
          (product) =>
            product.c !== "Originales CAT" &&
            (g === "Todos" || product.g === g),
        )
        .map((product) => product.c),
    ),
  );
  const filtered = useMemo(
    () =>
      ps.filter((x) => {
        const matchesSearch = (!searchCode || normalizeCatalogSearch(productCode(x)) === searchCode)
          && catalogSearchScore(search, productCode(x), modelName(x), [x.b, x.g, x.c, x.d, customerColor(x)]) >= 0;
        const matchesSelection =
          cat === "Originales CAT"
            ? x.c === "Originales CAT"
            : belongsToGender(x, g) && (cat === "Todos" || x.c === cat);
        return matchesSearch && (isSearching || matchesSelection);
      }),
    [g, cat, search, searchCode, isSearching, ps],
  );
  const catalogList = useMemo(
    () =>
      Array.from(
        new Map(filtered.map((x) => [modelKey(x), isSearching ? x : cardProduct(x)])).values(),
      ),
    [filtered, isSearching],
  );
  const list = useMemo(() => {
    const priced = catalogList.filter((product) => {
      if (priceRange === "Menos de S/ 180") return product.p > 0 && product.p < 180;
      if (priceRange === "S/ 180 a S/ 250") return product.p >= 180 && product.p <= 250;
      if (priceRange === "Más de S/ 250") return product.p > 250;
      return true;
    });
    if (sortOrder === "Menor precio") {
      return [...priced].sort((a, b) => (a.p || Infinity) - (b.p || Infinity));
    }
    if (sortOrder === "Mayor precio") {
      return [...priced].sort((a, b) => b.p - a.p);
    }
    return isSearching ? [...priced].sort((a, b) =>
      catalogSearchScore(search, productCode(b), modelName(b), [b.b, b.g, b.c, b.d, customerColor(b)]) -
      catalogSearchScore(search, productCode(a), modelName(a), [a.b, a.g, a.c, a.d, customerColor(a)])) : priced;
  }, [catalogList, priceRange, sortOrder, isSearching, search]);
  const visibleList = useMemo(
    () => list.slice(0, visibleCount),
    [list, visibleCount],
  );
  useEffect(() => {
    if (!locatedProduct) return;
    const timer = window.setTimeout(() => {
      setG(
        locatedProduct.c === "Originales CAT" ? "CAT" : locatedProduct.g,
      );
      setCat(locatedProduct.c);
      setHasCatalogSelection(true);
      setVisibleCount(24);
      window.requestAnimationFrame(() => {
        document
          .querySelector("#catalogo")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
        document
          .querySelector<HTMLElement>(
            `[data-category="${locatedProduct.c.replaceAll('"', '\\"')}"]`,
          )
          ?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [locatedProduct]);
  useEffect(() => {
    const sentinel = catalogSentinelRef.current;
    if (!sentinel || visibleCount >= list.length) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setVisibleCount((current) => Math.min(current + 16, list.length));
      },
      { rootMargin: "500px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleCount, list.length]);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.documentElement.classList.add("motion-ready");
    const elements = document.querySelectorAll<HTMLElement>(
      ".revealOnScroll:not(.isVisible)",
    );
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("isVisible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.01, rootMargin: "0px 0px -24px" },
    );
    elements.forEach((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        element.classList.add("isVisible");
      } else {
        observer.observe(element);
      }
    });
    const safetyTimer = window.setTimeout(() => {
      document
        .querySelectorAll<HTMLElement>(".revealOnScroll:not(.isVisible)")
        .forEach((element) => {
          const rect = element.getBoundingClientRect();
          if (rect.top < window.innerHeight * 1.25)
            element.classList.add("isVisible");
        });
    }, 1200);
    return () => {
      observer.disconnect();
      window.clearTimeout(safetyTimer);
    };
  }, [g, cat, isSearching, list.length]);
  const variants = sel ? variantsFor(sel) : [];
  const featuredProducts = useMemo(() => {
    const models = [...new Map(ps
      .filter((product) => product.c !== "Originales CAT" && product.p > 0)
      .map((product) => [modelKey(product), cardProduct(product)]))
      .entries()]
      .map(([key, product]) => ({...product, key, gender: product.g}));
    return rotatingFeaturedSelection(models, featuredRotation);
  }, [ps, featuredRotation]);
  const total = cart.reduce((a, x) => a + x.p * x.q, 0),
    count = cart.reduce((a, x) => a + x.q, 0);
  const inventoryFor = (product: P, selectedSize: number) => publicStock.find((item)=>item.product_id===baseProductId(product.id)&&item.color===customerColor(product)&&item.size===selectedSize);
  // CARRITO: agrega la variante y talla seleccionadas.
  function add(p: P) {
    if (p.p <= 0) return;
    const inventory = inventoryFor(p,size);
    if (inventory && inventory.stock <= 0) { setAddNotice("Esta talla y color están agotados"); window.setTimeout(()=>setAddNotice(""),3200); return; }
    trackEvent("add_to_cart", { currency: "PEN", value: p.p, items: [analyticsItem(p, size, customerColor(p))] });
    setCart((a) => {
      const i = a.findIndex(
        (x) => x.id === p.id && x.s === size && x.co === color,
      );
      return i < 0
        ? [...a, { ...p, q: 1, s: size, co: color, cn: customerColor(p) }]
        : a.map((x, j) => (j === i ? { ...x, q: x.q + 1 } : x));
    });
    setSel(null);
    updateStoreUrl({ product: null }, "replace");
    setAddNotice(`${modelName(p)} fue añadido a tu bolsa`);
    window.setTimeout(() => setAddNotice(""), 3200);
  }
  // DETALLE DEL CALZADO: abre el modelo elegido y sincroniza la navegación.
  function showProduct(p: P) {
    setSel(p);
    setSize(p.g === "Dama" ? 35 : 38);
    setColor(productColor(p));
    updateStoreUrl({
      gender: p.c === "Originales CAT" ? null : p.g,
      category: p.c,
      product: p.id,
    });
  }
  function closeProduct() {
    setSel(null);
    updateStoreUrl({ product: null });
  }
  function chooseCollection(gender: string, category: string) {
    setMenuGender(null);
    setMobileMenuOpen(false);
    setSearch("");
    setPriceRange("Todos");
    setVisibleCount(24);
    setG(gender);
    setCat(category);
    setHasCatalogSelection(true);
    updateStoreUrl({
      gender: gender === "CAT" ? null : gender,
      category,
      product: null,
    });
    setNavigation({target: "productos"});
  }
  function showGenderCategories(gender: "Hombre" | "Dama") {
    setMobileMenuOpen(false);
    setSearch("");
    setPriceRange("Todos");
    setVisibleCount(24);
    setG(gender);
    setCat("Todos");
    setHasCatalogSelection(false);
    updateStoreUrl({ gender, category: null, product: null });
    setNavigation({target: "catalogo"});
  }
  function goHome() {
    setMenuGender(null);
    setMobileMenuOpen(false);
    setVisibleCount(24);
    setG("Todos");
    setCat("Todos");
    setHasCatalogSelection(false);
    setSearch("");
    setSel(null);
    updateStoreUrl({ gender: null, category: null, product: null });
    setNavigation({target: "inicio"});
  }
  function openCategory(category: string) {
    if (category === "Originales CAT") {
      chooseCollection("CAT", category);
      return;
    }
    if (g === "Hombre" || g === "Dama") {
      chooseCollection(g, category);
    }
  }
  return (
    <main id="inicio">
      <GoogleAnalytics/>
      {catalogError && <p role="alert">{catalogError}</p>}
      <div className="promo">APARTA TU CALZADO CON S/ 50 · CAMBIOS FÁCILES</div>
      <header className={mobileMenuOpen ? "mobileMenuOpen" : ""} onPointerLeave={(event) => { if (event.pointerType === "mouse" && window.matchMedia("(hover: hover) and (pointer: fine)").matches) setMenuGender(null); }} onKeyDown={(event) => { if (event.key === "Escape") { setMenuGender(null); setMobileMenuOpen(false); } }} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setMenuGender(null); }}>
        <button className="mobileMenuToggle" type="button" aria-label={mobileMenuOpen ? "Cerrar menú" : "Abrir menú"} aria-expanded={mobileMenuOpen} aria-controls="storefront-navigation" onClick={() => { setMobileMenuOpen(current => !current); setMenuGender(null); }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={mobileMenuOpen ? "M6 6l12 12M6 18 18 6" : "M4 6h16M4 12h16M4 18h10"}/></svg>
        </button>
        <a
          className="logo storefrontLogo"
          href="#inicio"
          aria-label="Ir al inicio"
          onClick={(event) => { event.preventDefault(); goHome(); }}
        >
          <img src="/rahy-navbar-logo.webp" alt="RAHY" width={180} height={60}/>
        </a>
        <nav id="storefront-navigation" aria-label="Navegación principal" onClick={(event) => { const action = (event.target as HTMLElement).closest("a, button"); if (action && !action.hasAttribute("aria-expanded")) { setMobileMenuOpen(false); setMenuGender(null); } }}>
          <div className="mobileMenuHeading" aria-hidden="true"><span>EXPLORAR RAHY</span><b>Elige una colección</b></div>
          <a
            className={`homeNav ${g === "Todos" ? "active" : ""}`}
            aria-current={g === "Todos" ? "page" : undefined}
            href="#inicio"
            onClick={(event) => { event.preventDefault(); goHome(); }}
          >
            INICIO
          </a>
          {["Dama", "Hombre"].map((x) => (
            <button
              key={x}
              className={`genderNav ${(menuGender ?? (g === "Dama" || g === "Hombre" ? g : null)) === x ? "active" : ""}`}
              aria-current={g === x && cat !== "Originales CAT" ? "page" : undefined}
              aria-expanded={menuGender === x}
              aria-controls="category-mega-menu"
              onPointerEnter={(event) => { if (event.pointerType === "mouse" && window.matchMedia("(hover: hover) and (pointer: fine)").matches) setMenuGender(x as "Hombre" | "Dama"); }}
              onClick={() => { if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) setMenuGender(x as "Hombre" | "Dama"); else showGenderCategories(x as "Hombre" | "Dama"); }}
            >
              {x === "Dama" ? "MUJER" : x.toUpperCase()}
            </button>
          ))}
          <button
            className={cat === "Originales CAT" ? "active" : ""}
            aria-current={cat === "Originales CAT" ? "page" : undefined}
            onClick={() => chooseCollection("CAT", "Originales CAT")}
          >
            CAT ORIGINALES
          </button>
          <a className="trackingNav" href="/seguimiento-pedido"><span aria-hidden="true">⌖</span><b>SEGUIR PEDIDO</b><i aria-hidden="true">→</i></a>
          <div className="navSearchActions">
            <TextSearchButton query={search} onSearch={(query) => {
              setMobileMenuOpen(false);
              setSearch(query);
              setVisibleCount(24);
              setPriceRange("Todos");
              setHasCatalogSelection(true);
              if (!query) { setG("Todos"); setCat("Todos"); }
              setNavigation({target: "productos"});
            }}/>
          </div>
        </nav>
        <div className="tools">
          <CustomerAccount />
          <button className="storefrontBag" aria-label={`Abrir bolsa, ${count} ${count === 1 ? "producto" : "productos"}`} onClick={() => setOpen(true)}>
            <svg className="storefrontBagIcon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 7h14l1 14H4L5 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/></svg>
            <span className="storefrontBagLabel">BOLSA</span> <b className="cartCount" key={count}>{count}</b>
          </button>
        </div>
        {menuGender && <div className="categoryMegaMenu" id="category-mega-menu" key={menuGender}>
          <div className="megaMenuColumns" onClick={(event) => { if ((event.target as HTMLElement).closest(".megaMenuColumn a, .megaMenuColumn button, .megaMenuFeature")) setMobileMenuOpen(false); }}>
            <div className="megaMenuColumn"><h2>Descubre {menuGender === "Dama" ? "Mujer" : "Hombre"}</h2><button type="button" onClick={() => { chooseCollection(menuGender, "Todos"); }}>Todo el calzado</button><button type="button" onClick={() => { showGenderCategories(menuGender); setMenuGender(null); }}>Todas las categorías</button><Link href="/compra-rapida">Compra rápida · sin cuenta</Link><a href="/seguimiento-pedido">Seguir mi pedido</a><a href="#ayuda" onClick={() => setMenuGender(null)}>Ayuda para comprar</a></div>
            <div className="megaMenuColumn"><h2>Categorías</h2>{Array.from(new Set(ps.filter(product => belongsToGender(product, menuGender) && product.c !== "Originales CAT").map(product => product.c))).map(category => <button type="button" key={category} onClick={() => chooseCollection(menuGender, category)}>{category}</button>)}</div>
            <div className="megaMenuColumn"><h2>Modelos destacados</h2>{menuShoes.map(product => <button type="button" key={modelKey(product)} onClick={() => { setMenuGender(null); showProduct(product); }}>{modelName(product)}</button>)}</div>
            <MenuShoeCarousel key={menuGender} shoes={menuShoes.map(product => ({id: String(product.id), name: modelName(product), image: catalogDisplayImage(product.im), category: product.c}))} onSelect={id => { const product = menuShoes.find(product => String(product.id) === id); if (product) { setMenuGender(null); showProduct(product); } }}/>

          </div>
          <div className="megaMenuBottom"><button type="button" onClick={() => chooseCollection(menuGender, "Todos")}>Todo el calzado de {menuGender === "Dama" ? "mujer" : "hombre"} →</button><button type="button" onClick={() => setMenuGender(null)}>Cerrar menú ✕</button></div>
        </div>}
      </header>
      {mobileMenuOpen && (
        <button type="button" className="mobileNavigationBackdrop" aria-label="Cerrar menú principal" onClick={() => { setMobileMenuOpen(false); setMenuGender(null); }}/>
      )}
      {menuGender && (
        <button type="button" className="megaMenuBackdrop" aria-label="Cerrar menú de categorías" onClick={() => setMenuGender(null)}/>
      )}
      <section className="campaignCover" aria-labelledby="cover-title">
        <div className="campaignHeading">
          <small>CIUDAD · TRABAJO · AVENTURA</small>
          <h1 id="cover-title">Calzado<span>sin límites.</span></h1>
          <p>Calzado industrial, sport y trekking. Envíos a todo el Perú.</p>
        </div>
        <div className="campaignAction">
          <button type="button" onClick={() => {setMobileMenuOpen(false); setNavigation({target: "catalogo"});}}>VER MODELOS <span aria-hidden="true">→</span></button>
        </div>
        <div className="campaignVisual">
          <Image className="campaignPoster" src="/portada-rahy-rocas.png" alt="Calzado sport, industrial y trekking sobre rocas: zapatilla negra y amarilla, bota marrón y botín gris." width={1536} height={1024} sizes="(max-width: 700px) 100vw, 60vw" loading="eager" fetchPriority="high" />
        </div>
      </section>
      <section className="collectionShortcuts" aria-label="Explora por tipo de calzado">
        {[
          {title:"Industrial", subtitle:"Para tu jornada de trabajo", gender:"Hombre", category:"Industriales", image:"/catalog/raptor/beige.webp"},
          {title:"Sport", subtitle:"Para moverte todos los días", gender:"Todos", category:"Sport", image:"/catalog/versage-525/amarillo.webp"},
          {title:"Industrial dama", subtitle:"RAPTOR CARUBI · Protección y estilo", gender:"Dama", category:"Industrial dama", image:"/catalog/raptor-pro-dama/lila.webp"},
        ].map((collection)=><button type="button" key={collection.title} onClick={()=>chooseCollection(collection.gender,collection.category)}><CatalogShoeImage src={catalogDisplayImage(collection.image)} alt={`Calzado ${collection.title}`} sizes="(max-width: 700px) 34vw, 25vw"/><span><b>{collection.title}</b><small>{collection.subtitle}</small><strong>VER MODELOS →</strong></span></button>)}
      </section>
      <FeaturedProducts products={featuredProducts} onOpen={showProduct} />
      {promotionSection}
      <section className="trustStrip" aria-label="Beneficios de comprar en RAHY Perú">
        {[
          ["01", "ENVÍOS NACIONALES", "Coordinamos entregas a todo el Perú."],
          ["02", "CAMBIOS DE TALLA", "Te ayudamos a encontrar el ajuste correcto."],
          ["03", "SEPARA CON S/ 50", "Paga el saldo cuando llegue a destino."],
          ["04", "ATENCIÓN DIRECTA", "Acompañamiento por WhatsApp durante tu compra."],
        ].map(([number, title, description]) => (
          <div key={number}>
            <span>{number}</span>
            <p><b>{title}</b><small>{description}</small></p>
          </div>
        ))}
      </section>
      <section className="catalog" id="catalogo">
        <div className="catalogIntro revealOnScroll">
          <div className="catalogTitle">
            <p>
              <span>RAHY</span>
              <i /> COLECCIÓN DE CALZADO
            </p>
            <h2>
              {isSearching
                ? `RESULTADOS PARA “${search.trim()}”`
                : g === "Hombre" || g === "Dama"
                  ? `CATEGORÍAS PARA ${g.toUpperCase()}`
                  : "ELIGE HOMBRE O DAMA"}
            </h2>
            <div className="catalogMeta">
              <span>{list.length} modelos disponibles</span>
              <i />
              <span>Calidad seleccionada</span>
              <i />
              <span>Envíos a todo el Perú</span>
            </div>
            {isSearching && locatedProduct && (
              <div className="searchLocation" role="status">
                <small>UBICACIÓN DEL MODELO</small>
                <strong>{modelName(locatedProduct).toLocaleUpperCase("es-PE")}</strong>
                <span>
                  {locatedProduct.c === "Originales CAT"
                    ? "CAT Original"
                    : `${locatedProduct.g} → ${locatedProduct.c}`}
                </span>
              </div>
            )}
          </div>
          <div className="catalogSeal">
            <strong>{g === "Todos" ? 2 : categories.length}</strong>
            <span>{g === "Todos" ? "LÍNEAS" : "CATEGORÍAS"}</span>
            <small>PARA EXPLORAR</small>
          </div>
        </div>
        <div className="categoryArea revealOnScroll">
          <div className="categoryLabel">
            <span>CATEGORÍAS</span>
            <p>
              {g === "Hombre" || g === "Dama"
                ? `Elige una categoría de ${g.toLowerCase()}`
                : "Primero elige Hombre o Dama"}
            </p>
          </div>
          <div className="chips">
            {categories.map((x) => (
              <button
                key={x}
                data-category={x}
                className={hasCatalogSelection && cat === x ? "on" : ""}
                onClick={() => openCategory(x)}
              >
                <span className="chipIcon">
                  {x === "Originales CAT"
                    ? "CAT"
                    : x.toLowerCase().includes("sport")
                      ? "↗"
                      : x.toLowerCase().includes("industrial")
                        ? "◆"
                        : x.toLowerCase().includes("trekking")
                          ? "▲"
                          : "●"}
                </span>
                <span className="chipText">
                  <b>{x}</b>
                  <small>
                    {x === "Originales CAT"
                      ? "Colección original aparte"
                      : x.toLowerCase().includes("sport")
                        ? "Comodidad urbana"
                        : x.toLowerCase().includes("industrial")
                          ? "Protección y resistencia"
                          : x.toLowerCase().includes("trekking")
                            ? "Aventura y agarre"
                            : "Modelos seleccionados"}
                  </small>
                </span>
                <i>→</i>
              </button>
            ))}
          </div>
        </div>
        {(hasCatalogSelection || isSearching) && (
          <section className="productResults" id="productos" key={`${g}-${cat}-${search}`}>
            <div className="resultsHead">
              <div>
                <small>
                  {isSearching
                    ? "BÚSQUEDA GLOBAL · DAMA · HOMBRE · CAT"
                    : cat === "Originales CAT"
                      ? "COLECCIÓN APARTE"
                      : `${cat} · ${g}`}
                </small>
                <h2>
                  {isSearching
                    ? `RESULTADOS PARA “${search.trim()}”`
                    : cat === "Originales CAT"
                      ? "CAT ORIGINAL"
                      : `CALZADO PARA ${g.toUpperCase()}`}
                </h2>
                <p>{list.length} modelos disponibles</p>
              </div>
              <div className="catalogFilters">
                <label>
                  PRECIO
                  <select id="catalog-price-filter" name="catalogPriceFilter" value={priceRange} onChange={(event) => { setPriceRange(event.target.value); setVisibleCount(24); }}>
                    {["Todos", "Menos de S/ 180", "S/ 180 a S/ 250", "Más de S/ 250"].map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </label>
                <label>
                  ORDENAR
                  <select id="catalog-sort-order" name="catalogSortOrder" value={sortOrder} onChange={(event) => { setSortOrder(event.target.value); setVisibleCount(24); }}>
                    {["Destacados", "Menor precio", "Mayor precio"].map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            <div
              className={
                isSearching
                  ? "grid globalSearchGrid"
                  : g === "Hombre" || g === "Dama"
                    ? "grid maleCatalog"
                    : "grid"
              }
            >
          {visibleList.map((p) =>
            (p.g === "Hombre" || p.g === "Dama") && p.c !== "Originales CAT" ? (
              <article
                className="maleProductCard"
                key={modelKey(p)}
              >
                <div className="maleCardHead">
                  <span>COLOR: {displayedColor(p).toUpperCase()}</span>
                  <small>{p.c}</small>
                </div>
                <h3>{modelName(p).toLocaleUpperCase("es-PE")}</h3>
                {productCode(p) && <span className="productCode">CÓDIGO {productCode(p)}</span>}
                {p.promoActive && Boolean(p.promotion?.sizes.length) && <p style={{fontSize:11,margin:'8px 0'}}>Promoción en tallas: {p.promotion!.sizes.join(', ')}</p>}
                <button
                  className="maleCardBody"
                  onClick={() => showProduct(p)}
                >
                  <div className="maleShoe">
                    <CatalogShoeImage unoptimized={Boolean(p.published)}
                      src={p.im}
                      alt={p.n}
                    />
                    <div className="pricePair">
                      {p.p > 0 ? (
                        <>
                          <strong className="salePrice">
                            S/ {p.p.toFixed(2)}
                          </strong>
                          {p.op && (
                            <span className="regularPrice">
                              S/ {p.op.toFixed(2)}
                            </span>
                          )}
                        </>
                      ) : (
                        <strong className="consultPrice">
                          PRECIO A CONSULTAR
                        </strong>
                      )}
                    </div>
                  </div>
                  <div className="maleFeatures">
                    <b>CARACTERÍSTICAS</b>
                    <p>{p.d}</p>
                    <small>
                      {variantsFor(p).length}{" "}
                      {variantsFor(p).length === 1
                        ? "COLOR DISPONIBLE"
                        : "COLORES DISPONIBLES"}
                    </small>
                  </div>
                  <i>VER DETALLE +</i>
                </button>
              </article>
            ) : (
              <article
                key={modelKey(p)}
              >
                <button
                  className="photo"
                  onClick={() => showProduct(p)}
                >
                  <Image unoptimized={Boolean(p.published)} src={p.im} width={760} height={760} sizes="(max-width: 700px) 92vw, (max-width: 1100px) 48vw, 25vw" loading="lazy" alt={p.n} />
                  <span>VER DETALLE +</span>
                </button>
                <div className="info">
                  <small>
                    {p.b} · {p.g}
                  </small>
                  <h3>{modelName(p).toLocaleUpperCase("es-PE")}</h3>
                  <p>
                    <span>NUEVO</span>
                    <b>{p.p > 0 ? "S/ " + p.p : "PRECIO A CONSULTAR"}</b>
                  </p>
                  <div className="variantNote">
                    {variantsFor(p).length}{" "}
                    {variantsFor(p).length === 1 ? "color" : "colores"}
                  </div>
                </div>
              </article>
            ),
          )}
            </div>
            {visibleCount < list.length && (
              <div
                ref={catalogSentinelRef}
                className="catalogLoadSentinel"
                role="status"
                aria-label={`Mostrando ${visibleList.length} de ${list.length} productos`}
              >
                <span>Cargando más modelos…</span>
              </div>
            )}
          </section>
        )}
      </section>
      <section className="workFinder revealOnScroll" id="elige-tu-calzado">
        <div className="workFinderIntro">
          <small>TE AYUDAMOS A ELEGIR</small>
          <h2>Encuentra el calzado para tu trabajo</h2>
          <p>Elige una colección según el uso. Revisa la ficha del modelo y confirma con nuestro equipo cualquier requisito técnico específico antes de comprar.</p>
        </div>
        <div className="workFinderGrid">
          {[
            ["⚡", "Electricidad", "Protección para labores eléctricas", "Dieléctricos"],
            ["◆", "Construcción", "Resistencia para jornadas de obra", "Construcción"],
            ["✦", "Soldadura", "Cobertura para trabajos de soldadura", "Soldadores"],
            ["▲", "Uso industrial", "Modelos versátiles para trabajo exigente", "Industriales"],
          ].map(([icon, title, description, category]) => (
            <button key={title} type="button" onClick={() => chooseCollection("Hombre", category)}>
              <i>{icon}</i>
              <span><b>{title}</b><small>{description}</small></span>
              <strong>VER MODELOS →</strong>
            </button>
          ))}
        </div>
      </section>
      <section className="businessQuote revealOnScroll" id="cotizacion-empresas">
        <div>
          <small>VENTAS CORPORATIVAS</small>
          <h2>¿NECESITAS CALZADO PARA TU EQUIPO?</h2>
          <p>Solicita atención para compras por volumen. Indícanos empresa, cantidad aproximada, tallas y tipo de trabajo para orientarte mejor.</p>
        </div>
        <a href={`https://wa.me/51912512980?text=${encodeURIComponent("Hola RAHY Perú, deseo solicitar una cotización empresarial. Empresa: ____. RUC: ____. Cantidad aproximada: ____. Tipo de trabajo: ____. Tallas: ____.")}`} target="_blank" rel="noreferrer">
          SOLICITAR COTIZACIÓN <b>→</b>
        </a>
      </section>
      <section className="helpCenter revealOnScroll" id="ayuda">
        <div className="helpHeading">
          <small>COMPRA CON CONFIANZA</small>
          <h2>PREGUNTAS FRECUENTES</h2>
          <p>Lo esencial antes de confirmar tu pedido.</p>
        </div>
        <div className="faqList">
          {[
            ["¿Cómo elijo mi talla?", "Abre cualquier modelo y consulta la guía de tallas. Mide el pie desde el talón hasta el dedo más largo. La disponibilidad depende de cada modelo."],
            ["¿Realizan envíos a todo el Perú?", SHIPPING_POLICY],
            ["¿Cuánto demora la entrega?", "El tiempo de entrega es de 3 días desde que te compartimos la boleta de envío."],
            ["¿Cómo se confirma mi compra?", "Separa tu pedido con S/ 50 mediante Yape y adjunta el comprobante. Validaremos el pago por WhatsApp antes del envío. El saldo se paga cuando el pedido llegue a destino. Si el total es menor a S/ 50, abona únicamente ese total."],
            ["¿Puedo solicitar un cambio de talla?", "Contáctanos apenas recibas el producto. Revisaremos el estado del calzado y coordinaremos el cambio según disponibilidad; los costos de traslado se informan antes de proceder."],
            ["¿Emiten comprobante de pago?", "Sí. Indica durante la coordinación si necesitas boleta o factura y proporciona los datos correspondientes."],
          ].map(([question, answer]) => (
            <details key={question}>
              <summary>{question}<span>+</span></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
        <div className="storePolicies" id="politicas">
          <article id="como-comprar"><b>Cómo comprar</b><p>Elige modelo, color y talla, añádelo a tu bolsa y completa tus datos y agencia de envío. Separa con S/ 50 por Yape y adjunta el comprobante. Coordinaremos el costo de envío por WhatsApp. La entrega demora 3 días desde que te compartimos la boleta de envío; paga el saldo al llegar a destino.</p></article>
          <article id="metodos-de-pago"><b>Métodos de pago</b><p>Separa con S/ 50 mediante Yape (o el total si es menor). Validamos tu comprobante antes del despacho. El saldo se paga cuando el pedido llegue a destino; coordinamos contigo el medio de pago.</p></article>
          <article id="cambios"><b>Política de cambios</b><p>{EXCHANGE_POLICY}</p></article>
          <article id="envios"><b>Política de envíos</b><p>{SHIPPING_POLICY}</p></article>
        </div>
      </section>
      <a
        className="whatsappFloat"
        href="https://wa.me/51912512980?text=Hola%20RAHY%20Per%C3%BA%2C%20quiero%20informaci%C3%B3n%20sobre%20sus%20calzados."
        target="_blank"
        rel="noreferrer"
        aria-label="Consultar por WhatsApp"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20.52 3.48A11.9 11.9 0 0 0 12.05 0C5.47 0 .11 5.35.1 11.94c0 2.1.55 4.16 1.59 5.98L0 24l6.24-1.64a11.95 11.95 0 0 0 5.8 1.48h.01c6.58 0 11.94-5.35 11.95-11.94a11.87 11.87 0 0 0-3.48-8.42ZM12.05 21.82a9.92 9.92 0 0 1-5.06-1.39l-.36-.21-3.7.97.99-3.61-.24-.37a9.88 9.88 0 0 1-1.52-5.27c0-5.47 4.45-9.92 9.93-9.92a9.85 9.85 0 0 1 7.02 2.91 9.85 9.85 0 0 1 2.9 7.02c0 5.47-4.45 9.92-9.96 9.87Zm5.45-7.42c-.3-.15-1.77-.87-2.04-.97-.28-.1-.48-.15-.68.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.2 5.08 4.49.71.31 1.27.5 1.71.63.72.23 1.37.2 1.89.12.58-.09 1.77-.72 2.02-1.42.25-.69.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35Z"/></svg>
      </a>
      {addNotice && (
        <div className="addToast" role="status" aria-live="polite">
          <span>✓</span>
          <p>
            <b>Producto agregado</b>
            {addNotice}
          </p>
          <button type="button" onClick={() => setOpen(true)}>
            VER BOLSA
          </button>
        </div>
      )}
      <footer className="revealOnScroll">
        <a
          className="logo"
          href="#inicio"
          aria-label="Ir al inicio"
          onClick={(event) => { event.preventDefault(); goHome(); }}
        >
          RAHY<small>PERÚ</small>
        </a>
        <div>
          <h4>PRODUCTOS</h4>
          <button type="button" onClick={() => showGenderCategories("Dama")}>Mujer</button>
          <button type="button" onClick={() => showGenderCategories("Hombre")}>Caballero</button>
          <button type="button" onClick={() => chooseCollection("Hombre", "Industriales")}>Industriales</button>
          <button type="button" onClick={() => chooseCollection("CAT", "Originales CAT")}>CAT originales</button>
        </div>
        <div>
          <h4>AYUDA</h4>
          <a href="#como-comprar">Cómo comprar</a>
          <a href="#metodos-de-pago">Métodos de pago</a>
          <a href="#cambios">Política de cambios</a>
          <a href="#envios">Política de envíos</a>
          <a href="#ayuda">Preguntas frecuentes</a>
        </div>
        <div>
          <h4>SÍGUENOS</h4>
          <Link href="/descubre">Descubre RAHY ↗</Link>
          <a href="https://www.tiktok.com/search?q=rahy%20peru">
            Buscar RAHY en TikTok ↗
          </a>
          <a href="https://wa.me/51912512980">WhatsApp: 912 512 980 ↗</a>
          <a href={`mailto:${SALES_MAILBOX_DISPLAY}`} style={{overflowWrap: "anywhere"}}>{SALES_MAILBOX_DISPLAY}</a>
        </div>
        <a className="complaintsLink" href="/libro-de-reclamaciones"><span aria-hidden="true">▤</span> Libro de Reclamaciones</a>
        <div className="footerLegal" aria-label="Información legal de RAHY Perú">
          <Link href="/informacion/terminos">Términos y condiciones</Link>
          <Link href="/informacion/promociones">Condiciones de promociones</Link>
          <Link href="/informacion/privacidad">Política de privacidad</Link>
          <Link href="/informacion/cookies">Cookies y almacenamiento</Link>
          <Link href="/informacion/uso">Uso del sitio</Link>
        </div>
        <small>© {new Date().getFullYear()} RAHY Perú · Calzado industrial y sport · Perú</small>
      </footer>
      {sel && (
        <div className="modal productModal" role="dialog" aria-modal="true" aria-labelledby="product-title" onClick={closeProduct}>
          <div className="detail" onClick={(e) => e.stopPropagation()}>
            <button
              className="close detailClose"
              aria-label="Cerrar detalle"
              onClick={closeProduct}
            >
              ×
            </button>
            <ProductGallery key={sel.im} source={sel.im} name={modelName(sel)} gender={customerGender(sel)} unoptimized={Boolean(sel.published)}/>
            <div className="data">
              <div className="detailBreadcrumb">
                <span>{sel.b}</span>
                <i>•</i>
                <span>{sel.c}</span>
              </div>
              <h2 id="product-title">{modelName(sel).toLocaleUpperCase("es-PE")}</h2>
              <p className="detailSubtitle">Colección oficial Rahy 2027</p>
              <div className="detailPrices">
                {sel.p > 0 ? (
                  <>
                    <div>
                      <small>{sel.promoActive ? 'PROMOCIÓN 24 HORAS' : 'PRECIO DE VENTA'}</small>
                      <strong className="salePrice">
                        S/ {sel.p.toFixed(2)}
                      </strong>
                    </div>
                    {sel.op && (
                      <div className="oldPriceBlock">
                        <small>PRECIO REGULAR</small>
                        <span className="regularPrice">
                          S/ {sel.op.toFixed(2)}
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <strong>PRECIO A CONSULTAR</strong>
                )}
                {(() => { const inventory=inventoryFor(sel,size); return <span className={`stockBadge ${inventory?.stock===0?"soldOut":inventory&&inventory.stock<=2?"lowStock":""}`}>{inventory?.stock===0?"AGOTADO":inventory&&inventory.stock<=2?`ÚLTIMAS ${inventory.stock} UNIDADES`:"● DISPONIBLE"}</span>; })()}
              </div>
              {sel.promoActive && sel.promotion && <div style={{margin:'16px 0'}}><PromotionCountdown endsAt={sel.promotion.endsAt}/><p style={{fontSize:11,lineHeight:1.6,marginTop:10}}>{promotionScope(sel.promotion)}. Sujeto a existencias.</p></div>}
              <div className="selectionBlock">
                <div className="selectionTitle">
                  <label>ELIGE TU COLOR</label>
                  <span>
                    {displayedColor(sel)} · {variants.length} disponibles
                  </span>
                </div>
                <div className="colorRail">
                  <button
                    type="button"
                    className="colorNav"
                    aria-label="Color anterior"
                    onClick={() =>
                      document
                        .querySelector(".modelColors")
                        ?.scrollBy({ left: -170, behavior: "smooth" })
                    }
                  >
                    ‹
                  </button>
                  <div className={`modelColors${["Intruder Dama", "Flex Dama", "TIM AJA D"].includes(sel.n) && !sel.published ? " intruderDamaColors" : ""}`}>
                    {variants.map((v, i) => {
                      const tone = variantColor(v, i);
                      return (
                        <button
                          key={v.id}
                          className={v.id === sel.id ? "pick" : ""}
                          aria-pressed={v.id === sel.id}
                          onClick={() => {
                            setSel(v);
                            setColor(tone.hex);
                            updateStoreUrl({ product: v.id }, "replace");
                          }}
                          title={`${modelName(v)} · ${displayedColor(v)}`}
                          aria-label={`Ver ${modelName(v)} color ${displayedColor(v)}`}
                        >
                          <CatalogShoeImage unoptimized={Boolean(v.published)}
                            src={v.im}
                            alt={`${modelName(v)} color ${displayedColor(v)}`}
                          />
                          <i style={{ background: tone.hex }} />
                          <small>{displayedColor(v)}</small>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className="colorNav"
                    aria-label="Color siguiente"
                    onClick={() =>
                      document
                        .querySelector(".modelColors")
                        ?.scrollBy({ left: 170, behavior: "smooth" })
                    }
                  >
                    ›
                  </button>
                </div>
              </div>
              <div className="selectionBlock sizeSelection">
                <div className="sizeHead">
                  <div>
                    <label>ELIGE TU TALLA</label>
                    <span>
                      Talla seleccionada: <b>{size}</b>
                    </span>
                  </div>
                  <button onClick={() => setGuide(true)}>
                    Guía de tallas →
                  </button>
                </div>
                <div className="sizes">
                  {Array.from(
                    { length: sel.g === "Dama" ? 5 : 8 },
                    (_, i) => (sel.g === "Dama" ? 35 : 38) + i,
                  ).map((s) => (
                    <button
                      key={s}
                      className={size === s ? "pick" : ""}
                      disabled={inventoryFor(sel,s)?.stock === 0}
                      onClick={() => { setSize(s); trackEvent("select_size", { items: [analyticsItem(sel, s, customerColor(sel))] }); }}
                      title={inventoryFor(sel,s)?.stock===0?"Talla agotada":undefined}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              {sel.p > 0 ? (
                <button className="black detailAdd" disabled={inventoryFor(sel,size)?.stock===0} onClick={() => add(sel)}>
                  <span>AÑADIR A LA BOLSA</span><b>→</b>
                </button>
              ) : (
                <a className="black detailAdd" href={`https://wa.me/51912512980?text=${encodeURIComponent(`Hola RAHY Perú, deseo consultar el precio y disponibilidad de ${modelName(sel)}.`)}`} target="_blank" rel="noreferrer">
                  <span>CONSULTAR POR WHATSAPP</span><b>→</b>
                </a>
              )}
              <a
                className="shareProduct"
                href={`https://wa.me/?text=${encodeURIComponent(`Mira el modelo ${modelName(sel)} de RAHY Perú${sel.p > 0 ? ` a S/ ${sel.p.toFixed(2)}` : ""}: ${shareUrl(sel)}`)}`}
                target="_blank"
                rel="noreferrer"
              >
                COMPARTIR POR WHATSAPP ↗
              </a>
              <div className="detailBenefits">
                <span>🔒 Compra segura</span>
                <span>↺ Cambios fáciles</span>
                <span>✓ Atención directa</span>
              </div>
              <div className="detailAccordion">
                {[
                  ["Descripción", sel.d],
                  ["Política de cambios", EXCHANGE_POLICY],
                  ["Política de envíos", SHIPPING_POLICY],
                  [
                    "Características",
                    "Suela antideslizante · Plantilla acolchada · Acabado resistente",
                  ],
                  [
                    "Colores y modelos",
                    "Revisa todas las combinaciones disponibles antes de añadir a tu bolsa.",
                  ],
                ].map((x, i) => (
                  <details key={x[0]} open={i === 0}>
                    <summary>
                      <span>{String(i + 1).padStart(2, "0")}</span>
                      {x[0]}
                      <b>+</b>
                    </summary>
                    <p>{x[1]}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      {guide && (
        <div className="modal guideModal" role="dialog" aria-modal="true" aria-labelledby="size-guide-title" onClick={() => setGuide(false)}>
          <div className="guideBox" onClick={(e) => e.stopPropagation()}>
            <button className="close" aria-label="Cerrar guía de tallas" onClick={() => setGuide(false)}>
              ×
            </button>
            <h2 id="size-guide-title">Guía de tallas RAHY</h2>
            <p>
              Mide tu pie desde el talón hasta el dedo más largo y compáralo.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Centímetros</th>
                  <th>Dama</th>
                  <th>Hombre</th>
                </tr>
              </thead>
              <tbody>
                {[
                  [22.5, 35, "-"],
                  [23, 36, "-"],
                  [23.5, 37, 38],
                  [24, 38, 39],
                  [24.5, 39, 40],
                  [25, "-", 41],
                  [25.5, "-", 42],
                  [26, "-", 43],
                  [26.5, "-", 44],
                  [27, "-", 45],
                ].map((x) => (
                  <tr key={x[0]}>
                    <td>{x[0]} cm</td>
                    <td>{x[1]}</td>
                    <td>{x[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <small>La disponibilidad puede variar según el modelo.</small>
          </div>
        </div>
      )}
      <aside
        className={open ? "cart show" : "cart"}
        aria-label="Carrito de compras"
      >
        <div className="carthead">
          <div>
            <small>RAHY PERÚ</small>
            <h2>Tu bolsa</h2>
            <p>
              {count
                ? `${count} ${count === 1 ? "producto" : "productos"} seleccionado${count === 1 ? "" : "s"}`
                : "Lista para tu próxima compra"}
            </p>
          </div>
          <button aria-label="Cerrar carrito" onClick={() => setOpen(false)}>
            ×
          </button>
        </div>
        <div className="cartProgress">
          <span className="active">1</span>
          <i />
          <span>2</span>
          <p>Bolsa</p>
          <p>Datos y pago</p>
        </div>
        <div className="items">
          {!cart.length && (
            <div className="empty">
              <span>◒</span>
              <h3>Tu bolsa está vacía</h3>
              <p>
                Explora nuestros modelos y elige tu color y talla favoritos.
              </p>
              <button onClick={() => setOpen(false)}>SEGUIR COMPRANDO</button>
            </div>
          )}
          {cart.map((x, i) => (
            <article className="item" key={`${x.id}-${x.s}-${x.co}-${i}`}>
              <div className="cartProductImage">
                <Image unoptimized={Boolean(x.published)} src={catalogDisplayImage(x.im)} alt={x.n} width={160} height={160} sizes="112px" />
                <span>{x.q}</span>
              </div>
              <div className="cartProductInfo">
                <small>
                  {customerGender(x)} · {x.c}
                </small>
                <b>{x.n.toLocaleUpperCase("es-PE")}</b>
                <div className="cartSpecs">
                  <span>
                    <i style={{ background: x.co }} /> {/^Tono #|^Color \d+$/.test(x.cn) ? displayedColor(x) : x.cn}
                  </span>
                  <span>Talla {x.s}</span>
                </div>
                <div className="qty" aria-label={`Cantidad de ${x.n}`}>
                  <button
                    aria-label="Restar una unidad"
                    onClick={() =>
                      setCart((a) =>
                        a.map((y, j) =>
                          j === i ? { ...y, q: Math.max(1, y.q - 1) } : y,
                        ),
                      )
                    }
                  >
                    −
                  </button>
                  <strong>{x.q}</strong>
                  <button
                    aria-label="Sumar una unidad"
                    onClick={() =>
                      setCart((a) =>
                        a.map((y, j) => (j === i ? { ...y, q: y.q + 1 } : y)),
                      )
                    }
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="cartProductPrice">
                <strong>
                  {x.p > 0 ? `S/ ${(x.p * x.q).toFixed(2)}` : "Cotizar"}
                </strong>
                <button
                  aria-label={`Eliminar ${x.n}`}
                  onClick={() => { trackEvent("remove_from_cart", { currency: "PEN", value: x.p * x.q, items: [analyticsItem(x, x.s, x.cn, x.q)] }); setCart((a) => a.filter((_, j) => j !== i)); }}
                >
                  Eliminar
                </button>
              </div>
            </article>
          ))}
        </div>
        {!!cart.length && (
          <div className="bottom">
            <div className="cartSummary">
              <p>
                <span>Productos</span>
                <b>
                  {count} {count === 1 ? "par" : "pares"}
                </b>
              </p>
              <p className="cartTotal">
                <span>Total</span>
                <b>S/ {total.toFixed(2)}</b>
              </p>
            </div>
            <small>
              El color, la talla y la disponibilidad se confirman antes del
              envío.
            </small>
            {authMessage && (
              <p className="checkoutError" role="alert" style={{ margin: "0 0 12px" }}>
                {authMessage}
              </p>
            )}
            <button
              className="black"
              onClick={() => {
                if (!customer) {
                  trackEvent("checkout_auth_required", { purchase_flow: "store" });
                  const message = "Registro obligatorio para pagar: crea tu cuenta en el icono de usuario de la parte superior derecha →";
                  setAuthMessage(message);
                  window.dispatchEvent(new CustomEvent("rahy:open-account"));
                  setOpen(false);
                  return;
                }
                setAuthMessage("");
                trackEvent("begin_checkout", { currency: "PEN", value: total, items: cart.map(x => analyticsItem(x, x.s, x.cn, x.q)) });
                // Si la hoja no llega (red inestable o despliegue nuevo), se abre igual: nunca bloquear la compra.
                void import("./styles/checkout.css").catch(() => undefined).finally(() => setCheck(true));
              }}
            >
              CONTINUAR CON EL PEDIDO <span>→</span>
            </button>
            <button className="keepShopping" onClick={() => setOpen(false)}>
              SEGUIR COMPRANDO
            </button>
            <p className="cartSecure">
              🔒 Compra segura · Atención por WhatsApp
            </p>
          </div>
        )}
      </aside>
      {open && <div className="shade" onClick={() => setOpen(false)} />}
      {check && (
        <div className="modal paymentModal" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
          <form
            className="checkout checkoutBeautiful"
            onSubmit={async (e) => {
              e.preventDefault();
              if (sending) return;
              trackEvent("add_shipping_info", { purchase_flow: "store", currency: "PEN", value: total, shipping_tier: "Shalom", items: cart.map(x => analyticsItem(x, x.s, x.cn, x.q)) });
              trackEvent("order_submit_attempt", { purchase_flow: "store", currency: "PEN", value: total });
              setSending(true);
              setCheckoutError("");
              const form = e.currentTarget,
                body = new FormData(form);
              const requestKey = form.dataset.requestKey || crypto.randomUUID();
              form.dataset.requestKey = requestKey;
              body.set("requestKey", requestKey);
              body.set(
                "items",
                JSON.stringify(
                  cart.map((x) => ({
                    productId: x.id,
                    model: x.n,
                    size: x.s,
                    color: x.cn,
                    colorHex: x.co,
                    gender: customerGender(x),
                    category: x.c,
                    image: x.im,
                    quantity: x.q,
                    price: x.p,
                  })),
                ),
              );
              body.set("total", total.toFixed(2));
              try {
                const response = await fetch("/api/orders", {
                    signal: AbortSignal.timeout(45000),
                    method: "POST",
                    body,
                  }),
                  result = (await readApiJson(response)) as {
                    orderCode?: string;
                    error?: string;
                  };
                if (!response.ok)
                  throw new Error(
                    result.error || "No se pudo guardar el pedido",
                  );
                if (!result.orderCode) throw new Error("No recibimos el código del pedido. Revisa Mis pedidos antes de reintentar.");
                trackEvent("order_submitted", { transaction_id: result.orderCode, currency: "PEN", value: total, items: cart.map(x => analyticsItem(x, x.s, x.cn, x.q)) });
                setOrderSuccess(result.orderCode || "Pedido registrado");
                setCart([]);
                setOpen(false);
                form.reset();
                setCheckoutAgency("");
                delete form.dataset.requestKey;
                if (proofPreview) URL.revokeObjectURL(proofPreview);
                setProofPreview("");
              } catch (error) {
                trackEvent("checkout_error", { purchase_flow: "store", error_stage: "order_submit", error_type: error instanceof Error && ["TimeoutError", "AbortError", "TypeError"].includes(error.name) ? "connection" : "request" });
                setCheckoutError(
                  error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name)
                    ? "La confirmación está tardando. Revisa Mis pedidos antes de reintentar; tus datos siguen en el formulario."
                    : error instanceof Error
                    ? error.message
                    : "No se pudo guardar el pedido",
                );
              } finally {
                setSending(false);
              }
            }}
          >
            <button
              type="button"
              className="close paymentClose"
              aria-label="Cerrar"
              onClick={() => {
                setCheck(false);
                setOrderSuccess("");
                setCheckoutError("");
                if (proofPreview) URL.revokeObjectURL(proofPreview);
                setProofPreview("");
              }}
            >
              ×
            </button>
            {orderSuccess ? (
              <div className="orderSuccess">
                <span>✓</span>
                <small>PAGO EN REVISIÓN</small>
                <h2>¡Pedido registrado!</h2>
                <p>
                  Tu código es <strong>{orderSuccess}</strong>. Revisaremos tu
                  comprobante y nos comunicaremos contigo por WhatsApp.
                </p>
                <button
                  type="button"
                  className="black"
                  onClick={() => {
                    setCheck(false);
                    setOrderSuccess("");
                  }}
                >
                  FINALIZAR
                </button>
              </div>
            ) : (
              <>
                <div className="checkoutIntro">
                  <span>COMPRA SEGURA</span>
                  <h2 id="checkout-title">Finaliza tu pedido</h2>
                  <p>
                    Completa tus datos y revisa el color, género y modelo antes
                    de confirmar.
                  </p>
                  <div className="checkoutProductSummary">
                    {cart.map((x, i) => (
                      <article key={`${x.id}-${x.s}-${i}`}>
                        <Image unoptimized={Boolean(x.published)} src={catalogDisplayImage(x.im)} alt={x.n} width={160} height={160} sizes="72px" />
                        <div>
                          <b>{x.n.toLocaleUpperCase("es-PE")}</b>
                          <span>
                            {customerGender(x)} · {x.c}
                          </span>
                          <small>
                            <i style={{ background: x.co }} /> Color: {/^Tono #|^Color \d+$/.test(x.cn) ? displayedColor(x) : x.cn} ·
                            Talla {x.s} · Cantidad {x.q}
                          </small>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
                <div className="checkoutColumns">
                  <section className="checkoutPanel">
                    <div className="sectionTitle">
                      <span>1</span>
                      <div>
                        <strong>Datos de entrega</strong>
                        <small>
                          La entrega demora 3 días desde que te compartimos la boleta de envío.
                        </small>
                      </div>
                    </div>
                    <div className="form paymentForm">
                      <label>
                        Nombre completo
                        <input
                          required
                          name="fullName"
                          autoComplete="name"
                          placeholder="Ejemplo: Juan Pérez López"
                        />
                      </label>
                      <label>
                        DNI
                        <input
                          required
                          name="dni"
                          inputMode="numeric"
                          pattern="[0-9]{8}"
                          maxLength={8}
                          placeholder="8 números"
                        />
                      </label>
                      <label>
                        Teléfono
                        <input
                          required
                          name="phone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          placeholder="Ejemplo: 912 512 980"
                        />
                      </label>
                      <label>
                        Agencia de envío
                        <ShalomAgencyInput
                          required
                          name="shalomAgency"
                          value={checkoutAgency}
                          onValueChange={setCheckoutAgency}
                          placeholder="Busca y elige una agencia Shalom"
                        />
                      </label>
                    </div>
                  </section>
                  <section className="checkoutPanel paymentSide">
                    <div className="sectionTitle">
                      <span>2</span>
                      <div>
                        <strong>Pago y comprobante</strong>
                        <small>Verificaremos el pago antes de confirmar.</small>
                      </div>
                    </div>
                    <div className="yapeCard">
                      <span className="yapeLogo">Yape</span>
                      <div>
                        <strong>PAGO CON YAPE</strong>
                        <small>Seguro, rápido y confirmado por WhatsApp.</small>
                      </div>
                      <b>✓</b>
                    </div>
                    <div className="checkoutYapeQr">
                      <Image src="/yape-qr.jpg" alt="QR de Yape de Compras Peruvian Group Inc Sac" width={494} height={448} unoptimized />
                      <div>
                        <strong>Escanea con Yape</strong>
                        <span>Paga S/ {Math.min(50, total).toFixed(2)}</span>
                        <small>Compras Peruvian Group Inc Sac</small>
                      </div>
                    </div>
                    <p className="paymentInstruction">Yapea <strong>S/ {Math.min(50, total).toFixed(2)}</strong> al número <strong>912 512 980</strong> para separar tu pedido y luego adjunta tu comprobante. El saldo de <strong>S/ {Math.max(0, total - 50).toFixed(2)}</strong> se paga cuando el pedido llegue a destino.</p>
                    <div className="orderMiniSummary">
                      <span>Resumen del pedido</span>
                      <p>
                        <b>
                          {count} {count === 1 ? "par" : "pares"}
                        </b>
                        <strong>S/ {total.toFixed(2)}</strong>
                      </p>
                    </div>
                    <label
                      className={
                        proofPreview ? "proofUpload hasPreview" : "proofUpload"
                      }
                    >
                      {proofPreview ? (
                        <img
                          src={proofPreview}
                          alt="Vista previa del comprobante de Yape"
                        />
                      ) : (
                        <div className="uploadPlaceholder">
                          <b>↑</b>
                          <strong>Sube la foto del Yape</strong>
                          <small>JPG, PNG o WEBP · máximo 5 MB</small>
                        </div>
                      )}
                      <input
                        required
                        name="yapeProof"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => {
                          const file = e.currentTarget.files?.[0];
                          if (!file) return;
                          if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
                            e.currentTarget.value = "";
                            setCheckoutError("La foto debe ser JPG, PNG o WEBP y pesar máximo 5 MB.");
                            return;
                          }
                          setCheckoutError("");
                          if (proofPreview) URL.revokeObjectURL(proofPreview);
                          setProofPreview(URL.createObjectURL(file));
                        }}
                      />
                      <span className="uploadButton">
                        {proofPreview ? "CAMBIAR FOTO" : "SELECCIONAR FOTO"}
                      </span>
                    </label>
                  </section>
                </div>
                {checkoutError && (
                  <p className="checkoutError" role="alert">
                    {checkoutError}
                  </p>
                )}
                <button className="black checkoutSubmit" disabled={sending}>
                  {sending
                    ? "GUARDANDO PEDIDO..."
                    : "CONFIRMAR Y GUARDAR PEDIDO"}
                </button>
                <small className="privacyNote">
                  🔒 Tus datos y tu comprobante se guardan de forma privada.
                </small>
              </>
            )}
          </form>
        </div>
      )}
    </main>
  );
}
