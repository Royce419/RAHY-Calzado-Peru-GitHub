export type Complaint = {
  fullName: string; documentType: string; document: string; address: string;
  email: string; phone: string; minor: boolean; representative: string;
  kind: string; productType: string; product: string; amount: string;
  order: string; detail: string; request: string;
};

export function parseComplaint(value: unknown): Complaint {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Formulario inválido.");
  const data = value as Record<string, unknown>;
  const field = (name: string, label: string, max: number, required = true) => {
    const text = typeof data[name] === "string" ? data[name].trim() : "";
    if ((required && !text) || text.length > max) throw new Error(`Revisa el campo ${label}.`);
    return text;
  };
  const fullName = field("fullName", "nombre", 160);
  const documentType = field("documentType", "tipo de documento", 20);
  const document = field("document", "documento", 20);
  if (!["DNI", "CE", "Pasaporte"].includes(documentType) || (documentType === "DNI" ? !/^\d{8}$/.test(document) : !/^[a-zA-Z0-9-]{4,20}$/.test(document))) throw new Error("Revisa tu documento de identidad.");
  const email = field("email", "correo", 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Ingresa un correo válido.");
  const phone = field("phone", "teléfono", 30);
  if (!/^[+\d ()-]{6,30}$/.test(phone)) throw new Error("Revisa tu teléfono.");
  const kind = field("kind", "tipo de solicitud", 20);
  const productType = field("productType", "tipo de bien", 20);
  if (!["Reclamo", "Queja"].includes(kind) || !["Producto", "Servicio"].includes(productType)) throw new Error("Selecciona el tipo de solicitud y de bien.");
  const amount = field("amount", "monto reclamado", 15, false);
  if (amount && !/^\d{1,8}(\.\d{1,2})?$/.test(amount)) throw new Error("Revisa el monto reclamado.");
  const minor = data.minor === true;
  const representative = field("representative", "padre, madre o representante", 500, minor);
  if (data.accepted !== true) throw new Error("Confirma los datos de tu solicitud.");
  return {fullName, documentType, document, email, phone, kind, productType, amount, minor, representative,
    address: field("address", "domicilio", 400), product: field("product", "bien contratado", 1000),
    order: field("order", "pedido", 80, false), detail: field("detail", "detalle", 5000), request: field("request", "pedido del consumidor", 3000)};
}

export const complaintLabels: Record<keyof Complaint, string> = {
  fullName: "Nombre completo", documentType: "Tipo de documento", document: "Documento",
  address: "Domicilio", email: "Correo de respuesta", phone: "Teléfono", minor: "Menor de edad",
  representative: "Padre, madre o representante: nombre, documento y contacto", kind: "Tipo de solicitud",
  productType: "Tipo de bien", product: "Descripción del bien contratado", amount: "Monto reclamado (S/)",
  order: "Número de pedido o comprobante", detail: "Detalle del reclamo o queja", request: "Pedido del consumidor",
};
