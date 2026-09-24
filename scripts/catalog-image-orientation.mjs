// Read-only photo analysis: level the outsole and calculate a crop that retains the rotated shoe.
// Run after adding or replacing catalog photos: node scripts/catalog-image-orientation.mjs
import sharp from "sharp";
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import ts from 'typescript';
const modules={};function load(file){file=path.resolve(file);if(modules[file])return modules[file];const exports={};modules[file]=exports;vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports,require:n=>load(path.resolve(path.dirname(file),n+'.ts'))});return exports;}
const context={};for(const f of fs.readdirSync('lib').filter(f=>(f.endsWith('-catalog.ts')&&!['use-catalog.ts','dynamic-catalog.ts','manual-order-catalog.ts'].includes(f))||f==='catalog-prices.ts'))Object.assign(context,load('lib/'+f));
const page=fs.readFileSync('app/page.tsx','utf8');const source=page.slice(page.indexOf('const co ='),page.indexOf('function FeaturedProducts'));
vm.runInNewContext(ts.transpileModule(source+'\nglobalThis.result={ps,cardProduct,productCode};',{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText,context);
const products=context.result.ps.filter(p=>p.c!=='Originales CAT');
const {manualOrderCatalog:catalog}=load('lib/manual-order-catalog.ts');
const sources=[...new Set([...catalog.flatMap(p=>p.colors.map(c=>c.image||p.image)),...products.map(p=>p.im)])].map(s=>s.split('?')[0]);
const bounds=JSON.parse(fs.readFileSync('lib/catalog-image-bounds.json'));
const output={};
for(const src of sources){
if(!bounds[src]||/\/industrial\/|\/cat-original\//.test(src))continue;
const {data,info:{width:w,height:h,channels:c}}=await sharp('public'+src).flatten({background:'#fff'}).resize(240,240,{fit:'inside'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
const points=[];for(let x=0;x<w;x++){let last=-1;for(let y=0;y<h;y++){let i=(y*w+x)*c; if(Math.min(...data.subarray(i,i+3))<175)last=y;}if(last>=0)points.push([x,last]);}
if(points.length<40)continue;
const left=points[0][0],span=points.at(-1)[0]-left;
const ps=points.filter(([x])=>x>left+span*.15&&x<left+span*.85);
const slopes=[];for(let i=0;i<ps.length;i+=2)for(let j=i+1;j<ps.length;j+=2)if(ps[j][0]-ps[i][0]>span*.3)slopes.push((ps[j][1]-ps[i][1])/(ps[j][0]-ps[i][0]));
slopes.sort((a,b)=>a-b);const slope=slopes[Math.floor(slopes.length/2)]||0;
const angle=Math.round(-Math.atan(slope)*180/Math.PI*10)/10;
if(Math.abs(angle)>=5)output[src]=angle;
}
const frames={};
for(const [src,angle] of Object.entries(output)){
const {data,info:{width:w,height:h,channels:c}}=await sharp('public'+src).flatten({background:'#fff'}).resize(240,240,{fit:'inside'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;const a=angle*Math.PI/180;
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*c;if(Math.min(...data.subarray(i,i+3))>=220)continue;const px=x*Math.cos(a)-y*Math.sin(a),py=x*Math.sin(a)+y*Math.cos(a);minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);}
minX-=5;minY-=5;maxX+=6;maxY+=6;const fw=maxX-minX,fh=maxY-minY;
frames[src]={angle,bounds:[minX/w,minY/h,fw/w,fh/h,fw/fh].map(n=>+n.toFixed(5))};
}
fs.writeFileSync('lib/catalog-image-orientation.json',JSON.stringify(frames)+'\n');console.log(Object.keys(frames).length,'horizontal frames');
