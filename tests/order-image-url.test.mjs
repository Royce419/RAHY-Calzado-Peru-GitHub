import assert from 'node:assert/strict';
import test from 'node:test';
import {orderImageUrl} from '../lib/order-image-url.ts';

test('order previews resize catalog photos and preserve their exact version',()=>{
 const src='/catalog/hombre-white/gp-plomo.webp?v=47';
 const preview=new URL(orderImageUrl(src),'https://rahy-peru.com');
 assert.equal(preview.pathname,'/_next/image');
 assert.equal(preview.searchParams.get('url'),src);
 assert.equal(preview.searchParams.get('w'),'128');
 assert.equal(preview.searchParams.get('q'),'75');
 assert.equal(new URL(orderImageUrl(src,384),'https://rahy-peru.com').searchParams.get('w'),'384');
});

test('uploads and non-catalog assets keep their original URLs',()=>{
 for(const src of ['https://example.com/photo.png','/rahy-navbar-logo.png','', 'data:image/png;base64,AA=='])assert.equal(orderImageUrl(src),src);
});
