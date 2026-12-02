import {createCipheriv, createDecipheriv, createHash, randomBytes} from "node:crypto";

export const OWNER_GMAIL_FLOW = "rahy_owner_gmail_flow";
export const OWNER_GMAIL_PENDING = "rahy_owner_gmail_pending";
export const GMAIL_READ_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

export function ownerGmailConfig() {
  const dedicated = Boolean(process.env.OWNER_GMAIL_CLIENT_ID || process.env.OWNER_GMAIL_CLIENT_SECRET);
  const clientId = (dedicated ? process.env.OWNER_GMAIL_CLIENT_ID : process.env.GOOGLE_CLIENT_ID)?.trim();
  const clientSecret = (dedicated ? process.env.OWNER_GMAIL_CLIENT_SECRET : process.env.GOOGLE_CLIENT_SECRET)?.trim();
  if (!clientId || !clientSecret) return null;
  return {clientId, clientSecret, redirectUri: process.env.OWNER_GMAIL_REDIRECT_URI?.trim() || "https://rahy-peru.com/api/owner/mail/callback"};
}

function encryptionKey() {
  const secret = process.env.OWNER_GMAIL_ENCRYPTION_KEY || ownerGmailConfig()?.clientSecret;
  if (!secret) throw new Error("Gmail no configurado.");
  return createHash("sha256").update(`rahy-owner-gmail-v1:${secret}`).digest();
}

export function sealOwnerMail(purpose: string, data: unknown, ttlSeconds: number | null = 600) {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(Buffer.from(purpose));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify({data, expires: ttlSeconds === null ? null : Date.now() + ttlSeconds * 1000}), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

export function openOwnerMail<T>(purpose: string, value: string, persistent = false): T | null {
  try {
    if (!value || value.length > 10000) return null;
    const bytes = Buffer.from(value, "base64url"), decipher = createDecipheriv("aes-256-gcm", encryptionKey(), bytes.subarray(0, 12), {authTagLength: 16});
    decipher.setAAD(Buffer.from(purpose)); decipher.setAuthTag(bytes.subarray(12, 28));
    const result = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString());
    if (persistent ? result.expires !== null : !Number.isFinite(result.expires) || result.expires <= Date.now()) return null;
    return result.data as T;
  } catch {return null;}
}

export function ownerMailCookie(name: string, value: string, maxAge = 600) {
  if (value.length > 3800) throw new Error("Conexión no válida.");
  return `${name}=${value}; Path=/api/owner/mail; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}

export function ownerMailCookieValue(request: Request, name: string) {
  return (request.headers.get("cookie") || "").split(";").map(value => value.trim()).find(value => value.startsWith(`${name}=`))?.slice(name.length + 1) || "";
}

export async function googleMailJson(url: string, init: RequestInit = {}) {
  // Cloudflare Workers does not implement redirect: "error". "manual" keeps
  // redirects from being followed and lets the status check below reject them.
  const response = await fetch(url, {...init, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(20000)});
  if (!response.ok) {
    const endpoint = url === "https://oauth2.googleapis.com/token" ? "token" : url.startsWith("https://gmail.googleapis.com/gmail/v1/users/me/profile") ? "profile" : "gmail";
    console.error(`[owner-mail] ${endpoint} request failed with HTTP ${response.status}`);
    throw new Error(response.status === 401 || response.status === 403 || response.status === 400 && endpoint === "token" ? "GMAIL_RECONNECT" : "GMAIL_UNAVAILABLE");
  }
  // Message bodies may be large. Never fetch attachments or buffer an unbounded response.
  const reader = response.body?.getReader();
  if (!reader) throw new Error("GMAIL_UNAVAILABLE");
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read(); if (done) break;
      size += value.length;
      if (size > 2 * 1024 * 1024) {await reader.cancel(); throw new Error("GMAIL_MESSAGE_TOO_LARGE");}
      chunks.push(value);
    }
  } finally {reader.releaseLock();}
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export async function exchangeOwnerMailCode(code: string, verifier: string) {
  const config = ownerGmailConfig(); if (!config) throw new Error("GMAIL_NOT_CONFIGURED");
  const tokens = await googleMailJson("https://oauth2.googleapis.com/token", {method: "POST", headers: {"Content-Type": "application/x-www-form-urlencoded"},
    body: new URLSearchParams({client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: config.redirectUri, code, code_verifier: verifier, grant_type: "authorization_code"})});
  if (typeof tokens.access_token !== "string" || typeof tokens.refresh_token !== "string" || tokens.refresh_token.length > 2048 || tokens.token_type?.toLowerCase() !== "bearer" || !String(tokens.scope || "").split(" ").includes(GMAIL_READ_SCOPE)) throw new Error("GMAIL_RECONNECT");
  const profile = await googleMailJson("https://gmail.googleapis.com/gmail/v1/users/me/profile", {headers: {Authorization: `Bearer ${tokens.access_token}`}});
  if (typeof profile.emailAddress !== "string" || profile.emailAddress.length > 160 || !/^\S+@\S+\.\S+$/.test(profile.emailAddress)) throw new Error("GMAIL_RECONNECT");
  return {accountEmail: profile.emailAddress.toLowerCase(), refreshToken: tokens.refresh_token as string};
}

export async function ownerMailAccessToken(refreshToken: string) {
  const config = ownerGmailConfig(); if (!config) throw new Error("GMAIL_NOT_CONFIGURED");
  const token = await googleMailJson("https://oauth2.googleapis.com/token", {method: "POST", headers: {"Content-Type": "application/x-www-form-urlencoded"},
    body: new URLSearchParams({client_id: config.clientId, client_secret: config.clientSecret, refresh_token: refreshToken, grant_type: "refresh_token"})});
  if (typeof token.access_token !== "string" || token.token_type?.toLowerCase() !== "bearer") throw new Error("GMAIL_RECONNECT");
  return token.access_token as string;
}
