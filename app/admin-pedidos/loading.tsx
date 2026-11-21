import OrdersLoading from "./OrdersLoading";
import "./admin-panel.css";
import "../administrador/admin-shell.css";

export default function LoadingOrdersWorkspace() {
  return <main className="adminRouteLoading adminRouteLoadingStandalone" role="status" aria-label="Cargando gestión de pedidos" aria-busy="true">
    <header><small>RAHY PERÚ · PEDIDOS</small><h1>Preparando los pedidos…</h1><p>Validando el acceso y cargando la información más reciente.</p></header>
    <OrdersLoading/>
  </main>;
}
