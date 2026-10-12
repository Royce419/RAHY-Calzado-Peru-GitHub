export const ORBIT_COLUMNS = 6;
export const ORBIT_ROWS = 6;
export function orbitFromPointer(x: number, y: number, width: number, height: number) {
  const horizontal = Math.max(0, Math.min(1, x / Math.max(1, width)));
  const vertical = Math.max(0, Math.min(1, y / Math.max(1, height)));
  return { angle: Math.min(5, Math.floor(horizontal * 6)), elevation: 5 - Math.min(5, Math.floor(vertical * 6)) };
}
export function orbitFromDrag(angle: number, elevation: number, dx: number, dy: number) {
  return { angle: ((angle + Math.round(dx / 32)) % 6 + 6) % 6, elevation: Math.max(0, Math.min(5, elevation - Math.round(dy / 40))) };
}
export function orbitFramePosition(tile: number) {
  return `${(tile % ORBIT_COLUMNS) * 100 / (ORBIT_COLUMNS - 1)}% ${Math.floor(tile / ORBIT_COLUMNS) * 100 / (ORBIT_ROWS - 1)}%`;
}

/** Continuous input coordinates allow gradual motion toward the requested view. */
export function continuousOrbitFromPointer(x: number, y: number, width: number, height: number) {
  return { angle: Math.max(0, Math.min(1, x / Math.max(1, width))) * 6 % 6,
    elevation: (1 - Math.max(0, Math.min(1, y / Math.max(1, height)))) * 5 };
}
export function continuousOrbitFromDrag(angle: number, elevation: number, dx: number, dy: number) {
  return { angle: ((angle + dx / 52) % 6 + 6) % 6, elevation: Math.max(0, Math.min(5, elevation - dy / 65)) };
}
export function smoothOrbitStep(current: { angle: number; elevation: number }, target: { angle: number; elevation: number }, elapsed: number) {
  const amount = 1 - Math.exp(-Math.max(0, elapsed) / 65);
  const delta = ((target.angle - current.angle + 9) % 6) - 3;
  return { angle: ((current.angle + delta * amount) % 6 + 6) % 6,
    elevation: current.elevation + (target.elevation - current.elevation) * amount };
}
/** Show exactly one opaque frame; blending different silhouettes creates ghost shoes. */
export function orbitFrame(angle: number, elevation: number) {
  const column = Math.round(((angle % ORBIT_COLUMNS) + ORBIT_COLUMNS) % ORBIT_COLUMNS) % ORBIT_COLUMNS;
  const row = Math.round(Math.max(0, Math.min(ORBIT_ROWS - 1, elevation)));
  return row * ORBIT_COLUMNS + column;
}
