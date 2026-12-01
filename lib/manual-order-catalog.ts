import { infiCatalog, infiDamaCatalog } from "./infi-catalog";
import { botin028HombreCatalog, botin028DamaCatalog } from "./botin-028-catalog";
import { timTbrDamaCatalog } from "./tim-tbr-dama-catalog";
import { intruderBlancoRojo } from "./intruder-blanco-rojo";
import { oufusenCatalog } from "./oufusen-catalog";
import { invaderColors } from "./invader-colors";
import { flexHombreColors } from "./flex-hombre-colors";
import { crailLowColors } from "./crail-low-colors";
import { timTbrColors, timTbrImages } from "./tim-tbr-colors";
import { botinIntruderColors, botinIntruderImages } from "./botin-intruder-colors";
import { chelse083Colors, chelse083Images } from "./chelse-083-colors";
import { chelse050Colors } from "./chelse-050-colors";
import { intruderDamaPhotoColor, flexDamaPhotoColor, crossDamaPhotoColor, timAjaDPhotoColor, timAjaDImages, timAjaIColors, timAjaIIColors, timAjaIIIColors } from "./catalog-color";
import { catOriginalCatalog } from "./cat-original-catalog";
import { maxusCatalog } from "./maxus-catalog";
import { versage525Catalog } from "./versage-525-catalog";
import { botinVersage556Catalog } from "./botin-versage-556-catalog";
import { k3Catalog } from "./k3-catalog";
import { keneddyCatalog } from "./keneddy-catalog";
/**
 * FUNCIÓN PRINCIPAL: Catálogo base que utiliza el registro administrativo: códigos, modelos, precios y colores.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { ecot485Catalog } from "./ecot-485-catalog";
import { tundraCatalog } from "./tundra-catalog";
import { raptorDamaCatalog } from "./raptor-dama-catalog";
import { raptorProDamaCatalog } from "./raptor-pro-dama-catalog";
import { raptor851DamaCatalog } from "./raptor-851-dama-catalog";
import { maxus886DamaCatalog } from "./maxus-886-dama-catalog";
import { blezz852DamaCatalog } from "./blezz-852-dama-catalog";

export type ManualCatalogColor = { name: string; hex: string; image?: string };
export type ManualCatalogProduct = {
  id: number; code: string; model: string; gender: "Hombre" | "Dama";
  category: string; price: number; image: string; colors: ManualCatalogColor[];
};

const colors = (...values: Array<[string, string]>): ManualCatalogColor[] =>
  values.map(([name, hex]) => ({ name, hex }));
const standard = colors(["Arena", "#b58a54"], ["Negro", "#242424"], ["Marrón", "#704e3d"], ["Plomo", "#55595d"], ["Gris claro", "#d8d8d6"], ["Amarillo", "#e5ae21"]);
const dama = colors(["Rosado", "#d07f84"], ["Naranja", "#f2744d"], ["Negro", "#29292a"], ["Blanco", "#e7e4df"], ["Beige", "#d3a04f"], ["Plomo", "#77757a"]);
const item = (id: number, code: string, model: string, gender: "Hombre" | "Dama", price: number, image: string, productColors = standard, category = "Sport"): ManualCatalogProduct =>
  ({ id, code, model, gender, category, price, image, colors: productColors });

const catalog: ManualCatalogProduct[] = [
  item(infiDamaCatalog.id,infiDamaCatalog.code,infiDamaCatalog.model,"Dama",infiDamaCatalog.price,infiDamaCatalog.colors[0].image,infiDamaCatalog.colors,"Sport"),
  item(infiCatalog.id,infiCatalog.code,infiCatalog.model,"Hombre",infiCatalog.price,infiCatalog.colors[0].image,infiCatalog.colors,"Sport"),
  item(botin028DamaCatalog.id,botin028DamaCatalog.code,botin028DamaCatalog.model,"Dama",botin028DamaCatalog.price,botin028DamaCatalog.colors[0].image,botin028DamaCatalog.colors,"Trekking dama"),
  item(botin028HombreCatalog.id,botin028HombreCatalog.code,botin028HombreCatalog.model,"Hombre",botin028HombreCatalog.price,botin028HombreCatalog.colors[0].image,botin028HombreCatalog.colors,"Construcción"),
  item(timTbrDamaCatalog.id,timTbrDamaCatalog.code,timTbrDamaCatalog.model,"Dama",timTbrDamaCatalog.price,timTbrDamaCatalog.colors[0].image,timTbrDamaCatalog.colors),
  item(versage525Catalog.id,versage525Catalog.code,versage525Catalog.model,"Hombre",versage525Catalog.price,versage525Catalog.colors[0].image,versage525Catalog.colors,"Sport"),
  item(k3Catalog.id,k3Catalog.code,k3Catalog.model,"Hombre",k3Catalog.price,k3Catalog.colors[0].image,k3Catalog.colors,"Sport"),
  item(keneddyCatalog.id,keneddyCatalog.code,keneddyCatalog.model,"Hombre",keneddyCatalog.price,keneddyCatalog.colors[0].image,keneddyCatalog.colors,"Sport"),
  item(botinVersage556Catalog.id,botinVersage556Catalog.code,botinVersage556Catalog.model,"Hombre",botinVersage556Catalog.price,botinVersage556Catalog.colors[0].image,botinVersage556Catalog.colors,"Sport"),
  item(maxusCatalog.id,maxusCatalog.code,maxusCatalog.model,"Hombre",maxusCatalog.price,maxusCatalog.colors[0].image,maxusCatalog.colors,"Construcción"),
  item(ecot485Catalog.id,ecot485Catalog.code,ecot485Catalog.model,"Hombre",ecot485Catalog.price,ecot485Catalog.colors[0].image,ecot485Catalog.colors,"Construcción"),
  item(raptorProDamaCatalog.id,raptorProDamaCatalog.code,raptorProDamaCatalog.model,"Dama",raptorProDamaCatalog.price,raptorProDamaCatalog.colors[0].image,raptorProDamaCatalog.colors,"Industrial dama"),
  item(raptor851DamaCatalog.id,raptor851DamaCatalog.code,raptor851DamaCatalog.model,"Dama",raptor851DamaCatalog.price,raptor851DamaCatalog.colors[0].image,raptor851DamaCatalog.colors,"Industrial dama"),
  item(maxus886DamaCatalog.id,maxus886DamaCatalog.code,maxus886DamaCatalog.model,"Dama",maxus886DamaCatalog.price,maxus886DamaCatalog.colors[0].image,maxus886DamaCatalog.colors,"Industrial dama"),
  item(blezz852DamaCatalog.id,blezz852DamaCatalog.code,blezz852DamaCatalog.model,"Dama",blezz852DamaCatalog.price,blezz852DamaCatalog.colors[0].image,blezz852DamaCatalog.colors,"Industrial dama"),
  item(raptorDamaCatalog.id,raptorDamaCatalog.code,raptorDamaCatalog.model,"Dama",raptorDamaCatalog.price,raptorDamaCatalog.colors[0].image,raptorDamaCatalog.colors,"Industrial dama"),
  item(tundraCatalog.id,tundraCatalog.code,tundraCatalog.model,"Hombre",tundraCatalog.price,tundraCatalog.colors[0].image,tundraCatalog.colors,"Construcción"),
  item(1,"090","GP Anti Clavo","Hombre",209,"/catalog/industrial/page-02.jpg",standard,"Industriales"),
  item(2,"070","RAPTOR","Hombre",199,"/catalog/industrial/page-03.jpg",standard,"Industriales"),
  item(3,"010","Tacoma","Hombre",179,"/catalog/industrial/page-04.jpg",standard,"Industriales"),
  item(4,"040","Jaguar","Hombre",189,"/catalog/industrial/page-05.jpg",standard,"Industriales"),
  item(5,"050","Chelse Boost","Hombre",189,"/catalog/industrial/page-07.jpg",standard,"Soldadores"),
  item(6,"084","Chelse Boost","Hombre",179,"/catalog/chelse-084/negro.webp",standard,"Soldadores"),
  item(7,"156","Colorado","Hombre",179,"/catalog/industrial/page-09.jpg",standard,"Soldadores"),
  item(8,"030","Raichu 18K Electric","Hombre",179,"/catalog/industrial/page-11.jpg",standard,"Dieléctricos"),
  item(9,"040","Renur 18K Electric","Hombre",179,"/catalog/industrial/page-12.jpg",standard,"Dieléctricos"),
  item(10,"325","Robot","Hombre",159,"/catalog/industrial/page-14.jpg",standard,"Construcción"),
  item(11,"325","Robot","Hombre",169,"/catalog/industrial/page-15.jpg",standard,"Construcción"),
  item(12,"505","EQT","Hombre",169,"/catalog/industrial/page-16.jpg",standard,"Construcción"),
  item(13,"055","Holton","Hombre",179,"/catalog/industrial/page-17.jpg",standard,"Construcción"),
  item(14,"770","Expies","Hombre",159,"/catalog/industrial/page-18.jpg",standard,"Construcción"),
  item(15,"080","Ken","Hombre",169,"/catalog/industrial/page-20.jpg",standard,"Zapatillas industriales"),
  item(16,"775","Wuldu","Hombre",159,"/catalog/industrial/page-21.jpg",standard,"Zapatillas industriales"),
  item(17,"450","Calu","Hombre",149,"/catalog/industrial/page-22.jpg",standard,"Zapatillas industriales"),
  item(18,"TEMPLARIOS","TNT Sander","Hombre",359,"/catalog/industrial/page-23.jpg",standard,"Templarios"),
  item(19,"TEMPEST","Tempest","Hombre",359,"/catalog/industrial/page-24.jpg",standard,"Templarios"),
  item(46,"154 D","Strong Dama","Dama",179,"/catalog/dama-industrial/page-02.jpg",dama,"Industrial dama"),
  item(47,"050D","Chelse Boost Dama","Dama",179,"/catalog/dama-industrial/page-04.jpg",dama,"Industrial dama"),
  item(48,"326D","RBT Dama","Dama",149,"/catalog/dama-industrial/page-05.jpg",dama,"Industrial dama"),
  item(49,"770D","Budu Dama","Dama",149,"/catalog/dama-industrial/page-06.jpg",dama,"Industrial dama"),
  item(50,"450D","Winni Dama","Dama",149,"/catalog/dama-industrial/page-07.jpg",dama,"Industrial dama"),
  item(51,"084D","Chelse Boost CAT Dama","Dama",169,"/catalog/dama-industrial/page-08.jpg",dama,"Industrial dama"),
  item(52,"ATUK D","Wolfi Trekking Dama","Dama",169,"/catalog/dama-industrial/page-10.jpg",dama,"Trekking dama"),
  item(20,"255","Intruder","Hombre",159,"/catalog/intruder-hombre-2026/blanco.webp"),
  item(25,"430","Oufusen","Hombre",159.9,oufusenCatalog.colors[0].image),
  item(26,"500","Invader I","Hombre",159,"/catalog/hombre-sport-white/p8-v1.webp"),
  item(27,"500","Invader II","Hombre",159,"/catalog/hombre-sport-white/p9-v1.webp"),
  item(28,"405","FLEX","Hombre",159,"/catalog/hombre-sport-white/p10-v1.webp"),
  item(30,"083","CHELSE BOOST","Hombre",159,"/catalog/hombre-sport-white/p12-v2.webp"),
  item(31,"CROSS","Cross Hombre","Hombre",169,"/catalog/hombre-sport-white/p13-v1.webp"),
  item(32,"CRAIL","Crail Low","Hombre",149,"/catalog/hombre-sport-white/p14-v1.webp"),
  item(33,"AJÁ","Tim Aja I","Hombre",169,"/catalog/hombre-sport-white/p15-v1.webp"),
  item(34,"AJÁ","Tim Aja II","Hombre",169,"/catalog/hombre-sport-white/p16-v1.webp"),
  item(35,"AJÁ","Tim Aja III","Hombre",169,"/catalog/hombre-sport-white/p17-v1.webp"),
  item(36,"TBR","Tim TBR","Hombre",179,"/catalog/hombre-sport-white/p18-v1.webp"),
  item(176,"250","Botín Intruder","Hombre",169,"/catalog/intruder-botin/download.webp"),
  item(37,"255 D","Intruder Dama","Dama",149,"/catalog/intruder-dama-2026/blanco beige.png",dama),
  item(38,"255 D","Intruder Dama","Dama",149,"/catalog/intruder-dama-2026/azul.webp",dama),
  item(39,"255 D","Intruder Dama","Dama",149,"/catalog/intruder-dama-2026/camuflado.jpeg",dama),
  item(40,"255 D","Intruder Dama","Dama",149,"/catalog/intruder-dama-2026/negro entero.jpeg",dama),
  item(41,"255 D","Intruder Dama","Dama",149,"/catalog/intruder-dama-2026/blanco naranja.jpeg",dama),
  item(42,"405","Flex Dama","Dama",149,"/catalog/dama-sport-white/p25-v1.webp",dama),
  item(43,"255 D","Intruder Dama","Dama",149,"/catalog/intruder-dama-2026/amarillo blanco.jpeg",dama),
  item(44,"CROSS D","Cross Dama I","Dama",149,"/catalog/dama-sport-white/p27-v1.webp",dama),
  item(45,"AJÁ D","TIM AJA D","Dama",149,"/catalog/dama-sport-white/p28-v1.webp",dama),
  item(177,"250 D","Botín Intruder Dama","Dama",159,"/catalog/dama-intruder-botin/pink.webp",dama),
];

const folders: Record<number, string> = { 2:"rayker",3:"tacoma",4:"jaguar",5:"chelse",7:"colorado",8:"raichu",9:"renur",10:"robot",11:"ecot",12:"eqt",13:"holton",14:"expies",15:"ken",16:"wuldu",17:"calu",18:"templarios",19:"tempest" };
const sportPages: Record<number, [number, number]> = {20:[2,6],21:[3,6],22:[4,6],23:[5,4],24:[6,6],25:[7,6],26:[8,6],27:[9,2],28:[10,6],30:[12,2],31:[13,5],32:[14,6],33:[15,5],34:[16,5],35:[17,6],36:[18,6]};
const damaSportPages: Record<number, [number, number]> = {37:[20,6],38:[21,6],39:[22,6],40:[23,6],41:[24,5],42:[25,7],43:[26,3],44:[27,5],45:[28,3]};
const damaIndustrialPages: Record<number, [number, number]> = {46:[2,4],47:[4,7],48:[5,6],49:[6,5],50:[7,5],51:[8,3],52:[10,5]};
const technicalIndividual: Record<number, [number, number[]]> = {2:[3,[9,11,13,15,17,19]],3:[4,[7]],4:[5,[5,11]],5:[7,[5,7,9,11,13,15,17]],7:[9,[3,5,7,9,13]],8:[11,[3,5,7,9,11]],9:[12,[3,9,11,13]],10:[14,[5,6,7,9,10]],11:[15,[5,6,7,8,9,10]],12:[16,[5,7]],13:[17,[3,5,6,7,8]],17:[22,[5,6,7,8]],18:[23,[1,3]]};
const specialImages: Record<number, string[]> = {
  [infiDamaCatalog.id]: infiDamaCatalog.colors.map(color => color.image),
  [botin028DamaCatalog.id]: botin028DamaCatalog.colors.map(color => color.image),
  [botin028HombreCatalog.id]: botin028HombreCatalog.colors.map(color => color.image),
  [timTbrDamaCatalog.id]: timTbrDamaCatalog.colors.map(color => color.image),
  5: chelse050Colors.map(color => color.image),
  37: [...Array.from({length:6},(_,i)=>`/catalog/dama-sport-white/p20-v${i + 1}.webp`), intruderBlancoRojo.image],
  36: timTbrImages,
  25: oufusenCatalog.colors.map(color => color.image),
  45: timAjaDImages,
  [versage525Catalog.id]: versage525Catalog.colors.map(color => color.image),
  [k3Catalog.id]: k3Catalog.colors.map(color => color.image),
  [infiCatalog.id]: infiCatalog.colors.map(color => color.image),
  [keneddyCatalog.id]: keneddyCatalog.colors.map(color => color.image),
  [botinVersage556Catalog.id]: botinVersage556Catalog.colors.map(color => color.image),
  [maxusCatalog.id]: maxusCatalog.colors.map(color => color.image),
  13: [...["arena", "negro", "marron", "plomo", "gris-claro", "amarillo"].map(name => `/catalog/hombre-variants/holton/${name}.webp`), "/catalog/hombre-variants/holton/habano.webp"],
  [ecot485Catalog.id]: ecot485Catalog.colors.map(color => color.image),
  12: ["/catalog/hombre-white/eqt-white.webp", ...["negro", "marron", "plomo", "gris-claro", "amarillo"].map(name=>`/catalog/hombre-variants/eqt/${name}.webp`), "/catalog/eqt/beige.webp", "/catalog/eqt/habano.webp"],
  [raptorProDamaCatalog.id]: raptorProDamaCatalog.colors.map(color => color.image),
  [raptor851DamaCatalog.id]: raptor851DamaCatalog.colors.map(color => color.image),
  [maxus886DamaCatalog.id]: maxus886DamaCatalog.colors.map(color => color.image),
  [blezz852DamaCatalog.id]: blezz852DamaCatalog.colors.map(color => color.image),
  [raptorDamaCatalog.id]: raptorDamaCatalog.colors.map(color => color.image),
  [tundraCatalog.id]: tundraCatalog.colors.map((color) => color.image),
  30: chelse083Images,
  6:["negro","amarillo","azul-marino","marron-claro","beige","habano","marron"].map((color)=>`/catalog/chelse-084/${color}.webp`),
  10:[...["arena.webp","negro.webp","marron.webp","plomo.webp","gris-claro.webp","amarillo.webp","azul-marino.png"].map((name)=>`/catalog/hombre-variants/robot/${name}`), "/catalog/hombre-perfil/robot-arena-claro.webp"],
  14:["arena.webp","negro.webp","marron.webp","plomo.webp","gris-claro.webp","amarillo.webp","habano.png"].map((name)=>`/catalog/hombre-variants/expies/${name}`),
  20: [...["blanco","blanco-gris-naranja","blanco-negro","negro-completo","negro-blanco-entresuela","gris-olivo","arena-amarillo","negro-blanco","negro-amarillo","amarillo-multicolor","marron-olivo","negro-rojo","blanco-amarillo","habano","azul","amarillo","negro-entero"].map((name)=>`/catalog/intruder-hombre-2026/${name}.webp`), intruderBlancoRojo.image],
  1:["/catalog/hombre-white/gp-white.webp?v=47","/catalog/hombre-white/gp-negro.webp?v=47","/catalog/hombre-white/gp-marron.webp?v=47","/catalog/hombre-white/gp-plomo.webp?v=47","/catalog/hombre-white/gp-gris-claro.webp?v=47","/catalog/hombre-white/gp-amarillo.webp?v=47"],
  2:["/catalog/hombre-white/rayker-white.webp","/catalog/hombre-variants/rayker/negro-completo.webp","/catalog/hombre-variants/rayker/marron.webp","/catalog/hombre-variants/rayker/plomo-completo.webp","/catalog/hombre-variants/rayker/gris-claro.webp","/catalog/hombre-variants/rayker/amarillo.webp","/catalog/raptor/marron-claro.webp","/catalog/raptor/beige.webp","/catalog/raptor/verde-olivo.webp"],
  3:["/catalog/hombre-white/tacoma-white.webp", ...["negro","marron-claro","amarillo"].map(color=>`/catalog/tacoma/${color}.webp`)],
  176: botinIntruderImages,
  177:["pink.png","brown.png","white-orange.png","yellow.png","black.png","black-yellow.png","white-black.png","olive.png","white-yellow.png"].map((name)=>`/catalog/dama-intruder-botin/${name}`),
};

const colorHex: Record<string, string> = {
  Amarillo: "#e5ae21", Arena: "#b58a54", Azul: "#315b86", "Azul acero": "#526d7e",
  "Azul marino": "#17243d", Beige: "#cbb994", Blanco: "#e7e4df", Camuflado: "#59613a",
  "Gris claro": "#d8d8d6", Marrón: "#704e3d", Habano: "#9a6a45",
  "Marrón claro": "#9a6a45", "Marrón oscuro": "#4b382f", Naranja: "#e66f32", Negro: "#242424", Plomo: "#666a6d",
  "Plomo oscuro": "#4f5356", Rosado: "#d07f84", "Verde olivo": "#59613a",
  "Verde olivo oscuro": "#4a4c37", "Amarillo oscuro": "#c58a24",
};

const namedColors = (...names: string[]): ManualCatalogColor[] =>
  names.map((name) => ({ name, hex: Object.entries(colorHex).find(([color]) => name.startsWith(color))?.[1] || "#777777" }));

// Los archivos de Sport y Dama no siguen una paleta genérica. Este mapa conserva
// el orden exacto de cada fotografía para que pedido e inventario usen el color real.
const productColorOverrides: Record<number, ManualCatalogColor[]> = {
  3: colors(["Habano", "#b7753c"], ["Negro", "#242424"], ["Marrón claro", "#9a8063"], ["Amarillo", "#e5ae21"]),
  5: chelse050Colors,
  8: [...standard, ...colors(["Habano", "#b7753c"])],
  12: [...standard, ...namedColors("Beige", "Habano")],
  13: [...standard, ...namedColors("Habano")],
  2: [...standard, ...colors(["Marrón claro", "#9a6f56"], ["Beige", "#c6a27c"], ["Verde olivo", "#797652"])],
  6: colors(["Negro", "#242424"], ["Amarillo", "#e5ae21"], ["Azul marino", "#17243d"], ["Marrón claro", "#9a8063"], ["Beige", "#cbb994"], ["Habano", "#b7753c"], ["Marrón", "#704e3d"]),
  10: colors(["Arena", "#b58a54"], ["Negro", "#242424"], ["Marrón", "#704e3d"], ["Plomo", "#55595d"], ["Gris claro", "#d8d8d6"], ["Amarillo", "#e5ae21"], ["Azul marino", "#17243d"], ["Arena claro", "#d4bd96"]),
  14: colors(["Arena", "#b58a54"], ["Negro", "#242424"], ["Marrón", "#704e3d"], ["Plomo", "#55595d"], ["Gris claro", "#d8d8d6"], ["Amarillo", "#e5ae21"], ["Habano", "#b7753c"]),
  20: [...namedColors("Blanco", "Blanco, gris y naranja", "Blanco y negro I", "Negro", "Negro y blanco", "Gris y olivo", "Arena y amarillo", "Blanco y negro II", "Negro y amarillo", "Amarillo multicolor", "Marrón y olivo", "Negro y rojo", "Blanco y amarillo", "Habano", "Azul", "Amarillo", "Negro entero"), intruderBlancoRojo],
  25: oufusenCatalog.colors,
  26: invaderColors[26],
  27: invaderColors[27],
  28: flexHombreColors,
  30: chelse083Colors,
  31: namedColors("Amarillo", "Negro", "Marrón", "Plomo", "Verde olivo"),
  32: crailLowColors,
  33: timAjaIColors,
  34: timAjaIIColors,
  35: timAjaIIIColors,
  36: timTbrColors,
  37: namedColors("Rosado", "Blanco, gris y naranja", "Negro", "Negro y amarillo", "Blanco y lila", "Amarillo y negro"),
  38: namedColors("Rosado", "Blanco, gris y naranja", "Negro", "Negro y amarillo", "Blanco y lila", "Amarillo y negro"),
  39: namedColors("Blanco y amarillo", "Blanco y negro", "Blanco camuflado", "Azul", "Blanco, gris y rosado", "Negro y amarillo"),
  40: namedColors("Negro", "Blanco y rosado", "Camuflado verde", "Marrón", "Amarillo", "Blanco, gris y verde"),
  41: namedColors("Negro y blanco", "Blanco, negro y naranja", "Blanco, gris y rosado", "Negro y amarillo multicolor", "Blanco y negro"),
  42: namedColors("Amarillo", "Azul marino", "Marrón y verde olivo", "Gris claro", "Negro", "Habano", "Rosado"),
  43: namedColors("Marrón y verde olivo", "Blanco y amarillo", "Marrón"),
  44: namedColors("Amarillo", "Negro", "Marrón", "Plomo", "Verde olivo"),
  45: namedColors("Rosado", "Plomo", "Beige y rosado"),
  46: namedColors("Negro", "Amarillo y marrón", "Marrón y rojo", "Plomo y azul"),
  47: namedColors("Negro", "Arena", "Habano", "Marrón", "Verde olivo", "Verde olivo oscuro", "Amarillo oscuro"),
  48: namedColors("Rosado", "Verde olivo", "Amarillo", "Beige", "Marrón", "Negro"),
  49: namedColors("Negro", "Amarillo", "Marrón", "Rosado", "Beige"),
  50: namedColors("Negro", "Marrón", "Beige", "Amarillo", "Habano"),
  51: namedColors("Negro", "Marrón", "Beige"),
  52: namedColors("Negro", "Amarillo", "Verde olivo", "Habano", "Plomo"),
  176: botinIntruderColors,
  177: namedColors("Rosado", "Marrón", "Blanco y naranja", "Amarillo", "Negro", "Negro y amarillo", "Blanco y negro", "Verde olivo", "Blanco y amarillo"),
};

function productImages(product: ManualCatalogProduct) {
  if (specialImages[product.id]) return specialImages[product.id];
  if ([5,8].includes(product.id)) {
    const folder = folders[product.id];
    return [`/catalog/hombre-white/${folder}-white.webp`, `/catalog/hombre-variants/${folder}/${product.id === 5 ? "negro.png" : "negro-completo.webp"}`, ...["marron","plomo","gris-claro","amarillo"].map(color=>`/catalog/hombre-variants/${folder}/${color}.webp`), `/catalog/hombre-variants/${folder}/habano.webp`];
  }
  const sport = sportPages[product.id];
  if (sport) return Array.from({length:sport[1]},(_,index)=>`/catalog/hombre-sport-white/p${sport[0]}-v${index + 1}.webp`);
  const damaSport = damaSportPages[product.id];
  if (damaSport) return Array.from({length:damaSport[1]},(_,index)=>`/catalog/dama-sport-white/p${damaSport[0]}-v${index + 1}.webp`);
  const damaIndustrial = damaIndustrialPages[product.id];
  if (damaIndustrial) return Array.from({length:damaIndustrial[1]},(_,index)=>`/catalog/dama-white/p${damaIndustrial[0]}-v${index + 1}.webp`);
  const folder = folders[product.id];
  if (folder) return ["arena","negro","marron","plomo","gris-claro","amarillo"].map((name)=>`/catalog/hombre-variants/${folder}/${name}.webp`);
  const individual = technicalIndividual[product.id];
  if (individual) return individual[1].map((variant)=>`/catalog/hombre-individual/industrial/p${individual[0]}-v${variant}.webp`);
  return [product.image];
}

export const manualOrderCatalog = [...catalog.map((product) => {
  const images = productImages(product);
  const productColors = productColorOverrides[product.id] || product.colors;
  return { ...product, image: images[0] || product.image, colors: images.map((image,index)=>({ name: productColors[index]?.name || `Color ${index + 1}`, hex: productColors[index]?.hex || "#777777", ...intruderDamaPhotoColor(image), ...flexDamaPhotoColor(image), ...crossDamaPhotoColor(image), ...timAjaDPhotoColor(image), image })) };
}), ...catOriginalCatalog];

export function normalizeCatalogSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "").toLowerCase();
}
