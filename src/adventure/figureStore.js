import { sourceHash } from "../sourceHash.js";
import { previewInfo } from "./raster.js";
import { workKey, includesBook } from "./shelves.js";

const keyOf=(digest,name)=>"figure-"+digest+"-"+sourceHash(name);
const hex=s=>typeof s==="string" && /^[a-f0-9]{64}$/.test(s);
export const rasterName=s=>typeof s==="string" && s.length<=255 && !/[\x00-\x1f\\/:\u202a-\u202e\u2066-\u2069]/u.test(s) &&
  /^.+\.(?:png|webp|jpe?g)$/i.test(s);
const requireValid=ok=>{if(!ok)throw Error("Riferimento o anteprima della figura non valido.");};

const cache=new WeakMap();
function filenames(rows) {
  if(cache.has(rows))return cache.get(rows);
  const names=new Set();
  for(const r of rows)for(const b of r.blocks)for(const {title} of b.links??[])if(rasterName(title))names.add(title);
  cache.set(rows,names);
  return names;
}

export function figureList(ws,scope="") {
  const entries=new Map();
  for(const book of ws.state.books){
    if(!book.enabled || !includesBook(book,scope))continue;
    for(const name of filenames(ws.parsed.get(book.head))){
      if(!entries.has(name))entries.set(name,[]);
      entries.get(name).push(book);
    }
  }
  return entries;
}

// Never infer identity from a basename across works. A repeated illustration
// within one work still needs explicit confirmation before sharing the file.
export function matchFigures(ws,files,scope="",replace=false,shared=false) {
  const wanted=figureList(ws,scope);
  const chosen=new Map(),matches=[],skipped=[];
  let repeated=0,existing=0;
  for(const file of files)chosen.set(file.name,chosen.has(file.name)?null:file);
  for(const [name,file] of chosen){
    const books=wanted.get(name);
    if(!file || !books || new Set(books.map(workKey)).size>1){
      skipped.push(name);
      continue;
    }
    const targets=books.filter(b=>replace || !ws.figures.has(keyOf(b.head,name)));
    existing+=books.length-targets.length;
    if(!targets.length)continue;
    if(books.length>1){
      repeated++;
      if(!shared)continue;
    }
    matches.push({name,file,digests:targets.map(b=>b.head)});
  }
  return {matches,skipped,existing,repeated};
}

export function figureKeys(state,digests) {
  if(state.figures==null)return;
  requireValid(Array.isArray(state.figures) && state.figures.length<=1000);
  for(const f of state.figures){
    requireValid(f && hex(f.digest) && digests.has(f.digest) && rasterName(f.name) && hex(f.stamp) && hex(f.original));
    const key=keyOf(f.digest,f.name);
    requireValid(!digests.has(key));
    digests.add(key);
  }
}

function verified(f,parsed,url) {
  requireValid(filenames(parsed.get(f.digest)).has(f.name));
  const size=previewInfo(url);
  requireValid(sourceHash(url)===f.stamp);
  return {...size,...f,url};
}

export function readFigures(state,sources,parsed) {
  const figures=new Map();
  for(const f of state.figures??[]){
    const key=keyOf(f.digest,f.name);
    figures.set(key,verified(f,parsed,sources[key]));
  }
  return figures;
}

export const attached=(ws,section,name)=>ws.figures.get(keyOf(section.digest,name));

export async function saveFigures(ws,items) {
  if(ws.volumeSave)await ws.volumeSave.catch(()=>{});
  if(!items.length)throw Error("Nessuna figura da collegare.");
  const next=structuredClone(ws.state),add={},figures=new Map(ws.figures);
  const available=new Set(next.books.filter(b=>b.enabled).map(b=>b.head));
  const records=new Map((next.figures??[]).map(f=>[keyOf(f.digest,f.name),f]));
  for(const {name,digests,original,url} of items){
    requireValid(rasterName(name) && hex(original) && digests.length && typeof url==="string");
    const stamp=sourceHash(url);
    for(const digest of digests) {
      const key=keyOf(digest,name);
      requireValid(available.has(digest) && !Object.hasOwn(add,key));
      const f={digest,name,original,stamp};
      figures.set(key,verified(f,ws.parsed,url));
      records.set(key,f);
      add[key]=url;
    }
  }
  next.figures=[...records.values()];
  await ws.commit(next,add,{figures});
}
