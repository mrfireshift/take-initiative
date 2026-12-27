import test from "node:test";
import assert from "node:assert/strict";
import { noteTarget } from "../src/adventure/references.js";
import { sessionRecap, dispatchSummary } from "../src/adventure/recap.js";
import { availability, claim, pairGroups } from "../src/adventure/arrivals.js";
import { openNotebook, prepareSource, search, candidates, choose, decision, bookRows, restoreNotebook } from "../src/adventure/workspace.js";

function memory() {
  let rev = 0;
  const rows = new Map();
  return {
    rows,
    async readVersioned() { return structuredClone({rev, entries:[...rows]}); },
    async compareWrite(expected, changes) {
      if (expected !== rev) return {status:"conflict", rev};
      for (const {key, value} of changes) rows.set(key, structuredClone(value));
      return {status:"ok", rev:++rev};
    },
  };
}
const book = "# Torre\n## B2. Porto\nLà c'è Nilo.\n## B3. Luce\nFuoco.\n## Sala\nUna.\n## Sala\nDue.";
const extra = "# Visita\n## Darsena\n<span class=\"citation\">Area B2.</span>\n\nLa barca di Nilo.\n## Viaggio\nSi va da B2 a B3.";
const source = (body, name="Volume") => prepareSource(name+".md", body);

test("riepilogo · prima la scaletta, poi le altre note. Nessun fatto dedotto dalle pose o dai testi",async()=>{
  const ws=await openNotebook(memory());
  const base=await ws.install(await source(book));
  const guide=await ws.install(await source(extra,"Guida"));
  const [,b,c]=ws.current, d=ws.current.find(r=>r.book.id===guide.id && r.title==="Darsena");
  await ws.edit(s=>{
    s.cards[b.id]={fact:"Patto",note:"Alleati",star:true};
    s.cards[c.id]={fact:"Pace",star:true};
    s.order=[c.id,b.id];
    s.cards[d.id]={fact:"Esito ulteriore",personal:"Voce",note:"Prossima tappa"};
    choose(s.cards[b.id],"combat",b,d);
    s.cards[b.id].plan={base:b.digest,source:d.id,digest:d.digest,index:-1,party:4,
      rows:[{key:"a",stamp:"rev",name:"Ronda",book:"",count:2,reserve:false}]};
    s.cards[b.id].receipts=[{scene:"1",floor:"t",ids:["a"],reserve:false}];
  });
  const before=ws.export();
  const list=sessionRecap(ws);
  assert.deepEqual(list.fact.map(t=>t.card.fact),["Pace","Patto","Esito ulteriore"]);
  assert.deepEqual(list.note.map(t=>t.card.note),["Alleati","Prossima tappa"]);
  assert.equal(list.plan.length,1);
  assert.equal(list.plan[0].source.id,d.id);
  assert.equal(list.review.length,0);
  assert.equal(sessionRecap(ws,[{key:"a",stamp:"rev"}]).review.length,0);
  assert.match(sessionRecap(ws,[{key:"a",stamp:"nuova"}]).review[0].issues.join(" "),/cambiato/);
  assert.match(sessionRecap(ws,[]).review[0].issues.join(" "),/Scegli un modello/);
  assert.deepEqual(ws.export(),before);
  await ws.edit(s=>s.books.find(v=>v.id===guide.id).enabled=false);
  const suspended=sessionRecap(ws);
  assert.equal(suspended.fact.length,2);
  assert.equal(suspended.note.length,1);
  assert.equal(suspended.review[0].source,null);
  assert.match(suspended.review[0].issues.join(" "),/sospesa/);
  await ws.edit(s=>s.books.find(v=>v.id===guide.id).enabled=true);
  await ws.install(await source(book.replace("B3. Luce","Campana")),base.id);
  const moved=sessionRecap(ws);
  assert.equal(moved.fact[0].base.old,true);
  assert.equal(moved.fact[0].card.fact,"Pace");
  assert.equal(moved.review.length,2);
  assert.match(moved.review.find(r=>r.base.id===b.id).issues.join(" "),/edizione/);
});

