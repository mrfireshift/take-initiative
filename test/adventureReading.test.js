import test from "node:test";
import assert from "node:assert/strict";
import { openNotebook, prepareSource, search, candidates, linkSections, choose, decision, restoreNotebook } from "../src/adventure/workspace.js";
import { versionKey, reading, updateReading, availableReadings, contextBefore, excerpt, indexRange, passages, insertReading, joinedReadings } from "../src/adventure/reading.js";
import { markPassage, highlights, itinerary, setStar, moveStar } from "../src/adventure/markers.js";

async function notebook() {
  let snapshot;
  return openNotebook({
    async readVersioned(){return snapshot ?? {rev:0,entries:[]};},
    async compareWrite(rev,changes){
      const records=new Map(snapshot?.entries);
      changes.forEach(c=>records.set(c.key,c.value));
      snapshot={rev:rev+1,entries:[...records]};
      return {status:"ok",rev:rev+1};
    },
  });
}
const sample="# C1. Soglia\nSe è notte, leggi.\n\n> [!read] Un lampo.\n\n> [!read] E poi buio.\n\nLa galleria conduce a C10.\n## C10. Pozzo\nUna lanterna.";
const add=(ws,text=sample,target)=>prepareSource("Rocca.md",text).then(s=>ws.install(s,target));

test("un riquadro ha una versione di lettura locale, cercabile e legata all’edizione",async()=>{
  const ws=await notebook(),book=await add(ws);
  const a=ws.current[0], card={};
  updateReading(card,a,1,"Un lampione d'argento.");
  updateReading(card,a,2,null);
  await ws.edit(d=>{d.cards[a.id]=card;});
  assert.equal(availableReadings(ws,a).length,1);
  assert.equal(reading(ws,a,1).text,"Un lampione d'argento.");
  assert.equal(reading(ws,a,2).skip,true);
  assert.equal(a.blocks[1].text,"Un lampo.");
  assert.equal(contextBefore(a,1).text,"Se è notte, leggi.");
  assert.equal(contextBefore(a,2),null);
  assert.equal(search(ws,"argento")[0].id,a.id);
  assert.match(excerpt(ws,a,"argento"),/argento/);
  const copy=ws.export(),other=await notebook();
  await restoreNotebook(other,copy);
  assert.equal(reading(other,other.current[0],2).skip,true);
  await add(ws,sample.replace("Un lampo","Un tuono"),book.id);
  const b=ws.current[0];
  assert.equal(b.id,a.id);
  assert.equal(reading(ws,b,1),undefined);
  assert.equal(search(ws,"argento").length,0);
  assert.equal(reading(ws,a,1).text,"Un lampione d'argento.");
  updateReading(card,a,1,undefined);
  assert.equal(card.readings[versionKey(a,1)],undefined);
});

test("in un testo semplice il GM può marcare come lettura un paragrafo e ripristinarlo",async()=>{
  const ws=await notebook();
  await add(ws);
  const a=ws.current[1], card={};
  updateReading(card,a,0,a.blocks[0].text);
  await ws.edit(d=>{d.cards[a.id]=card;});
  assert.equal(availableReadings(ws,a).length,1);
  assert.equal(search(ws,"","","read").length,2);
  assert.throws(()=>updateReading(card,a,8,"Sbagliato"));
  assert.throws(()=>updateReading(card,a,0," "));
  assert.throws(()=>updateReading(card,a,0,"a".repeat(30001)));
  updateReading(card,a,0,undefined);
  await ws.edit(d=>{d.cards[a.id]=card;});
  assert.equal(availableReadings(ws,a).length,0);
});

test("scartare un rimando inverso rimuove il collegamento e le scelte dipendenti, senza eliminare annotazioni",async()=>{
  const ws=await notebook();
  await add(ws);await add(ws,"# C1. Porta\nEco.");
  const a=ws.current[0],b=ws.current.at(-1);
  await ws.edit(d=>{
    d.cards[a.id]={note:"situazione"};
    linkSections(d,a,b,true);
    choose(d.cards[a.id],"combat",a,b);
  });
  assert.equal(candidates(ws,b)[0].linked,true);
  await ws.edit(d=>linkSections(d,b,a,false));
  assert.equal(candidates(ws,b).length,0);
  assert.equal(candidates(ws,a).length,0);
  assert.equal(decision(ws,a,"combat").status,"base");
  assert.equal(ws.state.cards[a.id].note,"situazione");
  await ws.edit(d=>linkSections(d,a,b,true));
  assert.equal(candidates(ws,b)[0].linked,true);
});

test("indici lunghi, codici interi, termini distribuiti e passaggi fra più sezioni",async()=>{
  const ws=await notebook();await add(ws);
  assert.equal(search(ws,"C1").length,1);
  assert.equal(search(ws,"C10").length,2);
  assert.equal(search(ws,"soglia notte").length,1);
  assert.equal(passages("C1 C10 C1a C1.","C1").length,2);
  assert.equal(passages("Gàtto e gatto","gatto").length,2);
  assert.equal(passages("Abba","").length,0);
  const window=indexRange(950,1000);
  assert.ok(window.start<=950 && window.end>950 && window.end<=1000);
  assert.ok(window.end-window.start<=100);
  assert.deepEqual(indexRange(-1,4),{start:0,end:4});
});

