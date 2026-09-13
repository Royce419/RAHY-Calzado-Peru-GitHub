import assert from 'node:assert/strict';
import test from 'node:test';
import { validateProofImage, proofTransferSource, proofTransferSources, readProofImage } from '../lib/proof-image.ts';

const png = new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0]);
test('clipboard images without MIME or extension become uploadable PNG files', async () => {
  const result = await validateProofImage(new File([png], 'image'));
  assert.equal(result.type, 'image/png');
  assert.equal(result.name, 'comprobante.png');
  assert.deepEqual(new Uint8Array(await result.arrayBuffer()), png);
});
test('a renamed non-image and an oversized proof are rejected before submission', async () => {
  await assert.rejects(validateProofImage(new File(['not an image'], 'photo.jpg', {type:'image/jpeg'})), /JPG, PNG o WEBP/);
  await assert.rejects(validateProofImage(new File([new Uint8Array(5*1024*1024+1)], 'photo.png')), /5 MB/);
});
test('drag and paste prefer actual image files over a supplied URL', () => {
  const file=new File([png],'image.png',{type:'image/png'});
  assert.equal(proofTransferSource({files:[],items:[{kind:'file',getAsFile:()=>file}],getData:()=> 'https://example.com/photo'}),file);
});
test('plain pasted customer details do not become attachments', () => {
  assert.equal(proofTransferSource({files:[],items:[],getData:(type)=>type==='text/plain'?'Cliente 999888777':''}),undefined);
});
test('a dropped image URI can be read without executing unsupported schemes', async () => {
  const uri='data:image/png;base64,'+Buffer.from(png).toString('base64');
  assert.equal(proofTransferSource({files:[],items:[],getData:(type)=>type==='text/uri-list'?'# image\n'+uri:''}),uri);
  assert.equal((await readProofImage(uri)).type,'image/png');
  await assert.rejects(readProofImage('javascript:alert(1)'), /enlace/);
});

test('multiple dropped or pasted files are all retained without duplicating transfer items',()=>{
 const files=[new File([png],'one.png',{type:'image/png'}),new File([png],'two.png',{type:'image/png'})];
 const items=files.map(file=>({kind:'file',getAsFile:()=>file}));
 assert.deepEqual(proofTransferSources({files,items,getData:()=>''}),files);
 assert.deepEqual(proofTransferSources({files:[],items,getData:()=>''}),files);
 assert.deepEqual(proofTransferSources({files:[],items:[],getData:()=>''}),[]);
});
