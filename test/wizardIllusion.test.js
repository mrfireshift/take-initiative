import test from "node:test";
import assert from "node:assert/strict";
import {getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {spellbookGroupsForProfile} from "../src/spellbookCatalog.js";
import {wizardFormulas,wizardSpellStatus} from "../src/wizardSpells.js";

const school="mago-scuola-di-illusione";
const feature=school+"-illusione-minore-migliorata";
const id="minor-illusion";
const pc=(level=2,subclassId=school)=>({characterBuild:[{classId:"mago",subclassId,level}],abilityModifiers:{int:3},
  spellbook:{spellIds:["light","fire-bolt","mage-hand"]}});
const rows=card=>spellbookGroupsForProfile(card).flatMap(g=>g.spells).filter(s=>s.id===id);
test("MG6f · un solo trucchetto aggiuntivo dal secondo livello, senza cambiare la scheda",()=>{
  for (const card of [pc(1),pc(2,"mago-scuola-di-abiurazione"),{...pc(),classFeaturesConfigured:true,enabledClassFeatureIds:["mago-incantesimi"]}])
    assert.deepEqual(rows(card),[]);
  const card=pc(),copy=structuredClone(card);
  const [spell]=rows(card);
  assert.equal(spell?.granted,"Illusione Minore Migliorata");
  assert.ok(spell.prepared);
  assert.deepEqual(wizardSpellStatus(card).warnings,[]);
  assert.ok(!wizardSpellStatus(card).choices.includes(id));
  assert.deepEqual(card,copy);
  card.spellbook.spellIds.push("message");
  assert.deepEqual(wizardSpellStatus(card).warnings,["Troppi trucchetti da Mago."]);
});
test("MG6f · se già noto il quarto trucchetto usa il libro, Formule preserva Illusione Minore",()=>{
  const card={...pc(3),classFeaturesConfigured:true,enabledClassFeatureIds:["mago-incantesimi",feature,"mago-formule-per-trucchetti"]};
  card.spellbook.spellIds.push(id);
  assert.equal(rows(card).length,1);
  assert.deepEqual(wizardSpellStatus(card).warnings,[]);
  assert.equal(wizardFormulas(card).from.includes(id),false);
  assert.ok(wizardFormulas(card).from.includes("mage-hand"));
  assert.match(getEnabledClassFeatures(card).find(f=>f.id===feature).description,/suono/i);
});
test("MG6f · il trucchetto dello Stregone o di un talento conserva la fonte e dà spazio a una scelta da Mago",()=>{
  const card=pc();
  card.characterBuild.push({classId:"stregone",level:1});
  card.spellbook.spellIds.push(id,"message");
  card.spellbook.classBySpell=Object.fromEntries(card.spellbook.spellIds.map(s=>[s,s===id?"stregone":"mago"]));
  assert.equal(rows(card)[0].bookClass,"stregone");
  const feat=pc();
  feat.spellbook.spellIds.push("message");
  feat.feats=[{id:"iniziato-alla-magia",choice:{classId:"mago",cantripIds:[id,"mending"],spellIds:["shield"]}}];
  assert.match(rows(feat)[0].granted,/Talento/);
  for(const p of [card,feat]){
    assert.equal(rows(p).length,1);
    assert.deepEqual(wizardSpellStatus(p).warnings,[]);
    p.spellbook.spellIds.push("ray-of-frost");
    if (p===card) p.spellbook.classBySpell["ray-of-frost"]="mago";
    assert.deepEqual(wizardSpellStatus(p).warnings,["Troppi trucchetti da Mago."]);
  }
});
