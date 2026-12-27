import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk,history,apply} from "../test-support/sharedHpHarness.js";
import {ghostTerrain} from "../src/ghostTerrain.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const id="stregone-magia-delle-ombre-segugio-dei-presagi-nefasti";
const pool="stregone-punti-stregoneria",key=ID+"/meta";
const uses=()=>meta("d").classFeatureState?.resources?.[pool]?.current;
const active=()=>meta("b").conditions?.instances?.filter(c=>c.effectId===id && c.active!==false)||[];
const bonus=()=>meta("d").pcAttackState?.monkTurn?.bonus;
const summon=(extra={})=>activateClassFeature({sourceId:"d",featureId:id,targetIds:["b"],...extra});
const pets=()=>items.filter(i=>i.metadata[key]?.shadowHound);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","b"],round,current}});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function setup() {
  const characterBuild=[{classId:"stregone",level:7,subclassId:"stregone-magia-delle-ombre"},{classId:"mago",level:13}];
  await reset([token("d",{attitude:"pc",hp:28,hpMax:36,initiativeCard:{characterBuild,abilityModifiers:{wis:3}}}),
    token("b",{attitude:"enemy",hp:10,hpMax:14})]);
  items[0].position={x:0,y:0};
  items[1].position={x:1100,y:0};
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn();
}
const makeImage=(image,grid)=>{
  const item={type:"IMAGE",image,grid};
  const builder={build:()=>item};
  for (const key of ["name","id","plainText","position","layer","visible","metadata"])
    builder[key]=value=>{item[key]=value;return builder};
  return builder;
};
const place=(x=1200,extra={})=>summon({position:{x,y:0},makeImage,...extra});
test("ST7d · pedina entro 9 m dalla preda, bonus, tre punti e Annulla",async()=>{
  await setup();
  const {instance}=await place(1700);
  assert.equal(pets().length,1);
  const pet=pets()[0],data=meta(pet.id);
  assert.deepEqual(data.shadowHound,{sourceId:"d",targetId:"b",instanceId:instance.instanceId});
  assert.equal(active()[0].mechanics.houndId,pet.id);
  assert.deepEqual([data.hp,data.hpMax,data.tempHp,data.initiativeCard.armorClass,data.initiativeCard.speed],[37,37,3,14,15]);
  assert.equal(data.initiativeCard.quickActions[0].attackBonus,5);
  assert.deepEqual([data.inInitiative,data.initTouched],[true,false]);
  assert.equal(ghostTerrain(items,pet,100,()=>0)[0].costMultiplier,2);
  assert.equal(instance.expiresRound,50);
  assert.deepEqual([uses(),bonus()],[4,"shadowHound"]);
  await assert.rejects(place(1200));
  await undo();
  assert.deepEqual([pets().length,active().length,uses()??7,!!bonus()],[0,0,7,false]);
});
test("ST7d · casella occupata, distanza, turno scaduto, risorse e livello",async()=>{
  await setup();
  for (const x of [0,1100,1800]) await assert.rejects(place(x));
  await assert.rejects(place(1200,{expectedTurn:"2:0:d"}));
  await assert.rejects(summon());
  items[1].position.x=2600;
  await assert.rejects(place(2700));
  items[1].position.x=1100;
  await turn(1,1);
  await assert.rejects(place());
  await turn();
  meta("d").classFeatureState={resources:{[pool]:{current:2}}};
  await assert.rejects(place());
  meta("d").classFeatureState.resources[pool].current=5;
  meta("d").initiativeCard.characterBuild[0].level=5;
  await assert.rejects(place());
  assert.deepEqual([pets().length,active().length,uses(),!!bonus()],[0,0,5,false]);
});
test("ST7d2 · solo la preda anche fuori turno, Morso una volta e Prono sul TS fallito",async()=>{
  await setup();await place();
  const {bossActionTargets}=await import("../src/bossActionsViewCore.js");
  const {buildPcAttackMutation,pcAttackPreview}=await import("../src/pcAttackCore.js");
  const {monkAttackPlan}=await import("../src/monkTurn.js");
  const sourceItem=pets()[0],targetItem=items.find(i=>i.id==="b");
  meta("b").inInitiative=true;
  meta("d").inInitiative=true;
  const action=meta(sourceItem.id).initiativeCard.quickActions[0];
  const turnState={order:[sourceItem.id,"d","b"],round:1,current:0};
  const args={sourceItem,targetItem,action,turnState,attackInstanceId:"bite",outcome:"miss"};
  assert.deepEqual(bossActionTargets(items,sourceItem.id).map(i=>i.id),["b"]);
  assert.throws(()=>buildPcAttackMutation({...args,targetItem:items[0]}),/preda/);
  assert.throws(()=>buildPcAttackMutation({...args,targetItem:items[0],useReaction:true,turnState:{...turnState,current:1}}),/preda/);
  assert.doesNotThrow(()=>buildPcAttackMutation(args));
  assert.deepEqual(action.onHit?.save,{ability:"str",dc:13,onFail:{condition:"Prono"}});
  for (const saveOutcome of ["failed","passed"]) {
    const plan=buildPcAttackMutation({...args,outcome:"hit",componentAmounts:{c1:6},hitEffect:{saveOutcome,amounts:{}}});
    assert.equal(plan.operations.some(op=>op.type==="condition:add" && op.conditionName==="Prono"),saveOutcome==="failed");
  }
  const plan=monkAttackPlan(sourceItem,turnState,action,"",false,targetItem.id,targetItem);
  assert.equal(plan.next?.attacks,1);
  meta(sourceItem.id).pcAttackState={monkTurn:plan.next};
  assert.match(pcAttackPreview(args).blocker,/Morso/);
  assert.throws(()=>buildPcAttackMutation(args),/Morso/);
  assert.doesNotThrow(()=>buildPcAttackMutation({...args,useReaction:true,turnState:{...turnState,current:1}}));
});
test("ST7d3 · svantaggio ai TS solo contro lo Stregone e solo entro 1,5 m da un Segugio vivo",async()=>{
  await setup();
  meta("b").inInitiative=true;
  meta("d").inInitiative=true;
  await place();
  const pet=pets()[0];
  const {createSpellUnifiedPanelSceneProvider}=await import("../src/spellUnifiedPanelSceneProvider.js");
  const {buildSpellUnifiedPanelContract,createSpellPanelSession}=await import("../src/spellUnifiedPanelCore.js");
  const {buildUnifiedPanelViewModel}=await import("../src/spellUnifiedPanelViewCore.js");
  const provider=createSpellUnifiedPanelSceneProvider(sdk);
  const view=async(casterId="d",spellId="hold-person")=>{
    const contract=buildSpellUnifiedPanelContract({spellId});
    const session=createSpellPanelSession({contract,casterId});
    const targetCandidates=await provider.getTargetCandidates(spellId);
    const model=buildUnifiedPanelViewModel({contract,session,casterOptions:[{value:casterId,label:"Fonte"}],targetCandidates});
    return model.targets.candidates.filter(c=>c.saveNote?.includes("Segugio")).map(c=>c.key);
  };
  assert.deepEqual(await view(),["b"]);
  assert.deepEqual(await view("ally"),[]);
  assert.deepEqual(await view("d","cure-wounds"),[]);
  pet.position.x=1300;
  assert.deepEqual(await view(),[]);
  pet.position.x=1200;
  meta(pet.id).hp=0;
  assert.deepEqual(await view(),[]);
  meta(pet.id).hp=37;
  meta(pet.id).shadowHound.instanceId="stale";
  assert.deepEqual(await view(),[]);
});
test("ST7d4 · Tattiche di Branco usa un alleato cosciente vicino alla preda, escluso il Segugio stesso",async()=>{
  await setup();await place();
  const {houndPackAdvantage}=await import("../src/pcAttackCore.js");
  const pet=pets()[0],target=items.find(i=>i.id==="b"),owner=items.find(i=>i.id==="d");
  const within=(a,b)=>Math.abs(a.position.x-b.position.x)*1.5/100;
  const pack=()=>houndPackAdvantage(pet,target,items,within);
  assert.equal(pack(),false);
  owner.position.x=1000;
  assert.equal(pack(),true);
  assert.equal(houndPackAdvantage(pet,owner,items,within),false);
  assert.equal(houndPackAdvantage(owner,target,items,within),false);
  meta("d").conditions={instances:[{id:"stun",condition:"Stordito",active:true}]};
  assert.equal(pack(),false);
  meta("d").conditions={instances:[]};
  meta("d").hp=0;
  assert.equal(pack(),false);
  meta("d").hp=1;
  meta("d").attitude="enemy";
  assert.equal(pack(),false);
});
const drop=target=>apply([{type:"hp:set",updates:[{itemId:target,hp:0,hpMax:meta(target).hpMax,tempHp:0,
  hpIntent:{mode:"damage",amount:meta(target).hp+(meta(target).tempHp||0),eventId:"hit"}}]}]);
