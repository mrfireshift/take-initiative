import test from "node:test";
import assert from "node:assert/strict";
import { openNotebook,prepareSource,restoreNotebook } from "../src/adventure/workspace.js";
import { figureList,matchFigures,saveFigures,attached,rasterName } from "../src/adventure/figureStore.js";
import { rasterInfo,previewInfo } from "../src/adventure/raster.js";

const name="Mappa con spazi.png";
const url="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const original="b".repeat(64);
const input=[{name}];
const md="# A1. Bay\n![["+name+"]]\n\nBy the sea.\n\n![[map.svg]]";
const storage=()=>{
  const values=new Map();
  let rev=0;
  return {
    async readVersioned(){return structuredClone({entries:[...values],rev});},
    async compareWrite(expected,changes){
      if(expected!==rev)return {status:"conflict"};
      for(const {key,value} of changes)values.set(key,structuredClone(value));
      return {status:"ok",rev:++rev};
    }};
};
async function setup(){
  const store=storage(),ws=await openNotebook(store);
  await ws.install(await prepareSource("One.md",md));
  return {store,ws,base:ws.current[0],entry:{name,url,original,digests:[ws.current[0].digest]}};
}

test("Artwork uses exact local raster names, disambiguates editions and never fetches a URL",async()=>{
  for(const s of ["../A.png","dir\\a.jpg","https://x/art.png","map.svg","map.webp\n","x.gif"])assert.equal(rasterName(s),false);
  const {ws,base}=await setup();
  assert.deepEqual([...figureList(ws).keys()],[name]);
  assert.equal(matchFigures(ws,[{name:name.toLowerCase()}]).matches.length,0);
  assert.equal(matchFigures(ws,[...input,...input]).matches.length,0);
  await ws.install(await prepareSource("Two.md",md+"\n\nMore text."));
  assert.equal(matchFigures(ws,input,"",false,true).matches.length,0);
  assert.deepEqual(matchFigures(ws,input,base.book.id).matches[0].digests,[base.digest]);
  await ws.edit(d=>d.books.forEach((b,i)=>b.shelf={work:"Bay",order:i}));
  assert.equal(matchFigures(ws,input).repeated,1);
  assert.equal(matchFigures(ws,input).matches.length,0);
  const {matches}=matchFigures(ws,input,"work:Bay",false,true);
  assert.equal(matches[0].digests.length,2);
  await saveFigures(ws,[{...matches[0],url,original}]);
  assert.equal(matchFigures(ws,input).existing,2);
  assert.equal(matchFigures(ws,input,"",true,true).matches.length,1);
  assert.equal(ws.figures.size,2);
});

test("A private snapshot retains previews, without rewriting the book or attaching them to new editions",async()=>{
  const {ws,store,base,entry}=await setup();
  const stale=await openNotebook(store);
  await saveFigures(ws,[entry]);
  await assert.rejects(saveFigures(stale,[entry]),/cambiato/);
  assert.equal(stale.figures.size,0);
  assert.equal(stale.state.figures,undefined);
  await ws.edit(d=>{d.cards[base.id]={note:"Private."};});
  const read=await openNotebook(store);
  assert.equal(attached(read,base,name).url,url);
  assert.equal(attached(read,base,name).original,original);
  assert.equal(read.original(base.digest),md);
  await read.install(await prepareSource("One.md",md+"\n\nNew ending."),base.book.id);
  assert.equal(attached(read,read.current[0],name),undefined);
  const fresh=await openNotebook(storage());
  await restoreNotebook(fresh,read.export());
  assert.equal(attached(fresh,base,name).url,url);
  assert.equal(fresh.state.cards[base.id].note,"Private.");
  await assert.rejects(saveFigures(fresh,[entry]));
  await assert.rejects(saveFigures(fresh,[{...entry,digests:[read.current[0].digest],name:"other.png"}]));
});

test("Corrupted, relabelled, missing or surplus image records fail before the private commit",async()=>{
  const {ws,entry}=await setup();
  await saveFigures(ws,[entry]);
  for(const damage of [
    (f,s,k)=>delete s[k],
    (f,s,k)=>{s[k]="https://example.invalid/secret";},
    (f,s,k)=>{s[k]=s[k].replace("VORK","VORKJ");},
    f=>{f.name="../a.png";},
    f=>{f.original="not a hash";},
    f=>{f.stamp="a".repeat(64);},
    (f,s)=>{s.extra="orphan";},
    (f,s,k,a)=>a.push(f),
  ]){
    const copy=ws.export(),dest=await openNotebook(storage());
    damage(copy.state.figures[0],copy.sources,Object.keys(copy.sources).find(k=>k.startsWith("figure-")),copy.state.figures);
    await assert.rejects(restoreNotebook(dest,copy));
    assert.equal(dest.state.books.length,0);
  }
  await saveFigures(ws,[{...entry,original:"c".repeat(64)}]);
  assert.equal(ws.state.figures.length,1);
  assert.equal(ws.figures.size,1);
  assert.equal(attached(ws,ws.current[0],name).original,"c".repeat(64));
});

test("Raster limits precede browser decoding and apply to restored previews as well",()=>{
  assert.deepEqual(previewInfo(url),{width:1,height:1,type:"png"});
  const bytes=Buffer.from(url.split(",")[1],"base64");
  bytes.writeUInt32BE(9000,16);bytes.writeUInt32BE(8000,20);
  assert.throws(()=>rasterInfo(bytes));
  for(const value of [url.replace("png","svg+xml"),url.replace("png","webp"),"data:image/png;base64,IA==",
    "data:image/png;base64,"+bytes.toString("base64"),"data:image/png;base64,"+"A".repeat(400000)])assert.throws(()=>previewInfo(value));
  const jpg=Buffer.from("ffd8ffe000040101ffc00011080210030003012200021101031101ffd9","hex");
  assert.deepEqual(rasterInfo(jpg),{type:"jpeg",width:768,height:528});
  const webp=Buffer.from("524946461600000057454250565038580a00000010000000ff00007f0000","hex");
  assert.deepEqual(rasterInfo(webp),{type:"webp",width:256,height:128});
  webp[20]=2;assert.throws(()=>rasterInfo(webp));
});
