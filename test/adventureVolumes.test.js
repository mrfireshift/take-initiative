import test from "node:test";
import assert from "node:assert/strict";
import { openNotebook,prepareSource,restoreNotebook,search } from "../src/adventure/workspace.js";
import { planVolumes,volumeFile,volumeFor,volumeText,keepsValues,LANGUAGE_FILE } from "../src/adventure/languageVolumes.js";
import { segment,preferences,saveTranslations } from "../src/adventure/translationCore.js";
import { translatedSearch,exportTranslations,planTranslations } from "../src/adventure/translationTransfer.js";

function memory(){
  let rev=0;
  const rows=new Map(),writes=[];
  return {rows,writes,async readVersioned(){return structuredClone({entries:[...rows],rev});},
    async compareWrite(expected,changes){
      if(rev!==expected)return {status:"conflict"};
      writes.push(changes.map(r=>r.key));
      for(const {key,value} of changes)rows.set(key,structuredClone(value));
      return {status:"ok",rev:++rev};
    }};
}
const prefs={...preferences,scope:"all"};
const a="# X3. Light\nDarkness.\n\n> [!read] A ship!\n\n| Crew | Count |\n|---|---|\n| Sailors | 4 |\n\n## Rope\nA rope.";
const b="# Dream\nA road leads to X3.";
const source=s=>prepareSource("Night.md",s);
async function setup(){
  const m=memory(),ws=await openNotebook(m,"private");
  await ws.installAll([await source(a),await prepareSource("Day.md",b)]);
  await ws.edit(d=>{d.cards[ws.current[0].id]={note:"Trama privata",star:true};});
  const template=volumeFile(ws,prefs,true);
  const input=structuredClone(template);
  input.type=LANGUAGE_FILE;
  input.volumes[0].rows=[["X3. Luce","Oscurità.","Una nave!","| Ciurma | Numero |\n|---|---|\n| Marinai | 4 |"],["Corda","Una corda."]];
  input.volumes[1].rows=[["Sogno","Una strada conduce a X3."]];
  input.volumes[0].shelf={work:"Mare",part:"Prima notte",order:1};
  input.volumes[0].name="Notte";
  return {m,ws,input,template};
}

test("titoli, testo, letture e tabelle sono ricercabili nelle due lingue anche dopo la riapertura",async()=>{
  const {m,ws,input,template}=await setup();
  assert.throws(()=>planVolumes(ws,template));
  assert.doesNotMatch(JSON.stringify(template),/Trama privata|private|star|scope/);
  const plan=planVolumes(ws,input);
  assert.equal(plan.ready,8);
  assert.equal(plan.total,8);
  assert.equal(plan.shelves,1);
  input.volumes[0].rows[0][1]="Dato alterato";
  await plan.apply({organize:true});
  assert.equal(ws.state.books[0].shelf.work,"Mare");
  assert.equal(m.writes.at(-1).length,3);
  assert.equal(ws.state.translation.entries.length,0);
  assert.equal(ws.state.translation.prefs.scope,"all");
  assert.ok(!JSON.stringify(ws.state).includes("Oscurità"));
  const restored=await openNotebook(memory(),"private");
  await restoreNotebook(restored,JSON.parse(JSON.stringify(ws.export())));
  for(const copy of [ws,await openNotebook(m),restored]){
    const [light]=copy.current;
    assert.equal(volumeText(copy,light,-1,prefs),"X3. Luce");
    assert.equal(volumeText(copy,light,0,prefs),"Oscurità.");
    assert.equal(volumeText(copy,light,0,preferences),undefined);
    assert.equal(volumeText(copy,light,1,preferences),"Una nave!");
    assert.equal(volumeText(copy,light,0,{...prefs,to:"fr"}),undefined);
    assert.equal(copy.original(light.digest),a);
    const idx=translatedSearch(copy,prefs);
    for(const term of ["X3","luce","darkness","oscurita","ciurma","Sailors","marinai","Trama"])assert.equal(search(copy,term,"","",idx)[0].id,light.id);
    assert.equal(search(copy,"ciurma","","",translatedSearch(copy,preferences)).length,0);
    assert.equal(volumeFor(copy,light.digest,prefs).name,"Notte");
    assert.equal(volumeFile(copy,prefs).volumes[0].rows[0][1],"Oscurità.");
    assert.doesNotMatch(JSON.stringify(volumeFile(copy,prefs)),/Trama privata|private|star|scope/);
  }
  await ws.edit(s=>{s.party=6;});
  assert.deepEqual(m.writes.at(-1),["notebook"]);
  await assert.rejects(plan.apply(),/cambiato/);
});