test("riepilogo · gli avvisi comprendono anche punti, richiami, inserti e gruppi senza modello",async()=>{
  const ws=await openNotebook(memory());
  await ws.install(await source("# Avvio\n## P1. Porto\nOnda."));
  await ws.install(await source("# Fuoco\n> [!read] Lontano.","Guida"));
  const [,b,d]=ws.current;
  assert.equal(d.blocks[0].kind,"read");
  await ws.edit(s=>{
    s.cards[b.id]={
      locations:[{scene:"1",floor:"",x:0,y:0,review:true}],
      marks:[{base:b.digest,id:d.id,digest:d.digest,index:0,label:"Vento"}],
      inserts:[{base:b.digest,story:b.id,edition:b.digest,after:-1,id:d.id,digest:d.digest,index:0,cue:"Se aperto"}],
      plan:{base:b.digest,source:b.id,digest:b.digest,index:-1,party:4,
        rows:[{key:"",stamp:"",name:"Vedetta",book:"",count:null,reserve:true}]},
    };
    s.books[1].enabled=false;
  });
  const {fact,review}=sessionRecap(ws);
  assert.equal(fact.length,0);
  assert.equal(review.length,1);
  for (const word of [/mappa/i,/richiam/i,/lettur/i,/modell/i,/quantità/i]) assert.match(review[0].issues.join(" "),word);
  await ws.edit(s=>s.books[1].enabled=true);
  assert.doesNotMatch(sessionRecap(ws).review[0].issues.join(" "),/richiam|lettur/i);
});

test("gli arrivi e le alternative restano privati e persistono unicamente nella partita prevista",async()=>{
  const store=memory();
  const ws=await openNotebook(store,"vtt/a");
  await ws.install(await source(book));
  const [a,b]=ws.current;
  const place={scene:"A",floor:"L1"};
  const plan=section=>({base:section.digest,source:section.id,digest:section.digest,party:4,index:-1,
    rows:["Sentinella","Vedetta"].map(name=>({name,key:name,book:"",stamp:"rev",count:1,reserve:false}))});
  await ws.edit(d=>{
    for (const section of [a,b]) d.cards[section.id]={plan:plan(section)};
    pairGroups(d,{id:a.id,reserve:false},{id:b.id,reserve:false});
    const {signature,slots}=claim(d,a.id,plan(a),false,place,[1]);
    d.cards[a.id].receipts=[{signature,slots,reserve:false,ids:["token"],...place}];
  });
  const saved=await openNotebook(store,"vtt/a");
  assert.equal(dispatchSummary(saved,a.id,false,place).label,"Inviati · 1/2");
  assert.equal(dispatchSummary(saved,b.id,false,place).label,"Già da "+a.title);
  assert.equal(dispatchSummary(saved,b.id,false,null).label,"Alternativa · "+a.title);
  assert.equal(dispatchSummary(saved,b.id,false,null,()=>"La cava").label,"Alternativa · La cava");
  assert.equal(dispatchSummary(saved,a.id,false,{scene:"B"},()=>"La cava").label,"Alternativa · "+b.code);
  assert.equal(dispatchSummary(saved,a.id,false,{scene:"B"}).label,"Alternativa · "+b.code);
  assert.equal(dispatchSummary(saved,a.id,false,{...place,floor:"2"}).label,"Inviati · 1/2");
  assert.deepEqual(availability(saved.state,a.id,plan(a),false,place).pending,[0]);
  assert.throws(()=>claim(saved.state,b.id,plan(b),false,place),/altro gruppo/);
  const other=await openNotebook(memory(),"vtt/b");
  await restoreNotebook(other,ws.export());
  assert.equal(availability(other.state,b.id,plan(b),false,place).peer.id,a.id);
  assert.deepEqual(claim(other.state,b.id,plan(b),false,place).slots,[0,1]);
  for (const corrupt of [
    copy=>copy.alternatives[0][1].id="estranea",
    copy=>copy.cards[a.id].receipts[0].slots=[-1],
    copy=>copy.cards[a.id].receipts[0].slots=[0,0],
    copy=>copy.cards[a.id].receipts[0].signature=null,
  ]) {
    const backup=saved.export(),fresh=await openNotebook(memory());
    corrupt(backup.state);
    await assert.rejects(restoreNotebook(fresh,backup),/valido/);
    assert.equal(fresh.state.books.length,0);
  }
});

test("rimandi per titolo · ambiguità, stessa fonte, file, titolo sospeso",async()=>{
  const ws=await openNotebook(memory());
  const a=await ws.install(await source("# Avvio\n[[#Torre]], [[Torre]], [[Appunti#Torre|torretta]].\n## Torre\nAlba."));
  const b=await ws.install(await source("# Torre\nOmbra.","Appunti"));
  const resolve=()=>{
    const base=ws.current[0];
    return base.blocks[0].links.map(l=>noteTarget(ws.references,base,l)?.book.id??null);
  };
  assert.deepEqual(resolve(),[a.id,null,b.id]);
  await ws.edit(d=>{d.books[1].enabled=false;});
  assert.deepEqual(resolve(),[a.id,a.id,null]);
});

