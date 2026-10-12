import fs from 'node:fs';
import sharp from 'sharp';

const [input, output] = process.argv.slice(2);
const items = JSON.parse(fs.readFileSync(input, 'utf8'));
const width = 400;
const height = 430;
const columns = 4;
const layers = [];
for (let n = 0; n < items.length; n++) {
  const item = items[n];
  const left = (n % columns) * width;
  const top = Math.floor(n / columns) * height;
  const picture = await sharp(item.path).resize(390, 390, { fit: 'contain', background: 'white' }).png().toBuffer();
  layers.push({ input: picture, left: left + 5, top });
  const label = String(item.id).replace(/[^a-zA-Z0-9-]/g, '');
  layers.push({ input: Buffer.from(`<svg width="400" height="40"><rect width="400" height="40" fill="white"/><text x="15" y="28" font-size="24">${label}</text></svg>`), left, top: top + 390 });
}
await sharp({ create: { width: columns * width, height: Math.ceil(items.length / columns) * height, channels: 3, background: 'white' } }).composite(layers).png().toFile(output);
