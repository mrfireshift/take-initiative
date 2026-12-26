import test from "node:test";
import assert from "node:assert/strict";
import { openNotebook,prepareSource } from "../src/adventure/workspace.js";
import { preferences,saveTranslations } from "../src/adventure/translationRecords.js";
import { segment } from "../src/adventure/translationCore.js";
import { keepsValues,volumeFor,volumeText } from "../src/adventure/languageVolumes.js";
import { translatedSearch } from "../src/adventure/translationTransfer.js";
import { prepareVolumes,volumeCoverage,translateUnit } from "../src/adventure/volumeJob.js";

const prefs={...preferences,scope:"all",glossary:"Harbor = Porto"};

test("titolo con codice · la maiuscola italiana rispetta la grafia scelta dal GM",async()=>{
  const {ws}=await setup();
  const book=await ws.install(await prepareSource("Rooms.md","# J5. The house\nA torch.\n\n# T2. Market\nA flag."));
  const model={async translate(s){return s.replace("The house","la casa");}};
  await prepareVolumes(ws,{...prefs,glossary:"Market = eMercato"},book.id,model);
  const data=volumeFor(ws,book.head,prefs);
  assert.equal(data.rows[0][0],"J5. La casa");
  assert.equal(data.rows[1][0],"T2. eMercato");
});
const data=["# M3. Harbor\n> [!read] A ship sails.\n\nA box is five feet wide.\n\n| Sail | Tide |\n|---|---|\n| Blue | 2d6 + 4 |",
  "# Wharf\n> [!statblock] Defense 12.\n\n> [!secret] The ship departs.",
  "# Desert\nAn empty land."];
async function setup(){
  let rev=0;
  const rows=new Map();
  let fail=false;
  const storage={
    async readVersioned(){return structuredClone({entries:[...rows],rev});},
    async compareWrite(expected,changes){
      if(fail || expected!==rev)return {status:"conflict"};
      for(const {key,value} of changes)rows.set(key,structuredClone(value));
      return {status:"ok",rev:++rev};
    }};
  const ws=await openNotebook(storage);
  await ws.installAll(await Promise.all(data.map((body,i)=>prepareSource(i+".md",body))));
  const [book]=ws.state.books;
  await ws.edit(d=>{
    d.books[0].shelf={work:"Bay",order:1};d.books[1].shelf={work:"Bay",order:2};
    d.books[2].enabled=false;
    d.cards[ws.current[0].id]={note:"GM_PRIVATE",star:true};
  });
  const calls=[];
  const model={async translate(v){
    calls.push(v);
    return v.replace("A ship sails.","Una nave salpa.").replace("A box is","Una cassa misura").replace("wide.","di larghezza.")
      .replace("Wharf","Molo").replace("Defense","Difesa").replace("The ship departs.","La nave parte.")
      .replace("Sail","Vela").replace("Blue","Blu").replace("Tide","Marea");
  }};
  return {ws,book,model,calls,reopen:()=>openNotebook(storage),conflict:()=>{fail=true;}};
}

test("traduzione locale del volume · opera, solo testi attivi, celle, segreti e correzioni prioritarie",async()=>{
  const {ws,model,calls,book,reopen}=await setup();
  const [r]=ws.current;
  const own={...segment(r,0,prefs).ref,edited:true,text:"Correzione del GM"};
  await saveTranslations(ws,prefs,[own]);
  const scope="work:Bay";
  assert.deepEqual(volumeCoverage(ws,prefs,scope),{total:7,ready:0,books:2});
  const result=await prepareVolumes(ws,prefs,scope,model);
  assert.equal(result.ready,7);
  assert.equal(result.failed,0);
  assert.ok(calls.every(s=>!/GM_PRIVATE|Correzione|Desert|land|Harbor|M3|2d6|12|\||\n/.test(s)));
  for(const copy of [ws,await reopen()]){
    const [first,second,disabled]=copy.current;
    assert.equal(volumeText(copy,first,-1,prefs),"M3. Porto");
    assert.equal(volumeText(copy,first,1,prefs),"Una cassa misura cinque piedi di larghezza.");
    assert.match(volumeText(copy,first,2,prefs),/Blu \| 2d6 \+ 4/);
    assert.equal(volumeText(copy,second,0,prefs),"Difesa 12.");
    assert.equal(volumeText(copy,second,1,prefs),"La nave parte.");
    assert.equal(volumeFor(copy,disabled.digest,prefs),undefined);
    assert.equal(copy.state.cards[first.id].note,"GM_PRIVATE");
    assert.equal(copy.state.books[0].shelf.work,"Bay");
    assert.equal(translatedSearch(copy,prefs).get(first.id).find(e=>e.index===0).text,"Correzione del GM");
    assert.equal(copy.original(book.head),data[0]);
    assert.deepEqual(volumeCoverage(copy,prefs,book.id),{total:4,ready:4,books:1});
  }
  const n=calls.length;
  await prepareVolumes(ws,prefs,scope,model);
  assert.equal(calls.length,n,"nessun invio al traduttore per i dati già pronti");
});

