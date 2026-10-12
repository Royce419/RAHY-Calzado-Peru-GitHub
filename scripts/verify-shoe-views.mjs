import fs from 'node:fs';
const progress = JSON.parse(fs.readFileSync('docs/catalogo/HOMBRE_VISTAS_PROGRESO.json', 'utf8'));
const entries = JSON.parse(fs.readFileSync('lib/generated-shoe-views.json', 'utf8'));
const ready = progress.filter(entry => entry.status === 'ready');
for (const entry of ready) {
  if (!entries[entry.source] || entries[entry.source].atlas !== entry.atlas || entries[entry.source].principal !== entry.profile) throw new Error(`Wrong view mapping for ${entry.id}`);
  if (!fs.existsSync('public' + entry.profile)) throw new Error(`Missing principal image for ${entry.id}`);
  const png = fs.readFileSync('public' + entry.atlas);
  if (png.subarray(1, 4).toString() !== 'PNG') throw new Error(`Invalid PNG for ${entry.id}`);
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  if (width !== height || width < 1200) throw new Error(`Small or non-square view atlas for ${entry.id}: ${width}x${height}`);
}
if (Object.keys(entries).length !== ready.length) throw new Error('Manifest contains unreviewed entries or duplicate source images');
console.log(`${ready.length}/${progress.length} exact model/color mappings verified`);
if (process.argv.includes('--complete') && ready.length !== progress.length) process.exitCode = 1;
