import {matchingGoogleState} from "../../../../../lib/google-auth";
import {OWNER_GMAIL_FLOW, OWNER_GMAIL_PENDING, ownerMailCookie, ownerMailCookieValue, openOwnerMail, sealOwnerMail, exchangeOwnerMailCode} from "../../../../../lib/owner-gmail-auth";

export async function GET(request: Request) {
  const url = new URL(request.url), headers = new Headers({"Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer"});
  const finish = (result: string) => {
    headers.set("Location", new URL(`/administrador/correo/conectado?resultado=${result}`, request.url).toString());
    headers.append("Set-Cookie", ownerMailCookie(OWNER_GMAIL_FLOW, "", 0));
    if (result !== "complete") headers.append("Set-Cookie", ownerMailCookie(OWNER_GMAIL_PENDING, "", 0));
    return new Response(null, {status: 303, headers});
  };
  const flow = openOwnerMail<{state: string; verifier: string; sessionId: string}>(OWNER_GMAIL_FLOW, ownerMailCookieValue(request, OWNER_GMAIL_FLOW));
  if (!flow || typeof flow.state !== "string" || typeof flow.verifier !== "string" || typeof flow.sessionId !== "string" || !matchingGoogleState(flow.state, url.searchParams.get("state") || "")) return finish("expired");
  if (url.searchParams.has("error")) return finish("cancelled");
  const code = url.searchParams.get("code"); if (!code || code.length > 4096) return finish("failed");
  try {
    const connection = await exchangeOwnerMailCode(code, flow.verifier);
    // Owner sessions use SameSite=Strict and may be absent on Google's callback.
    // Complete the binding in a same-origin POST after returning to the owner panel.
    headers.append("Set-Cookie", ownerMailCookie(OWNER_GMAIL_PENDING, sealOwnerMail(OWNER_GMAIL_PENDING, {...connection, sessionId: flow.sessionId})));
    return finish("complete");
  } catch (cause) {
    console.error("[owner-mail] OAuth callback failed", cause instanceof Error ? cause.message : "UNKNOWN");
    return finish("failed");
  }
}
