import test from 'node:test';import assert from 'node:assert/strict';
import {edgeVariance} from './photo-quality.ts';
test('flat/blurred regions have less edge energy than detailed images',()=>{
 const flat=new Uint8ClampedArray(16*16*4).fill(180),detail=new Uint8ClampedArray(16*16*4);
 for(let y=0;y<16;y++)for(let x=0;x<16;x++)for(let c=0;c<4;c++)detail[(y*16+x)*4+c]=(x+y)%2?255:0;
 assert.equal(edgeVariance(flat,16,16),0);assert(edgeVariance(detail,16,16)>25);assert.equal(edgeVariance(new Uint8ClampedArray(4),1,1),0);
});
