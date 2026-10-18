import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Collection from "./Collection";
import styles from "./descubre.module.css";

export const metadata: Metadata = {
  title: "Descubre RAHY · Trabajo, ciudad y aventura",
  description: "Conoce RAHY Perú. Explora calzado industrial, sport y trekking para dama y caballero. Consulta modelos y compra en nuestra tienda.",
  alternates: { canonical: "/descubre" },
  openGraph: {
    title: "RAHY Perú · Tu próximo paso empieza aquí",
    description: "Trabajo, ciudad y aventura. Descubre nuestros modelos y encuentra tu próximo par.",
    url: "/descubre", type: "website", locale: "es_PE",
    images: [{ url: "/rahy-social-cover-2026.png", width: 1200, height: 630, alt: "RAHY Perú · Calzado para el trabajo y la aventura" }],
  },
};

const whatsapp = `https://wa.me/51912512980?text=${encodeURIComponent("Hola RAHY Perú, vi su página y quiero ayuda para elegir un calzado.")}`;

export default function DiscoverPage() {
  return (
    <main className={styles.page}>
      <a className={styles.skip} href="#coleccion">Ir a los modelos</a>
      <header className={styles.header}>
        <Link href="/" aria-label="RAHY Perú, ir a la tienda"><Image src="/rahy-navbar-logo.webp" alt="RAHY Perú" width={180} height={60} priority unoptimized /></Link>
        <nav aria-label="Navegación de presentación"><a href="#coleccion">Modelos</a><a href="#como-comprar">Cómo comprar</a><Link className={styles.navShop} href="/#catalogo">Ir a la tienda <span aria-hidden="true">↗</span></Link></nav>
      </header>

      <section className={styles.hero} aria-labelledby="descubre-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>RAHY PERÚ / TRABAJO · CIUDAD · AVENTURA</p>
          <h1 id="descubre-title">Tu próximo paso<br /><span>empieza aquí.</span></h1>
          <p>Para la jornada de trabajo, tus planes de siempre y los caminos que vienen. Encuentra tu próximo par en RAHY.</p>
          <div className={styles.actions}><a className={styles.primary} href="#coleccion">Explorar modelos <span aria-hidden="true">↓</span></a><a className={styles.secondary} href={whatsapp} target="_blank" rel="noopener noreferrer">Te ayudamos a elegir ↗</a></div>
          <span className={styles.heroNote}>Calzado industrial, sport y trekking · Dama y caballero</span>
        </div>
        <div className={styles.heroVisual}><Image src="/portada-rahy-rocas.png" alt="Selección de calzado RAHY: zapatilla negra y amarilla, bota marrón y botín gris sobre rocas." width={1536} height={1024} priority sizes="(max-width: 800px) 100vw, 55vw" /><span>HECHOS PARA ACOMPAÑAR TUS PASOS</span></div>
      </section>

      <div className={styles.strip} aria-label="Compra con atención directa"><span>Envíos a todo el Perú</span><span>Asesoría por WhatsApp</span><span>Compra desde nuestra tienda</span></div>

      <section id="coleccion" className={styles.section} aria-labelledby="collection-title">
        <div className={styles.sectionHead}><div><p className={styles.eyebrow}>ENCUENTRA TU ESTILO</p><h2 id="collection-title">Un par para cada plan.</h2></div><Link href="/#catalogo">Explorar todo el catálogo ↗</Link></div>
        <div className={styles.collections}>
          <Link href="/?genero=Hombre&categoria=Industriales#catalogo"><span>01 / TRABAJO</span><h3>Tu jornada.<br /> Tu calzado.</h3><p>Explora la colección industrial.</p><b>Ver industriales ↗</b></Link>
          <Link href="/?genero=Hombre&categoria=Sport#catalogo"><span>02 / DÍA A DÍA</span><h3>Muévete<br /> a tu manera.</h3><p>Descubre los modelos sport.</p><b>Ver sport ↗</b></Link>
          <Link href="/?genero=Dama#catalogo"><span>03 / DAMA</span><h3>Elige tu<br /> próximo par.</h3><p>Conoce la colección para dama.</p><b>Ver colección ↗</b></Link>
        </div>
        <Collection />
      </section>

      <section id="como-comprar" className={`${styles.section} ${styles.how}`} aria-labelledby="how-title">
        <div><p className={styles.eyebrow}>DE LA PANTALLA A TUS PIES</p><h2 id="how-title">Elige. Consulta.<br />Da el siguiente paso.</h2><a className={styles.primary} href={whatsapp} target="_blank" rel="noopener noreferrer">Conversar con RAHY ↗</a></div>
        <ol><li><span>01</span><div><h3>Encuentra tu modelo</h3><p>Entra a la tienda y revisa los colores, tallas y precio del calzado que te gusta.</p></div></li><li><span>02</span><div><h3>Completa tu pedido</h3><p>Elige tus opciones, añade el producto a la bolsa y sigue las indicaciones de compra.</p></div></li><li><span>03</span><div><h3>Coordinamos contigo</h3><p>Te atendemos por WhatsApp para resolver dudas y coordinar el envío.</p></div></li></ol>
      </section>

      <section className={styles.finalCta} aria-labelledby="next-title"><p className={styles.eyebrow}>EL SIGUIENTE PASO ES TUYO</p><h2 id="next-title">Encuentra ese par.</h2><Link className={styles.primary} href="/#catalogo">Visitar la tienda RAHY ↗</Link><p>¿Tienes dudas de talla o modelo? <a href={whatsapp} target="_blank" rel="noopener noreferrer">Escríbenos.</a></p></section>

      <footer className={styles.footer}><Link href="/">RAHY <span>PERÚ</span></Link><p>Trabajo. Ciudad. Aventura.</p><div><Link href="/#envios">Envíos</Link><Link href="/informacion/privacidad">Privacidad</Link><Link href="/libro-de-reclamaciones">Libro de Reclamaciones</Link></div><small>© {new Date().getFullYear()} RAHY Perú</small></footer>
    </main>
  );
}
