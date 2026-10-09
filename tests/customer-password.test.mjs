import * as securityLogMocks from "../lib/security-log.ts";
import * as securityRequestMocks from "../lib/request-security.ts";
import * as securityReceiptMocks from "../lib/receipt-validation.ts";
import * as securityDownloadMocks from "../lib/receipt-download.ts";
globalThis.securityRequestMocks={...securityRequestMocks,...securityLogMocks};globalThis.securityReceiptMocks=securityReceiptMocks;globalThis.securityDownloadMocks=securityDownloadMocks;
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";

let sentMessages = [];
let mailFailure = false;
let transportOptions;
globalThis.passwordTestMailer = {
  createTransport(options) {
    transportOptions = options;
    return {
      async sendMail(message) {
        sentMessages.push(message);
        if(mailFailure) throw new Error("SMTP unavailable");
        return { accepted: [message.to] };
      },
      close() {},
    };
  },
};
const emailSource = await readFile(new URL("../lib/customer-email.ts", import.meta.url), "utf8");
const emailCompiled = ts.transpileModule(emailSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText.replace(/import .* from ["']nodemailer["'];/, "const nodemailer = globalThis.passwordTestMailer;");
const emailModule = `data:text/javascript;base64,${Buffer.from(emailCompiled).toString("base64")}`;
const source = await readFile(new URL("../app/api/customer/password/route.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
  .replace(/import .* from ["'].*request-security["'];/, "const {checkMutationRequest,readJsonBody}=globalThis.securityRequestMocks;")
  .replace(/import .* from ["'].*login-rate-limit["'];/, "const reserveLoginAttempt=async()=>({key:'test',blocked:false});")
  .replace(/from ["'].*customer-email["']/, `from "${emailModule}"`)
  .replace(/import .* from ["'].*\/db["'];/, "const { ensureCustomersTable, getDb } = globalThis.passwordTestDb;")
  .replace(/import .* from ["'].*customer-auth["'];/, "const hashCustomerPassword = () => ({hash:'new-hash',salt:'new-salt'});");
let queries = [];
let results = [];
globalThis.passwordTestDb = {
  ensureCustomersTable: async () => {},
  getDb: () => async (parts, ...values) => {
    queries.push({ sql: parts.join("?"), values });
    return results.shift() ?? [];
  },
};
const { POST } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
const request = (body) => new Request("http://localhost/api/customer/password", {
  method: "POST", body: JSON.stringify(body),
});

test("password recovery validation and mail failures", async (t) => {
  const oldSecret=process.env.CUSTOMER_SESSION_SECRET;
  process.env.CUSTOMER_SESSION_SECRET="test-recovery-secret";
  const oldKey = process.env.RESEND_API_KEY;
  const oldFrom = process.env.EMAIL_FROM;
  const oldFetch = globalThis.fetch;
  const oldUser = process.env.GMAIL_USER;
  const oldPass = process.env.GMAIL_APP_PASSWORD;
  delete process.env.GMAIL_USER;
  delete process.env.GMAIL_APP_PASSWORD;
  try {
    await t.test("rejects an unsupported action before querying customers", async () => {
      queries = [];
      assert.equal((await POST(request({action:"unknown",email:"customer@example.com"}))).status, 400);
      assert.equal(queries.length, 0);
    });
    await t.test("missing configuration has a customer-friendly error for every email", async () => {
      delete process.env.RESEND_API_KEY;
      queries = [];
      const response = await POST(request({action:"request",email:"customer@example.com"}));
      assert.equal(response.status, 503);
      assert.doesNotMatch(JSON.stringify(await response.json()), /RESEND|EMAIL_FROM|Vercel/);
      assert.equal(queries.length, 0);
    });
    process.env.RESEND_API_KEY = "test";
    process.env.EMAIL_FROM = "test@example.com";
    await t.test("unknown email returns the generic acknowledgement without sending mail", async () => {
      results = [[]];
      globalThis.fetch = async () => { throw new Error("must not send"); };
      const response = await POST(request({action:"request",email:"unknown@example.com"}));
      assert.equal(response.status, 200);
      assert.match((await response.json()).message, /Si el correo está registrado/);
    });
    await t.test("network failure returns JSON and lets the customer retry", async () => {
      results = [[{id:"123",full_name:"Cliente"}], [{id:"123"}], []];
      globalThis.fetch = async () => { throw new Error("network failure"); };
      const response = await POST(request({action:"request",email:"customer@example.com"}));
      assert.equal(response.status, 502);
      assert.match((await response.json()).error, /Inténtalo/);
    });
    await t.test("Gmail sends to a customer's address using the configured sender", async () => {
      process.env.GMAIL_USER = "sender@gmail.com";
      process.env.GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop";
      results = [[{id:"123",full_name:"<Cliente>"}], [{id:"123"}]];
      sentMessages = [];
      queries = [];
      const response = await POST(request({action:"request",email:"customer@gmail.com"}));
      assert.equal(response.status, 200);
      assert.equal(sentMessages.length, 1);
      assert.equal(sentMessages[0].to, "customer@gmail.com");
      assert.equal(sentMessages[0].from.address, "sender@gmail.com");
      assert.match(sentMessages[0].text, /\b\d{6}\b/);
      assert.match(sentMessages[0].html, /&lt;Cliente&gt;/);
      assert.equal(transportOptions.auth.pass, "abcdefghijklmnop");
      assert.equal(transportOptions.secure, true);
      assert.equal(transportOptions.host, "smtp.gmail.com");
      assert.ok(!queries[1].values.includes(sentMessages[0].text.match(/\b\d{6}\b/)[0]));
    });
    await t.test("recent request does not send another code", async () => {
      results = [[{id:"123",full_name:"Cliente"}], []];
      sentMessages = [];
      const response = await POST(request({action:"request",email:"customer@gmail.com"}));
      assert.equal(response.status, 200);
      assert.equal(sentMessages.length, 0);
    });
    await t.test("Gmail failure clears only the reserved code", async () => {
      mailFailure = true;
      queries = [];
      results = [[{id:"123",full_name:"Cliente"}], [{id:"123"}], []];
      const response = await POST(request({action:"request",email:"customer@gmail.com"}));
      assert.equal(response.status, 502);
      assert.match(queries.at(-1).sql, /AND reset_code_hash=/);
      mailFailure = false;
    });
    await t.test("partial Gmail configuration does not silently use Resend", async () => {
      delete process.env.GMAIL_APP_PASSWORD;
      assert.equal((await POST(request({action:"request",email:"customer@gmail.com"}))).status, 503);
    });
    await t.test("does not truncate longer codes into a valid six-digit code", async () => {
      queries = [];
      const response = await POST(request({action:"reset",email:"customer@example.com",code:"1234567",password:"password123"}));
      assert.equal(response.status, 400);
      assert.equal(queries.length, 0);
    });
  } finally {
    globalThis.fetch = oldFetch;
    if(oldSecret===undefined)delete process.env.CUSTOMER_SESSION_SECRET;else process.env.CUSTOMER_SESSION_SECRET=oldSecret;
    if (oldKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = oldKey;
    if (oldFrom === undefined) delete process.env.EMAIL_FROM; else process.env.EMAIL_FROM = oldFrom;
    if (oldUser === undefined) delete process.env.GMAIL_USER; else process.env.GMAIL_USER = oldUser;
    if (oldPass === undefined) delete process.env.GMAIL_APP_PASSWORD; else process.env.GMAIL_APP_PASSWORD = oldPass;
    delete globalThis.passwordTestMailer;
    delete globalThis.passwordTestDb;
  }
});