for (const who of ["pet","target"]) test("ST7d · a 0 PF sparisce il Segugio, Annulla lo restituisce · "+who,async()=>{
  await setup();await place();
  const pet=pets()[0].id;
  await drop(who==="pet"?pet:"b");
  assert.deepEqual([pets().length,active().length],[0,0]);
  await undo();
  assert.deepEqual([pets()[0].id,meta(pet).hp,meta(pet).tempHp,active().length,meta("b").hp],[pet,37,3,1,10]);
});
test("ST7d · la preda si sposta mentre si crea il Segugio, nessun addebito",async()=>{
  await setup();
  const build=(image,grid)=>{
    items[1].position.x=100;
    return makeImage(image,grid);
  };
  await assert.rejects(place(1200,{makeImage:build}));
  assert.deepEqual([pets().length,active().length,uses()??7,!!bonus()],[0,0,7,false]);
});
test("ST7d · due Segugi sulla stessa preda, congedo indipendente e Annulla",async()=>{
  await setup();
  const first=await place();
  await turn(2);
  await place(1300);
  const ids=pets().map(i=>i.id);
  assert.deepEqual([active().length,ids.length,uses()],[2,2,1]);
  await deactivateClassFeature("d",first.instance.instanceId);
  assert.deepEqual(pets().map(i=>i.id),[ids[1]]);
  await undo();
  assert.deepEqual(pets().map(i=>i.id).sort(),ids.sort());
  await drop("b");
  assert.equal(pets().length,0);
});
