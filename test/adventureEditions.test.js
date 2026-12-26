import test from "node:test";
import assert from "node:assert/strict";
import { openNotebook,prepareSource,restoreNotebook,decision,choose,linkSections,search } from "../src/adventure/workspace.js";
import { updateReading,reading,insertReading,joinedReadings,priorReadings,confirmReadings,readingChange } from "../src/adventure/reading.js";
import { sessionRecap } from "../src/adventure/recap.js";
import { markPassage,highlights } from "../src/adventure/markers.js";
import { planStatus } from "../src/adventure/encounterCore.js";
import { firstChange,reviewBlock } from "../src/adventure/editions.js";
import { claim,availability,pairGroups } from "../src/adventure/arrivals.js";

const memory=()=>{
  const values=new Map();
  let rev=0;
  return {async readVersioned(){return structuredClone({entries:[...values],rev});},
    async compareWrite(expected,changes) {
      if(expected!==rev)return {status:"conflict",rev};
      for(const {key,value} of changes)values.set(key,structuredClone(value));
      return {status:"ok",rev:++rev};
    }};
};
const manual="# Porto\n## A1. Faro\nDa leggere. Onde.\n\nVela.\n## A2. Pontile\nScala.";
const guide="# Città\n## Piazzale\nDa leggere. Luce.\n\nSegreto. Campana.\n## Mercato\nDue.";
const extra=s=>"\n## Appendice "+s+"\nAltre note.";
const text=(raw,name="guida.md")=>prepareSource(name,raw);
const place={scene:"porto",floor:"a"};

test("differenza sul testo pubblicato · aggiunta finale, taglio, più parole e coppie surrogate",()=>{
  assert.equal(readingChange("Riva","Riva"),null);
  for (const [before,after,old,next] of [
    ["Luci.","Luci. Porto.",""," Porto."],["Blu e oro.","Blu."," e oro",""],
    ["Il sole si alza","Il mare si calma","sole si alz","mare si calm"],
    ["Nuovo 🌒 giorno","Nuovo 🌖 giorno","🌒","🌖"],
  ]) {
    const {start,end,removed}=readingChange(before,after);
    assert.equal(after.slice(start,end),next);
    assert.equal(removed,old);
  }
});

test("al cambio di edizione un taglio e una descrizione precedente restano da rivedere anche se spostati",async()=>{
  const ws=await openNotebook(memory(),"locale/porto");
  const initial="# G8. Scalo\n> [!read] Sera.\n\n> [!read] Luce.";
  const book=await ws.install(await text(initial));
  const base=ws.current[0];
  await ws.edit(d=>{
    const card=d.cards[base.id]={};
    updateReading(card,base,0,"Musica.");
    updateReading(card,base,1,null);
  });
  assert.equal(priorReadings(ws,base),null);
  await ws.install(await text(initial+extra("una")),book.id,true);
  const one=ws.current[0];
  assert.equal(priorReadings(ws,one),null);
  await ws.install(await text(initial.replace("> [!read] Sera.","Se è tardi.\n\n> [!read] Notte.")),book.id,true);
  const next=ws.current[0];
  const previous=priorReadings(ws,next);
  assert.equal(previous.pending,true);
  assert.equal(previous.digest,one.digest);
  assert.equal(previous.entries.length,2);
  assert.equal(previous.entries[1].value.skip,true);
  assert.equal(reviewBlock(ws,next,previous.digest,1).index,2);
  assert.equal(reviewBlock(ws,next,previous.digest,0).index,-1);
  assert.equal(reading(ws,next,2),undefined);
  assert.match(sessionRecap(ws).review[0].issues.join(" "),/lettura/i);
  for (const choices of [[1],[1,1],[9,0],[1,0],[1,7],[1,1.5]]) {
    await assert.rejects(ws.edit(s=>confirmReadings(s.cards[next.id],next,previous,choices)));
  }
  assert.equal(reading(ws,next,1),undefined);
  await ws.edit(s=>confirmReadings(s.cards[next.id],next,previous,[1,2]));
  assert.equal(reading(ws,next,1).text,"Musica.");
  assert.equal(reading(ws,next,2).skip,true);
  assert.equal(priorReadings(ws,next).pending,false);
  assert.equal(sessionRecap(ws).review.length,0);
  assert.equal(ws.original(base.digest),initial);
  const reopened=await openNotebook(memory(),"locale/porto");
  await restoreNotebook(reopened,ws.export());
  assert.equal(priorReadings(reopened,reopened.current[0]).pending,false);
  await reopened.edit(s=>{s.books[0].head=base.digest;});
  assert.equal(reading(reopened,reopened.current[0],0).text,"Musica.");
  assert.equal(reading(reopened,reopened.current[0],1).skip,true);
  for(const key of ["estraneo",null,next.digest]) {
    const broken=ws.export();
    broken.state.cards[next.id].readingChecks.push(key);
    await assert.rejects(restoreNotebook(await openNotebook(memory()),broken),/valido/);
  }
});

