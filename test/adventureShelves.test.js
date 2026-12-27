import test from "node:test";
import assert from "node:assert/strict";
import { openNotebook,prepareSource,restoreNotebook,search,candidates } from "../src/adventure/workspace.js";
import { works,outline,nextInWork,workKey } from "../src/adventure/shelves.js";
import { noteTarget, noteDestination, sheetTarget } from "../src/adventure/references.js";
import { mentions, occurrencesOf, authoredTopics } from "../src/adventure/topicCore.js";
import { volumeFile, planVolumes, volumeFor, volumeLabel, LANGUAGE_FILE } from "../src/adventure/languageVolumes.js";
import { preferences } from "../src/adventure/translationRecords.js";
import { translatedSearch } from "../src/adventure/translationTransfer.js";
import { decision,choose } from "../src/adventure/workspace.js";
import { parseAdventure } from "../src/adventure/import.js";

const memory=()=>({async readVersioned(){return {rev:0,entries:[]};},async compareWrite(rev){return {status:"ok",rev:rev+1};}});
async function fixture(){
  const ws=await openNotebook(memory());
  const files=[
    ["Manual.md","# A1. Bay\nRain.\n# A2. Reef\nA bridge."],
    ["Dusk.md","The night.\n\n# B1. Cellar\nRain."],
    ["Dawn.md","The day.\n\n# B2. Dock\n[[Act II/Dusk]] [[Dusk.md#B1. Cellar|stairs]] [[Other/Dusk.md|book]] [[Bay]]"],
    ["Diary.md","A dream.\n\n## Bay\nTimber."]
  ];
  await ws.installAll(await Promise.all(files.map(([f,text])=>prepareSource(f,text))));
  await ws.edit(d=>{
    d.books[0].shelf={work:"Main",order:0};
    d.books[1].shelf={work:"Other",order:2,unit:"volume",note:"Coming soon"};
    d.books[2].shelf={work:"Other",order:1,unit:"volume",part:"Morning"};
  });
  return ws;
}

test("un’opera segue l’ordine editoriale, conserva la provenienza e scorre tra due file adiacenti",async()=>{
  const ws=await fixture();
  const [book,second,first,solo]=ws.state.books;
  assert.equal(works(ws.state.books).length,3);
  assert.deepEqual(outline(ws,workKey(second)).map(x=>x.book.id),[first.id,second.id]);
  assert.equal(outline(ws,first.id).length,2);
  assert.equal(outline(ws,workKey(book)).length,2);
  assert.equal(workKey(solo),solo.id);
  const hits=search(ws,"",workKey(first));
  assert.deepEqual(hits.map(r=>r.book.name),["Dawn","Dawn","Dusk","Dusk"]);
  assert.equal(nextInWork(ws,hits[1],1).id,hits[2].id);
  assert.equal(nextInWork(ws,hits[2],-1).id,hits[1].id);
  assert.equal(nextInWork(ws,hits[0],-1),undefined);
  assert.equal(nextInWork(ws,hits[3],1),undefined);
  assert.equal(candidates(ws,hits[0]).length,0,"nessun suggerimento tra introduzioni automatiche");
  const order=outline(ws).map(o=>o.row.id);
  const restored=await openNotebook(memory());
  await restoreNotebook(restored,ws.export());
  assert.deepEqual(outline(restored).map(o=>o.row.id),order);
  await ws.edit(d=>d.books[1].enabled=false);
  assert.equal(search(ws,"",workKey(first)).length,2);
  assert.equal(nextInWork(ws,ws.rows.get(hits[1].id),1),undefined);
  await assert.rejects(ws.edit(d=>d.books[1].shelf.unit="unknown"));
});

test("i collegamenti al paragrafo conservano il numero del brano e i file omonimi bloccano il salto",async()=>{
  const ws=await openNotebook(memory());
  await ws.installAll(await Promise.all([
    prepareSource("One.md","# Overview\n[[#^whisper|a whisper]] [[Two]]\n# Two\nOne.\n\nTwo. ^whisper"),
    prepareSource("Two.md","# Log\nWater.")
  ]));
  const [start,target,book]=ws.current;
  const [anchor,file]=start.blocks[0].links;
  assert.deepEqual(noteDestination(ws.references,start,anchor),{row:target,index:1});
  assert.equal(noteTarget(ws.references,start,file)?.id,book.id);
  await ws.install(await prepareSource("Two.md","# Trouble\nSmoke."));
  assert.equal(noteTarget(ws.references,start,file),null);
  await ws.install(await prepareSource("More.md","# End\nA. ^whisper\n\nB. ^whisper"));
  const duplicate=ws.current.at(-1);
  assert.equal(noteTarget(ws.references,duplicate,anchor),null);
});

