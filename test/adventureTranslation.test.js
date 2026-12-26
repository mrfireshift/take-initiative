import test from "node:test";
import assert from "node:assert/strict";
import { openNotebook,prepareSource,restoreNotebook,search,childrenOf } from "../src/adventure/workspace.js";
import { translatedSearch,exportTranslations,planTranslations } from "../src/adventure/translationTransfer.js";
import { agendaMatches } from "../src/adventure/markers.js";
import {
  protect, glossary, translate, segment, savedFor, saveTranslations, preferences,
  translationKey, languageSupport, createTranslator, canTranslate, agendaSegments,
} from "../src/adventure/translationCore.js";
import {updateReading,excerpt} from "../src/adventure/reading.js";

const settings={...preferences,glossary:"Silver Bay = Baia d’Argento\nMira"};
const t=(raw,extra={})=>protect(raw,glossary(settings.glossary),extra);
const translateFake=async text=>text.replace("walks to","va a").replace("Roll","Tira").replace("by","accanto a");
function memory() {
  let rev=0;
  const rows=new Map();
  return {async readVersioned(){return structuredClone({rev,entries:[...rows]});},
    async compareWrite(expected,changes) {
      if(expected!==rev)return {status:"conflict",rev};
      for(const {key,value} of changes)rows.set(key,structuredClone(value));
      return {status:"ok",rev:++rev};
    }};
}
const markdown="# Docks\n\n## A2. Barge\n\n> [!read] Mira walks to Silver Bay by K12a.\n\nThe bell rings at 9.\n";
async function fixture() {
  const store=memory(),ws=await openNotebook(store,"mine");
  const book=await ws.install(await prepareSource("book.md",markdown));
  const section=ws.current.find(r=>r.code==="A2");
  const item=segment(section,0,settings,[]);
  return {store,ws,book,section,item};
}
const row=(item,text,edited=false)=>({...item.ref,text,edited});

test("le tappe di solo indice aprono i sottoindici, senza ripescare sezioni omonime o tradurre un capitolo intero",async()=>{
  const text=[
    "# Town","## Crossing","### Ferry","> [!read] First trip.",
    "### Market","> [!read] Bell.","#### Tent","> [!read] Unlisted.",
    "# Town","## Crossing","### Ferry","> [!read] Different trip.",
  ].join("\n\n");
  const ws=await openNotebook(memory());
  await ws.install(await prepareSource("town.md",text));
  const [town,crossing,ferry,market]=ws.current;
  assert.deepEqual(childrenOf(ws,town).map(r=>r.id),[crossing.id]);
  assert.deepEqual(childrenOf(ws,crossing).map(r=>r.id),[ferry.id,market.id]);
  await ws.edit(d=>{for(const r of [town,ferry,market])d.cards[r.id]={star:true};});
  assert.deepEqual(agendaSegments(ws,settings).map(m=>m.text),["First trip.","Bell."]);
  await ws.edit(d=>{updateReading(d.cards[ferry.id],ferry,0,null);});
  assert.deepEqual(agendaSegments(ws,settings).map(m=>m.text),["Bell."]);
});

test("un passaggio illeggibile non blocca le altre tappe e un aggettivo composto non resta incollato ai piedi",async()=>{
  const m=protect("A ten-foot-high wall",[],{},preferences);
  assert.equal(m.input,"A ⟦T0⟧ high wall");
  assert.equal(m.restore("Un muro alto ⟦T0⟧"),"Un muro alto 10 piedi");
  const ws=await openNotebook(memory());
  await ws.install(await prepareSource("two.md","# Trail\n\n> [!read] Bad ⟦T3⟧.\n\n> [!read] Continue."));
  await ws.edit(d=>{d.cards[ws.current[0].id]={star:true};});
  let count=0;
  assert.equal(agendaSegments(ws,settings,()=>count++)[0].text,"Continue.");
  assert.equal(count,1);
});

