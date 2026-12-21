import test from "node:test";
import assert from "node:assert/strict";
import {getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {classFeaturePassiveMovementMechanics} from "../src/classFeatureCore.js";
import {initiativeCheck} from "../src/classInitiative.js";
import {resolveMovementProfile} from "../src/movementProfileCore.js";

const sub="ladro-esploratore",ambush=sub+"-maestro-di-imboscate";
const scout=level=>({characterBuild:[{classId:"ladro",level,subclassId:sub}],abilityModifiers:{dex:4},speed:9});
const movement=(card,extra=[])=>{
  const features=getEnabledClassFeatures(card);
  const passives=features.map(f=>({effectId:f.id,mechanics:{movement:classFeaturePassiveMovementMechanics(f,card,features)}}));
  return resolveMovementProfile(card.speed,[...passives,...extra]).modes;
};
test("L8a · Mobilità Superiore solo a piedi e sulle velocità di scalata e nuoto esistenti",()=>{
  assert.equal(movement(scout(8)).walk.speedMeters,9);
  const basic=movement(scout(9));
  assert.equal(basic.walk.speedMeters,12);
  assert.equal(basic.swim,undefined);
  assert.equal(basic.climb,undefined);
  const modes=movement(scout(9),[{effectId:"extra",mechanics:{movement:{modes:{
    fly:{grantMeters:12},climb:{grantMeters:6},swim:{grantMeters:9},burrow:{grantMeters:3}}}}}]);
  assert.deepEqual(["walk","fly","climb","swim","burrow"].map(mode=>modes[mode].speedMeters),[12,12,9,12,3]);
  assert.equal(movement(scout(9),[{condition:"Afferrato",active:true}]).walk.speedMeters,0);
});
test("L8a · vantaggio all’iniziativa da Maestro di Imboscate, distinto dall’Istinto Ferino",()=>{
  const read=card=>initiativeCheck(card,getEnabledClassFeatures(card));
  assert.equal(read(scout(12)),null);
  const check=read(scout(13));
  assert.equal(check.advantage,true);
  assert.equal(check.modifier,4);
  assert.deepEqual(check.advantageSources,["Maestro di Imboscate"]);
  const both=scout(13);
  both.characterBuild.push({classId:"barbaro",level:7});
  assert.deepEqual(read(both).advantageSources,["Istinto Ferino","Maestro di Imboscate"]);
  assert.equal(read({...scout(17),classFeaturesConfigured:true,enabledClassFeatureIds:[]}),null);
  assert.ok(getEnabledClassFeatures(scout(13)).some(f=>f.id===ambush));
});

test("L8c · uscita e annullamento conservano gli altri dati di attacco",async()=>{
  const {setScoutFirstHit,clearedInitiativeSnapshot}=await import("../src/initiativeUndoCore.js");
  const original={lastAttack:{targetId:"Orco"},scoutFirstHit:"a"};
  const meta={pcAttackState:original};
  setScoutFirstHit(meta);
  assert.deepEqual(meta.pcAttackState,{lastAttack:{targetId:"Orco"}});
  const snapshot=clearedInitiativeSnapshot({order:["Mira"]},["Mira"],new Map([["Mira",original.scoutFirstHit]]));
  setScoutFirstHit(meta,snapshot.scoutHits.get("Mira"));
  assert.deepEqual(meta.pcAttackState,original);
  const empty={};
  setScoutFirstHit(empty);
  assert.deepEqual(empty,{});
});
