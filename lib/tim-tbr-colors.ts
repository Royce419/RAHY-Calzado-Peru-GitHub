/** Tim TBR: seis colores originales y tres variantes adicionales. */
export const timTbrColors = [
  { name: "AMARILLO", hex: "#e5ae21" },
  { name: "PLOMO", hex: "#55595d" },
  { name: "VERDE", hex: "#697052" },
  { name: "HABANO", hex: "#9a6a45" },
  { name: "NEGRO ENTERO", hex: "#242424" },
  { name: "HUESO", hex: "#d8cfbb" },
  { name: "HABANO NEGRO", hex: "#d99e28" },
  { name: "NEGRO LISO", hex: "#242424" },
  { name: "GALLETA", hex: "#e5ae21" },
];

export const timTbrImages = [
  ...Array.from({ length: 6 }, (_, i) => `/catalog/hombre-sport-white/p18-v${i + 1}.webp`),
  ...["habano-negro-derecha", "negro-clasico", "amarillo-clasico"].map(name => `/catalog/tim-tbr/${name}.webp`),
];
