import fs from 'node:fs';
const progress = JSON.parse(fs.readFileSync('docs/catalogo/HOMBRE_VISTAS_PROGRESO.json', 'utf8'));
const items = progress.filter(i => i.status === 'pending' && fs.existsSync(`/private/tmp/shoe-generated-${i.id}.json`)).slice(0, 16).map(i => ({ id: i.id, path: JSON.parse(fs.readFileSync(`/private/tmp/shoe-generated-${i.id}.json`, 'utf8')).saved }));
fs.writeFileSync('/private/tmp/shoe-review-input.json', JSON.stringify(items));
console.log(JSON.stringify({ ready: progress.filter(i => i.status === 'ready').length, awaitingReview: items.length, ids: items.map(i => i.id) }));
