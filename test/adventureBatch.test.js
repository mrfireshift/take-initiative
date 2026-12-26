import test from "node:test";
import assert from "node:assert/strict";
import { sourceFragment } from "../src/adventure/import.js";
import { inspectFiles } from "../src/adventure/batch.js";
import { nextInWork, outline, works } from "../src/adventure/shelves.js";
import { openNotebook, prepareSource, search, restoreNotebook } from "../src/adventure/workspace.js";

const manual=new File(["# Porto\n## A1. Spiaggia\nDa leggere. Onde."],"Volume.md");
const guide=new File(["# Visita\n## Darsena\nLontano dal molo."],"Guida.md");
const bad=new File(["\0"],"Altro.dat");
const store=()=>{
  const data=new Map();
  let rev=0;
  return {data,readVersioned:async()=>structuredClone({rev,entries:[...data]}),
    async compareWrite(expected,changes) {
      if(expected!==rev)return {status:"conflict",rev};
      for(const {key,value} of changes)data.set(key,structuredClone(value));
      return {status:"ok",rev:++rev};
    }};
};

test("importazione multipla · anteprima di tutti i file, singola scrittura, indice indipendente dall'ordine di lettura",async()=>{
  const s=store(), ws=await openNotebook(s);
  const old=await openNotebook(s);
  const files=await inspectFiles([manual,guide,manual,bad],ws.parsed,prepareSource);
  assert.match(files[2].error,/Duplicato/);
  assert.ok(files[3].error);
  assert.equal(s.data.size,0);
  const docs=files.map(f=>f.source).filter(Boolean);
  await assert.rejects(ws.installAll(docs.concat(docs[0])),/già/);
  assert.equal(s.data.size,0);
  const books=await ws.installAll(docs);
  assert.equal((await s.readVersioned()).rev,1);
  assert.equal(s.data.size,3);
  assert.equal(books.length,2);
  assert.equal(ws.state.last,ws.current[0].id);
  const again=await openNotebook(s);
  assert.equal(search(again,"onde")[0].book.id,books[0].id);
  assert.equal(search(again,"molo")[0].book.id,books[1].id);
  await assert.rejects(old.installAll(docs),/cambiato/);
  assert.equal(old.state.books.length,0);
  const reimport=await inspectFiles([manual],again.parsed,prepareSource);
  assert.match(reimport[0].error,/già presente/);
  await assert.rejects(again.installAll(docs,books[0].id),/valido/);
  assert.equal((await s.readVersioned()).rev,1);
});

test("una sola opera facoltativa, capitoli riapribili, edizioni autonome e aggiunta in coda",async()=>{
  const s=store(), ws=await openNotebook(s);
  const docs=(await inspectFiles([guide,manual],ws.parsed,prepareSource)).map(f=>f.source);
  const [first,second]=await ws.installAll(docs,"",false,"  La costa  ");
  assert.equal((await s.readVersioned()).rev,1);
  assert.deepEqual(works(ws.state.books).map(g=>g.name),["La costa"]);
  assert.deepEqual(outline(ws).map(c=>c.book.id),[first.id,second.id]);
  assert.deepEqual(ws.state.books.map(b=>b.shelf.order),[1,2]);
  assert.notEqual(first.head,second.head);
  assert.equal(ws.original(first.head),await guide.text());
  const reopened=await openNotebook(s);
  assert.equal(nextInWork(reopened,reopened.current[1],1).book.id,second.id);
  const extra=await prepareSource("Faraglione.md","# Scoglio\n\nLa lanterna brilla.");
  await assert.rejects(reopened.installAll([extra],first.id,false,"Altro"));
  await assert.rejects(reopened.installAll([extra],"",false,"x".repeat(101)));
  assert.equal((await s.readVersioned()).rev,1);
  await reopened.edit(d=>{d.books[1].shelf.order=11;d.books[1].enabled=false;});
  const [last]=await reopened.installAll([extra],"",false,"La costa");
  assert.deepEqual(last.shelf,{work:"La costa",order:12,unit:"volume"});
  const revision=await prepareSource("Guida.md","# Visita\n\nUna nuova corrente.");
  await reopened.install(revision,first.id);
  assert.deepEqual(reopened.state.books[0].shelf,first.shelf);
  assert.deepEqual(outline(reopened).map(c=>c.book.id),[first.id,last.id]);
});

test("l'anteprima conserva BOM e ritorni a capo e scarta file incompatibili o eccessivi",async()=>{
  const content="\uFEFF# Isola\r\nTesto.";
  const utf=new File([content],"Isola.txt");
  const invalid=new File([new Uint8Array([0xC0,0xC0])],"B.txt");
  const list=await inspectFiles([invalid,utf,manual],new Map(),prepareSource,{limit:utf.size});
  assert.match(list[0].error,/UTF-8/);
  assert.equal(list[1].source.text,content);
  assert.match(list[2].error,/complessivo/);
  const abort=new AbortController();
  const work=inspectFiles([manual,guide],new Map(),async(...args)=>{
    abort.abort();
    return prepareSource(...args);
  },{signal:abort.signal});
  await assert.rejects(work,{name:"AbortError"});
});

test("un ripristino in corso non sostituisce una prima importazione già completata",async()=>{
  const s=store(), ws=await openNotebook(s);
  const temp=await openNotebook(store());
  await temp.install(await prepareSource(manual.name,await manual.text()));
  const other=await prepareSource(guide.name,await guide.text());
  const transferring=restoreNotebook(ws,temp.export());
  const installing=ws.install(other);
  const [a,b]=await Promise.allSettled([transferring,installing]);
  assert.equal(b.status,"fulfilled");
  assert.equal(a.status,"rejected");
  assert.equal((await openNotebook(s)).state.books[0].head,other.digest);
});

test("JSON con BOM · anteprima, rimando all'originale e copia fedele",async()=>{
  const text='\uFEFF{"sections":[{"title":"Posto","entries":["Vela."]}]}\r\n';
  const [{source}]=await inspectFiles([new File([text],"Posto.json")],new Map(),prepareSource);
  const ws=await openNotebook(store());
  await ws.installAll([source]);
  assert.equal(ws.original(source.digest),text);
  assert.equal(JSON.parse(sourceFragment(ws.original(source.digest),ws.current[0])).entries[0],"Vela.");
});
