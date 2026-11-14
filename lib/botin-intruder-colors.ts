/** Nombres asociados a las fotografías existentes de Botín Intruder. */
export const botinIntruderColors = [
  { name: "BLANCO AMARILLO", hex: "#f4f0df" },
  { name: "NEGRO TRANSFORMERS", hex: "#f0c719" },
  { name: "NEGRO HUESO", hex: "#242424" },
  { name: "VERDE HUESO", hex: "#776446" },
  { name: "AZULINO", hex: "#17489f" },
  { name: "NEGRO AMARILLO", hex: "#292929" },
  { name: "BLANCO TRANSFORMERS", hex: "#f3f3f1" },
  { name: "Negro y amarillo II", hex: "#e5ae21" },
  { name: "NEGRO ENTERO", hex: "#242424" },
  { name: "Blanco, gris y naranja", hex: "#f2744d" },
  { name: "Negro y rojo", hex: "#d62828" },
  { name: "BLANCO CAMUFLADO", hex: "#f4f4ef" },
  { name: "AMARILLO", hex: "#e5ae21" },
  { name: "HABANO", hex: "#9a6a45" },
  { name: "VERDE", hex: "#697052" },
  { name: "NEGRO HUESO", hex: "#242424" },
  { name: "AZUL", hex: "#253b59" },
  { name: "BLANCO ENTERO", hex: "#ffffff" },
  { name: "MARRON", hex: "#704e3d" },
];

export const botinIntruderImages = [
  ...Array.from({ length: 6 }, (_, i) => `/catalog/intruder-botin/download${i ? `-${i}` : ""}.webp`),
  ...["blanco-negro", "negro-amarillo", "negro-entero", "blanco-gris-naranja", "negro-rojo"].map(name => `/catalog/intruder-botin/${name}.webp`),
  ...["blanco-camuflado", "amarillo", "habano", "verde", "negro-hueso", "azul", "blanco-entero", "marron"].map(name => `/catalog/intruder-botin/nuevos/${name}.webp`),
];
