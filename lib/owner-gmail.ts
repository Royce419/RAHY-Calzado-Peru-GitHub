import {googleMailJson, openOwnerMail, ownerMailAccessToken, sealOwnerMail} from "./owner-gmail-auth";
import type {OwnerMailConnection} from "../db/owner-mail";
import {SALES_MAIL_QUERY, plainMailHtml, type SalesMailPreview, type SalesMailMessage} from "./sales-mail";

type Part = {mimeType?: string; filename?: string; body?: {data?: string; size?: number}; parts?: Part[]; headers?: {name: string; value: string}[]};
type GmailMessage = {id: string; labelIds?: string[]; snippet?: string; internalDate?: string; payload?: Part};
const base = "https://gmail.googleapis.com/gmail/v1/users/me/messages";
const validId = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const header = (message: GmailMessage, name: string) => {
  const expected = name.toLowerCase();
  return message.payload?.headers?.find(item => item.name.toLowerCase() === expected)?.value || "";
};
function preview(message: GmailMessage): Omit<SalesMailPreview, "ticket"> {
  const milliseconds = Number(message.internalDate);
  return {id: message.id, from: header(message, "From").slice(0, 1000), subject: header(message, "Subject").slice(0, 1000) || "Sin asunto",
    date: Number.isFinite(milliseconds) && milliseconds > 0 ? new Date(milliseconds).toISOString() : "",
    snippet: (message.snippet || "").slice(0, 1000), unread: Boolean(message.labelIds?.includes("UNREAD"))};
}
async function access(connection: OwnerMailConnection) {
  const refresh = openOwnerMail<string>(`refresh:${connection.connection_id}`, connection.refresh_ciphertext, true);
  if (!refresh || typeof refresh !== "string") throw new Error("GMAIL_RECONNECT");
  return ownerMailAccessToken(refresh);
}
async function getMessage(token: string, id: string, full = false): Promise<GmailMessage> {
  if (!validId(id)) throw new Error("GMAIL_INVALID_MESSAGE");
  const url = new URL(`${base}/${id}`); url.searchParams.set("format", full ? "full" : "metadata");
  if (!full) for (const name of ["From", "To", "Subject"]) url.searchParams.append("metadataHeaders", name);
  return googleMailJson(url.toString(), {headers: {Authorization: `Bearer ${token}`}});
}

export async function listSalesMail(connection: OwnerMailConnection, pageToken: string) {
  if (pageToken.length > 2048 || /[\u0000-\u001f]/.test(pageToken)) throw new Error("GMAIL_INVALID_PAGE");
  const token = await access(connection), url = new URL(base);
  url.searchParams.set("q", SALES_MAIL_QUERY); url.searchParams.set("maxResults", "15");
  if (pageToken) url.searchParams.set("pageToken", pageToken);
  const data = await googleMailJson(url.toString(), {headers: {Authorization: `Bearer ${token}`}});
  const ids = (Array.isArray(data.messages) ? data.messages : []).slice(0, 15).map((item: {id?: unknown}) => item.id).filter(validId);
  const messages = await Promise.all(ids.map(async (id: string) => {
    const message = await getMessage(token, id);
    return {...preview(message), ticket: sealOwnerMail("message", {id, connectionId: connection.connection_id})};
  }));
  return {messages, nextPageToken: typeof data.nextPageToken === "string" ? data.nextPageToken : ""};
}

export async function readSalesMail(connection: OwnerMailConnection, ticket: string): Promise<SalesMailMessage> {
  // Only list results from the fixed sales query receive tickets. A caller cannot
  // replace an ID to read unrelated messages from the connected Gmail account.
  const grant = openOwnerMail<{id: string; connectionId: string}>("message", ticket);
  if (!grant || grant.connectionId !== connection.connection_id || !validId(grant.id)) throw new Error("GMAIL_INVALID_MESSAGE");
  const token = await access(connection), message = await getMessage(token, grant.id, true);
  const plain: string[] = [], html: string[] = [], attachments: {name: string; size: number}[] = [];
  function visit(part: Part, depth = 0) {
    if (depth > 15) return;
    if (part.filename) {attachments.push({name: part.filename.slice(0, 300), size: Number(part.body?.size) || 0}); return;}
    if (part.body?.data && (part.mimeType === "text/plain" || part.mimeType === "text/html")) {
      const text = Buffer.from(part.body.data.slice(0, 280000), "base64url").toString("utf8");
      (part.mimeType === "text/plain" ? plain : html).push(text);
    }
    for (const child of (part.parts || []).slice(0, 100)) visit(child, depth + 1);
  }
  if (message.payload) visit(message.payload);
  return {...preview(message), to: header(message, "To").slice(0, 1000),
    text: (plain.length ? plain.join("\n\n") : html.length ? plainMailHtml(html.join("\n\n")) : message.snippet || "Este mensaje no tiene una versión de texto disponible.").slice(0, 200000),
    attachments: attachments.slice(0, 100), gmailUrl: `https://mail.google.com/mail/?authuser=${encodeURIComponent(connection.account_email)}#all/${encodeURIComponent(grant.id)}`};
}