test("una copia con un riquadro inesistente viene rifiutata prima della scrittura",async()=>{
  const ws=await notebook();await add(ws);
  const copy=ws.export();
  copy.state.cards[ws.current[0].id]={readings:{[versionKey(ws.current[0],60)]:{skip:true}}};
  const clean=await notebook();
  await assert.rejects(restoreNotebook(clean,copy),/valido/);
  assert.equal(clean.state.books.length,0);
});

test("aggiungere un brano di un'altra fonte crea un riferimento puntuale, mai una copia o una fusione implicita",async()=>{
  const ws=await notebook();await add(ws);
  const alt=await add(ws,"# C1. Porta\nSe i vetri sono rotti.\n\n> [!read] Un frammento di luna.");
  const base=ws.current[0],source=ws.current.at(-1);
  await ws.edit(d=>{
    const card=d.cards[base.id]={};
    insertReading(card,base,base,1,source,1,"Dopo la porta");
    insertReading(card,base,base,1,source,1,"Solo al buio");
  });
  const card=ws.state.cards[base.id];
  assert.equal(card.inserts.length,1);
  assert.doesNotMatch(JSON.stringify(card),/frammento/);
  const [join]=joinedReadings(ws,base,base);
  assert.equal(join.source.id,source.id);
  assert.equal(join.active,true);
  assert.equal(join.cue,"Solo al buio");
  assert.equal(joinedReadings(ws,base,source)[0].active,false);
  assert.equal(search(ws,"buio").some(r=>r.id===base.id),true);
  await ws.edit(d=>{d.books[1].enabled=false;});
  assert.equal(joinedReadings(ws,base,base)[0].active,false);
  await add(ws,"# C1. Porta\n> [!read] Una voce lontana.",alt.id);
  assert.equal(joinedReadings(ws,base,base)[0].active,false);
  const other=await notebook();
  await restoreNotebook(other,ws.export());
  assert.equal(joinedReadings(other,other.current[0],other.current[0])[0].active,false);
  assert.throws(()=>insertReading(card,base,base,1,source,0,""));
});

test("un richiamo GM alla tattica conserva solo la posizione e la versione della fonte, anche dopo un ripristino",async()=>{
  const ws=await notebook();await add(ws);
  const guide=await add(ws,"# C1. Soglia\n> [!note] Se cede il ponte.\n> Salta il turno di guardia.");
  const base=ws.current[0],source=ws.current.at(-1);
  await ws.edit(d=>{
    const card=d.cards[base.id]={};
    markPassage(card,base,source,0,"Tattica");
    markPassage(card,base,source,0,"Allarme");
  });
  assert.equal(highlights(ws,base).length,1);
  assert.equal(highlights(ws,base)[0].active,true);
  assert.doesNotMatch(JSON.stringify(ws.state.cards),/guardia/);
  assert.equal(search(ws,"allarme")[0].id,base.id);
  const good=ws.export(),bad=ws.export();
  bad.state.cards[base.id].marks[0].index=10;
  const copy=await notebook();
  await assert.rejects(restoreNotebook(copy,bad),/valido/);
  await restoreNotebook(copy,good);
  assert.equal(highlights(copy,copy.current[0])[0].source.id,source.id);
  await ws.edit(d=>{d.books[1].enabled=false;});
  assert.equal(highlights(ws,base)[0].active,false);
  await add(ws,"# C1. Soglia\nUna versione diversa.",guide.id);
  assert.equal(highlights(ws,base)[0].active,false);
});

test("la scaletta conserva l’ordine scelto, anche con libri sospesi e preferiti creati prima dell’ordinamento",async()=>{
  const ws=await notebook();await add(ws);
  await add(ws,"# Parte terza\nFinale.");
  const [a,b,c]=ws.current;
  await ws.edit(d=>{d.cards[b.id]={star:true};});
  await ws.edit(d=>{setStar(d,c.id,true);setStar(d,a.id,true);});
  const order=()=>itinerary(ws).map(r=>r.id);
  assert.deepEqual(order(),[b.id,c.id,a.id]);
  await ws.edit(d=>{d.books[1].enabled=false;});
  assert.deepEqual(order(),[b.id,a.id]);
  await ws.edit(d=>moveStar(d,a.id,b.id));
  assert.deepEqual(order(),[a.id,b.id]);
  await ws.edit(d=>{d.books[1].enabled=true;setStar(d,b.id,false);});
  assert.deepEqual(order(),[a.id,c.id]);
  await ws.edit(d=>setStar(d,a.id,true));
  assert.deepEqual(order(),[a.id,c.id]);
});
