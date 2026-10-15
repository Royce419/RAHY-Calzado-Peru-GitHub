import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseCatalogCover, duplicateCatalogFields} from '../lib/catalog-draft.ts';
import {parseCatalogBatch} from '../lib/dynamic-catalog.ts';
test('duplicating copies model data without reusing its identity or photos', () => {
  const source = {id: 1000000, model: 'TUNDRA', code: '020', gender: 'Hombre', category: 'Sport', price: 189, originalPrice: 209, description: 'Cuero', image: '/old.png', colors: []};
  assert.deepEqual(duplicateCatalogFields(source), {model:'TUNDRA', code:'', gender:'Hombre', category:'Sport', price:'189', originalPrice:'209', description:'Cuero'});
  assert.equal(source.code, '020');
});
test('cover selection retains all colors and publishes the selected photo first', () => {
  const photos = [{index:0,name:'Negro',hex:'#111111'}, {index:1,name:'Marrón',hex:'#775533'}, {index:2,name:'Azul',hex:'#224466'}];
  const cover = chooseCatalogCover(photos, 2);
  assert.deepEqual(cover.map(p => p.index), [2,0,1]);
  assert.deepEqual(photos.map(p => p.index), [0,1,2]);
  assert.equal(chooseCatalogCover(photos, -1), photos);
  const [draft] = parseCatalogBatch({mode:'single',whiteBackgroundConfirmed:true,products:[{model:'Nuevo',code:'NUEVO',gender:'Hombre',category:'Sport',price:'189',originalPrice:'209',photos:cover}]},3);
  assert.equal(draft.photos[0].index, 2);
});

test('code warnings include existing and removed products, ignore case and spaces, and respect gender', async () => {
  const {catalogCodeErrors} = await import('../lib/catalog-draft.ts');
  const existing = [{code:'ABC-1',gender:'Hombre',deleted:true}];
  assert.match(catalogCodeErrors([{code:' abc-1 ',gender:'Hombre'}],existing)[0], /ya existe/);
  assert.deepEqual(catalogCodeErrors([{code:'ABC-1',gender:'Dama'},{code:'',gender:'Hombre'}],existing), ['', '']);
  assert.ok(catalogCodeErrors([{code:'NEW',gender:'Hombre'},{code:' new ',gender:'Hombre'}],[]).every(error => error.includes('repetido')));
  assert.deepEqual(catalogCodeErrors([{code:'NEW',gender:'Hombre'},{code:'NEW',gender:'Dama'}],[]), ['', '']);
});
test('server accepts the same code for different genders and rejects duplicates within a gender', () => {
  const model = {model:'Nuevo',code:'NUEVO',gender:'Hombre',category:'Sport',price:'189',originalPrice:'209',photos:[{index:0,name:'Negro',hex:'#111111'}]};
  const other = {...model,gender:'Dama',photos:[{index:1,name:'Negro',hex:'#111111'}]};
  const batch = {mode:'multiple',whiteBackgroundConfirmed:true,products:[model,other]};
  assert.equal(parseCatalogBatch(batch,2).length,2);
  assert.throws(() => parseCatalogBatch({...batch,products:[model,{...other,gender:'Hombre'}]},2), /distinto/);
});