test("i segnaposto conservano nomi, codici, dadi, cifre e termini indicati senza inviare i valori al traduttore",async()=>{
  const text="Mira walks to Silver Bay by K12a. Roll 2d8 + 4, DC 16, 3.5 m, +5, K1, W20, 10–15, d6.";
  const masked=t(text);
  assert.doesNotMatch(masked.input,/Mira|Bay|K12a|2d8|3\.5|W20|d6\b/);
  const out=await translate(masked,{translate:translateFake});
  assert.equal(out,"Mira va a Baia d’Argento accanto a K12a. Tira 2d8 + 4, DC 16, 3.5 m, +5, K1, W20, 10–15, d6.");
});

test("la ricerca italiana considera solo i testi salvati attivi e non alimenta collegamenti o creature",async()=>{
  const {ws,section,item}=await fixture();
  await ws.edit(d=>{d.cards[section.id]={star:true};});
  const auto=row(item,"La vedetta chiama dalla banchina.");
  await saveTranslations(ws,settings,[auto]);
  const index=translatedSearch(ws,settings);
  assert.equal(search(ws,"banchina").length,0);
  assert.equal(search(ws,"banchina","","",index)[0].id,section.id);
  assert.equal(agendaMatches(ws,"banchina",index)[0].id,section.id);
  assert.match(excerpt(ws,section,"vedetta",index),/IT · La vedetta/);
  assert.equal(translatedSearch(ws,{...settings,to:"de"}).size,0);
  assert.equal(translatedSearch(ws,{...settings,glossary:"Mira"}).size,0);
  assert.equal(section.body.includes("banchina"),false);
  await ws.edit(d=>{d.books[0].enabled=false;});
  assert.equal(translatedSearch(ws,settings).size,0);
  assert.throws(()=>exportTranslations(ws));
});

test("il file è per una sola coppia e si applica anche dopo import separato senza trasferire ID, fonti o note",async()=>{
  const a=await fixture(),b=await fixture();
  await a.ws.edit(d=>{d.cards[a.section.id]={note:"segreto privato"};});
  await saveTranslations(a.ws,settings,[row(a.item,"La chiatta approda.",true),
    row(segment(a.section,0,{...settings,to:"de"}),"Von der Bucht")]);
  const file=exportTranslations(a.ws);
  const bytes=JSON.stringify(file);
  assert.equal(file.entries.length,1);
  for(const secret of [a.section.id,a.book.id,"segreto privato","walks to","Von der Bucht"])assert.ok(!bytes.includes(secret));
  assert.notEqual(a.section.id,b.section.id);
  const plan=planTranslations(b.ws,file);
  assert.equal(plan.entries.length,1);
  assert.equal(plan.entries[0].id,b.section.id);
  await saveTranslations(b.ws,plan.prefs,plan.entries);
  assert.equal(savedFor(b.ws.state.translation,b.item).text,"La chiatta approda.");
  assert.equal(savedFor(b.ws.state.translation,b.item).loaded,true);
  assert.equal(planTranslations(b.ws,file).existing,1);
  assert.equal(Object.keys(b.ws.state.cards).length,0);
});

test("il recupero distingue aggiornamenti facoltativi da correzioni locali, rifiuta input incerti o non validi",async()=>{
  const a=await fixture(),b=await fixture();
  await saveTranslations(a.ws,settings,[row(a.item,"Rivista.",true)]);
  await saveTranslations(b.ws,settings,[row(b.item,"Automatica.")]);
  const file=exportTranslations(a.ws);
  const plan=planTranslations(b.ws,file);
  assert.equal(plan.upgrades.length,1);
  assert.equal(plan.entries.length,0);
  await saveTranslations(b.ws,settings,[row(b.item,"Versione personale",true)]);
  assert.equal(planTranslations(b.ws,file).upgrades.length,0);
  assert.equal(planTranslations(b.ws,file).existing,1);
  assert.equal(savedFor(b.ws.state.translation,b.item).text,"Versione personale");
  const change=part=>({...file,entries:[{...file.entries[0],...part}]});
  for(const patch of [{index:80},{digest:"2".repeat(64)},{input:"3".repeat(64)},{own:true},{id:"9000"}]){
    assert.equal(planTranslations(b.ws,change(patch)).skipped,1);
  }
  for(const patch of [{text:"⟦T4⟧"},{target:"xx"},{index:-1},{id:"__proto__"},{text:""},{edited:1}]){
    assert.throws(()=>planTranslations(b.ws,change(patch)));
  }
  assert.throws(()=>planTranslations(b.ws,{...file,schema:2}));
  assert.throws(()=>planTranslations(b.ws,{...file,entries:file.entries.concat(file.entries)}));
});

