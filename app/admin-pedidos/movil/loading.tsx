import styles from "./mobile-orders.module.css";

export default function LoadingMobileOrders() {
  return <main className={styles.page}><div className={styles.heading}><small>RAHY PERÚ</small><h1>Mis pedidos</h1><p role="status">Cargando tus pedidos…</p></div></main>;
}
