import test from 'node:test';
import assert from 'node:assert/strict';
import {photoViews,photoAreaBox} from './views.ts';
import {similarityPercent} from './core.ts';
test('photo regions cover both shoes in portrait and landscape collages',()=>{
 for(const [w,h] of [[500,1000],[1000,500],[500,500]]){
  const views=photoViews(w,h);assert.deepEqual(views[0],[0,0,1,1]);
  for(const [l,t,r,b] of views){assert(l>=0&&t>=0&&r<=1&&b<=1&&r>l&&b>t);}
 }
 assert.equal(photoViews(500,1000).length,4);
 assert.equal(photoAreaBox('bottom')[1],.45);
});
test('percentages preserve ranking, clamp bounds and do not force a 100% winner',()=>{
 assert.equal(similarityPercent(.82345),82.3);assert.equal(similarityPercent(.82),82);
 assert.equal(similarityPercent(1.000001),100);assert.equal(similarityPercent(-.1),0);assert.equal(similarityPercent(NaN),0);
});