test("gli adattamenti conservati dipendono dal testo attuale, la modifica ferma sia ricerca sia trasferimento",async()=>{
  const a=await fixture(),b=await fixture(),personal={...settings,personal:true};
  for(const {ws,section} of [a,b])await ws.edit(d=>updateReading(d.cards[section.id]={},section,0,"Mira returns."));
  const own=segment(a.section,0,personal,[],"Mira returns.");
  await saveTranslations(a.ws,personal,[row(own,"Ritorno di Mira",true)]);
  const file=exportTranslations(a.ws);
  assert.equal(planTranslations(b.ws,file).entries.length,1);
  assert.equal(translatedSearch(a.ws,personal).size,1);
  assert.equal(translatedSearch(a.ws,settings).size,0);
  for(const {ws,section} of [a,b])await ws.edit(d=>updateReading(d.cards[section.id],section,0,"Mira leaves."));
  assert.equal(planTranslations(b.ws,file).skipped,1);
  assert.equal(translatedSearch(a.ws,personal).size,0);
});

test("le misure inglesi restano nelle stesse unità in italiano, anche in lettere o nei composti",async()=>{
  const text="Ten-foot ceiling, five feet, 8 ft. one foot, 13 inches, twenty-one miles, sixty yards, 1 pound, 3.5 feet. My feet.";
  const masked=protect(text,[],{},preferences);
  assert.equal(await translate(masked,{translate:async raw=>raw}),
    "10 piedi ceiling, 5 piedi, 8 piedi. 1 piede, 13 pollici, 21 miglia, 60 iarde, 1 libbra, 3.5 piedi. My feet.");
  assert.ok(!masked.input.includes("Ten") && !masked.input.includes("sixty"));
  assert.equal(protect("five feet",[],{},{...preferences,to:"fr"}).input,"five feet");
});

test("in un testo molto ripetitivo i limiti interrompono tutto prima di una sostituzione parziale",()=>{
  assert.throws(()=>protect("x ".repeat(502),[{label:"x"}]));
  assert.throws(()=>protect("1 ".repeat(4001)));
  assert.notEqual(protect("x y",[{label:"x",value:"z"}]).terms,protect("x y",[{label:"y",value:"z"}]).terms);
});

test("il glossario usa termini letterali, preferisce il più lungo e distingue parole e prefissi",()=>{
  const terms=glossary("Bay = Golfo\nSilver Bay = Porto\n[a]+ = Punto\nMira");
  const p=protect("Mira, Mirabel, Silver Bay, Bay, [a]+.",terms);
  assert.ok(p.input.includes("Mirabel"));
  assert.equal(p.restore(p.input),"Mira, Mirabel, Porto, Golfo, Punto.");
  assert.throws(()=>glossary("Mira = a\nmira = b"));
  assert.throws(()=>glossary("W12 = W13"));
  assert.throws(()=>glossary("Bay = 15"));
  assert.throws(()=>glossary("Bay ="));
  assert.throws(()=>glossary("m".repeat(155)));
});

test("la frase rimane inutilizzabile se il modello perde, duplica o inventa un identificatore",async()=>{
  const p=t("Mira meets the mage in W8.");
  for(const unsafe of ["Perduto",p.input+" "+p.input,p.input+" ⟦T92⟧",p.input+" 12","",null]){
    assert.throws(()=>p.restore(unsafe));
  }
  assert.throws(()=>t("A ⟦T1⟧ marker"),/identificator|segnaposto/i);
  const c=new AbortController();
  const model={translate:async input=>{c.abort();return input;}};
  await assert.rejects(translate(p,model,c.signal),{name:"AbortError"});
});

