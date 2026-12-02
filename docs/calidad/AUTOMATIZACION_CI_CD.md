# Automatización de pruebas y CI/CD · RAHY Calzado Perú

Este documento corresponde al criterio **2. Automatización y CI/CD** de la T3. Describe las herramientas elegidas, el pipeline de GitHub Actions, el uso de Docker y la gestión de casos y evidencias.

## 1. Características del proyecto que guían la selección

| Característica | Consecuencia para las pruebas |
|---|---|
| Next.js 16 + TypeScript. Las pruebas importan los `.ts` directamente y dependen de la eliminación de tipos nativa de Node (disponible por defecto desde Node 22.18; con 22.13 fallan) | Conviene un *runner* nativo de Node y fijar una versión de Node que la soporte. Se usa 24.21.0. |
| Lógica crítica en `lib/` y rutas API en `app/api/` (precios, pedidos, cobros, sesiones, PDF firmados) | La mayor parte del riesgo se valida con pruebas unitarias y de API, sin navegador. |
| Persistencia en PostgreSQL (Neon) con transacciones, idempotencia y concurrencia | Las pruebas de integración necesitan un PostgreSQL real pero aislado y desechable. |
| Despliegue en Cloudflare/Vercel con secretos | El pipeline no debe depender de credenciales reales ni de servicios externos. |
| 109 casos CP-RP en `Matriz_Trazabilidad.xlsx`, ordenados por requisito (RF-01 a RF-28 y RNF-01 a RNF-04) | Cada ejecución automática debe poder relacionarse con su caso y requisito. |

## 2. Herramientas seleccionadas y justificación

| Herramienta | Uso | Por qué se eligió |
|---|---|---|
| **node:test** (`node --test`) + `tests/helpers/register-ts.mjs` | 467 pruebas unitarias/API y 102 de integración | Ya está integrado en Node 22, no agrega dependencias y ejecuta los `.ts` del proyecto mediante el cargador del repositorio. Genera reportes **JUnit** de forma nativa. *Nota: la matriz menciona «Jest»; la suite real usa node:test, que cumple el mismo rol.* |
| **PGlite** (`@electric-sql/pglite`) | Base PostgreSQL embebida en las pruebas de integración | Es PostgreSQL compilado a WebAssembly: permite probar transacciones, *rollback* y concurrencia con SQL real, en memoria, sin servidor ni credenciales. Cada archivo de prueba arranca una base limpia, por lo que la ejecución es reproducible. |
| **ESLint** y **TypeScript** (`tsc --noEmit`) | Análisis estático | Detectan errores de tipos y patrones peligrosos antes de ejecutar pruebas. |
| **GitHub Actions** | Orquestación CI/CD | El código ya está en GitHub; no requiere instalar ni mantener un servidor (Jenkins sí lo requiere). Ofrece *runners* Linux gratuitos, artefactos y resumen por ejecución. |
| **Docker** (`Dockerfile.pruebas`) | Ejecución reproducible de la suite completa | Fija el sistema operativo y la versión exacta de Node (24.21.0). La misma imagen corre en el pipeline y en cualquier computadora del equipo. |
| **Selenium** + **axe-core**, **k6**, **Chrome** (Web Vitals) | Aceptación E2E, accesibilidad, carga, rendimiento y estrés | Desde el 02/12/2026 se ejecutan en cada *push* (etapas 4 y 5) contra la app compilada y un arnés local con PGlite, sin producción. Ver `PIPELINE_CI_CD.md`. |
| **Semgrep**, **npm audit**, **OWASP ZAP** | Seguridad SAST, dependencias y DAST | Etapas 6 y 7, con puerta de seguridad (`scripts/ci/puerta-seguridad.mjs`). |

## 3. Pipeline (`.github/workflows/ci-pruebas.yml`)

> Actualizado el 02/12/2026: el pipeline tiene 12 etapas. El diagrama y los criterios de salida vigentes están en [PIPELINE_CI_CD.md](PIPELINE_CI_CD.md); el diagrama siguiente corresponde a la versión inicial.

Se ejecuta en cada `push`, en cada *pull request* hacia `main` y manualmente desde **Actions → CI pruebas RAHY → Run workflow**.

