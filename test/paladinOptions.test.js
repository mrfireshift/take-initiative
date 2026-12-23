import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {resolveClassFeatureResourceMaximum} from "../src/classFeatureCore.js";
import {paladinSpellStatus} from "../src/paladinSpells.js";
import {extraPaladinSpells,clericCantrips,BLESSED,EXTRA_PALADIN,HARNESS,HARNESS_POOL,harnessPool,
  PALADIN_CHANNEL,PALADIN_VERSATILITY,recoverableSlots} from "../src/paladinOptions.js";
import {subclassGrantedSpells} from "../src/subclassSpellsCatalog.js";
import {getSpellDefinition} from "../src/spells-srd.js";
import {characterSenses} from "../src/tokenSensesCore.js";
import {reactionTriggerEntry} from "../src/reactionTriggerCatalog.js";
const {activateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {sanitizeInitiativeCard}=await import("../src/initiativeCards.js");
const {pcAttackSaveDC}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const style="paladino-stile-di-combattimento";
const blind=style+"-blind-fighting",intercept=style+"-interception";
const card=(level,ids,extra={})=>sanitizeInitiativeCard({characterBuild:[{classId:"paladino",level}],
  ...(ids?{classFeaturesConfigured:true,enabledClassFeatureIds:ids}:{}),abilityModifiers:{cha:3,wis:1},...extra});
const ids=profile=>getEnabledClassFeatures(profile).map(f=>f.id);

test("P8 · adesione esplicita, soglie, stili alternativi e versatilità",()=>{
  for (const [id,level] of [[EXTRA_PALADIN,2],[BLESSED,2],[blind,2],[intercept,2],[HARNESS,3],[PALADIN_VERSATILITY,4]]) {
    assert.ok(!ids(card(20)).includes(id));
    assert.ok(!ids(card(level-1,[id])).includes(id));
    assert.ok(ids(card(level,[id])).includes(id),id);
  }
  assert.equal(characterSenses(card(2,[blind])).blindsight,3);
  assert.ok(reactionTriggerEntry("interception").featureIds.includes(intercept));
  assert.equal(ids(card(2,[blind,BLESSED])).filter(id=>id.startsWith(style+"-")).length,1);
});

test("P8 · le cinque aggiunte sono preparabili al livello da Paladino e non sono gratuite",()=>{
  for (const [level,count] of [[2,0],[5,3],[9,4],[17,5]]) {
    const p=card(level,["paladino-incantesimi",EXTRA_PALADIN]);
    assert.equal(paladinSpellStatus(p).choices.filter(id=>extraPaladinSpells.includes(id)).length,count);
    assert.ok(!subclassGrantedSpells(p).length);
  }
  const p=card(5,["paladino-incantesimi",EXTRA_PALADIN],{spellbook:{spellIds:["warding-bond"]}});
  assert.equal(paladinSpellStatus(p).count,1);
  assert.deepEqual(paladinSpellStatus(p).outside,[]);
  assert.deepEqual(paladinSpellStatus({...p,enabledClassFeatureIds:["paladino-incantesimi"]}).outside,["warding-bond"]);
});

test("P8 · Guerriero Benedetto concede solo due trucchetti da Chierico con Carisma, anche in multiclasse",()=>{
  assert.equal(new Set(clericCantrips).size,9);
  for (const id of clericCantrips) assert.equal(getSpellDefinition(id)?.level,0,id);
  const c=card(2,[BLESSED,"paladino-incantesimi"],{
    characterBuild:[{classId:"paladino",level:2},{classId:"mago",level:5}],
    blessedCantrips:["fire-bolt","sacred-flame","sacred-flame","light","guidance"],spellSaveDC:18});
  assert.deepEqual(c.blessedCantrips,["sacred-flame","light"]);
  assert.deepEqual(subclassGrantedSpells(c).map(s=>s.spellId),c.blessedCantrips);
  assert.equal(pcAttackSaveDC({cantrip:{spellId:"sacred-flame"}},c),14);
  assert.equal(pcAttackSaveDC({cantrip:{spellId:"fire-bolt"}},c),18);
  const changed={...c,enabledClassFeatureIds:[blind]};
  assert.equal(subclassGrantedSpells(changed).length,0);
  assert.equal(pcAttackSaveDC({cantrip:{spellId:"sacred-flame"}},changed),18);
});

const turn={order:["p","a"],current:0,round:1};
const harness=(slotLevel,slotPact=false)=>activateClassFeature({sourceId:"p",featureId:HARNESS,slotLevel,slotPact});
async function setup(other=[],resources={}) {
  const profile=card(3,["paladino-incantesimi",HARNESS],{characterBuild:[{classId:"paladino",level:3},...other]});
  await reset([token("p",{attitude:"pc",inInitiative:true,initiativeCard:profile,classFeatureState:{version:1,resources}}),token("a")]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
}
const current=id=>meta("p").classFeatureState.resources[id]?.current;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("P8 · il limite giornaliero dipende dalla classe, il livello dello slot dalla competenza totale",()=>{
  for(let level=3;level<=20;level++)
    assert.equal(resolveClassFeatureResourceMaximum(harnessPool,[{classId:"paladino",level}]).maximum,level>=15?3:level>=7?2:1);
  const pending={"spell-slot-2":{current:0},"spell-slot-3":{current:0}};
  const slots=other=>recoverableSlots([{classId:"paladino",level:3},{classId:"mago",level:other}],pending);
  assert.deepEqual(slots(2).map(s=>s.level),[2]);
  assert.deepEqual(slots(10).map(s=>s.level),[2,3]);
});

test("P8 · azione bonus, usi distinti e slot ordinario nello stesso Annulla, riposi e multiclasse",async()=>{
  await setup([{classId:"chierico",level:6}],{"spell-slot-2":{current:1,maximum:3},"spell-slot-3":{current:1,maximum:3}});
  await assert.rejects(harness(3),/slot/);
  await assert.rejects(harness(1),/slot/);
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await assert.rejects(harness(2),/turno/);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  await harness(2);
  assert.equal(current("spell-slot-2"),2);
  assert.equal(current(HARNESS_POOL),0);
  assert.equal(current(PALADIN_CHANNEL),1);
  assert.equal(current("chierico-incanalare-divinita-usi"),1);
  assert.equal(meta("p").pcAttackState.monkTurn.bonus,"harness");
  await undo();
  assert.equal(current("spell-slot-2"),1);
  assert.ok(!meta("p").pcAttackState);
  await harness(2);
  await shortRestClassFeatureResources("p");
  assert.equal(current(HARNESS_POOL),0);
  assert.equal(current(PALADIN_CHANNEL),2);
  await resetClassFeatureResources("p",{longRest:true});
  assert.equal(current(HARNESS_POOL),1);
});

test("P8 · uno slot del Patto speso si recupera senza toccare gli altri slot",async()=>{
  await setup([{classId:"warlock",level:3}],{"spell-slot-pact":{current:0,maximum:2}});
  await harness(2,true);
  assert.equal(current("spell-slot-pact"),1);
  assert.equal(current(PALADIN_CHANNEL),0);
  assert.equal(current("spell-slot-1"),undefined);
});
