import test from "node:test";
import assert from "node:assert/strict";
import { spellMatches,spellSuggestions } from "../src/adventure/readerSpells.js";
import { openNotebook,prepareSource } from "../src/adventure/workspace.js";
import { parseAdventure } from "../src/adventure/import.js";
import { layoutHash,volumeFile,planVolumes,LANGUAGE_FILE } from "../src/adventure/languageVolumes.js";
import { preferences } from "../src/adventure/translationCore.js";

const raw=JSON.stringify({data:[{name:"G5. Ferry",entries:[
  "{@creature Cat|HB} casts {@spell light}. {@spell gust|HB|The breath}.",
  {type:"table",colLabels:["Next"],rows:[["{@spell fireball}"]]},
  "Light from the moon."
]}]});

test("lettore · conserva etichetta, provenienza e nomi originali solo per rimandi espliciti",()=>{
  const [chapter]=parseAdventure(raw,"json");
  assert.deepEqual(chapter.blocks[0].spells,[
    {name:"light",book:"",label:"light"},{name:"gust",book:"HB",label:"The breath"}
  ]);
  assert.equal(chapter.blocks[0].creatures.length,1);
  assert.equal(chapter.blocks[1].spells[0].name,"fireball");
  assert.equal(chapter.blocks[2].spells,undefined);
  assert.equal(chapter.blocks[0].text,"Cat casts light. The breath.");
  assert.equal(layoutHash([chapter]),layoutHash([{...chapter,blocks:chapter.blocks.map(({kind,text})=>({kind,text}))}]));
});

test("compendio · distingue traduzione, ricerca incompleta e incantesimi omonimi",()=>{
  const primary=spellMatches("Detect Magic");
  assert.equal(primary.exact.length,1);
  assert.deepEqual(spellMatches("  individuazione DEL magico ").exact.map(s=>s.id),primary.exact.map(s=>s.id));
  assert.equal(spellMatches("raggio").exact.length,0);
  assert.ok(spellMatches("raggio").more.length>1);
  assert.equal(spellMatches("Evoca Folletto").exact.length,2);
  assert.deepEqual(spellMatches(""),{exact:[],more:[]});
  assert.deepEqual(spellMatches("<img src='/prova'>"),{exact:[],more:[]});
  assert.deepEqual(spellMatches("x".repeat(1000)),{exact:[],more:[]});
});

test("traduzione · i nomi degli incantesimi permettono l’aggancio, mai una nuova destinazione",async()=>{
  const ws=await openNotebook({async readVersioned(){return {entries:[],rev:0};},
    async compareWrite(){return {status:"ok",rev:1};}});
  await ws.installAll([await prepareSource("Trip.json",raw)]);
  const model=volumeFile(ws,preferences,true);
  const book=model.volumes[0];
  assert.deepEqual(book.labels.map(([label])=>label),["Cat","light","The breath","fireball"]);
  model.type=LANGUAGE_FILE;
  book.labels=[["Cat","Gatto"],["light","Luce"]];
  assert.doesNotThrow(()=>planVolumes(ws,model));
  assert.equal(ws.current[0].blocks[0].spells[0].name,"light");
  book.labels.push(["invented","Luce"]);
  assert.throws(()=>planVolumes(ws,model));
});

test("compendio · la traduzione e un nome abbreviato danno solo alternative da verificare",()=>{
  const local=spellSuggestions("Raggio di Vetro","Dardo incantato");
  assert.equal(local.exact.length,0);
  assert.deepEqual(local.more.map(s=>s.id),spellMatches("Magic missile").exact.map(s=>s.id));
  const short=spellSuggestions("Selene’s Detect Magic");
  assert.equal(short.exact.length,0);
  assert.deepEqual(short.more.map(s=>s.id),spellMatches("Detect Magic").exact.map(s=>s.id));
  const original=spellSuggestions("Detect Magic","Dardo incantato");
  assert.deepEqual(original,spellMatches("Detect Magic"));
});
