# Configuración anterior de Vite/Sites

Estos archivos pertenecían a una plantilla anterior basada en Vite, vinext y ejemplos D1. Se trasladaron aquí el 9 de octubre de 2026 porque los comandos actuales de package.json utilizan Next.js y OpenNext y faltan las dependencias y archivos de esa plantilla.

Se conservan con su ruta original y una extensión adicional `.txt` para consultar el contenido sin que TypeScript, ESLint o VS Code los traten como código activo. No deben ejecutarse ni copiarse a la raíz sin adaptar su configuración.

- `vite.config.ts.txt`: configuración de Vite/Sites.
- `worker/index.ts.txt`: entrada del Worker de vinext.
- `scripts/`: instalación, compilación y entorno de Sites anteriores.
- `examples/d1/`: ejemplo de notas con D1.

Para trabajar con la aplicación actual, consulta [README.md](../../../README.md) y los comandos de package.json. El Worker actual se configura en wrangler.jsonc y se genera en .open-next.
