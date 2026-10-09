import { tsLoader } from "./load-ts.mjs";
export function sessionFixture() {
  const customers = new Map(), staff = new Map(), sessions = new Map(), queries = [];
  const state = { offline: false, missing: false };
  const sql = async (parts, ...values) => {
    const query = parts.join("?").replace(/\s+/g, " ").trim(); queries.push({query,values});
    if (state.offline) throw new Error("offline");
    if (query.startsWith("CREATE")) { state.missing = false; return []; }
    if (state.missing && query.includes("rahy_device_sessions")) throw Object.assign(new Error("missing"), {code: "42P01"});
    if (query.includes("FROM rahy_customers")) return customers.has(values[0]) ? [{...customers.get(values[0])}] : [];
    if (query.includes("FROM rahy_staff") && !query.includes("rahy_staff_sessions")) return staff.get(values[0])?.active ? [{...staff.get(values[0])}] : [];
    if (query.startsWith("INSERT INTO rahy_device_sessions")) {
      const [id,token_hash,kind,subject,credential_hash,device,maxAge] = values;
      sessions.set(id, {id,token_hash,kind,subject,credential_hash,device,created_at:new Date().toISOString(),expires_at:new Date(Date.now()+maxAge*1000).toISOString()}); return [];
    }
    if (query.startsWith("SELECT") && query.includes("FROM rahy_device_sessions")) {
      const rows = [...sessions.values()].filter(row => new Date(row.expires_at).getTime() > Date.now());
      if (query.includes("WHERE token_hash=")) return rows.filter(row => row.token_hash === values[0] && row.kind === values[1]).map(row=>({...row}));
      return rows.filter(row => row.kind === values[0] && row.subject === values[1] && row.credential_hash === values[2]).map(row=>({...row}));
    }
    if (query.startsWith("DELETE FROM rahy_device_sessions")) {
      const removed = [];
      for (const [id,row] of sessions) {
        let matches = query.includes("WHERE token_hash=") ? row.token_hash === values[0] && row.kind === values[1] : row.kind === values[0] && row.subject === values[1];
        if (query.includes("expires_at<=NOW()")) matches &&= new Date(row.expires_at).getTime() <= Date.now();
        if (query.includes("AND id<>")) matches &&= id !== values[2];
        else if (query.includes("AND id=")) matches &&= id === values[2];
        if (matches) { sessions.delete(id); removed.push({id}); }
      }
      return removed;
    }
    if (query.startsWith("DELETE FROM rahy_staff_sessions")) return [];
    throw new Error(`Unhandled SQL: ${query}`);
  };
  const load = tsLoader({db:{getDb:()=>sql,ensureCustomersTable:async()=>{}}});
  const api = load("lib/device-sessions.ts");
  function request(token, kind = "customer", url = "https://example.test/admin-pedidos") {
    return new Request(url, {headers:{cookie:`${api.SESSION_COOKIES[kind]}=${token}`}});
  }
  return {customers,staff,sessions,queries,state,load,api,request};
}
