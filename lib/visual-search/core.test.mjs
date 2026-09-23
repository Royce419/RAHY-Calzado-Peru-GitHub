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
test('a detailed view can identify the shoe that is obscured in the whole collage',()=>{
 const entries=[{image:'a',vector:[1,0]},{image:'b',vector:[0,1]}];
 const variants=[{productId:1,color:'A',image:'a'},{productId:2,color:'B',image:'b'}];
 assert.equal(rankVisualMatches([.8,.6],entries,variants)[0].productId,1);
 assert.equal(rankVisualMatches([[.8,.6],[0,1]],entries,variants)[0].productId,2);
 assert.deepEqual(rankVisualMatches([[NaN,0],[0,1]],entries,variants).map(x=>x.productId),[2,1]);
});
test('keeps both isolated and scene references for each catalog color',()=>{
 const variants=[{productId:1,color:'A',image:'a'},{productId:2,color:'B',image:'b'}];
 const entries=[{image:'a',vector:[1,0]},{image:'a',reference:'scene-a',vector:[0,1]},{image:'b',vector:[.8,.6]}];
 assert.equal(rankVisualMatches([1,0],entries,variants)[0].productId,1);
 assert.equal(rankVisualMatches([0,1],entries,variants)[0].productId,1);
});
test('matching scene backgrounds cannot override the isolated shoe structure',()=>{
 const variants=[{productId:1,color:'Correct',image:'shoe'},{productId:2,color:'Wrong',image:'box'}];
 const entries=[{image:'shoe',vector:[.8,.6],shapeVector:[1,0]},{image:'box',vector:[1,0],shapeVector:[.5,.866]},{image:'box',reference:'scene',vector:[1,0],shapeVector:[1,0]}];
 const result=rankVisualMatches([[1,0]],entries,variants,8,[[1,0]]);
 assert.equal(result[0].productId,1);assert(Math.abs(result[0].score-.93)<1e-9);
 assert.equal(rankVisualMatches([[1,0]],entries,variants)[0].productId,2);
});
test('hybrid search omits candidates without valid structure embeddings',()=>{
 const entries=[{image:'a',vector:[1,0]},{image:'b',vector:[1,0],shapeVector:[NaN,0]}];
 const variants=entries.map((e,i)=>({productId:i,color:'A',image:e.image}));
 assert.deepEqual(rankVisualMatches([[1,0]],entries,variants,8,[[1,0]]),[]);
});
test('local details and color refine weak scene matches without forcing a product identifier',async()=>{
 const {detailVectors,colorVector}=await import('./core.ts');
 const entries=[{image:'a',vector:[.5,0],shapeVector:[.5,0],details:[[0,1]],colorVector:[1,0]},{image:'b',vector:[.4,0],shapeVector:[.4,0],details:[[1,0]],colorVector:[1,0]}];
 const variants=[{productId:90,color:'A',image:'a'},{productId:91,color:'B',image:'b'}];
 assert.equal(rankVisualMatches([1,0],entries,variants,8,[[1,0]])[0].productId,90);
 assert.equal(rankVisualMatches([1,0],entries,variants,8,[[1,0]],[[1,0]],[1,0])[0].productId,91);
 entries[0].shapeVector=[1,0];entries[0].vector=[1,0];
 assert.equal(rankVisualMatches([1,0],entries,variants,8,[[1,0]],[[1,0]],[1,0])[0].productId,90);
 assert.throws(()=>detailVectors([1],4,1));
 assert.deepEqual(colorVector([255,255,255]),Array(15).fill(0));
});
test('two photos combine only shared models and cannot inflate either score',async()=>{
 const {combinePhotoMatches}=await import('./core.ts');
 const a=[{productId:1,color:'A',image:'a',score:.9},{productId:2,color:'B',image:'b',score:.7}];
 const b=[{productId:1,color:'A',image:'a',score:.3},{productId:2,color:'B',image:'b',score:.8},{productId:3,color:'C',image:'c',score:1}];
 const combined=combinePhotoMatches(a,b);
 assert.deepEqual(combined.map(m=>m.productId),[2,1]);assert.equal(combined[0].score,.75);assert.equal(combined[1].score,.6);
 assert.deepEqual(combinePhotoMatches(a,[]),[]);
});