```
push / pull request
   │
   ├─ 1 · Análisis estático ── npm run lint · npm run typecheck
   │        │
   │        └─ 5 · Docker ───── docker build -f Dockerfile.pruebas · docker run (suite completa + trazabilidad)
   │
   ├─ 2 · Unitarias/API ────── npm run test:ci            → reportes/unitarias.xml
   ├─ 3 · Integración ──────── npm run test:integration:ci → reportes/integracion.xml
   │        │
   └────────┴─ 4 · Trazabilidad ─ npm run test:trazabilidad → resumen del job + CSV/JSON/MD
```

- Si una prueba falla, el job correspondiente falla y el *pull request* queda marcado en rojo.
- El job 4 también falla si un caso automatizado no tiene resultados (por ejemplo, si se borró o se renombró su archivo de prueba).
- Los reportes se guardan como **artefactos** de la ejecución (la trazabilidad se conserva 90 días).

## 4. Gestión de casos y evidencias (equivalente a TestLink)

TestLink necesita un servidor PHP + MySQL y que alguien actualice manualmente los resultados. En su lugar se usa una gestión **versionada en el propio repositorio y actualizada automáticamente**:

| Elemento de TestLink | Equivalente en RAHY |
|---|---|
| Proyecto / plan de pruebas | `Matriz_Trazabilidad.xlsx` (Registro de casos, Cobertura, Ejecución) |
| Repositorio de casos | `tests/casos/casos.json`, generado desde el Excel con `scripts/ci/exportar_casos.py` |
| Ejecución y resultado por caso | `scripts/ci/reporte-casos.mjs`: cruza los reportes JUnit con cada CP-RP y asigna su estado |
| Build / versión | Commit (`GITHUB_SHA`) y enlace a la ejecución incluidos en cada reporte |
| Evidencia adjunta | Artefactos `junit-*`, `evidencia-trazabilidad` y `evidencia-docker` de cada ejecución |

Estados que asigna el reporte:

| Estado | Significado |
|---|---|
| **Aprobado** | Todos los archivos de prueba vinculados al caso pasaron en esta ejecución. |
| **Lógica aprobada · UI pendiente** | La lógica pasó en CI; falta la aceptación en navegador (equivale a «Bloqueado» en la matriz). |
| **Fallido** | Al menos una prueba vinculada falló. El pipeline se detiene. |
| **No ejecutado** | El caso tiene archivos vinculados sin resultados. El pipeline se detiene. |
| **Histórico** | Evidencia TDD de la semana 7 (CP-RP-098 a 100), que no se repite en CI. |
| **Pendiente** | Caso sin herramienta automatizada todavía. Desde el 02/12/2026 ninguno: CP-RP-101 a 109 se ejecutan en las etapas 4 y 5. |
| **Fuera de alcance (sin navegador)** | Solo en la etapa Docker: casos que se prueban en Chrome (etapa 5). |

Cuando cambie la matriz:

```bash
pip install openpyxl
python scripts/ci/exportar_casos.py ruta/Matriz_Trazabilidad.xlsx
git add tests/casos/casos.json
```

## 5. Alcance y límites

- **Automatizado en CI:** 97 de 109 casos (90 aprobados por completo y 7 con la lógica aprobada en CI; su aceptación UI se ejecutó en navegador). Los códigos anteriores a la renumeración del 30/11/2026 están en la hoja «Equivalencias» de la matriz.
- **Casos no funcionales:** desde el 02/12/2026 los 9 casos (CP-RP-101 a 109) se ejecutan en el pipeline contra un arnés local; antes se ejecutaban a mano. Los 7 de aceptación UI conservan su estado «Lógica aprobada · UI pendiente»; la etapa 5 agrega una prueba E2E de compra completa en navegador.
- **Despliegue (CD):** el pipeline valida cada cambio, pero no despliega. El despliegue a Cloudflare o Vercel requiere secretos del propietario del proyecto, que no deben guardarse en el repositorio.

## 6. Cómo reproducir una ejecución

```bash
# Local (Node 22.18 o superior; verificado con 24.21.0)
npm ci
npm run lint && npm run typecheck
npm run test:ci && npm run test:integration:ci && npm run test:trazabilidad
# Resultados en reportes/ (unitarias.xml, integracion.xml, trazabilidad/)

# Docker (mismo entorno que en el pipeline)
docker build -f Dockerfile.pruebas -t rahy-pruebas .
docker run --rm -v "$PWD/reportes-docker:/app/reportes" rahy-pruebas
```
