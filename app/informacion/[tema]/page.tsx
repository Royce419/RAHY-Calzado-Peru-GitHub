import Link from "next/link";
import { notFound } from "next/navigation";
import { SHIPPING_POLICY, EXCHANGE_POLICY } from "../../../lib/store-policies";

const pages: Record<string, { title: string; sections: [string, string][] }> = {
  terminos: {title: "Términos y condiciones", sections: [
    ["Compra y disponibilidad", "Selecciona modelo, color y talla y revisa el importe de tu bolsa antes de registrar el pedido. La disponibilidad y el pago se validan durante la coordinación con RAHY Perú por WhatsApp."],
    ["Separación y pago", "Separa tu pedido con S/ 50 mediante Yape, o el total si es menor, y adjunta el comprobante. El pago se valida antes del despacho. El saldo se paga cuando el pedido llegue a destino; el medio de pago se coordina contigo."],
    ["Envíos", SHIPPING_POLICY], ["Cambios", EXCHANGE_POLICY],
    ["Comprobantes y atención", "Indica si necesitas boleta o factura y proporciona los datos correspondientes al coordinar tu compra. Para consultas o solicitudes de cambio, comunícate al WhatsApp 912 512 980. También puedes presentar un reclamo en nuestro Libro de Reclamaciones."],
  ]},
  promociones: {title: "Condiciones de promociones", sections: [
    ["Precio y productos participantes", "Cada promoción corresponde a los modelos y variantes indicados en la tienda. Revisa el precio vigente del producto y el total antes de registrar tu pedido."],
    ["Disponibilidad y condiciones", "La disponibilidad de modelos, colores y tallas se confirma al coordinar la compra. Consulta con RAHY Perú la vigencia y las condiciones específicas de una oferta antes de realizar el pago. Los costos de envío se coordinan por separado."],
  ]},
  privacidad: {title: "Política de privacidad", sections: [
    ["Datos para tu compra", "La tienda solicita los datos que proporcionas al registrar una cuenta, pedido o reclamación, como nombre, documento, teléfono, correo, destino y comprobante de pago. Se utilizan para gestionar tu solicitud, validar el pago, coordinar el envío y atender consultas."],
    ["Coordinación del servicio", "El envío se coordina con la agencia elegida. Al usar WhatsApp o un servicio externo, también se aplican las condiciones de ese proveedor. Evita incluir información que no sea necesaria para tu pedido en los comprobantes o mensajes."],
    ["Analítica de la tienda", "Usamos Google Analytics 4 para medir visitas, productos consultados y acciones de compra en la tienda pública. Google recibe datos técnicos del navegador e interacciones con productos. No enviamos desde esta integración nombres, documentos, teléfonos, correos, direcciones ni comprobantes. La medición no se instala en las páginas de administración o seguimiento. Puedes conocer cómo Google utiliza estos datos en policies.google.com/technologies/partner-sites."],
    ["Actividad de tu cuenta", "Si inicias sesión, RAHY Perú registra la fecha y el tipo de dispositivo de cada ingreso a tu cuenta y los modelos que abres mientras tu sesión está iniciada. Se usa para atención comercial y para conocer el interés en el catálogo, y solo la consulta el propietario de la tienda. No se registra lo que haces sin iniciar sesión. Puedes pedir que se elimine este historial con la consulta indicada abajo."],
    ["Consultas sobre tus datos", "Para consultar sobre el uso de tus datos o solicitar acceso, corrección o eliminación, contacta a RAHY Perú mediante WhatsApp al 912 512 980. Indica tu solicitud y los datos necesarios para identificarla."],
  ]},
  cookies: {title: "Cookies y almacenamiento", sections: [
    ["Sesión y bolsa de compra", "La tienda utiliza cookies de sesión para mantener el acceso a tu cuenta y almacenamiento local del navegador para recordar tu bolsa de compra."],
    ["Cookies de Analytics", "Google Analytics puede utilizar cookies para distinguir navegadores y medir sesiones e interacciones en la tienda. No activamos las señales de Google ni la personalización publicitaria. Puedes bloquear estas cookies desde tu navegador o utilizar el complemento de inhabilitación de Google Analytics disponible en tools.google.com/dlpage/gaoptout."],
    ["Administrar el almacenamiento", "Puedes borrar las cookies y los datos de este sitio desde la configuración de tu navegador. Al hacerlo, es posible que debas iniciar sesión nuevamente y que se borre la bolsa guardada. Si bloqueas las cookies de sesión, algunas funciones de cuenta pueden dejar de funcionar."],
  ]},
  uso: {title: "Uso del sitio", sections: [
    ["Explorar y comprar", "Abre Hombre o Mujer, elige una categoría y consulta los modelos disponibles. En cada modelo puedes seleccionar color y talla, revisar sus características y añadirlo a tu bolsa."],
    ["Información de productos", "Las fotografías sirven como referencia del modelo y color. Revisa la descripción y la guía de tallas y consulta cualquier duda antes de confirmar tu pedido."],
    ["Tu cuenta y seguimiento", "Mantén tus credenciales privadas y proporciona datos correctos al comprar. Puedes consultar el avance de tu pedido desde Seguir pedido y contactar a RAHY Perú para recibir ayuda."],
  ]},
};
export function generateStaticParams() { return Object.keys(pages).map(tema => ({tema})); }
export async function generateMetadata({params}: {params: Promise<{tema: string}>}) { const {tema} = await params; return {title: pages[tema]?.title || "Información"}; }
export default async function InformationPage({params}: {params: Promise<{tema: string}>}) {
  const {tema} = await params;
  const page = pages[tema]; if (!page) notFound();
  return <main className="rahyLegalPage"><Link href="/">← Volver a la tienda</Link><h1>{page.title}</h1><small>RAHY PERÚ</small>{page.sections.map(([title, text]) => <article key={title}><h2>{title}</h2><p>{text}</p></article>)}<nav aria-label="Información de RAHY">{Object.entries(pages).map(([slug, item]) => <Link key={slug} href={`/informacion/${slug}`} aria-current={slug === tema ? "page" : undefined}>{item.title}</Link>)}<Link href="/libro-de-reclamaciones">Libro de Reclamaciones</Link><a href="https://wa.me/51912512980">Atención por WhatsApp</a></nav></main>;
}
