import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk,history,apply} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const id="druido-circolo-della-fiamma-evocare-spirito-della-fiamma";
const uses=()=>meta("d").classFeatureState?.resources?.["druido-forma-selvatica-usi"]?.current;
const spirits=()=>meta("d").conditions?.instances?.filter(c=>c.effectId===id && c.active!==false)||[];
const active=()=>meta("d").classFeatureState?.instances?.filter(i=>i.featureId===id)||[];
const action=()=>meta("d").pcAttackState?.monkTurn?.actionFeature;
const summon=(extra={})=>activateClassFeature({sourceId:"d",featureId:id,...extra});
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","b"],round,current}});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function setup() {
  const characterBuild=[{classId:"druido",level:6,subclassId:"druido-circolo-della-fiamma"},{classId:"mago",level:14}];
  await reset([token("d",{attitude:"pc",hp:28,hpMax:36,initiativeCard:{characterBuild,abilityModifiers:{wis:3}}}),
    token("b",{attitude:"ally",hp:10,hpMax:14})]);
  items[1].position={x:100,y:0};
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
const place=(x=300,extra={})=>summon({position:{x,y:0},makeImage,...extra});
const pets=()=>items.filter(i=>i.metadata[ID+"/meta"]?.wildfireSpirit);
test("DR9b · spirito entro 9 m, statistiche da druido, bonus del multiclasse e Annulla",async()=>{
  await setup();
  const {instance}=await place(600);
  assert.equal(pets().length,1);
  const pet=pets()[0],data=meta(pet.id),card=data.initiativeCard;
  assert.equal(spirits()[0].mechanics.wildfireId,pet.id);
  assert.deepEqual(data.wildfireSpirit,{sourceId:"d",instanceId:instance.instanceId});
  assert.equal(pet.position.x,600);
  assert.equal(data.hp,35);
  assert.equal(data.hpMax,35);
  assert.equal(card.armorClass,13);
  assert.equal(card.speed,9);
  assert.equal(card.monster.speeds.fly,9);
  assert.equal(card.monster.hover,true);
  assert.equal(card.monster.tokenSize,"small");
  assert.equal(card.monster.conditionImmunities.length,5);
  assert.deepEqual(card.damageDefenses.immunities,["fire"]);
  assert.equal(card.quickActions[0].attackBonus,9);
  assert.equal(card.quickActions[0].components[0].formula,"1d6+6");
  assert.equal(card.quickActions[0].components[0].type,"fire");
  assert.equal(card.quickActions[0].rangeFeet.normal,60);
  assert.equal(uses(),1);
  assert.equal(action(),id);
  await undo();
  assert.equal(pets().length,0);
  assert.equal(active().length,0);
  assert.equal(uses()??2,2);
  assert.ok(!action());
});
test("DR9b · punto occupato, fuori gittata o non valido non costa azione né usi",async()=>{
  await setup();
  for (const x of [100,800,NaN]) {
    await assert.rejects(place(x));
    assert.equal(pets().length,0);
    assert.equal(uses()??2,2);
    assert.ok(!action());
  }
});
test("DR9b · sostituzione anche sulla stessa casella, congedo e Annulla insieme alla pedina",async()=>{
  await setup();
  const first=(await place()).instance;
  const old=structuredClone(pets()[0]);
  await turn(2);
  await assert.rejects(place(300,{expectedSpirit:"cambiato"}));
  await place(300,{expectedSpirit:first.instanceId});
  assert.equal(pets().length,1);
  assert.notEqual(pets()[0].id,old.id);
  await undo();
  assert.deepEqual(pets(),[old]);
  assert.equal(uses(),1);
  await deactivateClassFeature("d",first.instanceId);
  assert.equal(pets().length,0);
  await undo();
  assert.deepEqual(pets(),[old]);
  assert.equal(active()[0].instanceId,first.instanceId);
});
test("DR9b · morte del druido rimuove solo la propria evocazione, anche con due spiriti",async()=>{
  await setup();
  await place();
  const other=token("other",{...structuredClone(meta("d")),classFeatureState:{},conditions:{},pcAttackState:{}});
  other.position={x:200,y:300};
  items.push(other);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["d","other"],round:1,current:1}});
  await activateClassFeature({sourceId:"other",featureId:id,position:{x:400,y:300},makeImage});
  assert.equal(pets().length,2);
  await apply([{type:"condition:add-instances",instancesByTarget:{d:[{id:"death",type:"manual",active:true,condition:"Morto"}]}}]);
  assert.deepEqual(pets().map(i=>meta(i.id).wildfireSpirit.sourceId),["other"]);
  await undo();
  assert.equal(pets().length,2);
});
test("DR9b · la rimozione non tocca una pedina non più collegata",async()=>{
  await setup();
  const {instance}=await place();
  const spirit=pets()[0];
  meta(spirit.id).wildfireSpirit.instanceId="diversa";
  await assert.rejects(deactivateClassFeature("d",instance.instanceId));
  assert.equal(pets().length,1);
  assert.equal(active().length,1);
});
const hit=(itemId,hp=0,before=35)=>({itemId,hp,hpMax:35,expectedHP:{present:true,value:before},
  expectedHPMax:{present:true,value:35},hpIntent:{mode:"damage",amount:before-hp,eventId:"attack"}});
