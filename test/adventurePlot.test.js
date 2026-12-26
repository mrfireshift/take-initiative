import test from "node:test";
import assert from "node:assert/strict";
import {parseAdventure,sourceFragment} from "../src/adventure/import.js";
import {compareEditions} from "../src/adventure/editions.js";
import {openNotebook,prepareSource,restoreNotebook,search} from "../src/adventure/workspace.js";
import {LANGUAGE_FILE,planVolumes,volumeFile,volumeText} from "../src/adventure/languageVolumes.js";
import {preferences} from "../src/adventure/translationCore.js";
import {adjacentScenes,plotStarts} from "../src/adventure/plot.js";

const card=(id,text,x=0)=>({id,type:"text",text,x,y:-20,width:160,height:80});
const edge=(fromNode,toNode,opts={})=>({id:fromNode+"-"+toNode,fromNode,toNode,...opts});
const graph=()=>({
  nodes:[card("a","New moon"),card("__proto__","Which door?",360),
    card("c","Which door?",360),card("d","**Landing**\n\nGo to [[The dock]].",720)],
  edges:[edge("a","__proto__",{label:"Take the ferry"}),edge("a","c",{label:"Walk"}),
    edge("__proto__","d"),edge("d","__proto__"),edge("c","d",{toEnd:"none"})]
});
const read=data=>parseAdventure(JSON.stringify(data),"canvas");
const prepare=data=>prepareSource("Night.canvas","\uFEFF"+JSON.stringify(data));
const prefs={...preferences,scope:"all"};
function memory(){
  let rev=0;
  const rows=new Map();
  return {async readVersioned(){return structuredClone({entries:[...rows],rev});},
    async compareWrite(expected,changes){
      if(rev!==expected)return {status:"conflict"};
      for(const {key,value} of changes)rows.set(key,structuredClone(value));
      return {status:"ok",rev:++rev};
    }};
}
async function load(data=graph()){
  const m=memory(),ws=await openNotebook(m,"campaign");
  const source=await prepare(data);
  const book=await ws.install(source);
  return {m,ws,source,book};
}

test("lo schema conserva i bivi, gli omonimi, le etichette e i cicli senza seguire URL",async()=>{
  const {ws,source}=await load();
  const [a,b,c,d]=ws.current;
  assert.equal(d.title,"Landing");
  assert.equal(d.blocks[0].links[0].title,"The dock");
  assert.deepEqual(plotStarts(ws,a),[a]);
  const paths=adjacentScenes(ws,a);
  assert.deepEqual(paths.map(x=>[x.target.id,x.direction,x.owner.id,x.label]),[[b.id,"out",a.id,0],[c.id,"out",a.id,1]]);
  assert.notEqual(b.id,c.id);
  assert.deepEqual(adjacentScenes(ws,b).map(x=>[x.target.id,x.direction]),[[a.id,"in"],[d.id,"out"],[d.id,"in"]]);
  assert.deepEqual(adjacentScenes(ws,d).map(x=>x.direction),["in","out","both"]);
  const fragment=JSON.parse(sourceFragment(source.text,b));
  assert.equal(fragment.node.id,"__proto__");
  assert.deepEqual(fragment.edges,[graph().edges[0],...graph().edges.slice(2,4)]);
  assert.equal(ws.original(source.digest),source.text);
  assert.equal(search(ws,"ferry")[0],a);
  assert.equal(adjacentScenes(ws,{...a,old:true}).length,0);
  assert.equal(adjacentScenes(ws,{...a,book:{...a.book,enabled:false}}).length,0);
});

test("rispetta direzione invertita, due punte e ritorno allo stesso passaggio",async()=>{
  const data=graph();
  data.edges=[edge("a","c",{fromEnd:"arrow",toEnd:"none",label:"Back"}),
    edge("c","d",{fromEnd:"arrow"}),edge("a","a")];
  const {ws}=await load(data);
  const [a,,c,d]=ws.current;
  assert.deepEqual(adjacentScenes(ws,c).map(x=>[x.target.id,x.direction,x.owner.id]),[[a.id,"out",a.id],[d.id,"both",c.id]]);
  assert.equal(adjacentScenes(ws,d)[0].direction,"both");
  assert.deepEqual(adjacentScenes(ws,a).map(x=>x.direction),["in","loop"]);
});

test("salvataggio, ripristino e traduzione dei passaggi e delle scelte",async()=>{
  const {ws,m,source}=await load();
  const file=volumeFile(ws,prefs,true);
  file.type=LANGUAGE_FILE;
  file.volumes[0].rows=[["Luna nuova","Traghetto","A piedi"],["Quale porta?"],["Quale porta?"],["Approdo","Vai al molo."]];
  const plan=planVolumes(ws,file);
  assert.equal(plan.ready,7);
  await plan.apply();
  const reopened=await openNotebook(m,"campaign");
  const other=await openNotebook(memory(),"campaign");
  await restoreNotebook(other,reopened.export());
  const exit=adjacentScenes(other,other.current[2])[0];
  assert.equal(volumeText(other,exit.owner,exit.label,prefs),"A piedi");
  assert.equal(exit.target.id,other.current[0].id);
  assert.equal(other.original(source.digest),source.text);
});

test("una scelta cambiata rende da verificare entrambi i capi nella nuova edizione",async()=>{
  const {ws,book,source}=await load();
  const a=ws.current.slice();
  const data=graph();
  data.edges[0].label="Ferry unavailable";
  data.nodes.reverse();
  const update=await prepare(data);
  await ws.install(update,book.id);
  const compare=compareEditions({...source,rows:a},{...update,rows:ws.current});
  assert.deepEqual([...compare.same].sort(),a.slice(2).map(s=>s.id).sort());
  assert.equal(ws.current.at(-1).id,a[0].id);
  assert.equal(adjacentScenes(ws,ws.current.at(-1))[0].target.id,a[1].id);
});

test("nessun allegato o URL attivo, nessuna scorciatoia con dati incompleti",()=>{
  for(const sample of [
    {nodes:[]},{nodes:{}},{nodes:[card("a","") ]},{nodes:[card("a","Sea"),card("a","Rain")]},
    {nodes:[{...card("x","See"),type:"link",url:"https://example.invalid"}]},
    {nodes:[{...card("y","See"),type:"file",file:"../../other"}]},
    {nodes:[{...card("b","Sea"),height:-8}]},
    {nodes:[card("a","Keep")],edges:[edge("a","b")]},
    {nodes:[card("a","Keep")],edges:[edge("a","a",{fromEnd:"invalid"})]},
    {...graph(),edges:[edge("a","c"),edge("a","c")]},
    {...graph(),edges:[edge("a","c",{label:12})]},
  ])assert.throws(()=>read(sample));
  const rows=read({nodes:[card("a","One\n\nA [letter](https://example.invalid)<script>secret()</script>.")]});
  assert.doesNotMatch(JSON.stringify(rows),/https|secret/);
  const long="A".repeat(900);
  assert.equal(read({nodes:[card("x",long)]})[0].blocks[0].text,long);
});