test("i brani lunghi procedono a pezzi senza spezzare un codice, con limiti sulle dimensioni",async()=>{
  const raw=("Mira walks to Silver Bay by A14. ").repeat(108).trim();
  const seen=[];
  const result=await translate(t(raw),{translate:async text=>{seen.push(text);return translateFake(text);}});
  assert.ok(seen.length>=3&&seen.every(x=>x.length<=1200));
  assert.equal(result.split("A14").length,109);
  assert.equal(result.split("Baia d’Argento").length,109);
  assert.throws(()=>t("word ".repeat(6001)));
});

test("l’API del browser viene avviata direttamente dal gesto, senza alcun invio su HTTP",async()=>{
  const progress=[],c=new AbortController();
  let called=0;
  const api={
    availability:async o=>o.targetLanguage==="it"?"downloadable":"unavailable",
    create(options){
      called++; assert.equal(options.sourceLanguage,"en"); assert.equal(options.targetLanguage,"it");
      assert.equal(options.signal,c.signal);
      options.monitor({addEventListener:(name,fn)=>{assert.equal(name,"downloadprogress");fn({loaded:.4});}});
      return Promise.resolve({translate:translateFake});
    },
  };
  assert.equal(await languageSupport(null,settings),"unavailable");
  assert.equal(await languageSupport(api,settings),"downloadable");
  assert.equal(await languageSupport({availability(){throw Error("policy")}},settings),"unavailable");
  const promise=createTranslator(api,settings,c.signal,n=>progress.push(n));
  assert.equal(called,1);
  assert.equal(typeof (await promise).translate,"function");
  assert.deepEqual(progress,[40]);
});

test("la traduzione rimane privata, separata per coppia linguistica, salvabile e recuperabile senza motore",async()=>{
  const {store,ws,item,section}=await fixture();
  const bytes=ws.original(section.digest);
  await saveTranslations(ws,settings,[row(item,"Mira va al porto accanto a K12a.")]);
  assert.equal(ws.original(section.digest),bytes);
  const reloaded=await openNotebook(store,"mine");
  assert.equal(savedFor(reloaded.state.translation,item)?.text,"Mira va al porto accanto a K12a.");
  const french=segment(section,0,{...settings,to:"fr"},[]);
  assert.notEqual(translationKey(french.ref),translationKey(item.ref));
  assert.equal(savedFor(reloaded.state.translation,french),undefined);
  const copy=ws.export(),other=await openNotebook(memory(),"different");
  await restoreNotebook(other,copy);
  assert.equal(savedFor(other.state.translation,item).text,"Mira va al porto accanto a K12a.");
  assert.equal(other.original(section.digest),bytes);
  assert.equal(Object.keys(ws.state.cards).length,0);
});

test("priorità alla revisione del GM anche dopo un cambio del glossario e un ricalcolo",async()=>{
  const {ws,item,section}=await fixture();
  const v=row(item,"Mira va verso il molo di K12a.",true);
  await saveTranslations(ws,settings,[v]);
  const change={...settings,glossary:"Silver Bay = Golfo"};
  const next=segment(section,0,change,[]);
  assert.notEqual(item.ref.terms,next.ref.terms);
  await saveTranslations(ws,change,[row(next,"Sostituzione automatica K12a")]);
  assert.equal(savedFor(ws.state.translation,next).text,v.text);
  assert.equal(ws.state.translation.entries.length,1);
  const custom=segment(section,0,settings,[],"Mira greets the guard.");
  assert.equal(savedFor(ws.state.translation,custom),undefined);
  await saveTranslations(ws,settings,[row(custom,"Mira saluta la guardia.",true)]);
  assert.equal(savedFor(ws.state.translation,custom)?.edited,true);
  assert.equal(savedFor(ws.state.translation,item).text,v.text);
});