test("trasferimento · main non identifica una campagna e le ricevute non migrano",async()=>{
  const ws=await openNotebook(memory(),"vtt/uno");
  await ws.install(await source(book));
  const id=ws.current[0].id;
  await ws.edit(d=>{
    d.cards[id]={note:"Qui",locations:[{scene:"main",floor:"ground",x:9,y:2}],
      receipts:[{scene:"main",floor:"ground",reserve:false,ids:["pedina"]}]};
  });
  const copy=ws.export();
  for (const campaign of ["vtt/due","obr/uno","","vtt/uno"]) {
    const store=memory();
    const clean=await openNotebook(store,campaign);
    await restoreNotebook(clean,copy);
    const card=(await openNotebook(store,campaign)).state.cards[id];
    assert.equal(card.note,"Qui");
    assert.equal(!!card.locations[0].review,campaign!=="vtt/uno");
    assert.equal(!!card.receipts,campaign==="vtt/uno");
    assert.deepEqual(copy.state.cards[id],ws.state.cards[id]);
  }
});

test("un backup non può trasformare un originale scaricabile in un file eseguibile o HTML",async()=>{
  const ws=await openNotebook(memory());
  await ws.install(await source(book));
  for (const name of ["esca.html","file.exe","../titolo.md","titolo\u202edm.md","C:\\dati.md"]) {
    const copy=ws.export(),other=await openNotebook(memory());
    copy.state.books[0].editions[0].filename=name;
    await assert.rejects(restoreNotebook(other,copy),/valido/);
    assert.equal(other.current.length,0);
  }
});

test("due indici separati, rinvio esplicito, ricerca a più parole e nota", async () => {
  const store = memory(), ws = await openNotebook(store);
  const a = await ws.install(await source(book)), b = await ws.install(await source(extra,"Variante"));
  const [port] = search(ws,"B2");
  assert.equal(port.title,"B2. Porto");
  assert.deepEqual(search(ws,"nilo").map(x=>x.book.id),[a.id,b.id]);
  assert.equal(search(ws,"nilo la", b.id).length,1);
  assert.deepEqual(candidates(ws,port).map(x=>x.reason),["Riferimento diretto","Citazione nel testo"]);
  const other = candidates(ws,port)[0].row;
  const copy = ws.export();
  await ws.edit(d => {
    d.cards[port.id] = {note:"Cercare il medaglione",star:true,links:[other.id],locations:[{scene:"here",floor:"ground",x:0,y:0}]};
    choose(d.cards[port.id], "story", port, other);
  });
  assert.equal(decision(ws,port,"story").row.id,other.id);
  assert.equal(decision(ws,port,"combat").row.id,port.id);
  assert.equal(search(ws,"medaglione")[0].id,port.id);
  assert.equal(copy.state.cards[port.id],undefined);
  assert.equal((await openNotebook(store)).state.cards[port.id].locations[0].x,0);
  assert.equal(ws.export().sources[a.head],book);
  await assert.rejects(ws.install(await source(book)), /già/);
  await ws.edit(d=>{d.books[1].enabled=false;});
  assert.equal(decision(ws,port,"story").status,"suspended");
  assert.equal(search(ws,"barca").length,0);
});

test("reimport: ID stabile, vecchia edizione, ambiguità e conflitto esplicito", async () => {
  const ws = await openNotebook(memory());
  const a = await ws.install(await source(book));
  const port = search(ws,"B2")[0], room = search(ws,"Sala")[0];
  await ws.edit(d=>{
    d.cards[port.id]={note:"Prima",star:true};
    choose(d.cards[port.id],"story",port,port);
    d.cards[room.id]={note:"Solo il primo."};
  });
  const updated = await ws.install(await source(book.replace("Nilo","Pino")),a.id);
  const next = search(ws,"Pino")[0];
  assert.equal(next.id,port.id);
  assert.equal(ws.state.cards[next.id].note,"Prima");
  assert.equal(decision(ws,next,"story").status,"review");
  assert.match(bookRows(ws,updated,a.head)[1].blocks[0].text,/Nilo/);
  assert.ok(!search(ws,"Sala").some(x=>x.id===room.id));
  assert.equal(ws.rows.get(room.id).old,true);
  assert.equal(ws.state.cards[room.id].note,"Solo il primo.");
  const clean = await openNotebook(memory());
  await restoreNotebook(clean,JSON.parse(JSON.stringify(ws.export())));
  assert.deepEqual(clean.state,ws.state);
  await assert.rejects(restoreNotebook(clean,ws.export()), /vuot/);
});

test("dati alterati, conflitto e versione futura non sovrascrivono il taccuino", async () => {
  const m=memory(), ws=await openNotebook(m), other=await openNotebook(m);
  const a = await ws.install(await source(book));
  await assert.rejects(other.install(await source(extra)), /cambiato/);
  assert.equal(other.state.books.length,0);
  const copy=ws.export();
  copy.sources[a.head]="cambiato";
  await assert.rejects(restoreNotebook(await openNotebook(memory()),copy),/integrità/);
  m.rows.get("notebook").schema++;
  await assert.rejects(openNotebook(m),/Versione/);
});
