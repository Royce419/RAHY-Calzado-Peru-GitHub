export const SALES_MAILBOX_DISPLAY = "Rahystyle.pe@gmail.com";
export const SALES_MAILBOX = SALES_MAILBOX_DISPLAY.toLowerCase();
export const SALES_MAIL_QUERY = `{to:${SALES_MAILBOX} deliveredto:${SALES_MAILBOX}} -in:spam -in:trash`;
export type SalesMailPreview = {id: string; ticket: string; from: string; subject: string; date: string; snippet: string; unread: boolean};
export type SalesMailMessage = Omit<SalesMailPreview, "ticket"> & {to: string; text: string; attachments: {name: string; size: number}[]; gmailUrl: string};

export function plainMailHtml(html: string) {
  return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<!--[^]*?-->/g, "").replace(/<\s*(?:br\b[^>]*|\/p|\/div|\/tr|\/li|\/h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "").replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (_, entity: string) => {
      const known: Record<string, string> = {amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " "};
      if (entity[0] !== "#") return known[entity.toLowerCase()] || "";
      const value = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return value > 0 && value <= 0x10ffff && !(value >= 0xd800 && value <= 0xdfff) ? String.fromCodePoint(value) : "";
    }).trim();
}
