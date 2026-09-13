import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
let states=[];
let readImage=async value=>value;
globalThis.proofQueueMocks={
 useState:value=>{const index=states.length;states.push(value);return [value,next=>{states[index]=next;}];},
 useRef:current=>({current}),
 readProofImage:value=>readImage(value),
};
const source=await readFile(new URL('../lib/use-proof-images.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["'];/g,(_,names)=>`const {${names}}=globalThis.proofQueueMocks;`);
const {useProofImages}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
test('successive and rapid pastes append images, removal preserves the rest',async()=>{
 states=[];readImage=async value=>value;const hook=useProofImages();
 await Promise.all([hook.add(['one']),hook.add(['two','three'])]);
 assert.deepEqual(states[0],['one','two','three']);assert.equal(states[1],false);
 hook.remove(1);assert.deepEqual(states[0],['one','three']);
 await hook.add(Array(10).fill('extra'));assert.deepEqual(states[0],['one','three']);assert.match(states[2],/10/);
 readImage=async()=>{throw new Error('invalid image');};await hook.add(['bad']);assert.deepEqual(states[0],['one','three']);
});
test('reset prevents a pending image from appearing in a different payment',async()=>{
 states=[];let release;readImage=()=>new Promise(resolve=>{release=resolve;});const hook=useProofImages();
 const pending=hook.add(['old']);await Promise.resolve();hook.reset();release('old');await pending;
 assert.deepEqual(states[0],[]);assert.equal(states[1],false);
 readImage=async value=>value;await hook.add(['new']);assert.deepEqual(states[0],['new']);
});
