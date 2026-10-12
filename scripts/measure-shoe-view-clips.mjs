// Measure display-only clipping boundaries; source artwork is never modified.
import sharp from 'sharp';
import fs from 'node:fs/promises';

const entries = JSON.parse(await fs.readFile('lib/generated-shoe-views.json', 'utf8'));
const clips = {};
let affected = 0;
for (const { atlas } of Object.values(entries)) {
  const { data, info } = await sharp(`public${atlas}`).resize(800, 800).flatten({ background: '#fff' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const frames = [];
  for (let tile = 0; tile < 4; tile++) {
    if (tile === 0) { frames.push([0, 0, 0, 0]); continue; }
    const size = 400, visited = new Uint8Array(size * size), components = [];
    const dark = (x, y) => {
      const i = ((y + Math.floor(tile / 2) * size) * info.width + x + tile % 2 * size) * info.channels;
      return Math.min(data[i], data[i + 1], data[i + 2]) < 215;
    };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const start = y * size + x;
      if (visited[start] || !dark(x, y)) continue;
      const queue = [start]; visited[start] = 1;
      let left = x, right = x, top = y, bottom = y;
      for (let index = 0; index < queue.length; index++) {
        const p = queue[index], px = p % size, py = Math.floor(p / size);
        left = Math.min(left, px); right = Math.max(right, px);
        top = Math.min(top, py); bottom = Math.max(bottom, py);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = px + dx, ny = py + dy, n = ny * size + nx;
          if (nx < 0 || ny < 0 || nx >= size || ny >= size || visited[n] || !dark(nx, ny)) continue;
          visited[n] = 1; queue.push(n);
        }
      }
      if (queue.length > 50) components.push({ left, right, top, bottom, area: queue.length });
    }
    components.sort((a, b) => b.area - a.area);
    const main = components[0];
    if (!main || main.area < 1000) throw new Error(`Missing shoe: ${atlas}, tile ${tile}`);
    let left = 0, right = size, top = 0, bottom = size;
    for (const other of components.slice(1)) {
      // Only remove disconnected fragments touching a cell edge. Detached laces
      // and printed details inside the cell remain visible.
      if (other.left === 0 && other.right < main.left) left = Math.max(left, Math.ceil((other.right + main.left) / 2));
      else if (other.right === size - 1 && other.left > main.right) right = Math.min(right, Math.floor((other.left + main.right) / 2));
      else if (other.top === 0 && other.bottom < main.top) top = Math.max(top, Math.ceil((other.bottom + main.top) / 2));
      else if (other.bottom === size - 1 && other.top > main.bottom) bottom = Math.min(bottom, Math.floor((other.top + main.bottom) / 2));
      else if (other.left === 0 || other.right === size - 1 || other.top === 0 || other.bottom === size - 1) throw new Error(`Overlapping fragment requires review: ${atlas}, tile ${tile}`);
    }
    frames.push([top, size - right, size - bottom, left].map(n => n / size * 100));
  }
  clips[atlas] = frames;
  if (frames.some(frame => frame.some(Boolean))) affected++;
}
await fs.writeFile('lib/shoe-view-clips.json', JSON.stringify(clips, null, 2) + '\n');
console.log(`Reviewed ${Object.keys(clips).length} atlases; isolated neighboring fragments in ${affected}.`);
