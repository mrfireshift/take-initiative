import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { weaponCritical, physicalChecks, survivorUpdates } from "../src/fighterCore.js";
const { naturalOutcome, pcAttackTargetFacts }=await import("../src/pcAttackTargetFactsCore.js");
const { runEffectsMutation, requireAppliedEffectsMutation }=await import("../src/effectsMutations.js");
test.after(cleanup);
const champion=(level=18)=>({characterBuild:[{classId:"guerriero",level,subclassId:"guerriero-campione"}],
  abilityModifiers:{dex:2,con:3,str:4}});
const sword={range:"melee",kind:"attack",components:[{id:"c1",type:"slashing"}]};
const target=token("t",{initiativeCard:{armorClass:22}});
const fighter=(level,more={})=>token("f",{initiativeCard:champion(level),hp:15,hpMax:40,tempHp:8,attitude:"pc",...more});
const start=(n=1)=>({phase:"start",turnKey:n+":0:f",actorId:"f"});
const key="com.thebigpicture.initiative/meta";

test("G3 · critico 19 e 18 sull’arma, sulla magia solo contro il proprio maledetto",()=>{
  for (const [level,minimum] of [[2,20],[3,19],[14,19],[15,18]]) {
    assert.equal(weaponCritical(fighter(level),sword,target),minimum);
    assert.equal(weaponCritical(fighter(level),{...sword,spell:{}},target),20);
  }
  const curse={condition:"Maledizione della Lama del Sortilegio",sourceId:"f",active:true};
  const mark=token("m",{conditions:{version:2,instances:[curse]}});
  assert.equal(weaponCritical(fighter(18),sword,mark),18);
  assert.equal(weaponCritical(fighter(18),{...sword,cantrip:{}},mark),19);
  assert.equal(weaponCritical(token("x"),sword,mark),20);
});
test("G3 · il dado naturale prevale sulla CA, l’esito ordinario richiede i dati",()=>{
  const args={targetItem:target,attackBonus:3,critical:18};
  assert.match(pcAttackTargetFacts({...args,rollsToHit:true}).need,/18/);
  assert.equal(naturalOutcome(18,args),"critical");
  assert.equal(naturalOutcome(17,args),"miss");
  assert.equal(naturalOutcome(1,{...args,attackBonus:30}),"miss");
  assert.equal(naturalOutcome(16,{...args,attackBonus:6}),"hit");
  assert.equal(naturalOutcome(20,{}),"critical");
  assert.equal(naturalOutcome(9,{}),"");
  assert.equal(naturalOutcome(21,args),"");
});
test("G3 · Atleta e Factotum non sommano la stessa frazione di competenza",()=>{
  assert.equal(physicalChecks(champion(6)),null);
  const a=physicalChecks(champion(7));
  assert.deepEqual([a.str,a.dex,a.con,a.jumpMeters],[6,4,5,1.2]);
  const both=champion(7);both.characterBuild.push({classId:"bardo",level:6});
  assert.equal(physicalChecks(both).dex,5);
  assert.equal(physicalChecks({...both,characterBuild:both.characterBuild.slice(1)}).dex,3);
  assert.equal(physicalChecks({...both,abilityModifiers:{}}).str,null);
});
test("G3 · a metà dei PF, mai a zero, mai a fine turno, mai con guarigione impedita",()=>{
  const gain=(item,bounds=[start()])=>survivorUpdates([item],bounds,["f"])[0]?.hp;
  assert.equal(gain(fighter(18,{hp:20})),28);
  assert.equal(gain(fighter(18,{hp:20,hpMax:39})),undefined);
  assert.equal(gain(fighter(18,{hp:0})),undefined);
  assert.equal(gain(fighter(18,{hp:2,hpMax:4})),4);
  assert.equal(gain(fighter(17)),undefined);
  assert.equal(gain(fighter(18,{initiativeCard:{...champion(),classFeaturesConfigured:true,enabledClassFeatureIds:[]}})),undefined);
  assert.equal(gain(fighter(18,{conditions:{instances:[{active:true,summaryParts:[{id:"no-healing"}]}]}})),undefined);
  assert.equal(gain(fighter(18),[{...start(),phase:"end"}]),undefined);
  assert.equal(gain(fighter(18,{hp:1}),[start(),start(),start(2)]),17);
  assert.equal(gain(fighter(18),[start(),start(2)]),23);
  assert.deepEqual(survivorUpdates([fighter(18)],[start()],["x"]),[]);
});
test("G3 · Sopravvissuto segue l’avanzamento, conserva i PF temporanei e si annulla",async()=>{
  await reset([fighter(18,{hp:5})]);
  assert.equal(items[0].metadata[key].hp,5);
  const tick=()=>runEffectsMutation([{type:"effects:tick-boundaries",targetIds:["f"],boundaries:[start()]}],
    {kind:"effects:tick-boundaries",targetIds:["f"],commandId:"champion-g3"});
  requireAppliedEffectsMutation(await tick());
  assert.equal(meta("f").hp,13);
  await tick();
  assert.equal(meta("f").hp,13);
  assert.equal(meta("f").tempHp,8);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("f").hp,5);
});
