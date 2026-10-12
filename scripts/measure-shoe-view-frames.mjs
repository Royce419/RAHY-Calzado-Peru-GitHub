// Locate complete shoes across the atlas, including artwork crossing cell boundaries.
import sharp from 'sharp';
import fs from 'node:fs/promises';
const entries = JSON.parse(await fs.readFile('lib/generated-shoe-views.json', 'utf8'));
const frames = {};
for (const { atlas } of Object.values(entries)) {
  const size = 800;
  const { data, info } = await sharp(`public${atlas}`).resize(size, size).flatten({ background: '#fff' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const visited = new Uint8Array(size * size), components = [];
  // White leather and white soles are only slightly darker than the studio
  // background. A lower threshold can split off and omit most of the shoe.
  const dark = p => Math.min(data[p * info.channels], data[p * info.channels + 1], data[p * info.channels + 2]) < 245;
  for (let start = 0; start < visited.length; start++) {
    if (visited[start] || !dark(start)) continue;
    const queue = [start]; visited[start] = 1;
    let left = size, right = 0, top = size, bottom = 0;
    for (let i = 0; i < queue.length; i++) {
      const p = queue[i], x = p % size, y = Math.floor(p / size);
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, n = ny * size + nx;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size || visited[n] || !dark(n)) continue;
        visited[n] = 1; queue.push(n);
      }
    }
    if (queue.length > 1000) components.push({ left, right, top, bottom, area: queue.length });
  }
  const cells = [null, null, null, null];
  for (const c of components.sort((a,b) => b.area-a.area)) {
    const tile = Number((c.left+c.right)/2 >= 400) + 2 * Number((c.top+c.bottom)/2 >= 400);
    if (!cells[tile]) cells[tile] = c;
  }
  if (cells.some(c => !c)) throw new Error(`Incomplete atlas: ${atlas}`);
  frames[atlas] = cells.map(c => {
    // Keep a little background and contact shadow around the complete product.
    const pad = 6;
    const x = Math.max(0, c.left-pad), y = Math.max(0,c.top-pad);
    return [x/size,y/size,(Math.min(size,c.right+pad+1)-x)/size,(Math.min(size,c.bottom+pad+1)-y)/size];
  });
}
await fs.writeFile('lib/shoe-view-frames.json', JSON.stringify(frames,null,2)+'\n');
console.log(`Measured complete product bounds for ${Object.keys(frames).length} atlases.`);