test("recupero · riesame ancora necessario dopo un'altra edizione uguale, rispetto delle correzioni già fatte",async()=>{
  const {ws,book,a}=await prepared();
  await ws.install(await text(manual+extra("prima")),book.id,false);
  await ws.install(await text(manual+extra("dopo")),book.id,true);
  const read=ws.rows.get(a.id);
  assert.equal(priorReadings(ws,read).pending,true);
  await ws.edit(d=>updateReading(d.cards[a.id],read,0,"Nuovo testo."));
  await assert.rejects(ws.edit(d=>confirmReadings(d.cards[a.id],read,priorReadings(ws,read),[0])),/modificato/);
  await ws.edit(d=>confirmReadings(d.cards[a.id],read,priorReadings(ws,read),[-1]));
  assert.equal(reading(ws,read,0).text,"Nuovo testo.");
  await ws.install(await text(manual+extra("terza")),book.id,true);
  assert.notEqual(priorReadings(ws,ws.rows.get(a.id))?.pending,true);
  assert.equal(reading(ws,ws.rows.get(a.id),0).text,"Nuovo testo.");
});
const models=[{key:"f",stamp:"rev"}];
async function prepared() {
  const store=memory();
  const ws=await openNotebook(store,"vtt/o");
  const [book,second]=await ws.installAll([await text(manual,"libro.md"),await text(guide)]);
  const [,a,b,,c]=ws.current;
  const group={key:"f",stamp:"rev",name:"Vedetta",book:"",count:2,reserve:false};
  const plan={party:3,base:a.digest,source:c.id,digest:c.digest,index:0,rows:[group,group]};
  await ws.edit(d=>{
    linkSections(d,a,c,true);
    const card=d.cards[a.id];
    choose(card,"combat",a,c);
    updateReading(card,a,0,"Vento.");
    insertReading(card,a,a,0,c,0,"Dopo la pioggia");
    markPassage(card,a,c,1,"Allarme");
    card.plan=plan;
    d.cards[b.id]={plan:{...plan,base:b.digest}};
    pairGroups(d,{id:a.id,reserve:false},{id:b.id,reserve:false});
    const {signature,slots}=claim(d,a.id,plan,false,place,[1]);
    card.receipts=[{signature,slots,reserve:false,ids:["token"],...place}];
  });
  return {store,ws,book,second,a,b,c,plan};
}
function check(ws,a,b,c,plan) {
  const base=ws.rows.get(a.id),source=ws.rows.get(c.id);
  assert.equal(decision(ws,base,"combat").row.id,c.id);
  assert.equal(joinedReadings(ws,base,base)[0].active,true);
  assert.equal(highlights(ws,base)[0].active,true);
  assert.equal(reading(ws,base,0).text,"Vento.");
  assert.equal(search(ws,"pioggia")[0].id,a.id);
  assert.deepEqual(planStatus(plan,base,source,models),[]);
  assert.deepEqual(availability(ws.state,a.id,plan,false,place).pending,[0]);
  assert.throws(()=>claim(ws.state,b.id,ws.state.cards[b.id].plan,false,place),/altro gruppo/);
}

test("una conferma solo sui passaggi identici conserva le due origini, la bozza, gli arrivi e la lettura",async()=>{
  const {store,ws,book,second,a,b,c,plan}=await prepared();
  await ws.install(await text("# Avviso\nSaluti.\n"+guide),second.id,true);
  await ws.install(await text("# Avviso\nSaluti.\n"+guide+extra(2)),second.id,true);
  await ws.install(await text(manual+extra(1),"volume.md"),book.id,true);
  check(await openNotebook(store,"vtt/o"),a,b,c,plan);
  const target=await openNotebook(memory(),"vtt/o");
  await restoreNotebook(target,JSON.parse(JSON.stringify(ws.export())));
  check(target,a,b,c,plan);
  await target.edit(d=>{
    markPassage(d.cards[a.id],target.rows.get(a.id),target.rows.get(c.id),1,"Soglia");
    updateReading(d.cards[a.id],target.rows.get(a.id),0,undefined);
  });
  assert.equal(highlights(target,target.rows.get(a.id)).length,1);
  assert.equal(reading(target,target.rows.get(a.id),0),undefined);
  await target.edit(d=>{d.books[0].head=a.digest;d.books[1].head=c.digest;});
  assert.equal(reading(target,target.rows.get(a.id),0).text,"Vento.");
  assert.equal(decision(target,target.rows.get(a.id),"combat").status,"chosen");
});