test("l’etichetta tradotta riguarda solo un rimando esistente e conserva la destinazione originale",async()=>{
  const ws=await fixture();
  const file=volumeFile(ws,preferences,true);
  file.type=LANGUAGE_FILE;
  const doc=file.volumes.find(x=>x.filename==="Dawn.md");
  assert.ok(doc.labels.some(([s])=>s==="stairs"));
  doc.labels=[["stairs","scala"]];
  await planVolumes(ws,file).apply();
  const read=()=>volumeFor(ws,doc.digest,preferences);
  assert.equal(volumeLabel(read(),"stairs"),"scala");
  assert.deepEqual(volumeFile(ws,preferences).volumes.find(v=>v.digest===doc.digest).labels,doc.labels);
  for(const labels of [[["unknown","oggetto"]],[["stairs","B1"]],[["stairs","scala"],["stairs","gradini"]]]){
    doc.labels=labels;
    assert.throws(()=>planVolumes(ws,file));
  }
  doc.labels=[["stairs","gradini"]];
  const plan=planVolumes(ws,file);
  await assert.rejects(plan.apply(),/Conferma/);
  const dock=ws.current.find(r=>r.code==="B2");
  assert.equal(noteTarget(ws.references,dock,dock.blocks[0].links[1]).code,"B1");
});

test("le schede richiedono nome, provenienza, tipo e impronta del manuale attivo",async()=>{
  const ws=await openNotebook(memory());
  const ref={name:"Wolf",source:"Best",tag:"creature"};
  const text=JSON.stringify({data:[{name:"Appendix",entries:[{type:"statblock",...ref}]}]});
  const main=await prepareSource("Book.json",text);
  const sheet=(overrides={},digest=main.digest)=>prepareSource("Sheet.json",JSON.stringify({sourceDocument:digest,data:[
    {type:"section",...ref,...overrides,entries:["An example."]}
  ]}));
  await ws.installAll([main,await sheet({source:"Other"}),await sheet({tag:"item"}),await sheet({name:"Fox"}),await sheet({},"1".repeat(64))]);
  const current=()=>sheetTarget(ws.references,ws.current[0],ws.current[0].blocks[0]);
  assert.equal(current(),null);
  const s=await ws.install(await sheet());
  assert.equal(current().book.id,s.id);
  await ws.edit(d=>{d.books.at(-1).enabled=false;});
  assert.equal(current(),null);
  await ws.edit(d=>{d.books.at(-1).enabled=true;});
  await ws.install(await sheet({page:5}));
  assert.equal(current(),null);
});

test("la ricerca per soggetto mostra il passaggio tradotto con evidenziazione locale e distingue gli appunti",async()=>{
  const ws=await openNotebook(memory());
  await ws.install(await prepareSource("Book.md","# Wharf\n> [!lore] The lighthouse shines.\n\nHe waits by the bay."));
  const r=ws.current[0];
  await ws.edit(d=>{d.cards[r.id]={note:"Portare il faro."};});
  const file=volumeFile(ws,preferences,true);
  file.type=LANGUAGE_FILE;
  file.volumes[0].rows=[["Molo","Brilla il faro.","Aspetta alla baia."]];
  await planVolumes(ws,file).apply();
  const index=translatedSearch(ws,ws.state.translation.prefs);
  const topic={name:"Faro",aliases:[],links:[]};
  const source={...topic,name:"Lighthouse"};
  const [lore,note]=occurrencesOf(ws,topic,index);
  assert.equal(note.kind,"note");
  assert.equal(note.excerpt,"Portare il faro.");
  assert.equal(lore.excerpt.slice(...lore.highlight),"faro");
  const [hit]=occurrencesOf(ws,source,index);
  assert.equal(hit.excerpt,"Brilla il faro.");
  assert.ok(!hit.highlight);
  assert.equal(hit.alternate,"source");
  assert.equal(lore.alternate,undefined);
  const [reverse]=occurrencesOf(ws,topic,index,false);
  assert.equal(reverse.excerpt,"The lighthouse shines.");
  assert.equal(reverse.alternate,"translation");
  assert.ok(!reverse.highlight);
  const [both]=occurrencesOf(ws,{...topic,aliases:["lighthouse"]},index,false);
  assert.equal(both.excerpt.slice(...both.highlight),"lighthouse");
  assert.equal(both.alternate,undefined);
  assert.equal(mentions(ws,r,{...topic,name:"baia"},index),true);
  assert.equal(authoredTopics(ws,index)[0].name,"Brilla il faro.");
});

