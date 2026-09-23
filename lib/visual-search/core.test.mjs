import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeVector,rankVisualMatches} from './core.ts';
test('normalizes embeddings and rejects invalid images',()=>{
 assert.deepEqual(normalizeVector([3,4]),[.6,.8]);
 assert.throws(()=>normalizeVector([0,0]));assert.throws(()=>normalizeVector([NaN,1]));
});
test('returns the closest color once per model and ignores unavailable images',()=>{
 const entries=[{image:'brown',vector:[.6,.8]},{image:'black',vector:[1,0]},{image:'blue',vector:[.8,.6]}];
 const variants=[{productId:1,color:'Marrón',image:'brown'},{productId:1,color:'Negro',image:'black'},{productId:2,color:'Azul',image:'blue'},{productId:3,color:'Otro',image:'missing'}];
 const results=rankVisualMatches([1,0],entries,variants);
 assert.deepEqual(results.map(r=>[r.productId,r.color]),[[1,'Negro'],[2,'Azul']]);
 assert.equal(rankVisualMatches([1,0],entries,variants,1).length,1);
});
