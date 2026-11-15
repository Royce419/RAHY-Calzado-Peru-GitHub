# Integración TikTime y RAHY

RAHY consulta un reporte mensual de solo lectura en TikTime. La integración no permite crear, editar ni borrar marcaciones.

## Configuración

Usa el mismo secreto largo y aleatorio en ambos proyectos.

En TikTime Cloudflare:

```bash
cd cloudflare
npx wrangler secret put RAHY_INTEGRATION_SECRET
```

En las variables privadas del servidor de RAHY:

```env
TIKTIME_API_URL=https://tiktime-rk.pages.dev
TIKTIME_COMPANY_CODE=codigo-de-la-empresa
TIKTIME_RAHY_SECRET=el-mismo-secreto-de-tiktime
```

`TIKTIME_COMPANY_CODE` puede dejarse vacío cuando se usa el negocio principal de TikTime. Ninguna de estas variables debe llevar el prefijo `NEXT_PUBLIC_`.

Después de desplegar ambos proyectos, ejecuta la migración de RAHY para crear `rahy_payroll_rates`. El propietario podrá abrir **Administración → Equipo y permisos → Horas y pago mensual**, asignar una tarifa por hora a cada trabajador de TikTime y consultar el total del mes. El correo se usa para indicar si también existe una cuenta RAHY, pero no es obligatorio para calcular el pago.

## Regla de cálculo

El pago mostrado es `segundos efectivos × tarifa por hora ÷ 3600`, redondeado una sola vez al céntimo. Bonos, descuentos, impuestos y beneficios laborales no forman parte de este cálculo.
