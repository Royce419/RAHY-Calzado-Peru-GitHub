/**
 * FUNCIÓN PRINCIPAL: Reglas que determinan qué rutas y operaciones puede utilizar cada rol del equipo.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
export function staffAllowed(role:string,method:string,path:string){
 if(role!=="operator"&&role!=="manager")return false;
 if(role==="manager")return true;
 if(method==="GET")return path!=="/api/admin/orders/export" && path!=="/api/admin/orders/cash" && path!=="/api/admin/inventory/replenishment";
 if(path==="/api/seguimiento")return method==="POST";
 if(path==="/api/admin/orders")return method==="POST"||method==="PATCH";
 if(path==="/api/admin/orders/payment")return method==="POST";
 if(path==="/api/admin/orders/mobile-status")return method==="PATCH";
 if(path==="/api/admin/orders/preparation")return method==="PATCH";
 return false;
}
