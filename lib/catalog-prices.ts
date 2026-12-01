import { infiCatalog, infiDamaCatalog } from "./infi-catalog";
import { botin028HombreCatalog, botin028DamaCatalog } from "./botin-028-catalog";
import { timTbrDamaCatalog } from "./tim-tbr-dama-catalog";
import { maxusCatalog } from "./maxus-catalog";
import { versage525Catalog } from "./versage-525-catalog";
import { botinVersage556Catalog } from "./botin-versage-556-catalog";
import { k3Catalog } from "./k3-catalog";
import { keneddyCatalog } from "./keneddy-catalog";
/**
 * FUNCIÓN PRINCIPAL: Resolución de precios e identificadores del catálogo para validar compras.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { ecot485Catalog } from "./ecot-485-catalog";
import { tundraCatalog } from "./tundra-catalog";
import { raptorDamaCatalog } from "./raptor-dama-catalog";
import { raptorProDamaCatalog } from "./raptor-pro-dama-catalog";
import { raptor851DamaCatalog } from "./raptor-851-dama-catalog";
import { maxus886DamaCatalog } from "./maxus-886-dama-catalog";
import { blezz852DamaCatalog } from "./blezz-852-dama-catalog";

const prices = new Map<number, number>([
  [infiDamaCatalog.id, infiDamaCatalog.price],
  [infiCatalog.id, infiCatalog.price],
  [botin028HombreCatalog.id, botin028HombreCatalog.price],
  [botin028DamaCatalog.id, botin028DamaCatalog.price],
  [timTbrDamaCatalog.id, timTbrDamaCatalog.price],
  [k3Catalog.id, k3Catalog.price],
  [keneddyCatalog.id, keneddyCatalog.price],
  [botinVersage556Catalog.id, botinVersage556Catalog.price],
  [versage525Catalog.id, versage525Catalog.price],
  [maxusCatalog.id, maxusCatalog.price],
  [ecot485Catalog.id, ecot485Catalog.price],
  [raptorProDamaCatalog.id, raptorProDamaCatalog.price],
  [raptor851DamaCatalog.id, raptor851DamaCatalog.price],
  [maxus886DamaCatalog.id, maxus886DamaCatalog.price],
  [blezz852DamaCatalog.id, blezz852DamaCatalog.price],
  [raptorDamaCatalog.id, raptorDamaCatalog.price],
  [tundraCatalog.id, tundraCatalog.price],
  [1,209],[2,199],[3,179],[4,189],[5,189],[6,179],[7,179],[8,179],[9,179],[10,159],
  [11,169],[12,169],[13,179],[14,159],[15,169],[16,159],[17,149],[18,359],[19,359],[20,159],
  [21,159],[22,159],[23,159],[24,159],[25,159],[27,159],[28,159],[30,159],[31,169],
  [32,149],[33,169],[34,169],[35,169],[36,179],[37,149],[38,149],[39,149],[40,149],[41,149],
  [42,149],[43,149],[44,149],[45,149],[46,179],[47,179],[48,149],[49,149],[50,149],[51,169],
  [52,169],[53,599],[54,649],[55,679],[56,679],[57,679],[58,679],[59,679],[60,749],[61,749],
  [62,749],[63,599],[64,719],[65,719],[66,719],[67,749],[68,679],[69,599],[70,569],[71,719],
  [72,719],[73,719],[74,749],[75,569],[76,569],[77,569],[78,549],[79,699],[80,589],[81,619],
  [82,569],[83,569],[84,569],[85,629],[86,629],[87,629],[88,569],[89,619],[90,639],[91,619],
  [92,579],[93,689],[94,649],[95,539],[96,549],[97,549],[98,569],[99,569],[100,569],[101,539],
  [102,549],[103,649],[104,649],[105,579],[106,579],[107,549],[108,549],[109,549],[110,549],[111,519],
  [112,579],[113,579],[114,579],[115,579],[116,579],[117,629],[118,629],[119,579],[120,579],[121,579],
  [122,549],[123,539],[124,539],[125,529],[126,529],[127,539],[128,449],[129,539],[130,429],[131,419],
  [132,469],[133,449],[134,449],[135,529],[136,479],[137,459],[138,529],[139,529],[140,529],[141,509],
  [142,499],[143,499],[144,499],[145,529],[146,489],[147,509],[148,509],[149,509],[150,509],[151,509],
  [152,509],[153,509],[154,509],[155,569],[156,569],[157,569],[158,569],[159,599],[160,599],[161,509],
  [162,509],[163,509],[164,579],[165,529],[166,569],[167,569],[168,569],[169,549],[170,549],[171,549],
  [172,549],[173,549],[174,519],[175,589],[176,169],[177,159],
]);

export function baseProductId(id: number) {
  if (id >= 3000 + infiDamaCatalog.id * 20 && id < 3000 + (infiDamaCatalog.id + 1) * 20) return infiDamaCatalog.id;
  if (id >= 2000 + infiCatalog.id * 20 && id < 2000 + (infiCatalog.id + 1) * 20) return infiCatalog.id;
  if (id >= 2000 + botin028HombreCatalog.id * 20 && id < 2000 + (botin028HombreCatalog.id + 1) * 20) return botin028HombreCatalog.id;
  if (id >= 2000 + k3Catalog.id * 20 && id < 2000 + (k3Catalog.id + 1) * 20) return k3Catalog.id;
  if (id >= 2000 + keneddyCatalog.id * 20 && id < 2000 + (keneddyCatalog.id + 1) * 20) return keneddyCatalog.id;
  if (id >= 2000 + botinVersage556Catalog.id * 20 && id < 2000 + (botinVersage556Catalog.id + 1) * 20) return botinVersage556Catalog.id;
  if (id >= 2000 + versage525Catalog.id * 20 && id < 2000 + (versage525Catalog.id + 1) * 20) return versage525Catalog.id;
  if (id >= 2000 + maxusCatalog.id * 20 && id < 2000 + (maxusCatalog.id + 1) * 20) return maxusCatalog.id;
  if (id >= 1_000_000) return Math.floor(id / 100) * 100;
  if (id >= 2000 + ecot485Catalog.id * 20 && id < 2000 + (ecot485Catalog.id + 1) * 20) return ecot485Catalog.id;
  if (id >= 5560 && id < 5580) return tundraCatalog.id;
  if (id >= 3000 + timTbrDamaCatalog.id * 20 && id < 3000 + (timTbrDamaCatalog.id + 1) * 20) return timTbrDamaCatalog.id;
  if (id >= 6540 && id < 6560) return 177;
  if (id >= 5520 && id < 5540) return 176;
  if (id >= 4000) return Math.floor((id - 4000) / 20);
  if (id >= 3000) return Math.floor((id - 3000) / 20);
  if (id >= 2000) return Math.floor((id - 2000) / 20);
  return id;
}

export function catalogPrice(productId: number) {
  return prices.get(baseProductId(productId));
}
