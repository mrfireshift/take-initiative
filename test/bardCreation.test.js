import test from "node:test";
import assert from "node:assert/strict";
import {activeTransformation,transformedCardView} from "../src/transformationFormsCore.js";
import {transformationSpellApplications} from "../src/transformationSpellsCore.js";
import {spellGrantedActionsForItem} from "../src/spellGrantedActionsCore.js";
import {reset,cleanup,token,meta,sdk,history,items,apply} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {ANIMATE_ITEM,CREATION,CREATE_ITEM,CRESCENDO} from "../src/bardOptions.js";
import {spellSlotStatus} from "../src/spellSlotCore.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {resolveItemMovementProfile}=await import("../src/movementProfileItemCore.js");
const {activateClassFeature,applyDancingSpeed,commandDancingItem,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureForm}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["b","a"],round,current}});
const setup=async(level=3,other=[])=>{
  const initiativeCard={characterBuild:[{classId:"bardo",subclassId:CREATION,level},...other],abilityModifiers:{cha:3}};
  await reset([token("b",{initiativeCard,attitude:"pc",inInitiative:true}),token("a",{inInitiative:true}),token("second"),token("extra"),
    token("group"),token("part",{sharedHpSourceId:"group"})]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn();
};
const make=params=>activateClassFeature({sourceId:"b",featureId:CREATE_ITEM,...params});
const state=()=>meta("b").classFeatureState;
const pool=CREATE_ITEM+"-usi";
const slots=()=>spellSlotStatus(meta("b").initiativeCard.characterBuild,state()?.resources);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

const animate=(id,params)=>activateClassFeature({sourceId:"b",featureId:ANIMATE_ITEM,targetIds:[id],...params});
const dancing=id=>meta(id).conditions?.instances?.find(i=>i.effectId===ANIMATE_ITEM);

const startObject=async(n=1)=>{
  await turn(n,1);
  const event={phase:"start",turnKey:n+":1:a",actorId:"a"};
  const result=await apply([{type:"effects:tick-boundaries",targetIds:["a","b"],boundaries:[event]}],
    {kind:"effects:tick-boundaries",targetIds:["a","b"],commandId:"start-"+n});
  assert.equal(result.status,"applied",result.reason);
};
const dodges=()=>meta("a").conditions?.instances?.some(c=>c.condition==="Schivata");

test("BD8h · solo cammino, una scelta nel turno della creatura, fine turno e Annulla",async()=>{
  await setup(6);
  await animate("a");
  await startObject();
  const id=dancing("a").parentEffectId;
  const speed=mode=>resolveItemMovementProfile(items.find(i=>i.id==="a"),9,mode).speedMeters;
  const change=meters=>applyDancingSpeed("b",id,"1:1:a",meters);
  await assert.rejects(change(2),/3 m/);
  await change(3);
  assert.deepEqual([speed("walk"),speed("fly")],[12,9]);
  await assert.rejects(change(-3),/non disponibile/);
  await undo();
  assert.equal(speed("walk"),9);
  await change(-3);
  assert.deepEqual([speed("walk"),speed("fly")],[6,9]);
  const event={phase:"end",actorId:"a",turnKey:"1:1:a"};
  await apply([{type:"effects:tick-boundaries",targetIds:["a","b"],boundaries:[event]}],{kind:"effects:tick-boundaries",targetIds:["a","b"],commandId:"enddance"});
  assert.equal(speed("walk"),9);
  await turn(2);
  await assert.rejects(change(3),/non disponibile/);
});

test("BD8h · distanza all’apertura del turno, oggetto incapacitato e nessun ingresso tardivo",async()=>{
  await setup(6);
  await animate("a");
  const target=items.find(i=>i.id==="b");
  const id=dancing("a").parentEffectId;
  const tick=async n=>{
    await turn(n);
    const start={phase:"start",turnKey:n+":0:b",actorId:"b"};
    await apply([{type:"effects:tick-boundaries",targetIds:["a","b"],boundaries:[start]}],{kind:"effects:tick-boundaries",targetIds:["a","b"],commandId:"near"+n});
  };
  target.position.x=1000;
  await tick(2);
  items.find(i=>i.id==="b").position.x=0;
  await assert.rejects(applyDancingSpeed("b",id,"2:0:b",3),/non disponibile/);
  await tick(3);
  items.find(i=>i.id==="b").position.x=1000;
  await applyDancingSpeed("b",id,"3:0:b",3);
  assert.equal(resolveItemMovementProfile(items.find(i=>i.id==="b"),9).speedMeters,12);
  await undo();
  items.find(i=>i.id==="b").position.x=0;
  await apply([{type:"condition:add",targetIds:["a"],conditionName:"Stordito"}]);
  await tick(4);
  await assert.rejects(applyDancingSpeed("b",id,"4:0:b",3),/non disponibile/);
});

test("BD8g · Schivata automatica senza ordini, tiro salvezza e azione, reazione libera",async()=>{
  await setup(6);
  await animate("a");
  await startObject();
  assert.ok(dodges());
  const {dodgeSaveAdvantage}=await import("../src/attackAdvantagePillsCore.js");
  const {monkAttackPlan}=await import("../src/monkTurn.js");
  const {pcTurnActionBlocker}=await import("../src/pcAttackTurnActionCore.js");
  const item=items.find(i=>i.id==="a"),state=(await sdk.scene.getMetadata())[ID+"/state"];
  assert.ok(dodgeSaveAdvantage(item,"dex"));
  assert.match(pcTurnActionBlocker({kind:"dash",sourceItem:item,turnState:state}),/Schivata/);
  const [slam]=spellGrantedActionsForItem(item);
  assert.match(monkAttackPlan(item,state,slam,"").reason,/Schivata/);
  assert.ok(!monkAttackPlan(item,state,slam,"",true)?.reason);
  await turn(2);
  await commandDancingItem("b",dancing("a").parentEffectId,"2:0:b",false);
  await startObject(2);
  assert.ok(!dodges());
});

test("BD8g · ordine con bonus o insieme a Ispirazione, conferma obsoleta e Annulla",async()=>{
  for (const included of [false,true]) {
    await setup(6);
    await animate("a");
    if (included) await activateClassFeature({sourceId:"b",featureId:"bardo-ispirazione-bardica",targetIds:["second"]});
    const id=dancing("a").parentEffectId;
    const order=(key="1:0:b",free=included)=>commandDancingItem("b",id,key,free);
    await assert.rejects(order("2:0:b"),/turno/);
    await assert.rejects(order("1:0:b",!included),/turno/);
    await order();
    assert.equal(meta("b").pcAttackState.monkTurn.bonus,"dance");
    await assert.rejects(order(),/turno/);
    await undo();
    assert.equal(meta("b").pcAttackState.monkTurn.bonus,included?"inspiration":undefined);
    await order();
    await startObject();
    assert.ok(!dodges());
    await startObject(2);
    assert.ok(dodges());
  }
});

test("BD8g · azione libera se il Bardo è incapacitato",async()=>{
  await setup(6);
  await animate("a");
  await apply([{type:"condition:add",targetIds:["b"],conditionName:"Stordito"}]);
  await assert.rejects(commandDancingItem("b",dancing("a").parentEffectId,"1:0:b",false),/non disponibile/);
  await startObject();
  assert.ok(!dodges());
});

test("BD8e · una copia della stessa identità non spende azione o uso",async()=>{
  await setup(6);
  meta("b").actorProfileId=meta("a").actorProfileId="actor_Alessia";
  await assert.rejects(animate("a"),/profilo del Bardo/);
  assert.ok(!state()?.resources?.[ANIMATE_ITEM+"-usi"]);
  assert.ok(!meta("b").pcAttackState);
  meta("a").actorProfileId="actor_Sedia";
  await animate("a");
  assert.equal(meta("a").hp,40);
});

test("BD8e · statistiche e Schianto con livelli da Bardo e competenza totale",async()=>{
  await setup(6,[{classId:"mago",level:11}]);
  meta("b").initiativeCard.spellAttackBonus=18;
  await animate("a");
  const item=items.find(i=>i.id==="a");
  const form=activeTransformation(meta("a"));
  assert.deepEqual([meta("a").hp,meta("a").hpMax],[40,40]);
  const view=transformedCardView({},form);
  assert.deepEqual([view.armorClass,view.abilityModifiers.str,view.abilityModifiers.int],[16,4,-3]);
  assert.deepEqual(form.form.speeds,{walk:9,fly:9});
  assert.equal(form.form.hover,true);
  const [slam]=spellGrantedActionsForItem(item);
  assert.deepEqual([slam.attackBonus,slam.components[0].formula,slam.components[0].type],[9,"1d10+6","force"]);
  assert.deepEqual(dancing("a").mechanics.damageDefenses.immunities,["poison","psychic"]);
  assert.match(transformationSpellApplications({spellId:"polymorph",items,takenIds:["a"]}).errors[0],/Immutabile/);
  await apply([{type:"condition:add",targetIds:["a"],conditionName:"Spaventato"}]);
  assert.ok(!meta("a").conditions.instances.some(i=>i.condition==="Spaventato"));
  await turn(2);
  await animate("second",{slotLevel:3});
  assert.deepEqual([meta("a").hp,meta("a").hpMax],[300,400]);
  assert.equal(activeTransformation(meta("a")),null);
  assert.equal(meta("second").hp,40);
});

test("BD8e · fine a zero senza riporto del danno e Annulla",async()=>{
  await setup(6);
  await animate("a");
  const result=await apply([{type:"hp:set",updates:[{itemId:"a",hp:0,hpMax:40,hpIntent:{mode:"damage",amount:53,eventId:"slam"}}]}]);
  assert.equal(result.status,"applied");
  assert.ok(!dancing("a"));
  assert.deepEqual([meta("a").hp,meta("a").hpMax],[300,400]);
  assert.ok(!state().instances.some(i=>i.featureId===ANIMATE_ITEM));
  await undo();
  assert.ok(dancing("a"));
  assert.equal(meta("a").hp,40);
  assert.ok(state().instances.some(i=>i.featureId===ANIMATE_ITEM));
});

test("BD8e · l’incapacità del Bardo non termina l’animazione, la morte sì",async()=>{
  await setup(6);
  await animate("a");
  const add=conditionName=>apply([{type:"condition:add",conditionName,targetIds:["b"]}]);
  await add("Stordito");
  assert.ok(dancing("a"));
  await add("Morto");
  assert.ok(!dancing("a"));
  assert.deepEqual([meta("a").hp,meta("a").hpMax],[300,400]);
  await undo();
  assert.equal(meta("a").hp,40);
  assert.ok(dancing("a"));
});

test("BD8d · azione, una sola pedina per un’ora e sostituzione reversibile con slot almeno di 3°",async()=>{
  await setup(6);
  await turn(1,1);
  await assert.rejects(animate("a"),/turno/);
  await turn();
  const first=await animate("a");
  assert.equal(first.instance.expiresRound,600);
  assert.equal(dancing("a").sourceId,"b");
  assert.equal(meta("b").pcAttackState.monkTurn.actionFeature,ANIMATE_ITEM);
  await assert.rejects(animate("second",{slotLevel:3}),/Azione/);
  await turn(2);
  await assert.rejects(animate("second",{slotLevel:2}),/3°/);
  await assert.rejects(animate("second"),/3°/);
  assert.ok(dancing("a"));
  await animate("second",{slotLevel:3});
  assert.equal(state().instances.filter(i=>i.featureId===ANIMATE_ITEM).length,1);
  assert.ok(dancing("second") && !dancing("a"));
  assert.equal(slots().find(s=>s.level===3).current,2);
  await undo();
  assert.ok(dancing("a") && !dancing("second"));
  assert.equal(slots().find(s=>s.level===3).current,3);
  assert.equal(state().resources[ANIMATE_ITEM+"-usi"].current,0);
  await animate("a",{slotLevel:3});
  assert.equal(meta("a").conditions.instances.filter(i=>i.effectId===ANIMATE_ITEM).length,1);
});

test("BD8d · nessuna spesa per personaggi, gruppi di PF o un altro oggetto già animato",async()=>{
  await setup(6);
  meta("second").initiativeCard=meta("b").initiativeCard;
  meta("extra").conditions={version:2,instances:[{id:"old",sourceId:"x",effectId:ANIMATE_ITEM,condition:"Creazione Animata"}]};
  for (const id of ["second","group","part","extra"])
    await assert.rejects(animate(id),/pedina libera/);
  assert.ok(!state()?.resources?.[ANIMATE_ITEM+"-usi"]);
  await animate("a");
});

test("BD8d · console con un solo bersaglio e costo separato dal Compimento",async()=>{
  await setup(6);
  const form=pcAttackFeatureForm(getClassFeatureDefinition(ANIMATE_ITEM),
    {resources:{[ANIMATE_ITEM]:[{current:0}]}},{spellSlots:slots(),card:meta("b").initiativeCard});
  assert.ok(form.selectionTargets);
  assert.equal(form.fields[0].options.length,2);
  const params={creationSlot:form.fields[0].options[1].value};
  assert.ok(form.request(params,"b",["a","second"]).error);
  assert.deepEqual(form.request(params,"b",["a"]).params,
    {sourceId:"b",featureId:ANIMATE_ITEM,targetIds:["a"],slotLevel:3,slotPact:false});
});

test("BD8c · azione nel turno giusto, uso gratuito, sostituzione con slot e Annulla",async()=>{
  await setup();
  await turn(1,1);
  await assert.rejects(make(),/turno/);
  await turn();
  await assert.rejects(make({slotLevel:2}),/gratuito/);
  const {instance}=await make();
  assert.equal(instance.expiresRound,1200);
  assert.equal(state().resources[pool].current,0);
  assert.equal(meta("b").pcAttackState.monkTurn.actionFeature,CREATE_ITEM);
  await assert.rejects(make({slotLevel:2}),/Azione/);
  await turn(2);
  for(const params of [{},{slotLevel:1},{slotLevel:2,slotPact:true},{slotLevel:3}])
    await assert.rejects(make(params),/slot/);
  const second=await make({slotLevel:2});
  assert.deepEqual(state().instances.map(i=>i.instanceId),[second.instance.instanceId]);
  assert.equal(slots().find(s=>s.level===2).current,1);
  await undo();
  assert.deepEqual(state().instances.map(i=>i.instanceId),[instance.instanceId]);
  assert.equal(slots().find(s=>s.level===2).current,2);
  await shortRestClassFeatureResources("b");
  assert.equal(state().resources[pool].current,0);
  await resetClassFeatureResources("b");
  assert.ok(state().resources[pool]?.current!==0);
});

test("BD8c · Crescendo conserva scadenze separate, durata sulla competenza totale e slot del Patto distinto",async()=>{
  await setup(14,[{classId:"warlock",level:3}]);
  await make();
  await turn(4);
  await make({slotLevel:2,slotPact:true});
  assert.deepEqual(state().instances.map(i=>i.expiresRound),[3600,3603]);
  assert.equal(slots().find(s=>s.pact).current,1);
  assert.equal(slots().find(s=>!s.pact && s.level===2).current,3);
  assert.equal(getClassFeatureDefinition(CRESCENDO).activation.primary,"passiva");
});

test("BD8c · in console si sceglie lo slot solo dopo l’uso gratuito",async()=>{
  await setup(3,[{classId:"warlock",level:3}]);
  const form=(current,spellSlots=slots())=>pcAttackFeatureForm(getClassFeatureDefinition(CREATE_ITEM),
    {resources:{[CREATE_ITEM]:[{current}]}},{spellSlots,card:meta("b").initiativeCard});
  assert.equal(form(1).fields.length,0);
  assert.match(form(0,[]).disabledReason,/slot/);
  const paid=form(0);
  assert.equal(paid.fields[0].options.length,3);
  const pact=paid.fields[0].options.find(o=>o.label.includes("Patto"));
  assert.deepEqual(paid.request({creationSlot:pact.value},"b").params,
    {sourceId:"b",featureId:CREATE_ITEM,slotLevel:2,slotPact:true});
});
