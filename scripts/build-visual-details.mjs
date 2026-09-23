import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import path from 'node:path';
import {AutoProcessor,AutoModel,RawImage,env} from '@huggingface/transformers';
import {detailVectors,colorVector,SHAPE_MODEL,VISUAL_INDEX_URL} from '../lib/visual-search/core.ts';
env.cacheDir=path.resolve('.sites-runtime/visual-model');
const shapeProcessor=await AutoProcessor.from_pretrained(SHAPE_MODEL);
const shapeModel=await AutoModel.from_pretrained(SHAPE_MODEL,{dtype:'q8',session_options:{intraOpNumThreads:2}});

const entries=JSON.parse(readFileSync('public'+VISUAL_INDEX_URL)).entries.filter(e=>!e.reference||e.reference===e.image);
const target='public/visual-search/details-v1.json';
const saved=existsSync(target)?JSON.parse(readFileSync(target)):{};
const colors={};
for(const [i,e] of entries.entries()){

 const photo=await RawImage.read(path.resolve('public',new URL(e.image,'https://rahy-peru.com').pathname.slice(1)));
 const rgb=photo.rgb();colors[e.image]=colorVector(rgb.data,rgb.channels);
 if(saved[e.image])continue;
 const output=await shapeModel(await shapeProcessor(photo));const t=output.last_hidden_state;
 saved[e.image]=detailVectors(t.data,t.dims[1],t.dims[2]).map(v=>{const scale=127/Math.max(...v.map(Math.abs));return v.map(x=>Math.round(x*scale));});
 if(i%20===0){writeFileSync(target,JSON.stringify(saved));console.log(i+1,entries.length);}
}
writeFileSync(target,JSON.stringify(saved));writeFileSync("public/visual-search/colors-v1.json",JSON.stringify(colors));await shapeModel.dispose();
