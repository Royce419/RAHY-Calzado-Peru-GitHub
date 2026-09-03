export type ManualCatalogColor = { name: string; hex: string };
export type ManualCatalogProduct = {
  id: number; code: string; model: string; gender: "Hombre" | "Dama";
  category: "Sport"; price: number; image: string; colors: ManualCatalogColor[];
};

const colors = (...values: Array<[string, string]>): ManualCatalogColor[] =>
  values.map(([name, hex]) => ({ name, hex }));
const standard = colors(["Negro", "#242424"], ["Marrón", "#704e3d"], ["Arena", "#b58a54"], ["Plomo", "#55595d"], ["Gris claro", "#d8d8d6"], ["Amarillo", "#e5ae21"]);
const dama = colors(["Rosado", "#d07f84"], ["Naranja", "#f2744d"], ["Negro", "#29292a"], ["Blanco", "#e7e4df"], ["Beige", "#d3a04f"], ["Plomo", "#77757a"]);
const item = (id: number, code: string, model: string, gender: "Hombre" | "Dama", price: number, image: string, productColors = standard): ManualCatalogProduct =>
  ({ id, code, model, gender, category: "Sport", price, image, colors: productColors });

export const manualOrderCatalog: ManualCatalogProduct[] = [
  item(20,"255","Zapatillas Intruder I","Hombre",159,"/catalog/hombre-sport-white/p2-v1.webp"),
  item(21,"255","Zapatillas Intruder II","Hombre",159,"/catalog/hombre-sport-white/p3-v1.webp"),
  item(22,"255","Zapatillas Intruder III","Hombre",159,"/catalog/hombre-sport-white/p4-v1.webp"),
  item(23,"255","Zapatillas Intruder IV","Hombre",159,"/catalog/hombre-sport-white/p5-v1.webp"),
  item(24,"255","Zapatillas Intruder V","Hombre",159,"/catalog/hombre-sport-white/p6-v1.webp"),
  item(25,"430","Oufusen","Hombre",159.9,"/catalog/hombre-sport-white/p7-v1.webp"),
  item(26,"500","Invader I","Hombre",159,"/catalog/hombre-sport-white/p8-v1.webp"),
  item(27,"500","Invader II","Hombre",159,"/catalog/hombre-sport-white/p9-v1.webp"),
  item(28,"405","Invader III","Hombre",159,"/catalog/hombre-sport-white/p10-v1.webp"),
  item(29,"083","Invader IV","Hombre",159,"/catalog/hombre-sport-white/p11-v1.webp"),
  item(30,"083","Invader V","Hombre",159,"/catalog/hombre-sport-white/p12-v1.webp"),
  item(31,"CROSS","Cross Hombre","Hombre",169,"/catalog/hombre-sport-white/p13-v1.webp"),
  item(32,"CRAIL","Crail Low","Hombre",149,"/catalog/hombre-sport-white/p14-v1.webp"),
  item(33,"AJÁ","Tim Aja I","Hombre",169,"/catalog/hombre-sport-white/p15-v1.webp"),
  item(34,"AJÁ","Tim Aja II","Hombre",169,"/catalog/hombre-sport-white/p16-v1.webp"),
  item(35,"AJÁ","Tim Aja III","Hombre",169,"/catalog/hombre-sport-white/p17-v1.webp"),
  item(36,"TBR","Tim TBR","Hombre",179,"/catalog/hombre-sport-white/p18-v1.webp"),
  item(176,"250","Botín Intruder","Hombre",169,"/catalog/intruder-botin/download.png"),
  item(37,"255 D","Intruder Dama I","Dama",149,"/catalog/dama-sport-white/p20-v1.webp",dama),
  item(38,"255 D","Intruder Dama II","Dama",149,"/catalog/dama-sport-white/p21-v1.webp",dama),
  item(39,"255 D","Intruder Dama III","Dama",149,"/catalog/dama-sport-white/p22-v1.webp",dama),
  item(40,"255 D","Intruder Dama IV","Dama",149,"/catalog/dama-sport-white/p23-v1.webp",dama),
  item(41,"255 D","Intruder Dama V","Dama",149,"/catalog/dama-sport-white/p24-v1.webp",dama),
  item(43,"255 D","Intruder Dama VI","Dama",149,"/catalog/dama-sport-white/p26-v1.webp",dama),
  item(177,"250 D","Botín Intruder Dama","Dama",159,"/catalog/dama-intruder-botin/pink.png",dama),
];

export function normalizeCatalogSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "").toLowerCase();
}
