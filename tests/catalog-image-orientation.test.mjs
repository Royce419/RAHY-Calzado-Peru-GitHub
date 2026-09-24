import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
const frames=JSON.parse(fs.readFileSync(new URL('../lib/catalog-image-orientation.json',import.meta.url)));

test('horizontal crops preserve the full shoe after rotation, including strongly tilted boots',async()=>{
 const cases=['/catalog/keneddy/negro.webp','/catalog/keneddy/habano.webp','/catalog/hombre-variants/holton/arena.webp'];
 for(const src of cases){
  const frame=frames[src];assert.ok(frame,src);
  const {data,info:{width:w,height:h,channels:c}}=await sharp(fileURLToPath(new URL('../public'+src,import.meta.url))).flatten({background:'#fff'}).resize(240,240,{fit:'inside'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const [left,top,width,height,ratio]=frame.bounds;assert.ok(ratio>1);assert.ok(Math.abs(frame.angle)>=5);
  const a=frame.angle*Math.PI/180;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*c;if(Math.min(data[i],data[i+1],data[i+2])>=220)continue;
   const px=x*Math.cos(a)-y*Math.sin(a),py=x*Math.sin(a)+y*Math.cos(a);
   assert.ok(px>=left*w-1&&px<=(left+width)*w+1&&py>=top*h-1&&py<=(top+height)*h+1,`${src}: shoe pixel must remain visible`);
  }
 }
});
