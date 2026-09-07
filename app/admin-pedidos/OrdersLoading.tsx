export default function OrdersLoading() {
  return <section className="ordersLoading" role="status" aria-label="Cargando pedidos">
    <p>Preparando tus pedidos…</p>
    <div className="ordersLoadingStats" aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <div key={index} />)}</div>
    <div className="ordersLoadingRows" aria-hidden="true">{Array.from({ length: 4 }, (_, index) => <div key={index} />)}</div>
  </section>;
}
