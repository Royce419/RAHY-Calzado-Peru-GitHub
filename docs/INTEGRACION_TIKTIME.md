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

Después de desplegar ambos proyectos, ejecuta la migración de RAHY para crear `rahy_payroll_rates`. El propietario podrá abrir **Administración → Equipo y permisos → Asistencia y pago mensual**, asignar un sueldo fijo a cada trabajador de TikTime y consultar el detalle diario. El correo se usa para indicar si también existe una cuenta RAHY, pero no es obligatorio.

La migración también crea `rahy_payroll_adjustments`. Desde el detalle diario, un día **Sin registro** permite guardar una asistencia manual con entrada, salida, refrigerio y observación. RAHY la identifica como **Asistencia manual**, la suma a los días y horas del mes y conserva intactos los datos originales de TikTime. Si TikTime luego recibe una jornada para esa fecha, prevalece el registro original de TikTime.

Cada trabajador de TikTime puede vincularse con **Propietario RAHY** o con una cuenta individual del equipo. El panel actualiza automáticamente las jornadas cada 30 segundos y, usando las auditorías existentes, muestra las acciones atribuidas en pedidos y calzados durante el mes. Una cuenta RAHY solo puede vincularse a un trabajador de TikTime para evitar atribuciones duplicadas.

El cálculo referencial de descuentos se guarda por trabajador y mes en `rahy_payroll_deductions`. Usa el valor día `sueldo mensual / 30` y el valor por minuto `valor día / minutos de la jornada diaria`. Los días, horas, minutos, jornada y observación son editables; el resultado muestra descuento estimado y pago neto, sin ejecutar pagos ni modificar el sueldo fijo.

## Sueldo y asistencia

El pago mostrado es el sueldo fijo mensual guardado. Las horas efectivas, horas extra, déficit y días sin registro son informativos y no descuentan ni incrementan automáticamente el sueldo. Los días sin registro consideran lunes a sábado transcurridos dentro del mes y excluyen las fechas futuras. Royce Kevin tiene un horario individual de 30 horas semanales: miércoles 10 horas y jueves, viernes, sábado y domingo 5 horas; lunes y martes quedan libres solamente para él. RAHY usa esa distribución para sus ausencias, déficit y horas extra sin cambiar el horario de los demás trabajadores. La conexión continúa siendo de solo lectura: las marcaciones originales deben realizarse en TikTime.
