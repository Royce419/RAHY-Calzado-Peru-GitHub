# Pipeline CI/CD integral · RAHY Calzado Perú

Workflow: `.github/workflows/ci-pruebas.yml` (GitHub Actions). Se ejecuta en cada `push`, en cada *pull request* hacia `main` y manualmente desde **Actions → CI pruebas RAHY → Run workflow**.

Ninguna etapa usa producción ni credenciales: la app se compila sin `DATABASE_URL`, las pruebas de base de datos usan PostgreSQL embebido (PGlite) y las de navegador simulan las APIs en `localhost`.

## 1. Tipos de prueba integrados

| Tipo de prueba | Herramienta | Etapa | Qué verifica | Criterio de salida (bloquea) |
|---|---|---|---|---|
| Estática | ESLint, TypeScript | 1 | Reglas de código y tipos | Cualquier error |
| Unitarias y de API | node:test | 2 | Lógica de `lib/` y rutas `app/api/` con dependencias simuladas | Cualquier prueba fallida |
| Integración | node:test + PGlite | 3 | Transacciones, idempotencia, concurrencia y sesiones con SQL real | Cualquier prueba fallida |
| Seguridad funcional | node:test | 2 y 3 | Permisos, sesiones, CSRF, límite de intentos, comprobantes, enlaces firmados | Cualquier prueba fallida |
| Carga | k6 + arnés local | 4 | CP-RP-101 a 103: 50–100 usuarios concurrentes | Umbrales p95, tasa de error y verificaciones |
| Rendimiento | k6, benchmark PGlite, Chrome | 4 y 5 | CP-RP-104 a 106: Web Vitals, caché fría/caliente, paginación | Umbrales del caso |
| Estrés | k6 + arnés local | 4 | CP-RP-107 a 109: saturación a 400 usuarios, pool, archivos | Recuperación y ausencia de datos corruptos |
| Aceptación / funcional E2E | Selenium + Chrome headless | 5 | Compra completa en la interfaz real compilada | Cualquier paso fallido |
| Accesibilidad | axe-core 4.13 | 5 | WCAG 2.0/2.1/2.2 A y AA en 6 pantallas, teclado, reflow 320 px | Violaciones de impacto crítico |
| Seguridad SAST | Semgrep (OWASP Top 10, JS, TS, React) | 6 | Código fuente y workflow | Hallazgos de severidad ERROR |
| Dependencias | npm audit | 6 | Paquetes de producción | Vulnerabilidades high o critical |
| Seguridad DAST | OWASP ZAP baseline | 7 | App compilada en ejecución (análisis pasivo) | Alertas de riesgo alto |

Las violaciones de accesibilidad serias, los hallazgos SAST de advertencia, las dependencias moderadas y las alertas ZAP medias o bajas **no bloquean**: se publican en el resumen de la ejecución y en los artefactos, y pasan al backlog de mejora priorizado.

## 2. Etapas del pipeline

```
push / pull request / manual
   │
   ├─ 1 · Análisis estático ───────── lint · typecheck
   │      ├─ 9 · Docker ──────────── suite sin navegador en contenedor + trazabilidad (--sin-navegador)
   │      └─ 11 · Estabilidad ────── 5 corridas de la suite (pruebas inestables)
   ├─ 2 · Unitarias y API ────────── reportes/unitarias.xml
   ├─ 3 · Integración (PGlite) ───── reportes/integracion.xml
   ├─ 4 · Carga/rendimiento/estrés ─ k6 + arnés → reportes/no-funcionales.xml + JSON por caso
   ├─ 5 · Aceptación + a11y + Web Vitals ─ build · start · Selenium · axe · Chrome → reportes/e2e.xml
   ├─ 6 · SAST + dependencias ───── Semgrep (JSON + SARIF) · npm audit → puerta de seguridad
   ├─ 7 · DAST ─────────────────── build · start · OWASP ZAP baseline → puerta de seguridad
   ├─ 10 · Cobertura (c8) ───────── HTML + LCOV
   │
   ├─ 8 · Trazabilidad CP-RP ─────── cruza los JUnit de 2, 3, 4 y 5 con los 109 casos de la matriz
   └─ 12 · Métricas de calidad ───── consolida cobertura, aprobación, estabilidad y trazabilidad
```

