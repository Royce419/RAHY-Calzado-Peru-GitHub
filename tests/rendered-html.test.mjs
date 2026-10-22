import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,statSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as React from 'react';
import * as jsx from 'react/jsx-runtime';
import {renderToStaticMarkup} from 'react-dom/server';
test('production layout renders Spanish content and uses a lightweight favicon',()=>{
 const code=ts.transpileModule(readFileSync(new URL('../app/layout.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const exports={};
 vm.runInNewContext(code,{exports,URL,require:name=>{
  if(name==='react/jsx-runtime')return jsx;
  if(name.endsWith('.css'))return {};
  if(name.endsWith('/PresenceHeartbeat'))return {default:()=>null};
  if(name.endsWith('/PhotoSearch'))return {default:()=>null};
  if(name.endsWith('/OverlayScrollLock'))return {default:()=>null};
  throw new Error(name);
 }});
 const html=renderToStaticMarkup(React.createElement(exports.default,null,'Catálogo'));
 assert.match(html,/<html lang="es">/);assert.match(html,/Catálogo/);
 assert.equal(exports.metadata.metadataBase.origin,'https://rahy-peru.com');
 assert.equal(exports.metadata.icons.icon[0].url,'/favicon.svg');
 assert.ok(statSync(new URL('../public/favicon.svg',import.meta.url)).size<4096);
});
