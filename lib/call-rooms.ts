export function callRooms() {
  return [
    {id: "equipo", name: "Todo el equipo", description: "El punto de encuentro para coordinar el día."},
    {id: "ventas", name: "Ventas y pedidos", description: "Resuelvan consultas sobre ventas, pagos y entregas."},
    {id: "reunion", name: "Sala de reuniones", description: "Un espacio para conversar y compartir ideas."},
  ];
}

export type CallRoom = ReturnType<typeof callRooms>[number];
