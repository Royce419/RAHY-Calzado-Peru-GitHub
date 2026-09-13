/**
 * FUNCIÓN PRINCIPAL: Presentación temporal mientras se cargan los pedidos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
export default function OrdersLoading() {
  return <section className="ordersLoading" role="status" aria-label="Cargando pedidos">
    <div className="ordersLoadingStats" aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <div key={index} />)}</div>
    <div className="ordersLoadingRows" aria-hidden="true">{Array.from({ length: 4 }, (_, index) => <div key={index} />)}</div>
  </section>;
}