test("titolo, struttura, dati inerti e consenso contano, la stessa sigla non basta",async()=>{
  for (const [body,accept] of [[guide+extra(1),false],[guide.replace("Campana","Orologio"),true],
    [guide.replace("Città","Cittadella"),true],[guide.replace("Luce.","<span title='variante'>Luce.</span>"),true]]) {
    const {ws,second,a,c,plan}=await prepared();
    await ws.install(await text(body),second.id,accept);
    const base=ws.rows.get(a.id);
    assert.equal(decision(ws,base,"combat").status,"review");
    assert.equal(joinedReadings(ws,base,base)[0].active,false);
    assert.equal(highlights(ws,base)[0].active,false);
    assert.match(planStatus(plan,base,ws.rows.get(c.id),models)[0],/fonte/);
  }
});

test("il ripristino ricontrolla le corrispondenze e rifiuta antenati estranei o circolari",async()=>{
  const {ws,second,a}=await prepared();
  await ws.install(await text(guide.replace("Campana","Sbarra")),second.id,true);
  const backup=ws.export(),edition=backup.state.books[1].editions[1];
  assert.ok(edition.parent);
  for (const parent of [edition.digest,a.digest,"sconosciuta"]) {
    edition.parent=parent;
    await assert.rejects(restoreNotebook(await openNotebook(memory()),backup),/valido/);
  }
  const clean=await openNotebook(memory());
  await restoreNotebook(clean,ws.export());
  assert.equal(decision(clean,clean.rows.get(a.id),"combat").status,"review");
});

test("una modifica intermedia interrompe la catena anche se il testo ritorna uguale",async()=>{
  const {ws,second,a}=await prepared();
  await ws.install(await text(guide.replace("Campana","Orologio")),second.id,true);
  await ws.install(await text(guide+extra(3)),second.id,true);
  assert.equal(decision(ws,ws.rows.get(a.id),"combat").status,"review");
});

test("dati strutturati · nessuna continuità con ID duplicati o proprietà inerti cambiate",async()=>{
  const ws=await openNotebook(memory());
  const room={id:"stable",title:"A3. Ponte",entries:["Vento."]};
  const json=sections=>prepareSource("mappa.json",JSON.stringify({sections}));
  const book=await ws.install(await json([room]));
  const first=ws.current[0];
  await ws.install(await json([{title:"Avvio"},room]),book.id,true);
  assert.deepEqual(ws.rows.get(first.id).prior,[first.digest]);
  await ws.install(await json([{...room,caption:"variante"}]),book.id,true);
  assert.equal(ws.rows.get(first.id).prior,undefined);
  await ws.install(await json([room,room]),book.id,true);
  assert.equal(ws.rows.get(first.id).old,true);
  assert.ok(ws.current.every(row=>!row.prior));
});

test("il primo cambiamento esplicita inserimento e rimozione evitando una falsa sostituzione",()=>{
  const text=t=>({kind:"story",text:t});
  const a=[text("prima"),text("dopo")],b=[a[0],text("ponte"),a[1]];
  assert.deepEqual(firstChange(a,b),{index:1,added:1,removed:0});
  assert.deepEqual(firstChange(b,a),{index:1,added:0,removed:1});
  assert.deepEqual(firstChange(a,[a[0],text("variante")]),{index:1,added:1,removed:1});
  assert.deepEqual(firstChange(a,a),{index:2,added:0,removed:0});
});

test("dopo un inserimento si può ricollegare un solo brano identico, la decisione resta del GM",async()=>{
  for (const [body,expected] of [
    [guide.replace("Da leggere.","Avviso.\n\nDa leggere."),2],
    [guide.replace("Campana.","Campana.\n\nSegreto. Campana."),-1],
    [guide.replace("Campana.","Torre."),-1]]) {
    const {ws,second,c,a}=await prepared();
    await ws.install(await text(body),second.id,true);
    const review=reviewBlock(ws,ws.rows.get(c.id),c.digest,1);
    assert.equal(review.old.text,"Segreto. Campana.");
    assert.equal(review.index,expected);
    assert.equal(highlights(ws,ws.rows.get(a.id))[0].active,false);
  }
});
