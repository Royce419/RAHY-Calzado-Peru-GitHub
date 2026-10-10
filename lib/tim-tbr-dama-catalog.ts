/** TIM TBR D: fotografías del modelo de dama sobre fondo blanco. */
export const timTbrDamaCatalog = {
  id: 187,
  code: "530 D",
  model: "TIM TBR D",
  price: 179,
  colors: [
    { name: "Marrón", hex: "#70523e", file: "marron" },
    { name: "Negro", hex: "#242424", file: "negro" },
    { name: "Amarillo", hex: "#dfa72e", file: "amarillo" },
    { name: "Rosado", hex: "#d49a8c", file: "rosado" },
    { name: "Hueso", hex: "#cec1a5", file: "hueso" },
    { name: "Habano", hex: "#b5802d", file: "habano" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/tim-tbr-dama-perfil/${file}.webp` })),
};
