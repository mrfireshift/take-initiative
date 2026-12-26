import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {CORONA,inCorona,coronaNote,DAWN,CLERIC_CHANNEL,WARDING_FLARE,flarePool} from "../src/clericOptions.js";
import {ID} from "../src/constants.js";
const {takeGroupRest}=await import("../src/classFeatureRuntime.js");
const {reactionPromptCandidates}=await import("../src/reactionPromptView.js");
test.after(cleanup);
const state={order:["e","c","a"],round:1,current:0};
const setup=async(level=6,meters=1.5)=>{
  const characterBuild=[{classId:"chierico",subclassId:"chierico-dominio-della-luce",level}];
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild,abilityModifiers:{wis:3}}}),
    token("a",{attitude:"ally",inInitiative:true}),token("e",{inInitiative:true,hp:30,hpMax:30,initiativeCard:{damageDefenses:{resistances:["thunder"]}}})]);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  sdk.scene.items.getItemBounds=async([id])=>{
    const x=id==="c"?0:meters*100;
    return {min:{x,y:0},max:{x:x+150,y:150},center:{x:x+75,y:75},width:150,height:150};
  };
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
};
const {useReactionFeature}=await import("../src/reactionFeatureRuntime.js");
const {MONSTER_PROFILE_FIELD}=await import("../src/monsterProfileCore.js");
const offers=(target="a",meters=9,extra={})=>reactionPromptCandidates({items,state,distance:(_,item)=>item.id==="e"?meters:30,
  event:{trigger:"targeted",attackerId:"e",targetIds:[target],attackRoll:true,...extra}},"before").filter(c=>c.featureId===WARDING_FLARE);
const flare=(protectedId="a")=>useReactionFeature({sourceId:"c",featureId:WARDING_FLARE,visualTargetIds:["e"],protectedId});
const current=()=>meta("c").classFeatureState?.resources?.[flarePool.id]?.current;
test("CH7f · Lampo Migliorato misura dal nemico, non dall’alleato",async()=>{
  await setup(5);
  assert.equal(offers("c").length,1);
  assert.equal(offers().length,0);
  assert.equal((await flare()).ok,false);
  await setup();
  assert.equal(offers().length,1);
  assert.equal(offers("a",10).length,0);
  assert.equal(offers("a",9,{trigger:"hit"}).length,0);
  assert.equal(offers("a",9,{attackRoll:false}).length,0);
  meta("e").initiativeCard[MONSTER_PROFILE_FIELD]={conditionImmunities:["Accecato"]};
  assert.equal(offers().length,0);
  assert.equal((await flare()).ok,false);
  await setup(6,12);
  assert.equal((await flare()).ok,false);
});
test("CH7f · una reazione e un uso. Annulla, riposi e visibilità",async()=>{
  await setup();
  const result=await flare();
  assert.ok(result.ok,result.message);
  assert.equal(current(),2);
  assert.equal(offers().length,0);
  assert.equal((await flare()).ok,false);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(offers().length,1);
  assert.equal(current() ?? 3,3);
  assert.ok((await flare()).ok);
  await takeGroupRest({sourceIds:["c"],longRest:false});
  assert.equal(current(),2);
  await takeGroupRest({sourceIds:["c"],longRest:true});
  assert.equal(current(),3);
  meta("c").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  assert.equal(offers().length,0);
});
test("CH7f · la reazione guidata passa bersaglio e danno alla Collera, senza seconda spesa",async()=>{
  const calls=[];
  const request={element:"lightning",save:"passed",roll:7};
  const result=await useReactionFeature({sourceId:"c",featureId:"chierico-dominio-della-tempesta-collera-della-tempesta",
    visualTargetIds:["e"],wrath:request,runtime:{tempestWrath:(...args)=>{calls.push(args);return "Ok";}}});
  assert.ok(result.ok);
  assert.deepEqual(calls,[["c","e",request]]);
});

const {pcAttackBreathActionsForCard,pcAttackResolvedAction,buildPcAttackAreaMutation}=await import("../src/pcAttackCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
const turn={...state,current:1};
test("CH7h · Corona impiega un’azione per avviarla e una per congedarla. Annulla ripristina l’aura",async()=>{
  await setup(17);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  await activateClassFeature({sourceId:"c",featureId:CORONA});
  const aura=()=>meta("c").classFeatureState.instances.find(i=>i.featureId===CORONA);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,CORONA);
  const close=()=>deactivateClassFeature("c",aura().instanceId,{voluntary:true});
  await assert.rejects(close,/Azione/);
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,round:2}});
  await close();
  assert.ok(!aura());
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,CORONA);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(aura());
  await close();
});
test("CH7h · il promemoria richiede l’effetto dell’area sul bersaglio e un danno pertinente",()=>{
  const marked=(id,active=true)=>inCorona({conditions:{instances:[{effectId:id,active}]}});
  assert.equal(marked(CORONA),false);
  assert.equal(marked(CORONA+":area",false),false);
  assert.match(coronaNote(marked(CORONA+":area"),["bludgeoning","fire"]),/Svantaggio/);
  assert.match(coronaNote(true,["radiant"]),/Svantaggio/);
  assert.equal(coronaNote(true,["cold"]),"");
  assert.equal(coronaNote(false,["fire"]),"");
});
const dawn=()=>pcAttackBreathActionsForCard(meta("c").initiativeCard).find(a=>a.source.featureId===DAWN);
const uses=()=>meta("c").classFeatureState?.resources?.[CLERIC_CHANNEL]?.current ?? 2;
test("CH7g · Fulgore usa il livello da Chierico, un’azione e un solo Incanalare per l’intera area",async()=>{
  await setup(1);
  assert.equal(dawn(),undefined);
  await setup();
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  meta("c").initiativeCard.characterBuild.push({classId:"guerriero",level:4});
  const action=dawn();
  assert.equal(action.components[0].formula,"2d10+6");
  assert.equal(pcAttackResolvedAction(action).area.sizeFeet,30);
  const old=meta("a").hp;
  const plan=()=>buildPcAttackAreaMutation({sourceItem:items[0],turnState:turn,action,attackInstanceId:"dawn",
    componentAmounts:{c1:15},members:[{item:items[1],outcome:"passed"},{item:items[2],outcome:"failed"}]});
  const p=plan();
  assert.deepEqual(p.causality.save,{ability:"con",dc:15});
  requireAppliedEffectsMutation(await runEffectsMutation(p.operations,p.options));
  assert.equal(meta("a").hp,old-7);
  assert.equal(meta("e").hp,15);
  assert.equal(uses(),1);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,DAWN);
  assert.throws(plan,/Azione/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("a").hp,old);
  assert.equal(meta("e").hp,30);
  assert.equal(uses(),2);
  assert.doesNotThrow(plan);
});
test("CH7g · anche senza danni richiede e consuma l’azione",async()=>{
  await setup();
  const use=()=>activateClassFeature({sourceId:"c",featureId:DAWN});
  await assert.rejects(use,/turno/);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  await use();
  assert.equal(uses(),1);
  assert.equal(meta("e").hp,30);
  await assert.rejects(use,/Azione/);
  assert.equal(uses(),1);
});
