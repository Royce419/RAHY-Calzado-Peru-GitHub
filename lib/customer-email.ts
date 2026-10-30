/**
 * FUNCIÓN PRINCIPAL: Envío del correo de recuperación mediante el servicio configurado.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import nodemailer from "nodemailer";

export function recoveryEmailConfigured() {
  if (process.env.GMAIL_USER || process.env.GMAIL_APP_PASSWORD) {
    return Boolean(process.env.GMAIL_USER?.trim() && process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, ""));
  }
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendRecoveryEmail(message: { to: string; html: string; text: string; subject?: string }) {
  const subject = message.subject || "Código para recuperar tu cuenta RAHY";
  if (process.env.GMAIL_USER || process.env.GMAIL_APP_PASSWORD) {
    const user = process.env.GMAIL_USER?.trim();
    const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
    if (!user || !pass) throw new Error("Falta configurar el remitente Gmail.");
    const transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    try {
      const result = await transport.sendMail({
        from: { name: "RAHY Perú", address: user },
        ...message,
        subject,
      });
      if (!result.accepted?.length) throw new Error("Correo no aceptado.");
    } finally {
      transport.close();
    }
    return;
  }

  if (!recoveryEmailConfigured()) throw new Error("Falta configurar el correo.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, ...message, to: [message.to], subject }),
  });
  if (!response.ok) throw new Error(`Servicio de correo: HTTP ${response.status}`);
}
