import assert from "node:assert/strict";
import test from "node:test";
import { checkMutationRequest, readJsonBody, readFormBody, requestBodyLimit } from "../lib/request-security.ts";

test("cross-site changes and cookie requests without a trustworthy origin are rejected",()=>{
  const url="https://example.test/api/admin/orders";
  for(const headers of [{origin:"https://attacker.test"},{origin:"null"},{origin:"https://example.test",'sec-fetch-site':"cross-site"},{cookie:"session=abc"},{cookie:"session=abc",referer:"https://attacker.test"}]){
    assert.equal(checkMutationRequest(new Request(url,{method:"POST",headers})).status,403);
  }
  for(const headers of [{origin:"https://example.test",cookie:"session=abc"},{referer:"https://example.test/admin-pedidos",cookie:"session=abc"},{}])assert.equal(checkMutationRequest(new Request(url,{method:"POST",headers})),null);
});
test("oversized and chunked request bodies are bounded independently of Content-Length",async()=>{
  const url="https://example.test/api/customer/auth";
  assert.equal(checkMutationRequest(new Request(url,{method:"POST",headers:{'content-length':"99999999"}})).status,413);
  const request=new Request(url,{method:"POST",body:new ReadableStream({start(controller){controller.enqueue(new Uint8Array(300*1024));controller.close();}}),duplex:"half"});
  await assert.rejects(readJsonBody(request),error=>error.status===413);
  assert.equal(await readJsonBody(new Request(url,{method:"POST",body:'{"ok":true}'})).then(body=>body.ok),true);
});
test("multipart parsing retains files and uses the appropriate bounded upload limit",async()=>{
  const form=new FormData();form.set("name","Test");form.set("proof",new File(["file"],"proof.txt"));
  const req=new Request("https://example.test/api/admin/orders/payment",{method:"POST",body:form});
  const parsed=await readFormBody(req);assert.equal(parsed.get("name"),"Test");assert.equal(await parsed.get("proof").text(),"file");
  assert.equal(requestBodyLimit(req),51*1024*1024);
});