test("DR9c · ferita, zero PF e un solo Annulla ripristina la pedina ferita e la stessa evocazione",async()=>{
  await setup();await place();
  const pet=pets()[0].id,instance=active()[0].instanceId;
  await apply([{type:"hp:set",updates:[hit(pet,7)]}]);
  assert.equal(meta(pet).hp,7);
  const old=structuredClone(pets()[0]);
  await apply([{type:"hp:set",updates:[hit(pet,0,7)]}]);
  assert.equal(pets().length,0);
  assert.equal(active().length,0);
  assert.equal(spirits().length,0);
  assert.equal(uses(),1);
  assert.equal(meta("d").hp,28);
  await undo();
  assert.deepEqual(pets(),[old]);
  assert.equal(spirits()[0].mechanics.wildfireId,pet);
  assert.equal(active()[0].instanceId,instance);
});
test("DR9c · Interdizione alla morte precede la scomparsa dello spirito",async()=>{
  await setup();await place();
  const pet=pets()[0].id;
  meta(pet).conditions={version:2,instances:[{id:"ward",condition:"Interdizione alla morte",active:true,
    mechanics:{deathWard:true},expiry:{mode:"manual"},endsParentOnRemoval:true,targetId:pet}]};
  await apply([{type:"hp:set",updates:[hit(pet)]}]);
  assert.equal(meta(pet).hp,1);
  assert.ok(!meta(pet).conditions?.instances?.some(c=>c.id==="ward"));
  assert.equal(active().length,1);
  await apply([{type:"hp:set",updates:[hit(pet,0,1)]}]);
  assert.equal(pets().length,0);
});
test("DR9c · la scrittura diretta rifiuta PF obsoleti, poi rimuove la pedina e il legame",async()=>{
  await setup();await place();
  const pet=pets()[0].id;
  const drop=value=>apply([],{metadataPatches:[{id:pet,fields:{hp:{expected:{present:true,value},value:0}},hpIntent:hit(pet).hpIntent}]});
  await drop(22);
  assert.equal(meta(pet).hp,35);
  assert.equal(active().length,1);
  await drop(35);
  assert.equal(pets().length,0);
  assert.equal(active().length,0);
  await undo();
  assert.equal(meta(pet).hp,35);
  assert.equal(active().length,1);
});
test("DR9c · i danni contemporanei al Druido e allo spirito si annullano insieme",async()=>{
  await setup();await place();
  const pet=pets()[0].id;
  await apply([{type:"hp:set",updates:[hit(pet),{itemId:"d",hp:11,hpMax:36}]}]);
  assert.equal(meta("d").hp,11);
  assert.equal(pets().length,0);
  assert.equal(active().length,0);
  await undo();
  assert.equal(meta(pet).hp,35);
  assert.equal(meta("d").hp,28);
  assert.equal(active().length,1);
});
test("DR9c · uno spirito con un collegamento obsoleto non congeda quello nuovo",async()=>{
  await setup();await place();
  const pet=pets()[0].id;
  const other=token("old",{...structuredClone(meta(pet))});
  items.push(other);
  await apply([{type:"hp:set",updates:[hit(other.id)]}]);
  assert.equal(meta(other.id).hp,0);
  assert.equal(meta(pet).hp,35);
  assert.equal(active().length,1);
});

