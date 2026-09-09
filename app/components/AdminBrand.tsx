import styles from "./AdminBrand.module.css";

export default function AdminBrand({ inverse = false, label = "CALZADO PERÚ" }: { inverse?: boolean; label?: string }) {
  return <div className={`${styles.brand} ${inverse ? styles.inverse : ""}`}>
    <span className={styles.logoFrame}>
      <img src="/rahy-navbar-logo.png" alt="RAHY" width={180} height={60} />
    </span>
    <span className={styles.subtitle}>{label}</span>
  </div>;
}
