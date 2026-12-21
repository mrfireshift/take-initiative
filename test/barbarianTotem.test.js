import test from "node:test";
import assert from "node:assert/strict";
import { spellbookGroupsForProfile, spellbookRitualCastable, spellbookTrackerQuickActions } from "../src/spellbookCatalog.js";
import { classChoiceStatus } from "../src/classChoiceCore.js";

const path="barbaro-cammino-del-combattente-totemico";
const seeker=path+"-cercatore-di-spiriti", walker=path+"-viandante-spirituale";
const barbarian=level=>({characterBuild:[{classId:"barbaro",level,subclassId:path}]});
const book=card=>spellbookGroupsForProfile(card).flatMap(group=>group.spells);
const animals="speak-with-animals", sense="phb2014-percezione-delle-bestie", nature="commune-with-nature";

test("BA6a · due rituali al 3° e il terzo al 10°, anche senza un libro salvato",()=>{
  assert.deepEqual(book(barbarian(2)),[]);
  for (const level of [3,9,10,20]) {
    const card=barbarian(level);
    const expected=level<10?[animals,sense]:[animals,sense,nature];
    assert.deepEqual(book(card).map(s=>s.id),expected);
    assert.ok(book(card).every(s=>s.prepared && s.ritualOnly && spellbookRitualCastable(card,s)));
    assert.ok(book(card)[1].concentration);
    const actions=spellbookTrackerQuickActions(card);
    assert.deepEqual(actions.map(a=>a.spellId),expected);
    assert.ok(actions.every(a=>a.cost==="free" && a.label.includes("rituale")));
  }
});

test("BA6a · privilegi disattivabili separatamente, nessun rituale per un altro cammino",()=>{
  const card={...barbarian(10),classFeaturesConfigured:true,enabledClassFeatureIds:[walker]};
  assert.deepEqual(book(card).map(s=>s.id),[nature]);
  card.enabledClassFeatureIds=[seeker];
  assert.deepEqual(book(card).map(s=>s.id),[animals,sense]);
  card.characterBuild[0].subclassId="barbaro-cammino-del-berserker";
  assert.deepEqual(book(card),[]);
});

test("BA6a · il Ranger conserva il lancio normale e guadagna il rituale senza doppioni",()=>{
  const card=barbarian(3);
  card.characterBuild.push({classId:"ranger",level:5});
  card.spellbook={spellIds:[animals]};
  assert.equal(book(card).filter(s=>s.id===animals).length,1);
  const spell=book(card)[0];
  assert.ok(!spell.ritualOnly && spell.prepared && spellbookRitualCastable(card,spell));
});

test("BA6a · tre scelte indipendenti, si può ripetere l’animale ma non sceglierne due nello stesso gruppo",()=>{
  const card=barbarian(14);
  const groups=["spirito-totemico","aspetto-della-bestia","sintonia-totemica"].map(id=>path+"-"+id);
  card.enabledClassFeatureIds=groups.map((id,i)=>id+(i===1?"-lupo":"-orso"));
  for (const id of groups) assert.deepEqual(classChoiceStatus(card).get(id),{count:1,limit:1,warnings:[]});
  card.enabledClassFeatureIds.push(groups[0]+"-aquila");
  assert.ok(classChoiceStatus(card).get(groups[0]).warnings.length);
  card.characterBuild[0].level=5;
  assert.equal(classChoiceStatus(card).size,1);
});

import { ID } from "../src/constants.js";
import { totemAttackNotes } from "../src/pcAttackCore.js";
const wolf=path+"-spirito-totemico-lupo", bear=path+"-sintonia-totemica-orso";
const token=(id,attitude,conditions=[],initiativeCard={})=>({id,metadata:{[ID+"/meta"]:{attitude,conditions:{instances:conditions},initiativeCard}}});
const area=id=>({effectId:id+":area",sourceId:"b",parentEffectId:"instance",active:true});

test("BA6b · solo un alleato in mischia contro il nemico nell’aura del Lupo",()=>{
  const b=token("b","pc"), ally=token("ally","ally"), enemy=token("enemy","enemy",[area(wolf)]);
  const notes=(actor,mode="melee")=>totemAttackNotes(actor,enemy,mode,[b,ally,enemy]);
  assert.match(notes(ally)[0],/Vantaggio.*Lupo/);
  assert.deepEqual(notes(b),[]);
  assert.deepEqual(notes(ally,"ranged"),[]);
  assert.deepEqual(notes(token("other","enemy")),[]);
  enemy.metadata[ID+"/meta"].conditions.instances[0].active=false;
  assert.deepEqual(notes(ally),[]);
});

test("BA6b · Orso esclude sé, altri portatori, immuni alla paura e creature che non vedono né sentono",()=>{
  const b=token("b","pc"), other=token("other","ally",[],{...barbarian(14),classFeaturesConfigured:true,enabledClassFeatureIds:[bear]});
  const notes=(target=token("ally","ally"),extra=[])=>totemAttackNotes(token("enemy","enemy",[area(bear),...extra]),target,"ranged",[b,other]);
  assert.match(notes()[0],/Svantaggio.*Orso/);
  assert.deepEqual(notes(b),[]);
  assert.deepEqual(notes(other),[]);
  const immune=token("immune","enemy",[area(bear)],{monster:{conditionImmunities:["Spaventato"]}});
  assert.deepEqual(totemAttackNotes(immune,token("ally","pc"),"melee",[b]),[]);
  assert.deepEqual(notes(undefined,[{condition:"Accecato"},{condition:"Assordato"}]),[]);
  assert.deepEqual(notes(undefined,[{effectId:"barbaro-ira",mechanics:{conditionImmunities:["Spaventato"]}}]),[]);
});

import { totemAspectNotes } from "../src/barbarianCore.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
const aspect=animal=>path+"-aspetto-della-bestia-"+animal;
test("BA6d · Aspetto a scelta dal 6°, trasporto dell’Orso con Forza esatta anche dispari",()=>{
  const notes=(animal,level=6,str=17)=>{
    const card={...barbarian(level),classFeaturesConfigured:true,enabledClassFeatureIds:[aspect(animal)],
      barbarianScores:{str},abilityModifiers:{str:3}};
    return totemAspectNotes(card,getEnabledClassFeatures(card)).join(" ");
  };
  assert.equal(notes("orso",5),"");
  assert.match(notes("orso"),/255 kg.*510 kg/);
  assert.match(notes("orso",6,16),/240 kg.*480 kg/);
  assert.doesNotMatch(notes("orso",6,18),/270 kg/);
  assert.match(notes("aquila"),/Percezione.*luce fioca/);
  assert.match(notes("lupo"),/tracce.*veloce.*furtiv.*normale/);
});
