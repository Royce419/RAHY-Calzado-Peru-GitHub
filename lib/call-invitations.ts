export const CALL_ROOM_IDS = ["equipo", "ventas", "reunion"] as const;

export function callRoomId(value: unknown) {
  return typeof value === "string" && CALL_ROOM_IDS.some(id => id === value) ? value : "";
}

export function callInvitationPath(roomId: string) {
  const id = callRoomId(roomId);
  if (!id) throw new Error("Sala inválida.");
  return `/admin-pedidos/llamadas?sala=${id}`;
}
