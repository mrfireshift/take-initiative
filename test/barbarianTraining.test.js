import test from "node:test";
import assert from "node:assert/strict";
import {cleanup} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import * as stats from "../src/characterDerivedStatsCore.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
const {resolveItemMovementProfile}=await import("../src/movementProfileItemCore.js");
test.after(cleanup);
const barb={classId:"barbaro",level:5}, monk={classId:"monaco",level:2};
const base={characterBuild:[barb],abilityModifiers:{dex:2,con:3,wis:1},speed:9,armorClass:18};
const speed=card=>resolveItemMovementProfile({id:"b",metadata:{[ID+"/meta"]:{initiativeCard:card}}}).speedMeters;

test("BA1 · CA con scudo, classi in ordine, modificatori assenti e armature",()=>{
  const ac=(barbarianEquipment,other={})=>stats.barbarianAC({...base,barbarianEquipment,...other});
  assert.equal(ac("bare"),15);
  assert.equal(ac("shield"),17);
  for(const name of ["","armor","heavy","sconosciuto"]) assert.equal(ac(name),null);
  assert.equal(ac("bare",{abilityModifiers:{dex:2}}),null);
  assert.equal(ac("bare",{abilityModifiers:{dex:-2,con:0}}),8);
  assert.equal(ac("bare",{characterBuild:[monk,barb]}),null);
  assert.equal(ac("bare",{characterBuild:[barb,monk]}),15);
  assert.equal(ac("bare",{characterBuild:[monk]}),null);
  assert.equal(ac("bare",{classFeaturesConfigured:true,enabledClassFeatureIds:[]}),null);
});

test("BA1 · movimento in mappa e salvataggio senza alterare velocità e CA registrate",()=>{
  const b=sanitizeInitiativeCard({...base,barbarianEquipment:"heavy"});
  assert.equal(b.barbarianEquipment,"heavy");
  assert.equal(speed(b),9);
  assert.equal(mergeInitiativeCardFields(b,{armorClass:17}).barbarianEquipment,"heavy");
  for(const barbarianEquipment of ["bare","shield","armor",""]) {
    const next=mergeInitiativeCardFields(b,{barbarianEquipment});
    assert.equal(next.barbarianEquipment,barbarianEquipment);
    assert.equal(speed(next),12);
    assert.equal(next.speed,9);
    assert.equal(next.armorClass,18);
  }
  assert.equal(speed(base),12);
  assert.equal(speed({...base,characterBuild:[{...barb,level:4},monk]}),9);
  assert.equal(speed({...base,classFeaturesConfigured:true,enabledClassFeatureIds:[]}),9);
  assert.equal(sanitizeInitiativeCard({...base,barbarianEquipment:"x"}).barbarianEquipment,"");
  assert.equal(Object.hasOwn(sanitizeInitiativeCard(base),"barbarianEquipment"),false);
});
