import assert from 'node:assert/strict';
import test from 'node:test';
import {catalogSearchCode,catalogSearchScore} from '../lib/catalog-search.ts';
test('combines model code and accent-insensitive color without unrelated matches',()=>{
 assert.ok(catalogSearchScore('084 marron','084','Chelse Boost',['Marrón','Hombre'])>=0);
 assert.equal(catalogSearchScore('084 rojo','084','Chelse Boost',['Negro','Amarillo','Azul marino','Marrón claro','Beige','Habano','Marrón']),-1);
 assert.equal(catalogSearchScore('!!!','084','Chelse Boost',['Marrón']),-1);
 assert.ok(catalogSearchScore('chelse habano','084','Chelse Boost',['Habano'])>=0);
 assert.ok(catalogSearchScore('084','084','Chelse Boost',[])>catalogSearchScore('084','084D','Chelse Boost Dama',[]));
 assert.equal(catalogSearchCode('084',['084','084D']),'084');
 assert.equal(catalogSearchCode('084 rojo',['084','084D']),'084');
 assert.equal(catalogSearchCode('chelse',['084','084D']),null);
});
