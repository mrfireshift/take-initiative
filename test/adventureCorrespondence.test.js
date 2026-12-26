import test from "node:test";
import assert from "node:assert/strict";
import { openNotebook,prepareSource,candidates,linkSections,search } from "../src/adventure/workspace.js";
import { suggested } from "../src/adventure/correspondence.js";
import { excerpt } from "../src/adventure/reading.js";

async function setup(...sources) {
  const ws=await openNotebook({
    async readVersioned(){return {rev:0,entries:[]};},
    async compareWrite(rev){return {status:"ok",rev:rev+1};},
  });
  await ws.installAll(await Promise.all(sources.map((s,i)=>prepareSource("Book "+i+".md",s))));
  return ws;
}

test("un codice ripetuto e una citazione incidentale non bastano per proporre un confronto in lettura",async()=>{
  const ws=await setup("# R1. Guard hall\nA light.","# R1. The lighthouse\nFrom the pier.",
    "# T5. Port\nGo to area R1.");
  const [base,next,mention]=ws.current;
  const list=candidates(ws,base);
  assert.deepEqual(list.map(r=>r.row.id),[next.id,mention.id]);
  assert.ok(list.every(r=>!r.confident));
  assert.equal(suggested(list),null);
  await ws.edit(d=>linkSections(d,base,mention,true));
  assert.ok(candidates(ws,base)[0].linked && candidates(ws,base)[0].confident);
  await ws.edit(d=>linkSections(d,base,mention,false));
  assert.deepEqual(candidates(ws,base).map(r=>r.row.id),[next.id]);
});

test("un pareggio non sceglie una fonte secondaria come scorciatoia di lettura",async()=>{
  const ws=await setup("# D3. Resting place\nLorem.", "# F2. Camp\n<span class=\"citation\">D3.</span>",
    "# T5. Port\n<span class=\"citation\">D3.</span>");
  const [base,next]=ws.current;
  assert.equal(suggested(candidates(ws,base)),null);
  await ws.edit(d=>linkSections(d,base,next,true));
  assert.equal(suggested(candidates(ws,base)).row.id,next.id);
});

test("titolo senza numerazione, capitolo condiviso e rimandi espliciti ordinano il confronto fra opere",async()=>{
  const ws=await setup("# Appendix B: Wind tower\n## 3. Kitchen\nA kettle.\n## W4. The courtyard\nLight.",
    "# Bridge\n## J1. Court\n<span class=\"citation\">W4.</span>\n## J2. Kitchen\nA pan.",
    "# B1. The wind tower\n## B1a. The kitchen\nA pan.\n## Courtyard\n<span class=\"citation\">W4.</span>\nA well.");
  await ws.edit(d=>{for(const [i,b] of d.books.entries())if(i)b.shelf={work:"Guide",order:i};});
  const [root,kitchen,yard]=ws.current;
  assert.equal(candidates(ws,root)[0].row.code,"B1");
  const pair=candidates(ws,kitchen);
  assert.deepEqual(pair.map(p=>p.row.code),["B1A","J2"]);
  assert.equal(pair[0].reason,"Titolo e contesto");
  assert.ok(pair[0].confident);
  const direct=candidates(ws,yard);
  assert.deepEqual(direct.map(v=>v.reason),["Riferimento diretto e titolo","Riferimento diretto"]);
  assert.equal(candidates(ws,pair[0].row).length,1);
  await ws.edit(d=>{d.books[2].enabled=false;});
  assert.equal(candidates(ws,ws.rows.get(yard.id))[0].row.code,"J1");
});

test("nessuna scorciatoia tra intestazioni generiche o ripetute senza contesto",async()=>{
  const ws=await setup(...[1,2,3,4,5].map(i=>"# Chapter "+i+": Treasure\n## "+i+". Bedroom\nFurnishings "+i+"."));
  for(const base of ws.current)assert.equal(candidates(ws,base).length,0);
});

test("il risultato mostra un estratto utile, senza duplicare il titolo nella lingua di lettura",async()=>{
  const ws=await setup("# B4. Moonlit village\nThe shutters are closed.");
  const base=ws.current[0],title="B4. Borgo al chiaro di luna";
  const it=new Map([[base.id,[{index:-1,target:"it",text:title},{index:0,target:"it",text:"La luna è velata."}]]]);
  assert.equal(excerpt(ws,base,"B4",it,title),"");
  assert.equal(excerpt(ws,base,"luna",it,title),"IT · La luna è velata.");
  assert.equal(excerpt(ws,base,"borgo",it,base.title),"IT · "+title);
  assert.match(excerpt(ws,base,"Moonlit",it,title),/Moonlit/);
  assert.equal(search(ws,"borgo",undefined,undefined,it)[0].id,base.id);
});
