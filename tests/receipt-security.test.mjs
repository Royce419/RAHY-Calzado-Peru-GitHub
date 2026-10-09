import assert from "node:assert/strict";
import test from "node:test";
import { validReceiptImage } from "../lib/receipt-validation.ts";
import { trustedReceiptUrl, downloadReceipt, receiptBytes } from "../lib/receipt-download.ts";

test("receipt validation rejects forged MIME, SVG, empty and oversized uploads",async()=>{
  for(const file of [new File(['<script>alert(1)</script>'],"fake.png",{type:"image/png"}),new File(['<svg></svg>'],"fake.svg",{type:"image/svg+xml"}),new File([],"empty.jpg",{type:"image/jpeg"}),new File([new Uint8Array(5*1024*1024+1)],"large.jpg",{type:"image/jpeg"})])assert.equal(await validReceiptImage(file),false);
  for(const [type,bytes] of [["image/png",[137,80,78,71,13,10,26,10,0,0,0,0]],["image/jpeg",[255,216,255,0,0,0,0,0,0,0,0,0]],["image/webp",[82,73,70,70,0,0,0,0,87,69,66,80]]])assert.equal(await validReceiptImage(new File([new Uint8Array(bytes)],"receipt",{type})),true);
});
test("server downloads cannot target internal addresses, credentials, other hosts or redirects",async(t)=>{
  const previous=globalThis.fetch,calls=[];t.after(()=>{globalThis.fetch=previous;});
  globalThis.fetch=async(url,options)=>{calls.push({url:String(url),options});return new Response(new Uint8Array([1]),{headers:{"content-type":"image/jpeg"}});};
  for(const value of ["http://127.0.0.1/admin","https://localhost/","https://169.254.169.254/","https://store.public.blob.vercel-storage.com.attacker.test/x","https://user:pass@store.public.blob.vercel-storage.com/x","https://store.public.blob.vercel-storage.com:8443/x"]){assert.equal(trustedReceiptUrl(value),null);assert.equal(await downloadReceipt(value),null);}
  assert.equal(calls.length,0);
  assert.ok(await downloadReceipt("https://store.public.blob.vercel-storage.com/yape/photo.jpg"));assert.equal(calls[0].options.redirect,"error");
});
test("receipt downloads reject executable content and bound bodies without a length header",async(t)=>{
  const previous=globalThis.fetch;t.after(()=>{globalThis.fetch=previous;});
  globalThis.fetch=async()=>new Response("<script>bad</script>",{headers:{"content-type":"text/html"}});
  assert.equal(await downloadReceipt("https://store.public.blob.vercel-storage.com/x"),null);
  assert.equal(await receiptBytes(new Response(new Uint8Array(5*1024*1024+1))),null);
  assert.deepEqual(await receiptBytes(new Response(new Uint8Array([1,2,3]))),new Uint8Array([1,2,3]));
});
