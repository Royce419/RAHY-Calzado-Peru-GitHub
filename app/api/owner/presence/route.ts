/** Retired endpoint: old dashboards must not keep querying presence or sessions. */
export async function GET(){
 return Response.json({error:'El seguimiento de usuarios conectados está desactivado.'},{status:410,headers:{'Cache-Control':'no-store'}});
}
