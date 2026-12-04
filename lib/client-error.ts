/**
 * FUNCIÓN PRINCIPAL: Normaliza el aviso de una pantalla que falló en el navegador.
 * Solo se acepta una lista fija de secciones para que nadie pueda generar avisos sin límite.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
const sections = new Set(["", "modelo", "compra-rapida", "descubre", "mi-cuenta", "mis-pedidos", "seguimiento", "seguimiento-pedido", "consulta-pedido", "libro-de-reclamaciones", "informacion", "administrador", "admin-pedidos", "admin-login"]);

/** «/modelo/180-raptor?x=1» → «/modelo». Cualquier otra ruta queda como «/otra». */
export function clientErrorSection(path: unknown) {
  if (typeof path !== "string" || path.length > 300 || !path.startsWith("/") || path.startsWith("//")) return "/otra";
  const section = path.split(/[/?#]/)[1]?.toLowerCase() ?? "";
  return sections.has(section) ? `/${section}` : "/otra";
}
