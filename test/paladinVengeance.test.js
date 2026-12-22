import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,damage,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {pcAttackTargetConditionImmune}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const oath="paladino-giuramento-di-vendetta";
const abjure=oath+"-incanalare-divinita-abiurare-nemico";
const channel="paladino-incanalare-divinita-usi";
const turn={order:["p","a","b"],current:0,round:1};
const card={characterBuild:[{classId:"paladino",subclassId:oath,level:15}],abilityModifiers:{cha:3}};
const setup=async(extra={})=>{
  await reset([token("p",{attitude:"pc",inInitiative:true,initiativeCard:card}),
    token("a",{inInitiative:true,...extra}),token("b",{inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
};
const use=(featureId,choiceId)=>activateClassFeature({sourceId:"p",featureId,targetIds:["a"],choiceId});
const pill=(id,featureId)=>meta(id).conditions?.instances?.find(i=>i.effectId===featureId && i.active!==false);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

for (const choice of ["failed","succeeded"]) test("P6e · Abiurare Nemico, azione, danni e Annulla · "+choice,async()=>{
  await setup();
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await assert.rejects(use(abjure,choice),/turno/);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  await use(abjure,choice);
  assert.equal(meta("p").pcAttackState.monkTurn.actionFeature,abjure);
  assert.equal(meta("p").classFeatureState.resources[channel].current,0);
  assert.deepEqual(pill("a",abjure).mechanics.movement,choice==="failed"?{setMeters:0}:{multiplier:0.5});
  await apply([damage("b",1)],{operationId:"other"});
  assert.ok(pill("a",abjure));
  await apply([damage("a",1)],{operationId:"hit"});
  assert.ok(!pill("a",abjure));
  await undo();
  assert.ok(pill("a",abjure));
});

test("P6e · l’immunità alla paura impedisce anche il rallentamento e si può registrare l’uso senza effetto",async()=>{
  await setup({initiativeCard:{monster:{conditionImmunities:["Spaventato"]}}});
  assert.ok(pcAttackTargetConditionImmune(items[1],"Spaventato"));
  for (const id of ["failed","succeeded"]) await assert.rejects(use(abjure,id),/immune/);
  assert.ok(!meta("p").pcAttackState);
  await use(abjure,"immune");
  assert.ok(!pill("a",abjure) && !meta("p").classFeatureState.instances.length);
  assert.equal(meta("p").classFeatureState.resources[channel].current,0);
  await undo();
  assert.ok(!meta("p").pcAttackState);
});

test("P6e · immondi e non morti hanno svantaggio, il tipo ignoto richiede conferma",async()=>{
  const {abjureNote}=await import("../src/paladinVengeance.js");
  for (const creatureType of ["immondo","undead"]) assert.match(abjureNote(card,token("a",{creatureType})),/CD 16.*svantaggio/i);
  assert.doesNotMatch(abjureNote(card,token("a",{creatureType:"fey"})),/svantaggio/i);
  assert.match(abjureNote(card,token("a")),/verifica/i);
});

test("P6e · la verifica della selezione anticipa il tiro e non spende l’azione",async()=>{
  const {inspectAbjuration}=await import("../src/classFeatureRuntime.js");
  await setup({creatureType:"undead"});
  await assert.rejects(inspectAbjuration(items[0],card,["p"]));
  assert.match((await inspectAbjuration(items[0],card,["a"])).label,/svantaggio/);
  assert.ok(!meta("p").pcAttackState);
});

const enmity=oath+"-incanalare-divinita-giuramento-di-inimicizia";
const {totemAttackNotes}=await import("../src/pcAttackCore.js");
const notes=(from,to,range="melee")=>totemAttackNotes(items[from],items[to],range,items).join();

test("P6f · Inimicizia richiede il turno e l’azione bonus, vantaggio solo fra i due interessati",async()=>{
  await setup();
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await assert.rejects(use(enmity),/turno/);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  await use(enmity);
  assert.equal(meta("p").pcAttackState.monkTurn.bonus,"enmity");
  assert.match(notes(0,1),/Vantaggio · Giuramento/);
  assert.match(notes(0,1,"ranged"),/Vantaggio · Giuramento/);
  for (const [from,to] of [[0,2],[2,1],[1,0]]) assert.doesNotMatch(notes(from,to),/Giuramento/);
  await apply([damage("a",10)],{operationId:"normal"});
  assert.ok(pill("a",enmity));
  await apply([damage("a",300)],{operationId:"drop"});
  assert.ok(!pill("a",enmity));
  assert.doesNotMatch(notes(0,1),/Giuramento/);
  assert.ok(!meta("p").classFeatureState.instances.some(i=>i.featureId===enmity && i.active!==false));
  await undo();
  assert.ok(pill("a",enmity));
  assert.match(notes(0,1),/Giuramento/);
});

test("P6f · perdere i sensi termina Inimicizia anche a PF positivi",async()=>{
  await setup();
  await use(enmity);
  await apply([{type:"condition:add",targetIds:["a"],conditionName:"Privo di sensi"}],{operationId:"sleep"});
  assert.equal(meta("a").hp,300);
  assert.ok(!pill("a",enmity));
  await undo();
  assert.ok(pill("a",enmity));
});

const {buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {NO_OPPORTUNITY_PILL}=await import("../src/opportunityAttackCore.js");
const sword={id:"sword",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",
  components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
const off={...turn,current:1};
const strike=extra=>buildPcAttackMutation({action:sword,sourceItem:items[0],targetItem:items[1],turnState:off,
  outcome:"hit",componentAmounts:{c1:3},attackInstanceId:"sword",...extra});

test("P6g · Vendicatore Implacabile segue solo l’attacco di opportunità a segno, nessuna seconda reazione",async()=>{
  await setup();
  meta("p").initiativeCard.quickActions=[sword];
  await sdk.scene.setMetadata({[ID+"/state"]:off});
  const move={avenger:true,useReaction:true};
  const permission=plan=>plan.operations.find(op=>op.conditionName===NO_OPPORTUNITY_PILL);
  assert.ok(!permission(strike({useReaction:true})));
  for (const bad of [{useReaction:false},{turnState:turn},{outcome:"miss",componentAmounts:{}},{action:{...sword,range:"ranged"}}])
    assert.throws(()=>strike({...move,...bad}),/opportunità/);
  const plan=strike(move);
  assert.equal(permission(plan).options.expiry.actorId,"a");
  assert.deepEqual(permission(plan).targetIds,["p"]);
  assert.equal(plan.operations.filter(op=>op.conditionName==="Reazione usata").length,0);
  await apply(plan.operations,plan.options);
  assert.equal(meta("a").hp,297);
  assert.ok(meta("p").conditions.instances.some(c=>c.condition===NO_OPPORTUNITY_PILL));
  await undo();
  assert.equal(meta("a").hp,300);
  assert.ok(!meta("p").conditions?.instances?.length);
});

test("P6i · Angelo Vendicatore usa l’azione, la paura dà vantaggio a tutti finché non viene sospesa o finisce",async()=>{
  const featureId=oath+"-angelo-vendicatore";
  await setup();
  meta("p").initiativeCard.characterBuild[0].level=20;
  await activateClassFeature({featureId,sourceId:"p"});
  assert.equal(meta("p").pcAttackState?.monkTurn.actionFeature,featureId);
  assert.equal(meta("p").classFeatureState.instances.find(i=>i.featureId===featureId).expiresRound,600);
  const {angelSave}=await import("../src/paladinVengeance.js");
  const {condition,options}=angelSave({}).failureCondition;
  await apply([{type:"condition:add",targetIds:["a"],conditionName:condition,options:{...options,sourceId:"p"}}],{operationId:"fear"});
  assert.match(notes(0,1),/Vantaggio · Angelo/);
  assert.match(notes(2,1),/Vantaggio · Angelo/);
  const list=meta("a").conditions.instances;
  list.push({effectId:"paladino-aura-di-coraggio:area",active:true,mechanics:{conditionImmunities:["Spaventato"]}});
  assert.doesNotMatch(notes(2,1),/Vantaggio · Angelo/);
  list.pop();
  await apply([damage("a",1)],{operationId:"hit"});
  assert.doesNotMatch(notes(2,1),/Vantaggio · Angelo/);
  await undo();
  assert.match(notes(2,1),/Vantaggio · Angelo/);
});
