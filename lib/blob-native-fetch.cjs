/**
 * FUNCIÓN PRINCIPAL: Adaptación de las llamadas de Vercel Blob al fetch nativo usado en el despliegue.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
exports.fetch = (...args) => globalThis.fetch(...args);
