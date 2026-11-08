import {createHmac} from "node:crypto";

// Stable across workers and deployments; never send the signing secret to the browser.
export function callRooms(secret: string | undefined) {
  if (!secret?.trim()) return [];
  return [
    {id: "equipo", name: "Todo el equipo", description: "El punto de encuentro para coordinar el día."},
    {id: "ventas", name: "Ventas y pedidos", description: "Resuelvan consultas sobre ventas, pagos y entregas."},
    {id: "reunion", name: "Sala de reuniones", description: "Un espacio para conversar y compartir ideas."},
  ].map(room => ({...room, roomName: `RAHY-${createHmac("sha256", secret).update(`rahy-calls-v1:${room.id}`).digest("hex").slice(0, 40)}`}));
}

export type CallRoom = ReturnType<typeof callRooms>[number];