test("titolo, file e percorso locale restano distinti e i duplicati non provocano salti arbitrari",async()=>{
  const ws=await fixture();
  const dock=ws.current.find(r=>r.code==="B2");
  const ids=dock.blocks[0].links.map(l=>noteTarget(ws.references,dock,l)?.book.name);
  assert.deepEqual(ids,["Dusk","Dusk","Dusk","Diary"]);
  const first=dock.blocks[0].links[0];
  assert.equal(noteTarget(ws.references,dock,first).index,0);
  assert.equal(noteTarget(ws.references,dock,dock.blocks[0].links[1]).code,"B1");
  await ws.install(await prepareSource("Dusk.md","# A different book"));
  assert.equal(noteTarget(ws.references,dock,first),null);
  await ws.edit(d=>{d.books[1].enabled=false;});
  assert.equal(noteTarget(ws.references,dock,dock.blocks[0].links[1]),null);
  assert.equal(noteTarget(ws.references,dock,{title:"plot.png"}),null);
});

test("un miglioramento puramente tipografico non sospende la scelta già confermata su byte invariati",async()=>{
  const ws=await openNotebook(memory());
  const a=await ws.install(await prepareSource("main.md","# X2. Gate\nThe door."));
  const before="# First\n![[map.png]]\n<div class=\"statblock\">\n<table><tr>\n<th>FOR</th>\n<td>11</td>\n</tr></table>\n</div>\n## Elsewhere\nRain.";
  const b=await ws.install(await prepareSource("book.md",before));
  const [base,pick]=ws.current;
  await ws.edit(d=>{choose(d.cards[base.id]={},"story",base,pick);});
  await ws.install(await prepareSource("book.md",before.replace("Rain.","Sun.")),b.id,true);
  const copy=ws.export();
  delete copy.state.books[1].editions[0].structure;
  const fresh=await openNotebook(memory());
  await restoreNotebook(fresh,copy);
  assert.equal(fresh.state.books[0].id,a.id);
  assert.equal(fresh.state.books[1].editions[0].structure,2);
  assert.equal(decision(fresh,fresh.current[0],"story").status,"chosen");
  copy.state.books[1].editions[1].carry=undefined;
  const separate=await openNotebook(memory());
  await restoreNotebook(separate,copy);
  assert.equal(decision(separate,separate.current[0],"story").status,"review");
  const changed=before.replace("11","12");
  await fresh.install(await prepareSource("book.md",changed),b.id,true);
  assert.equal(decision(fresh,fresh.current[0],"story").status,"review");
});

test("un’edizione con posizioni diverse conserva le coordinate e i testi di lettura precedenti",async()=>{
  const raw='# Soglia\n<div class="description">\n<p>Brina.</p>\n\nSolo GM.\n\n<div class="description">\n<p>Sale.</p>\n</div>\n# Pontile\nLegno.';
  const ws=await openNotebook(memory());
  const file=await prepareSource("test.md",raw);
  file.rows=parseAdventure(raw,"md",{legacy:true});
  await ws.install(file);
  const copy=ws.export();
  delete copy.state.books[0].editions[0].structure;
  const next=await openNotebook(memory());
  await restoreNotebook(next,copy);
  assert.equal(next.state.books[0].editions[0].structure,undefined);
  assert.equal(next.current[0].blocks.length,1);
  assert.equal(next.current[0].blocks[0].kind,"aside");
});
