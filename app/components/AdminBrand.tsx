/**
 * FUNCIÓN PRINCIPAL: Logotipo administrativo reutilizable, con variantes para fondos oscuros y pantallas pequeñas.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import styles from "./AdminBrand.module.css";

export default function AdminBrand({ inverse = false, compact = false, label = "CALZADO PERÚ" }: { inverse?: boolean; compact?: boolean; label?: string }) {
  return <div className={`${styles.brand} ${inverse ? styles.inverse : ""} ${compact ? styles.compact : ""}`}>
    <span className={styles.logoFrame}>
      <img src="/rahy-navbar-logo.png" alt="RAHY" width={180} height={60} />
    </span>
    <span className={styles.subtitle}>{label}</span>
  </div>;
}
