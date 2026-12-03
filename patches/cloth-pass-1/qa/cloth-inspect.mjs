import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {globSync} from 'node:fs';
import * as T from './three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
export async function load(pattern){
 const b=await readFile(globSync(pattern)[0]);const data=b[0]===31?gunzipSync(b):b;
 return new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
}
if(process.argv[2]){
 const gltf=await load(process.argv[2]); const root=gltf.scene;root.updateMatrixWorld(true);
 root.traverse(o=>{
  if(o.isSkinnedMesh){
   o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;
   console.log(o.name,o.parent.name,o.material.name,o.geometry.attributes.position.count,b.min.toArray().map(x=>+x.toFixed(3)),b.max.toArray().map(x=>+x.toFixed(3)));
  }
 });
}