test("sorgente, testo da leggere del GM, nomi seguiti e rinvii alle creature restano distinti",async()=>{
  const {ws,section,item}=await fixture();
  const own=segment(section,0,settings,[],"Another version in A12.");
  assert.notEqual(own.ref.input,item.ref.input);
  const b={...section,blocks:[{kind:"read",text:"Turn north after Meeting Pia at the Tide Keeper near A3.",
    creatures:[{label:"Tide Keeper"}]}]};
  const r=segment(b,0,settings,[{kind:"person",name:"Guest",aliases:["Pia"]}]);
  assert.doesNotMatch(r.mask.input,/Pia|Tide Keeper|A3/);
  assert.ok(canTranslate(b.blocks[0],"read"));
  assert.ok(canTranslate(section.blocks[1],"all"));
  assert.ok(!canTranslate(section.blocks[1],"read"));
  for (const kind of ["table","figure","stats","note","fact","personal"])assert.ok(!canTranslate({text:"Line",kind},"all"));
  assert.ok(!canTranslate({kind:"combat",text:"a\n|x|y|"},"all"));
  assert.ok(!ws.state.translation);
});

test("il cambio di edizione richiede passaggio identico e consenso, conservando la correzione precedente",async()=>{
  for(const [carry,changed,reused] of [[true,false,true],[false,false,false],[true,true,false]]){
    const {ws,item,book}=await fixture();
    const text="Mira è al molo di K12a.";
    await saveTranslations(ws,settings,[row(item,text,true)]);
    await ws.install(await prepareSource("v2.md",(changed?markdown.replace("walks","returns"):markdown)+"\n## B1. Fort\nThe hill."),book.id,carry);
    const fresh=segment(ws.current.find(r=>r.code==="A2"),0,settings,[]);
    assert.equal(!!savedFor(ws.state.translation,fresh),reused);
    assert.equal(ws.state.translation.entries[0].text,text);
    assert.equal(ws.state.translation.entries[0].digest,item.ref.digest);
  }
});

test("il trasferimento rifiuta lingua, corpo, motore o associazione non validi senza toccare il taccuino",async()=>{
  const {ws,item}=await fixture();
  await saveTranslations(ws,settings,[row(item,"Mira è al molo di K12a.",true)]);
  const blank=await openNotebook(memory());
  for(const patch of [{index:555},{text:""},{input:"changed"},{source:"javascript"},{engine:"remote"},
    {id:"unknown"},{own:"true"},{target:"en"},{text:"x".repeat(30001)},{edited:1}]){
    const copy=ws.export();Object.assign(copy.state.translation.entries[0],patch);
    await assert.rejects(restoreNotebook(blank,copy));
    assert.equal(blank.state.books.length,0);
  }
  const copy=ws.export();
  copy.state.translation.entries.push({...copy.state.translation.entries[0]});
  await assert.rejects(restoreNotebook(blank,copy));
  assert.equal(blank.state.books.length,0);
});

test("la scaletta rispetta letture personali, riquadri esclusi, innesti e fonti sospese",async()=>{
  const {ws,section}=await fixture();
  const extra=await ws.install(await prepareSource("guide.md","# Another\n\n> [!read] A new visitor appears."));
  const source=ws.current.find(r=>r.book.id===extra.id);
  await ws.edit(d=>{
    const c=d.cards[section.id]={star:true,inserts:[{base:section.digest,story:section.id,edition:section.digest,
      after:0,id:source.id,digest:source.digest,index:0,cue:"Keep this instruction private."}]};
    updateReading(c,section,0,"Mira leaves the boat.");
    updateReading(c,section,1,"The alarm rings.");
  });
  assert.deepEqual(agendaSegments(ws,settings).map(m=>m.text),["A new visitor appears."]);
  const mine={...settings,personal:true};
  assert.deepEqual(agendaSegments(ws,mine).map(m=>m.text),["Mira leaves the boat.","A new visitor appears.","The alarm rings."]);
  await ws.edit(d=>{updateReading(d.cards[section.id],section,0,null);d.books[1].enabled=false;});
  assert.deepEqual(agendaSegments(ws,mine).map(m=>m.text),["The alarm rings."]);
});
