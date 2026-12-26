import test from "node:test";
import assert from "node:assert/strict";
import { noteTarget } from "../src/adventure/references.js";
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
