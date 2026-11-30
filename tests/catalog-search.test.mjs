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
 assert.equal(catalogSearchCode('850 d',['850','850 D']),'850 d');
 assert.equal(catalogSearchCode('cross dama',['CROSS','CROSS D']),null);
 assert.equal(catalogSearchCode('tim aja dama',['AJÁ','AJÁ D']),null);
 assert.ok(catalogSearchScore('cross dama','CROSS D','Cross Dama I',['Dama'])>=0);
});

test('CAT original codes contain digits, so common words never act as a code filter',async()=>{
 const {catOriginalProducts,originalCatalogCode}=await import('../lib/cat-original-catalog.ts');
 assert.equal(originalCatalogCode('Producto Caterpillar original, código P311740. Consulta la ficha.'),'P311740');
 assert.equal(originalCatalogCode('Producto Caterpillar original, código por confirmar. Consulta la ficha.'),'');
 const codes=catOriginalProducts.map(product=>originalCatalogCode(product.d)).filter(Boolean);
 assert.ok(codes.length>100);
 assert.deepEqual(codes.filter(code=>!/\d/.test(code)),[]);
 assert.equal(catalogSearchCode('botas por mayor',codes),null);
});
