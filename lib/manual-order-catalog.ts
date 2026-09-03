export type ManualCatalogColor = { name: string; hex: string };
export type ManualCatalogProduct = {
  id: number; code: string; model: string; gender: "Hombre" | "Dama";
  category: string; price: number; image: string; colors: ManualCatalogColor[];
};

const colors = (...values: Array<[string, string]>): ManualCatalogColor[] =>
  values.map(([name, hex]) => ({ name, hex }));
const standard = colors(["Negro", "#242424"], ["Marrón", "#704e3d"], ["Arena", "#b58a54"], ["Plomo", "#55595d"], ["Gris claro", "#d8d8d6"], ["Amarillo", "#e5ae21"]);
const dama = colors(["Rosado", "#d07f84"], ["Naranja", "#f2744d"], ["Negro", "#29292a"], ["Blanco", "#e7e4df"], ["Beige", "#d3a04f"], ["Plomo", "#77757a"]);
const item = (id: number, code: string, model: string, gender: "Hombre" | "Dama", price: number, image: string, productColors = standard, category = "Sport"): ManualCatalogProduct =>
  ({ id, code, model, gender, category, price, image, colors: productColors });

export const manualOrderCatalog: ManualCatalogProduct[] = [
  item(1,"090","GP Anti Clavo","Hombre",209,"/catalog/industrial/page-02.jpg",standard,"Industriales"),
  item(2,"070","Rayker 501","Hombre",199,"/catalog/industrial/page-03.jpg",standard,"Industriales"),
  item(3,"010","Tacoma","Hombre",179,"/catalog/industrial/page-04.jpg",standard,"Industriales"),
  item(4,"040","Jaguar","Hombre",189,"/catalog/industrial/page-05.jpg",standard,"Industriales"),
  item(5,"050","Chelse Boost","Hombre",189,"/catalog/industrial/page-07.jpg",standard,"Soldadores"),
  item(7,"156","Colorado","Hombre",179,"/catalog/industrial/page-09.jpg",standard,"Soldadores"),
  item(8,"030","Raichu 18K Electric","Hombre",179,"/catalog/industrial/page-11.jpg",standard,"Dieléctricos"),
  item(9,"040","Renur 18K Electric","Hombre",179,"/catalog/industrial/page-12.jpg",standard,"Dieléctricos"),
  item(10,"325","Robot","Hombre",159,"/catalog/industrial/page-14.jpg",standard,"Construcción"),
  item(11,"325","Ecot","Hombre",169,"/catalog/industrial/page-15.jpg",standard,"Construcción"),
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
  item(42,"405","Flex Dama","Dama",149,"/catalog/dama-sport-white/p25-v1.webp",dama),
  item(43,"255 D","Intruder Dama VI","Dama",149,"/catalog/dama-sport-white/p26-v1.webp",dama),
  item(44,"CROSS D","Cross Dama I","Dama",149,"/catalog/dama-sport-white/p27-v1.webp",dama),
  item(45,"AJÁ D","Cross Dama II","Dama",149,"/catalog/dama-sport-white/p28-v1.webp",dama),
  item(177,"250 D","Botín Intruder Dama","Dama",159,"/catalog/dama-intruder-botin/pink.png",dama),
];

export function normalizeCatalogSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "").toLowerCase();
}
