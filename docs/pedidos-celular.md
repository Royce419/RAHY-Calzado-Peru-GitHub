# Pedidos desde el celular

Ruta: `/admin-pedidos/movil`. También hay un enlace **Pedidos en el celular** en el panel de registro. Se usa la misma cuenta administrativa, de propietario o trabajador. El inicio de sesión devuelve a la vista móvil.

1. Busca por número de pedido, cliente, DNI o teléfono.
2. Filtra por envío o pago. **Todos** permite ver cualquier estado.
3. Toca **Ver pedido y cambiar estado**. Puedes revisar calzados, colores, tallas, cantidades, agencia, teléfono y guía.
4. Elige **Empacado**, **Enviado**, **En destino**, **Entregado** o **Retornado** para envío; **Debe** o **Pago concluido** para pago.
5. Espera el mensaje **Guardado en el registro**. La selección se guarda sin un botón adicional.

La pantalla registra el estado observado directamente, sin exigir completar el formulario de preparación del panel grande. No inventa revisiones de pares. Volver a Empacado o Retornado reinicia la preparación, igual que en el registro.

Los estados se escriben en `rahy_orders` mediante una ruta autenticada que acepta únicamente cambios de envío o pago. Se conserva el historial y la auditoría del trabajador. Los importes, abonos y comprobantes se gestionan en el panel completo: cambiar la etiqueta de pago no crea movimientos de caja.

El panel y el celular recargan los pedidos cada 15 segundos mientras están visibles y disponibles para actualizar; también al volver a la pantalla o recuperar conexión. El registro conserva sus pausas durante formularios y gestiones abiertas. El cambio del móvil se guarda inmediatamente en la base de datos. Si otra persona cambia el pedido a la vez, se informa del conflicto. No se guarda nada solo en el almacenamiento del teléfono.

Si falla la conexión, pulsa **Actualizar** para comprobar el estado antes de repetir el cambio. Los pedidos no desaparecen mientras se verifica la conexión. Un pedido abierto permanece visible aunque su nuevo estado ya no coincida con el filtro, hasta cerrar su detalle.

La ruta necesita publicarse junto con estos cambios. Las pruebas locales usan pedidos simulados; no se modificaron pedidos de producción durante el desarrollo.