test("sospensione e ripresa si basano sui blocchi salvati anche con un’annotazione concomitante",async()=>{
  const {ws,book,model,reopen}=await setup();
  const c=new AbortController();
  const first=await prepareVolumes(ws,prefs,book.id,model,{signal:c.signal,onProgress:p=>{
    if(p.ready===2)c.abort();
  }});
  assert.equal(first.paused,true);
  assert.equal(first.ready,2);
  const reopened=await reopen();
  assert.equal(volumeCoverage(reopened,prefs,book.id).ready,2);
  const inputs=[];
  const second=await prepareVolumes(reopened,prefs,book.id,{async translate(v){
    inputs.push(v);
    await reopened.edit(d=>{d.cards[reopened.current[0].id].note="Giornata seconda";});
    return model.translate(v);
  }});
  assert.equal(second.ready,4);
  assert.ok(inputs.every(s=>!s.includes("sails")));
  assert.equal((await reopen()).state.cards[reopened.current[0].id].note,"Giornata seconda");
});

test("un errore lascia soltanto il blocco difettoso in originale e si può riprovare",async()=>{
  const {ws,book,model}=await setup();
  const first=await prepareVolumes(ws,prefs,book.id,{translate:v=>v.includes("box")?"invalid 625":model.translate(v)});
  assert.equal(first.failed,1);
  assert.equal(first.ready,3);
  assert.equal(volumeText(ws,ws.current[0],1,prefs),undefined);
  assert.equal((await prepareVolumes(ws,prefs,book.id,model)).ready,4);
  await assert.rejects(translateUnit("M3. Port",prefs,[],{translate:v=>v.replace("⟦T0⟧","")}));
  await assert.rejects(translateUnit("Dawn | Dark",prefs,[],{translate:()=>"Alba | Buio"}));
  assert.equal(keepsValues("3d8 + 4","3d8 - 4"),false);
  assert.equal(keepsValues("8 | sailors","8 | "),false);
  assert.equal(keepsValues("Q. City","D. Città",true),false);
  assert.equal(keepsValues("K14. Camp","Campo K14.",true),false);
  assert.equal(keepsValues("2d6 +\u202f1","2d6 + 1"),true);
  assert.equal(keepsValues("2d6 +\u202f1","2d6 -1"),false);
  assert.equal(await translateUnit("Q. City",prefs,[],{translate:v=>v.replace("City","Città").replace("Q.","D.")}),"Q. Città");
});

test("non si scrive oltre un conflitto o sulla nuova edizione di un testo in preparazione",async()=>{
  const {ws,book,model,conflict}=await setup();
  conflict();
  await assert.rejects(prepareVolumes(ws,prefs,book.id,model),/altrove/);
  assert.equal(ws.languages.size,0);
  const env=await setup();
  let n=0;
  await assert.rejects(prepareVolumes(env.ws,prefs,env.book.id,{async translate(v){
    if(n++===0)await env.ws.install(await prepareSource("updated.md",data[0]+"\n\nNew section."),env.book.id);
    return model.translate(v);
  }}),/cambiat/);
  assert.equal(env.ws.languages.size,0);
});
