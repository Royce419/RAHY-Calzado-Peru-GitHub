/**
 * FUNCIÓN PRINCIPAL: Configuración y verificación de la autenticación adicional del cliente.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
// Retired endpoint: older clients cannot enable the removed second factor.
function retired() {
  return Response.json(
    { error: "Esta función ya no está disponible. Ingresa con tu correo y contraseña." },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}

export const GET = retired;
export const POST = retired;
export const PATCH = retired;
export const DELETE = retired;
