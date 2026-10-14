# Consulta de clientes en cotizaciones

Al completar el DNI o RUC, una consulta automática tras 800 ms completa el nombre del cliente (8 dígitos) o la razón social (11 dígitos). Los datos siguen siendo editables y se guardan con la cotización al pulsar Guardar. Para clientes de cotizaciones anteriores se recuperan teléfono y lugar de entrega si están vacíos. Para RUC se usa la dirección fiscal disponible cuando no hay lugar de entrega: verifica que sea el destino correcto. Decolecta no proporciona teléfono para estas consultas. El botón Buscar permite reintentar.

La integración usa Decolecta, un proveedor externo de consultas SUNAT/RENIEC:
- RUC: https://decolecta.gitbook.io/docs/servicios/integrations
- DNI: https://decolecta.gitbook.io/docs/servicios/integrations-2

Para activar, configura `DECOLECTA_API_TOKEN` en el servidor y reinicia la aplicación. En desarrollo se puede añadir a `.env.local`; en producción debe añadirse como secreto del entorno de despliegue. Nunca uses el prefijo NEXT_PUBLIC ni guardes el token en Git. El token debe tener acceso a ambas consultas y saldo/cuota disponible según el proveedor.

Sin token o si falla el proveedor, el formulario permite completar el nombre manualmente. El endpoint requiere sesión del propietario, valida el origen y no almacena en caché los datos consultados. La conexión real queda pendiente de configurar las credenciales.
