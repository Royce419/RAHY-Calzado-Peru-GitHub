/**
 * FUNCIÓN PRINCIPAL: Reglas que determinan qué rutas y operaciones puede utilizar cada rol del equipo.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
export function staffAllowed(role:string,method:string,path:string){
 if(role!=="operator"&&role!=="manager")return false;
 if(role==="manager")return true;
 if(path==="/api/admin/calls"||path==="/api/admin/calls/join")return method==="GET";
 if(path==="/api/admin/team-files")return method==="GET"||method==="POST";
 if(path==="/api/admin/push")return ['GET','POST','DELETE'].includes(method);
 if(method==="GET")return new Set(["/admin-pedidos","/admin-pedidos/llamadas","/admin-pedidos/movil","/admin-pedidos/historial","/admin-pedidos/seguridad","/api/admin/orders/list","/api/admin/orders/proof","/api/admin/search","/api/admin/inventory"]).has(path);
 if(path==="/api/seguimiento")return method==="POST";
 if(path==="/api/admin/orders")return method==="POST"||method==="PATCH";
 if(path==="/api/admin/orders/payment")return method==="POST";
 if(path==="/api/admin/orders/mobile-status")return method==="PATCH";
 if(path==="/api/admin/orders/preparation")return method==="PATCH";
 return false;
}
