import test from "node:test";
import assert from "node:assert/strict";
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
