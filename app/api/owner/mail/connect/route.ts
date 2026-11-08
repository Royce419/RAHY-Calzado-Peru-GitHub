import {ownerRequest} from "../../../../../lib/owner-request";
import {deviceSessionFromRequest} from "../../../../../lib/device-sessions";
import {checkMutationRequest} from "../../../../../lib/request-security";
import {newGoogleFlow} from "../../../../../lib/google-auth";
import {SALES_MAILBOX} from "../../../../../lib/sales-mail";
import {ownerGmailConfig, sealOwnerMail, ownerMailCookie, OWNER_GMAIL_FLOW, GMAIL_READ_SCOPE} from "../../../../../lib/owner-gmail-auth";

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  const headers = new Headers({"Cache-Control": "private, no-store"});
  if (!await ownerRequest(request)) return Response.json({error: "Acceso exclusivo del propietario."}, {status: 403, headers});
  const config = ownerGmailConfig(), session = await deviceSessionFromRequest(request, "customer");
  if (!config || !session) return Response.json({error: "Falta configurar Gmail o renovar la sesión de propietario."}, {status: 503, headers});
  const flow = newGoogleFlow();
  const target = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  target.search = new URLSearchParams({client_id: config.clientId, redirect_uri: config.redirectUri, response_type: "code", scope: GMAIL_READ_SCOPE,
    access_type: "offline", prompt: "consent select_account", login_hint: SALES_MAILBOX, state: flow.state, code_challenge: flow.challenge, code_challenge_method: "S256"}).toString();
  headers.append("Set-Cookie", ownerMailCookie(OWNER_GMAIL_FLOW, sealOwnerMail(OWNER_GMAIL_FLOW, {state: flow.state, verifier: flow.verifier, sessionId: session.id})));
  // The client navigates after this same-origin POST. A redirected HTML form
  // would be blocked by the store's form-action 'self' policy in Chrome.
  return Response.json({authorizationUrl: target.toString()}, {headers});
}
