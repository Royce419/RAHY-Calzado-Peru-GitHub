export default function AdministrationLoading() {
  return <main className="adminRouteLoading" role="status" aria-label="Cargando administración" aria-busy="true">
    <header><small>ADMINISTRACIÓN</small><h1>Preparando el panel…</h1><p>Actualizando ventas, clientes y recursos del sistema.</p></header>
    <div className="adminRouteLoadingCards" aria-hidden="true">{Array.from({length:4},(_,index)=><i key={index}/>)}</div>
    <div className="adminRouteLoadingRows" aria-hidden="true">{Array.from({length:4},(_,index)=><i key={index}/>)}</div>
  </main>;
}
