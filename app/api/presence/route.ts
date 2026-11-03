/** Old open tabs may still send heartbeats. Acknowledge without database access. */
export async function POST(){return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});}
