import test from "node:test";
import assert from "node:assert/strict";
import { cleanup } from "../test-support/sharedHpHarness.js";
import { monkStats } from "../src/characterDerivedStatsCore.js";
import { resolveMovementProfile } from "../src/movementProfileCore.js";
import { increasePlan } from "../src/warlockChecks.js";
const { mergeInitiativeCardFields, sanitizeInitiativeCard } = await import("../src/initiativeCards.js");
test.after(cleanup);
const card = level => ({characterBuild:[{classId:"monaco",level}], abilityModifiers:{dex:3,wis:2,con:4},
  monkEquipment:"martial", armorClass:18,speed:13.5});

test("M2 · equipaggiamento, ordine delle classi e proposte senza sovrascrivere valori manuali",()=>{
  const profile = card(6);
  assert.equal(monkStats(profile).ac,15);
  for (const monkEquipment of [undefined,"shield","armor","?"]) {
    const stats = monkStats({...profile,monkEquipment},9);
    assert.deepEqual([stats.ac,stats.speed],[null,null]);
  }
  assert.equal(monkStats({...profile,abilityModifiers:{dex:3}}).ac,null);
  profile.characterBuild.push({classId:"barbaro",level:1});
  assert.equal(monkStats(profile).ac,15);
  profile.characterBuild.reverse();
  assert.equal(monkStats(profile).ac,null);
  const saved = mergeInitiativeCardFields(profile,{notes:"test"});
  assert.deepEqual([saved.armorClass,saved.speed,saved.monkEquipment],[18,13.5,"martial"]);
  assert.equal(sanitizeInitiativeCard({...saved,monkEquipment:"?"}).monkEquipment,"");
  assert.equal(Object.hasOwn(sanitizeInitiativeCard({}),"monkEquipment"),false);
});

test("M2 · totale da base distinta, bonus temporanei e rallentamento",()=>{
  for (let level=1;level<=20;level++) {
    const stats = monkStats(card(level),9);
    const bonus = level<2?0:level<6?3:level<10?4.5:level<14?6:level<18?7.5:9;
    assert.equal(stats.bonus,bonus);
    assert.equal(stats.surfaces,level>=9);
    assert.equal(monkStats(card(level),"").speed,null);
    if (!bonus) continue;
    assert.equal(stats.speed,9+bonus);
    assert.equal(resolveMovementProfile(stats.speed,[],[{name:"Passo Veloce"}]).speedMeters,12+bonus);
    assert.equal(resolveMovementProfile(stats.speed,[],[{name:"Lentezza"}]).speedMeters,Math.floor((9+bonus)/3)*1.5); // caselle intere
  }
});

test("M2 · soglie di classe e controllo del punteggio attuale",()=>{
  for (let level=1;level<=20;level++) {
    assert.deepEqual(monkStats(card(level)).increases,[4,8,12,16,19].filter(n=>n<=level));
  }
  const modifiers = card(4).abilityModifiers;
  assert.equal(increasePlan([{key:"dex"}],modifiers),null);
  assert.equal(increasePlan([{key:"dex",score:18}],modifiers),null);
  assert.deepEqual(increasePlan([{key:"dex",score:17},{key:"wis",score:14}],modifiers),{dex:4,wis:2});
});
