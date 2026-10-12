import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const items = JSON.parse(fs.readFileSync('/private/tmp/shoe-review-input.json', 'utf8'));
for (const item of items) {
  const data = JSON.parse(fs.readFileSync(`/private/tmp/shoe-generated-${item.id}.json`, 'utf8'));
  execFileSync('node', ['scripts/register-shoe-views.mjs', String(item.id), data.saved, data.prompt]);
}
console.log(`Registered ${items.length} reviewed variants`);