const {commandWildfire}=await import("../src/classFeatureRuntime.js");
const startPet=async(round=1)=>{
  const pet=pets()[0].id,order=["d",pet,"b"];
  const state={order,round,current:1};
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  const event={phase:"start",turnKey:round+":1:"+pet,actorId:pet};
  const result=await apply([{type:"effects:tick-boundaries",targetIds:order,boundaries:[event]}],
    {kind:"effects:tick-boundaries",targetIds:order,commandId:"start-"+round});
  assert.equal(result.status,"applied",result.reason);
  return state;
};
const dodges=()=>!!meta(pets()[0].id).conditions?.instances?.some(c=>c.condition==="Schivata");
test("DR9e · senza ordine Schivata, nessun altro attacco o azione nel turno, reazione libera",async()=>{
  await setup();await place();
  const state=await startPet(),pet=pets()[0];
  const {monkAttackPlan}=await import("../src/monkTurn.js");
  const {pcTurnActionBlocker}=await import("../src/pcAttackTurnActionCore.js");
  const {dodgeSaveAdvantage}=await import("../src/attackAdvantagePillsCore.js");
  const attack=meta(pet.id).initiativeCard.quickActions[0];
  assert.ok(dodges());
  assert.ok(dodgeSaveAdvantage(pet,"dex"));
  assert.match(monkAttackPlan(pet,state,attack,"").reason,/Schivata/);
  assert.match(pcTurnActionBlocker({kind:"dash",sourceItem:pet,turnState:state}),/Schivata/);
  assert.ok(!monkAttackPlan(pet,state,attack,"",true)?.reason);
  await turn(2);
  await commandWildfire("d",active()[0].instanceId,"2:0:d");
  const next=await startPet(2);
  assert.ok(!dodges());
  assert.ok(!monkAttackPlan(pets()[0],next,attack,"")?.reason);
  await startPet(3);
  assert.ok(dodges());
});
test("DR9e · ordine solo nel proprio turno, una sola azione bonus e Annulla",async()=>{
  await setup();await place();
  const key=active()[0].instanceId;
  await assert.rejects(commandWildfire("d",key,"2:0:d"));
  await assert.rejects(commandWildfire("d","diversa","1:0:d"));
  await commandWildfire("d",key,"1:0:d");
  assert.equal(meta("d").pcAttackState.monkTurn.bonus,"wildfire");
  assert.equal(action(),id);
  await assert.rejects(commandWildfire("d",key,"1:0:d"));
  await undo();
  assert.ok(!meta("d").pcAttackState.monkTurn.bonus);
  assert.equal(action(),id);
  await turn(1,1);
  await assert.rejects(commandWildfire("d",key,"1:1:b"));
});
test("DR9e · Druido stordito, spirito libero di agire senza ordine",async()=>{
  await setup();await place();
  await apply([{type:"condition:add",targetIds:["d"],conditionName:"Stordito"}]);
  await assert.rejects(commandWildfire("d",active()[0].instanceId,"1:0:d"));
  await startPet();
  assert.ok(!dodges());
});
test("DR9e · un ordine non passa allo spirito sostitutivo",async()=>{
  await setup();await place();
  const first=active()[0].instanceId;
  await turn(2);
  await commandWildfire("d",first,"2:0:d");
  await place(300,{expectedSpirit:first});
  await startPet(2);
  assert.ok(dodges());
});

test("DR9e2 · Seme di Fiamma spende l’attacco anche se manca e si rinnova al turno seguente",async()=>{
  await setup();await place();
  await commandWildfire("d",active()[0].instanceId,"1:0:d");
  const turnState=await startPet();
  const {pcAttackPreview,buildPcAttackMutation}=await import("../src/pcAttackCore.js");
  const {monkAttackPlan}=await import("../src/monkTurn.js");
  const sourceItem=pets()[0],targetItem=items.find(i=>i.id==="b");
  const action=meta(sourceItem.id).initiativeCard.quickActions[0];
  const args={sourceItem,targetItem,action,turnState,attackInstanceId:"seme",outcome:"miss"};
  assert.doesNotThrow(()=>buildPcAttackMutation(args));
  const plan=monkAttackPlan(sourceItem,turnState,action,"");
  assert.equal(plan.next?.attacks,1);
  meta(sourceItem.id).pcAttackState={monkTurn:plan.next};
  assert.match(pcAttackPreview(args).blocker,/Seme di Fiamma/);
  assert.throws(()=>buildPcAttackMutation(args),/Seme di Fiamma/);
  assert.equal(monkAttackPlan(sourceItem,{...turnState,round:2},action,"").next?.attacks,1);
  assert.ok(!monkAttackPlan(sourceItem,{...turnState,current:2},action,"",true)?.next);
});
test("DR9e2 · Schivata impedisce anche l’anteprima di Seme di Fiamma e le manovre",async()=>{
  await setup();await place();
  const turnState=await startPet();
  const {pcAttackPreview,buildPcAttackMutation}=await import("../src/pcAttackCore.js");
  const {pcManeuverBlocker}=await import("../src/pcAttackManeuverCore.js");
  const sourceItem=pets()[0],targetItem=items.find(i=>i.id==="b");
  const action=meta(sourceItem.id).initiativeCard.quickActions[0];
  const args={sourceItem,targetItem,action,turnState,attackInstanceId:"seme",outcome:"miss"};
  assert.match(pcAttackPreview(args).blocker,/Schivata/);
  assert.throws(()=>buildPcAttackMutation(args),/Schivata/);
  assert.match(pcManeuverBlocker({...args,kind:"shove"}),/Schivata/);
});
