import assert from "node:assert/strict";
import test from "node:test";
import {prefersMobileAdminView} from "../lib/mobile-admin-view.ts";

test("phones open the compact orders workspace by default",()=>{
  assert.equal(prefersMobileAdminView("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1"),true);
  assert.equal(prefersMobileAdminView("Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36"),true);
  assert.equal(prefersMobileAdminView("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130"),false);
  assert.equal(prefersMobileAdminView("unknown","","?1"),true);
});

test("the explicit complete view remains available on a phone",()=>{
  const phone="Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1";
  assert.equal(prefersMobileAdminView(phone,"completa","?1"),false);
  assert.equal(prefersMobileAdminView(null,"movil"),true);
});
