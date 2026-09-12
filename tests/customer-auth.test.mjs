import {createHmac} from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";

import { requireCustomerIdFromRequest } from "../lib/customer-auth.ts";

function signedCookie(id) {
  const payload = Buffer.from(JSON.stringify({ id, exp: Date.now() + 60_000 })).toString("base64url");
  const signature = createHmac("sha256", process.env.CUSTOMER_SESSION_SECRET).update(payload).digest("base64url");
  return `rahy_customer_session=${payload}.${signature}`;
}

test("requires an authenticated customer before checkout", () => {
  const requestWithoutCookie = new Request("http://localhost/api/orders", {
    method: "POST",
    headers: { accept: "application/json" },
  });

  assert.throws(() => requireCustomerIdFromRequest(requestWithoutCookie), /iniciar sesión|crear tu cuenta/i);
});

test("accepts a valid signed customer cookie", (t) => {
  const old=process.env.CUSTOMER_SESSION_SECRET;
  process.env.CUSTOMER_SESSION_SECRET="test-only-session-secret";
  t.after(()=>{if(old===undefined)delete process.env.CUSTOMER_SESSION_SECRET;else process.env.CUSTOMER_SESSION_SECRET=old;});
  const requestWithCookie = new Request("http://localhost/api/orders", {
    method: "POST",
    headers: {
      cookie: signedCookie("customer_123"),
      accept: "application/json",
    },
  });

  assert.equal(requireCustomerIdFromRequest(requestWithCookie), "customer_123");
});
