import test from "node:test";
import assert from "node:assert/strict";
import {staffAllowed} from "../lib/staff-permissions.ts";
test("workers can perform routine order tasks",()=>{
 for(const [method,path] of [["GET","/admin-pedidos"],["POST","/api/seguimiento"],["GET","/api/admin/orders/list"],["GET","/api/admin/search"],["POST","/api/admin/orders"],["PATCH","/api/admin/orders"],["POST","/api/admin/orders/payment"]])assert.equal(staffAllowed("operator",method,path),true);
});
test("workers cannot delete, export or change inventory even by calling the API",()=>{
 for(const [method,path] of [["DELETE","/api/admin/orders"],["GET","/api/admin/orders/export"],["POST","/api/admin/inventory"],["PATCH","/api/admin/inventory"],["DELETE","/api/admin/inventory"],["POST","/api/owner/team"]])assert.equal(staffAllowed("operator",method,path),false);
});
test("unknown roles fail closed; managers can manage inventory and deletion",()=>{
 assert.equal(staffAllowed("unknown","GET","/admin-pedidos"),false);
 assert.equal(staffAllowed("manager","DELETE","/api/admin/orders"),true);
 assert.equal(staffAllowed("manager","POST","/api/admin/inventory"),true);
});
test("operators can separate orders while cash reporting is reserved for managers",()=>{
 assert.equal(staffAllowed("operator","PATCH","/api/admin/orders/preparation"),true);
 assert.equal(staffAllowed("operator","GET","/api/admin/orders/cash"),false);
 assert.equal(staffAllowed("manager","GET","/api/admin/orders/cash"),true);
});

test("replenishment estimates are limited to managers",()=>{
 assert.equal(staffAllowed("operator","GET","/api/admin/inventory/replenishment"),false);
 assert.equal(staffAllowed("manager","GET","/api/admin/inventory/replenishment"),true);
});
