import styles from "./AdminBrand.module.css";

export default function AdminBrand({ inverse = false }: { inverse?: boolean }) {
  return <div className={`${styles.brand} ${inverse ? styles.inverse : ""}`}><span className={styles.mark} aria-hidden="true">R</span><span>RAHY<span className={styles.subtitle}>CALZADO PERÚ</span></span></div>;
}