test("l’aggiornamento tratta i vuoti come assenze e non sostituisce le correzioni, incluse intestazioni e tabelle",async()=>{
  const {m,ws,input}=await setup();
  await planVolumes(ws,input).apply();
  const [r]=ws.current;
  const corrections=[[-1,"X3. Lanterna"],[0,"Tenebre."],[2,"| Mozzi | 4 |"]].map(([n,text])=>({...segment(r,n,prefs).ref,edited:true,text}));
  await saveTranslations(ws,prefs,corrections);
  const change=structuredClone(input);
  change.volumes[0].rows[0][1]="Buio.";
  change.volumes[0].rows[0][2]=null;
  const plan=planVolumes(ws,change);
  assert.equal(plan.changed,1);
  await assert.rejects(plan.apply(),/Conferma/);
  await plan.apply({replace:true});
  assert.equal(ws.languages.size,2);
  assert.equal(m.writes.at(-1).length,2);
  const next=await openNotebook(m);
  const idx=translatedSearch(next,prefs);
  assert.equal(search(next,"Lanterna","","",idx)[0].id,r.id);
  assert.equal(search(next,"Mozzi","","",idx)[0].id,r.id);
  assert.equal(search(next,"Tenebre","","",idx)[0].id,r.id);
  assert.equal(search(next,"Buio","","",idx).length,0);
  assert.equal(volumeText(next,next.current[0],1,prefs),"Una nave!");
  const other=(await setup()).ws;
  const incoming=planTranslations(other,exportTranslations(next));
  assert.equal(incoming.entries.length,3);
  await saveTranslations(other,incoming.prefs,incoming.entries);
  assert.equal(search(other,"Lanterna","","",translatedSearch(other,prefs)).length,1);
});

test("layout, impronta, valori di gioco e materiali privati hanno controlli distinti",async()=>{
  const {m,ws,input}=await setup();
  const initial=m.writes.length;
  for(const breakIt of [
    v=>v.layout="1".repeat(64),v=>v.rows.pop(),v=>v.rows[0][0]="X8. Luce",
    v=>v.rows[0][3]="| Ciurma | Numero |\n|---|---|\n| Marinai | 9 |",
    v=>v.rows[0][3]="Marinai 4",v=>v.rows[0][2]="",v=>v.shelf.order=-1,v=>v.name="\u202eno",
  ]){
    const changed=structuredClone(input);breakIt(changed.volumes[0]);
    assert.throws(()=>planVolumes(ws,changed));
  }
  assert.equal(keepsValues("B9 takes 2d8+4","B9 subisce 2d8+4"),true);
  assert.equal(keepsValues("B9 takes 2d8+4","B9 subisce 2d8-4"),false);
  assert.equal(keepsValues("B9 takes 2d8","B9 subisce 2+8"),false);
  assert.equal(keepsValues("| First | 1 | — |","| Prima | — | 1 |"),false);
  assert.equal(m.writes.length,initial);
  await planVolumes(ws,input).apply();
  const backup=ws.export();
  const key=Object.keys(backup.sources).find(k=>k.startsWith("language/"));
  backup.sources[key]=backup.sources[key].replace("Luce","Faro");
  await assert.rejects(restoreNotebook(await openNotebook(memory()),backup),/integrità/);
});

test("nessun riuso silenzioso per fonti sospese o edizioni diverse e nessuna scrittura parziale su conflitto",async()=>{
  const {m,ws,input}=await setup();
  const second=await openNotebook(m),plan=planVolumes(second,input);
  await planVolumes(ws,input).apply();
  await assert.rejects(plan.apply(),/cambiato/);
  assert.equal(second.languages.size,0);
  const book=ws.state.books[0];
  await ws.install(await source(a.replace("Darkness","Storm")),book.id,true);
  assert.equal(volumeText(ws,ws.current[0],1,prefs),undefined);
  assert.equal(planVolumes(ws,input).skipped,1);
  await ws.edit(s=>s.books[1].enabled=false);
  assert.throws(()=>planVolumes(ws,input),/edizioni attive/);
  assert.equal(translatedSearch(ws,prefs).size,0);
  const reopened=await openNotebook(m);
  assert.equal(reopened.languages.size,2);
  assert.equal(translatedSearch(reopened,prefs).size,0);
});