| Etapa | Artefacto de evidencia (90 días) |
|---|---|
| 2, 3, 4, 5 | `junit-unitarias`, `junit-integracion`, `junit-no-funcionales`, `junit-e2e` |
| 4 | `evidencia-no-funcionales`: resumen k6 y JSON por caso (`cp-rp-1xx.json`) con p50/p90/p95, error y umbrales |
| 5 | `evidencia-aceptacion`: capturas de cada paso, `axe_*.json`, `resumen-accesibilidad.json`, Web Vitals |
| 6 | `evidencia-seguridad-sast`: `semgrep.json`, `semgrep.sarif`, `npm-audit.json`, resumen |
| 7 | `evidencia-seguridad-dast`: `zap.html`, `zap.json`, `zap.md`, resumen |
| 8 | `evidencia-trazabilidad`: estado de cada CP-RP en CSV, JSON y MD |
| 9 | `evidencia-docker` |
| 10 | `cobertura-html-lcov` |
| 11 | `junit-estabilidad` |
| 12 | `metricas-calidad` |

Cada etapa con puerta escribe además su tabla en el **resumen de la ejecución** de GitHub Actions.

## 3. Cómo se integraron las pruebas no funcionales y de aceptación

- **Arnés local** (`tests/nonfunctional/harness.mjs`): carga las rutas reales `app/api/catalog`, `app/api/orders` y `app/api/orders/guest` sobre PGlite con 120 productos sembrados. k6 apunta al arnés, nunca a rahy-peru.com.
- **Un archivo por caso** (`tests/nonfunctional/cp-rp-1xx.nonfunctional.mjs`, `tests/e2e/cp-rp-104.e2e.mjs`): cada uno declara su `test()` para que el JUnit lo atribuya al caso y la trazabilidad lo marque Aprobado o Fallido. `k6-runner.mjs` arranca el arnés en un puerto libre, ejecuta k6, guarda la evidencia y verifica los umbrales.
- **Aceptación** (`tests/e2e/aceptacion-compra.e2e.mjs`): ejecuta `tests/functional/field_practice_13_selenium.py` contra la app compilada; sólo catálogo, sesión y confirmación se simulan en `localhost`.
- `scripts/ci/exportar_casos.py` respeta estos archivos dedicados al regenerar `casos.json` desde el Excel.

## 4. Cobertura del OWASP Top 10 (2021)

| Categoría | Cómo se prueba | Cobertura |
|---|---|---|
| A01 Control de acceso roto | Unitarias/integración: permisos de personal, sesiones vencidas/revocadas, acceso a catálogo y pedidos, seguimiento anónimo (CP-RP-026 a 030, 047, 055, 067, 075, 088 a 092); ZAP pasivo | Alta en lógica; DAST solo pasivo |
| A02 Fallos criptográficos | Respaldo cifrado, enlaces PDF firmados, TOTP (CP-RP-031 a 035, 093); Semgrep `gcm-no-tag-length` | Alta. Hallazgo SAST corregido |
| A03 Inyección | Semgrep (reglas de inyección JS/TS); SQL parametrizado por plantillas; rechazo de MIME falso y SVG (CP-RP-056) | Media: ZAP baseline no ejecuta ataques activos |
| A04 Diseño inseguro | Idempotencia con `request_key` (CP-RP-103), límite de intentos (CP-RP-051), saturación controlada del pool (CP-RP-108) | Media |
| A05 Configuración incorrecta | ZAP baseline (cabeceras, cookies), cross-site y límite de cuerpo (CP-RP-057) | Media |
| A06 Componentes vulnerables | npm audit en cada ejecución | Alta. `cross-spawn` corregido; `nodemailer` pendiente |
| A07 Fallos de identificación y autenticación | Contraseñas, Google, sesiones, cambio de contraseña (CP-RP-049 a 052, 089, 090) | Alta |
| A08 Integridad de software y datos | `npm ci` con lockfile; Semgrep `github-actions-mutable-action-tag`; respaldo con detección de manipulación | Media. Fijar acciones por SHA queda en backlog |
| A09 Registro y monitoreo | Auditoría de anulación y de revocación global (CP-RP-047, 090) | Baja: requiere revisión de incidentes, fuera del alcance automatizado |
| A10 SSRF | No hay pruebas específicas | Fuera de alcance: la app no descarga URLs proporcionadas por el usuario |

## 5. Ejecutar en local

```bash
npm ci
npm run lint && npm run typecheck
npm run test:ci && npm run test:integration:ci
npm run test:nonfunctional          # requiere k6
npm run build && npm run start -- -H 127.0.0.1 -p 3108 &
PYTHON=python3 npm run test:e2e     # requiere Chrome y pip install -r tests/functional/requirements-semana13.txt
npm run test:trazabilidad
```

Docker (sin navegador): `docker build -f Dockerfile.pruebas -t rahy-pruebas . && docker run --rm -v "$PWD/reportes:/app/reportes" rahy-pruebas`.
