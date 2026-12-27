import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk,setRole } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
const runtime=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const wild="barbaro-cammino-della-magia-selvaggia";
const awareness=wild+"-consapevolezza-magica";
const turn={order:["b","t"],current:0,round:4};
const setTurn=state=>sdk.scene.setMetadata({[ID+"/state"]:state});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function scene(level=3,features=[awareness]) {
  const initiativeCard={characterBuild:[{classId:"barbaro",level,subclassId:wild}],
    classFeaturesConfigured:true,enabledClassFeatureIds:["barbaro-ira",...features]};
  await reset([token("b",{initiativeCard,inInitiative:true,attitude:"pc"}),
    token("t",{attitude:"pc",[ID+"/spells"]:[{spellId:"bless"}],inInitiative:true})]);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  sdk.scene.items.getItemBounds=async([id])=>{
    const x=items.find(i=>i.id===id).position.x;
    return {center:{x,y:0},min:{x:x-50,y:-50},max:{x:x+50,y:50},width:100,height:100};
  };
  await setTurn(turn);
}
const use=(featureId=awareness,options={})=>runtime.activateClassFeature({sourceId:"b",featureId,...options});
const uses=id=>meta("b").classFeatureState?.resources?.[id+"-usi"]?.current;
test("BA9b1 · rileva solo le scuole entro 18 m, consuma azione e uso, scade al prossimo fine turno",async()=>{
  await scene();
  await setTurn({...turn,current:1});
  await assert.rejects(use(),/turno/);
  await setTurn(turn);
  await use();
  assert.equal(uses(awareness),1);
  assert.equal(meta("b").pcAttackState.monkTurn.actionFeature,awareness);
  assert.match(JSON.stringify(meta("b").conditions),/turn-end.*next-turn/);
  await assert.rejects(use(),/usata|attiva/);
  items[1].position.x=1200;
  assert.deepEqual(await runtime.magicSchoolsNearby("b"),["t · Ammaliamento"]);
  items[1].position.x=1500;
  assert.deepEqual(await runtime.magicSchoolsNearby("b"),[]);
  await undo();
  assert.equal(uses(awareness),undefined);
  assert.equal(meta("b").pcAttackState?.monkTurn,undefined);
  await assert.rejects(runtime.magicSchoolsNearby("b"),/attiva/);
});

const bolster=wild+"-magia-corroborante", lock=bolster+"-ricezione";
const caster={classId:"mago",level:3};
const restore=(slotLevel=2,value=2,target="t",slotPact=false)=>use(bolster,{
  choiceId:"recupero-slot",targetIds:[target],value,slotLevel,slotPact});
function depleted(id,pool="spell-slot-2") {
  meta(id).classFeatureState={resources:{[pool]:{current:0,maximum:2}}};
}
test("BA9b2 · recupero sul destinatario, limite del d3, annullamento e riposo del destinatario",async()=>{
  await scene(6,[bolster]);
  meta("t").initiativeCard={characterBuild:[caster]};
  depleted("t");
  await assert.rejects(restore(2,1),/d3/);
  await assert.rejects(restore(1,2),/slot/);
  assert.equal(uses(bolster),undefined);
  await restore();
  const slots=()=>meta("t").classFeatureState.resources;
  assert.equal(slots()["spell-slot-2"].current,1);
  assert.equal(slots()[lock].current,0);
  assert.equal(uses(bolster),2);
  assert.equal(meta("b").pcAttackState.monkTurn.actionFeature,bolster);
  assert.ok(!meta("b").classFeatureState.instances?.length);
  assert.doesNotMatch(JSON.stringify(meta("t").conditions),/Corroborante/);
  await undo();
  assert.equal(slots()["spell-slot-2"].current,0);
  assert.equal(slots()[lock],undefined);
  assert.equal(uses(bolster),undefined);
  await restore();
  await setTurn({...turn,round:5});
  await runtime.resetClassFeatureResources("b");
  await runtime.shortRestClassFeatureResources("t");
  await assert.rejects(restore(),/lungo/);
  await runtime.takeGroupRest({sourceIds:["t"],longRest:true});
  assert.equal(slots()[lock].current,1);
});
test("BA9b2 · sul Barbaro multiclasse ripristina lo slot del Patto senza sovrascrivere la spesa",async()=>{
  await scene(6,[bolster]);
  meta("b").initiativeCard.characterBuild.push({classId:"warlock",level:3});
  depleted("b","spell-slot-pact");
  await restore(2,3,"b",true);
  assert.equal(uses(bolster),3);
  assert.equal(meta("b").classFeatureState.resources["spell-slot-pact"].current,1);
  assert.equal(meta("b").classFeatureState.resources[lock].current,0);
  await runtime.shortRestClassFeatureResources("b");
  assert.equal(meta("b").classFeatureState.resources[lock].current,0);
  await runtime.resetClassFeatureResources("b");
  assert.equal(meta("b").classFeatureState.resources[lock].current,1);
});

test("BA9b2 · console e scheda distinguono slot, Patto e bonus a durata",async()=>{
  const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
  const {CLASS_FEATURE_BY_ID}=await import("../src/classFeatureCatalog.js");
  const feature=CLASS_FEATURE_BY_ID.get(bolster),form=pcAttackFeatureForm(feature);
  const request=benefit=>pcAttackFeatureRequest(feature,form,{benefit,value:3},{sourceId:"b",targetIds:["t"]});
  assert.equal(request("patto-2").params.slotPact,true);
  assert.equal(request("slot-3").params.slotLevel,3);
  assert.ok(request("patto-4").error);
  await scene(6,[bolster]);
  await runtime.activateClassFeature(request("bonus-d20").params);
  assert.equal(meta("b").classFeatureState.instances[0].expiresRound,103);
  assert.equal(meta("b").pcAttackState.monkTurn.actionFeature,bolster);
  assert.match(JSON.stringify(meta("t").conditions),/bonus-d20/);
  await assert.rejects(restore(),/usata/);
});

test("BA9b3 · d3 facoltativo una sola volta sul totale, 1 naturale e critico invariati",async()=>{
  const {bolstered,bolsteredTotal}=await import("../src/barbarianWild.js");
  const {naturalOutcome}=await import("../src/pcAttackTargetFactsCore.js");
  await scene(6,[bolster]);
  await use(bolster,{choiceId:"bonus-d20",targetIds:["t"]});
  const pills=meta("t").conditions.instances;
  assert.ok(bolstered([...pills,...pills]));
  const {getConditionInstances}=await import("../src/conditions.js");
  assert.ok(bolstered(getConditionInstances(meta("t").conditions)));
  assert.ok(!bolstered([{effectId:bolster,condition:"Magia Corroborante: Recupero slot"}]));
  assert.ok(!bolstered(pills.map(c=>({...c,active:false}))));
  assert.ok(!bolstered(pills.map(c=>({...c,choiceId:"recupero-slot"}))));
  assert.equal(bolsteredTotal(7,""),7);
  assert.equal(bolsteredTotal(7,4),null);
  assert.equal(bolsteredTotal(null,2),null);
  assert.equal(bolsteredTotal(-1,3),2);
  meta("b").initiativeCard.armorClass=20;
  const outcome=(d20,d3)=>naturalOutcome(d20,{targetItem:items[0],critical:19,attackBonus:bolsteredTotal(5,d3)});
  assert.equal(outcome(13,1),"miss");
  assert.equal(outcome(13,2),"hit");
  assert.equal(outcome(18,3),"hit");
  assert.equal(outcome(19,1),"critical");
  assert.equal(outcome(1,3),"miss");
  await undo();
  assert.ok(!bolstered(meta("t").conditions?.instances));
});

const surge=wild+"-impeto-selvaggio";
async function raging(choice) {
  await scene(10,[surge]);
  meta("b").initiativeCard.abilityModifiers={con:3};
  await use("barbaro-ira",{autoChoiceIds:{[surge]:choice},autoChoiceValues:{[surge]:8}});
  const instance=meta("b").classFeatureState.instances.find(i=>i.featureId===surge);
  return {sourceId:"b",instanceId:instance.instanceId};
}
test("MG4b16 · Viti Oscure sul Barbaro Abiuratore consuma la riserva senza riaprire l’Impeto",async()=>{
  const request=await raging("1"),actor=meta("b"),ward="mago-interdizione-arcana-pf";
  actor.initiativeCard.characterBuild.push({classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"});
  actor.initiativeCard.abilityModifiers.int=4;
  actor.initiativeCard.enabledClassFeatureIds.push("mago-scuola-di-abiurazione-interdizione-arcana");
  actor.classFeatureState.resources[ward]={current:10,maximum:22};
  const apply=()=>runtime.resolveWildSave({...request,saves:[{id:"b",save:"failed"}],roll:9});
  await apply();
  assert.equal(meta("b").tempHp,8);
  assert.equal(meta("b").classFeatureState.resources[ward].current,1);
  await assert.rejects(apply(),/risol|esaur/);
  await undo();
  assert.equal(meta("b").classFeatureState.resources[ward].current,10);
  await apply();
});

test("MG4b16 · Viti Oscure lascia intatta la riserva di chi supera il tiro",async()=>{
  const request=await raging("1");
  items.push(token("a",{hp:30,hpMax:30}));
  const ward="mago-interdizione-arcana-pf";
  const equip=(target,current)=>{
    target.initiativeCard={...target.initiativeCard,characterBuild:[{classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"}],abilityModifiers:{int:4}};
    target.classFeatureState={resources:{[ward]:{current,maximum:22}}};
  };
  for(const id of ["t","a"]) equip(meta(id),6);
  await runtime.resolveWildSave({...request,saves:[{id:"t",save:"failed"},{id:"a",save:"passed"}],roll:11});
  assert.equal(meta("t").hp,295);
  assert.deepEqual(["t","a"].map(id=>meta(id).classFeatureState.resources[ward].current),[0,6]);
  await undo();
  assert.equal(meta("t").hp,300);
  assert.equal(meta("t").classFeatureState.resources[ward].current,6);
});

test("BA9b4 · Viti Oscure una volta, danno comune, esiti distinti e Annulla",async()=>{
  const request=await raging("1");
  items.push(token("a",{hp:30,hpMax:30}));
  assert.equal(meta("b").tempHp,8);
  const preview=await runtime.wildSavePreview(request);
  assert.equal(preview.dc,15);
  assert.equal(preview.initial,true);
  const saves=[{id:"t",save:"failed"},{id:"a",save:"passed"}];
  await assert.rejects(runtime.resolveWildSave({...request,saves,roll:11,choice:"8"}),/cambiato/);
  const apply=(roll=11)=>runtime.resolveWildSave({...request,saves,roll});
  await assert.rejects(apply(13),/d12/);
  await apply();
  assert.equal(meta("t").hp,289);
  assert.equal(meta("a").hp,30);
  assert.equal(meta("b").pcAttackState.monkTurn.bonus,"rage");
  await assert.rejects(apply(),/risol|esaur/);
  await undo();
  assert.equal(meta("t").hp,300);
  assert.equal(meta("b").tempHp,8);
  await apply();
});
test("BA9b4 · Dardo iniziale, Accecato fino al prossimo inizio, nuova azione bonus solo nel proprio turno",async()=>{
  const request=await raging("8");
  const apply=(save="failed")=>runtime.resolveWildSave({...request,saves:[{id:"t",save}],roll:5});
  items[1].position.x=900;
  await assert.rejects(apply(),/9 m/);
  items[1].position.x=100;
  await apply();
  assert.equal(meta("t").hp,295);
  const blind=meta("t").conditions.instances.find(c=>c.condition==="Accecato");
  assert.equal(blind.expiry.actorId,"b");
  assert.equal(blind.expiry.mode,"turn-start");
  await assert.rejects(apply(),/bonus/);
  await setTurn({...turn,current:1});
  await assert.rejects(apply(),/turno/);
  await setTurn({...turn,round:5});
  await apply("passed");
  assert.equal(meta("t").hp,295);
  assert.equal(meta("b").pcAttackState.monkTurn.bonus,"wildSurge");
  await undo();
  await runtime.deactivateClassFeature("b",meta("b").classFeatureState.instances.find(i=>i.featureId==="barbaro-ira").instanceId);
  await assert.rejects(apply(),/Ira/);
});

test("BA9b4 · applica resistenza, PF temporanei e immunità ad Accecato senza ripetere una richiesta",async()=>{
  const request=await raging("8");
  meta("t").initiativeCard={monster:{conditionImmunities:["Accecato"]},damageDefenses:{resistances:["radiant"]}};
  meta("t").tempHp=1;
  const {initial,turnKey}=await runtime.wildSavePreview(request);
  const apply=()=>runtime.resolveWildSave({...request,initial,turnKey,saves:[{id:"t",save:"failed"}],roll:5});
  await apply();
  assert.equal(meta("t").hp,299);
  assert.doesNotMatch(JSON.stringify(meta("t").conditions || {}),/Accecato/);
  await setTurn({...turn,round:5});
  await assert.rejects(apply(),/cambiato/);
  assert.equal(meta("t").hp,299);
});

const place=(result,x)=>runtime.placeClassFeatureVisual({sourceId:"b",featureId:surge+"-risultato-"+result,position:{x,y:0}});
test("BA9b5 · il teletrasporto richiede il risultato, niente passeggeri e massimo 9 m",async()=>{
  await raging("2");
  await assert.rejects(place(2,700),/9 m/);
  await assert.rejects(place(3,100),/Impeto/);
  await assert.rejects(runtime.placeClassFeatureVisual({sourceId:"b",featureId:surge+"-risultato-2",
    position:{x:200,y:0},targetIds:["t"]}),/solo/);
  assert.equal(items[0].position.x,0);
});
test("BA9b5 · spirito entro 1,5 m da una creatura, scoppio al cambio turno, TS e Annulla",async()=>{
  await raging("3");
  items[1].position.x=500;
  await assert.rejects(place(3,300),/1,5/);
  await place(3,600);
  const {instanceId,turnKey}=meta("b").wildSpirit;
  assert.equal(await runtime.burstPlacedFeature("b",{turnKey}),false);
  await setTurn({...turn,current:1});
  assert.equal(await runtime.burstPlacedFeature("b",{turnKey:"other"}),true);
  assert.equal(await runtime.burstPlacedFeature("b",{turnKey:"other"}),false);
  assert.deepEqual(meta("b").wildSpirit.targets.map(t=>t.id),["t"]);
  items[1].position.x=1800;
  const resolve=saves=>runtime.resolveWildSpirit({sourceId:"b",instanceId,saves,roll:6});
  await assert.rejects(resolve([]),/TS/);
  await resolve([{id:"t",save:"failed"}]);
  assert.equal(meta("t").hp,294);
  assert.ok(!meta("b").wildSpirit);
  await assert.rejects(resolve([{id:"t",save:"failed"}]),/spirito/i);
  await undo();
  assert.equal(meta("t").hp,300);
  assert.equal(meta("b").wildSpirit.instanceId,instanceId);
  await resolve([{id:"t",save:"passed"}]);
  assert.equal(meta("t").hp,300);
});

test("BA9b6 · Arma Infusa dura fino alla fine dell’Ira e offre il lancio solo per l’arma scelta",async()=>{
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  const attacks=createPcAttackRuntime({postDamage:async()=>[],refreshLabels:async()=>{},emitFeature:async()=>{}});
  const request=await raging("4");
  const sword={kind:"attack",targetMode:"selection",label:"Spada",range:"melee",id:"sword",attackBonus:6,
    components:[{type:"slashing",formula:"1d8+3"}]};
  meta("b").initiativeCard.quickActions=[sword,{...sword,id:"axe",label:"Ascia"},{...sword,id:"fist",monkWeapon:"unarmed"}];
  const infuse=weaponId=>runtime.infuseWildWeapon({...request,weaponId});
  await assert.rejects(infuse("fist"),/arma/i);
  await infuse("sword");
  await assert.rejects(infuse("axe"),/scelta/);
  const load=id=>attacks.getPcAttackPresentation("b",id);
  const {action,picker}=await load("sword");
  assert.equal(action.components[0].type,"force");
  assert.equal(action.magical,true);
  assert.equal((await load("axe")).action.components[0].type,"slashing");
  assert.equal(meta("b").initiativeCard.quickActions[0].components[0].type,"slashing");
  const thrown=picker.find(a=>a.label.includes("Spada") && /lancio/i.test(a.label)).actionId;
  assert.deepEqual((await load(thrown)).action.rangeFeet,{normal:20,long:60});
  await undo();
  assert.equal((await load("sword")).action.components[0].type,"slashing");
  await infuse("sword");
  await setTurn({...turn,round:5});
  const {sceneIdentity,action:expectedAction}=await load(thrown);
  assert.equal(expectedAction.range,"ranged");
  assert.equal(expectedAction.components[0].type,"force");
  await attacks.executePcAttack({sourceId:"b",targetId:"t",actionId:thrown,sceneIdentity,expectedAction,
    outcome:"hit",expectedDefenses:{},componentAmounts:{c1:8}});
  assert.equal(meta("t").hp,292);
  await runtime.deactivateClassFeature("b",meta("b").classFeatureState.instances.find(i=>i.featureId==="barbaro-ira").instanceId);
  await assert.rejects(load(thrown),/arma|azione/i);
  assert.equal((await load("sword")).action.components[0].type,"slashing");
});

test("BA9b7 · il d6 risponde al colpo, mai al mancato, con un solo comando anche al reinvio",async()=>{
  await raging("5");
  meta("t").initiativeCard={quickActions:[{id:"axe",kind:"attack",targetMode:"selection",label:"Ascia",range:"ranged",
    attackBonus:7,components:[{type:"force",formula:"1d8+4"}]}]};
  await setTurn({...turn,current:1});
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  const attacks=createPcAttackRuntime({postDamage:async()=>[],refreshLabels:async()=>{},emitFeature:async()=>{}});
  const {sceneIdentity}=await attacks.getPcAttackPresentation("t","axe");
  const strike=outcome=>attacks.executePcAttack({sourceId:"t",targetId:"b",actionId:"axe",sceneIdentity,
    attackInstanceId:"wild-"+outcome,outcome,componentAmounts:outcome==="miss"?{}:{c1:8}});
  await strike("miss");
  assert.equal(meta("t").hp,300);
  const result=await strike("critical");
  const damage=300-meta("t").hp;
  assert.ok(damage>=1 && damage<=6);
  assert.ok(result.followUps.some(t=>t.includes("Ritorsione della Forza")));
  assert.equal(meta("b").hp,292);
  assert.equal((await strike("critical")).duplicate,true);
  assert.equal(meta("t").hp,300-damage);
  await undo();
  assert.equal(meta("t").hp,300);
  assert.equal(meta("b").hp,300);
});

test("BA9b8 · Luci Protettive +1 al Barbaro e agli alleati entro 3 m, fino alla fine dell’Ira",async()=>{
  const {collectActiveClassFeatureAuras,classFeatureAuraTargetIds}=await import("../src/classFeatureAuraCore.js");
  const {targetArmorClassEffects}=await import("../src/pcAttackTargetFactsCore.js");
  const {CLASS_FEATURE_BY_ID}=await import("../src/classFeatureCatalog.js");
  const {buildCircleArea}=await import("../src/aoeGeometryCore.js");
  await raging("6");
  items.push(token("a",{attitude:"enemy"}),token("neutral",{attitude:"neutral"}));
  const metaKey=ID+"/meta",auras=()=>collectActiveClassFeatureAuras(items,{metaKey,featureById:CLASS_FEATURE_BY_ID});
  const aura=auras().find(a=>a.featureId===surge);
  assert.equal(aura.radiusMeters,3);
  assert.equal(aura.targetEffect.mechanics.armorClass.bonus,1);
  assert.equal(targetArmorClassEffects(meta("b")).find(e=>e.name.includes("Luci")).bonus,1);
  const area=buildCircleArea({x:0,y:0},{x:2,y:0},1,{x:0,y:0});
  const affected=()=>classFeatureAuraTargetIds({aura,area,metaKey,candidates:items.map(item=>({
    item,bounds:{min:{x:item.position.x,y:0},max:{x:item.position.x+1,y:1}}}))});
  assert.deepEqual(affected(),["t"]);
  items[1].position.x=5;
  assert.deepEqual(affected(),[]);
  await runtime.deactivateClassFeature("b",meta("b").classFeatureState.instances.find(i=>i.featureId==="barbaro-ira").instanceId);
  assert.equal(auras().length,0);
  assert.equal(targetArmorClassEffects(meta("b")).length,0);
});
test("BA9b8 · Rampicanti raddoppia il costo solo dentro l’area, per nemici a terra",async()=>{
  const {wildTerrainAreas}=await import("../src/barbarianWildTerrain.js");
  const {movementCostForSegment}=await import("../src/speedCheckCore.js");
  await raging("7");
  const areas=(extra={})=>wildTerrainAreas({items,target:items[1],dpi:100,scale:{multiplier:1.5,unit:"m"},
    boundsById:new Map([["b",{min:{x:0,y:0},max:{x:100,y:100}}]]),...extra});
  assert.equal(areas().length,0);
  items.push(token("neutral",{attitude:"neutral"}));
  const {collectActiveClassFeatureAuras,classFeatureAuraTargetIds}=await import("../src/classFeatureAuraCore.js");
  const {CLASS_FEATURE_BY_ID}=await import("../src/classFeatureCatalog.js");
  const {buildCircleArea}=await import("../src/aoeGeometryCore.js");
  const metaKey=ID+"/meta";
  const [aura]=collectActiveClassFeatureAuras(items,{metaKey,featureById:CLASS_FEATURE_BY_ID});
  assert.equal(aura.radiusMeters,4.5);
  meta("t").attitude="enemy";
  const area=buildCircleArea({x:0,y:0},{x:3,y:0},1,{x:0,y:0});
  assert.deepEqual(classFeatureAuraTargetIds({aura,area,metaKey,candidates:items.map(item=>({
    item,bounds:{min:{x:0,y:0},max:{x:1,y:1}}}))}),["t"]);
  assert.equal(areas().length,1);
  const cost=movementCostForSegment({terrainModifiers:areas(),beforePosition:{x:50,y:50},afterPosition:{x:550,y:50},movedCells:5});
  assert.equal(cost.chargedCells,8);
  assert.equal(areas({movementImmunities:["difficult-terrain"]}).length,0);
  assert.equal(areas({activeMode:"fly"}).length,0);
  assert.equal(areas({target:items[0]}).length,0);
  await runtime.deactivateClassFeature("b",meta("b").classFeatureState.instances.find(i=>i.featureId==="barbaro-ira").instanceId);
  assert.equal(areas().length,0);
});

const control=wild+"-impeto-controllato";
test("BA9b9 · due d8 solo dal 14°, tra gli esiti tirati o libero sul doppio, prima di spendere Ira",async()=>{
  const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
  const {CLASS_FEATURE_BY_ID}=await import("../src/classFeatureCatalog.js");
  const rage=CLASS_FEATURE_BY_ID.get("barbaro-ira");
  const form=pcAttackFeatureForm(rage,{enabledIds:[surge,control]});
  assert.equal(form.fields.filter(f=>f.id.startsWith("wildDie")).length,2);
  const request=(a,b,id)=>pcAttackFeatureRequest(rage,form,{wildDie1:a,wildDie2:b,["auto:"+surge]:id},{sourceId:"b"});
  assert.match(request(3,5,"6").error,/due/);
  assert.match(request(3,9,"3").error,/d8/);
  const options=request(3,5,"5").params;
  await scene(13,[surge,control]);
  await assert.rejects(runtime.activateClassFeature(options),/Impeto Controllato/);
  await scene(14,[surge,control]);
  await assert.rejects(runtime.activateClassFeature({...options,wildDice:[3,6]}),/due/);
  assert.equal(uses("barbaro-ira"),undefined);
  await runtime.activateClassFeature(request(4,4,"5").params);
  assert.equal(meta("b").classFeatureState.instances.find(i=>i.featureId===surge).choiceId,"5");
});

test("BA9b9 · Viti Oscure richiede un d12 valido prima di pagare l’Ira anche con il doppio",async()=>{
  await scene(14,[control,surge]);
  const start=value=>use("barbaro-ira",{autoChoiceIds:{[surge]:"1"},autoChoiceValues:{[surge]:value},wildDice:[2,2]});
  await assert.rejects(start(13),/d12/);
  assert.equal(uses("barbaro-ira"),undefined);
  await start(10);
  assert.equal(meta("b").tempHp,10);
});

const unstable=wild+"-reazione-instabile";
test("BA9b10 · sostituisce un solo Impeto, fuori turno, e annulla insieme reazione, PF temporanei e vecchia aura",async()=>{
  const request=await raging("6");
  meta("b").initiativeCard.enabledClassFeatureIds.push(unstable);
  const rage=()=>meta("b").classFeatureState.instances.find(i=>i.featureId==="barbaro-ira");
  const old=structuredClone(rage());
  const charges=uses("barbaro-ira");
  await setTurn({...turn,current:1});
  const react=(trigger,extra={})=>runtime.useClassFeatureReaction({...request,featureId:unstable,
    choiceId:"1",value:7,trigger,...extra});
  await assert.rejects(react("other"),/danno|TS/);
  await assert.rejects(react("damage",{instanceId:"expired"}),/Impeto/);
  await assert.rejects(react("failed",{wildDice:[2,2]}),/Impeto Controllato/);
  await react("failed");
  assert.equal(uses("barbaro-ira"),charges);
  assert.equal(rage().instanceId,old.instanceId);
  assert.equal(rage().expiresRound,old.expiresRound);
  const active=()=>meta("b").classFeatureState.instances.filter(i=>i.featureId===surge);
  assert.equal(active().length,1);
  assert.equal(active()[0].choiceId,"1");
  assert.equal(active()[0].parentInstanceId,rage().instanceId);
  assert.equal(meta("b").tempHp,7);
  assert.doesNotMatch(JSON.stringify(meta("b").conditions),/Luci Protettive/);
  assert.match(JSON.stringify(meta("b").conditions),/Reazione usata/);
  await assert.rejects(react("damage",{instanceId:active()[0].instanceId}),/reazione/i);
  await undo();
  assert.equal(active()[0].choiceId,"6");
  assert.equal(meta("b").tempHp??0,0);
  assert.doesNotMatch(JSON.stringify(meta("b").conditions),/Reazione usata/);
  assert.match(JSON.stringify(meta("b").conditions),/Luci Protettive/);
});
test("BA9b10 · Impeto Controllato anche sulla reazione e nuova risoluzione immediata del Dardo",async()=>{
  await scene(14,[surge,control,unstable]);
  await use("barbaro-ira",{autoChoiceIds:{[surge]:"4"}});
  const active=()=>meta("b").classFeatureState.instances.find(i=>i.featureId===surge);
  await setTurn({...turn,current:1});
  const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
  const {CLASS_FEATURE_BY_ID}=await import("../src/classFeatureCatalog.js");
  const feature=CLASS_FEATURE_BY_ID.get(unstable);
  const form=pcAttackFeatureForm(feature,{enabledIds:[surge,unstable,control],active:{[surge]:[active()]}},{reaction:{inCombat:true}});
  const req=choice=>pcAttackFeatureRequest(feature,form,{choice,wildDie1:6,wildDie2:8,trigger:"damage"},{sourceId:"b"});
  assert.match(req("4").error,/due/);
  await runtime.useClassFeatureReaction(req("8").params);
  assert.equal(active().choiceId,"8");
  await runtime.resolveWildSave({sourceId:"b",instanceId:active().instanceId,saves:[{id:"t",save:"failed"}],roll:3});
  assert.equal(meta("t").hp,297);
});

test("BA9b11 · avviso dopo il danno e promemoria ai TS solo con Impeto collegato e reazione libera",async()=>{
  const {reactionPromptCandidates}=await import("../src/reactionPromptView.js");
  const {classSaveHints}=await import("../src/barbarianCore.js");
  const {instanceId}=await raging("6");
  const prompt=(phase="after",target="b")=>reactionPromptCandidates({items,state:turn,event:{
    trigger:"damage",attackerId:"t",targetIds:[target],attackRoll:false}},phase).find(c=>c.featureId===unstable);
  const hint=()=>classSaveHints(meta("b")).wis || "";
  assert.equal(prompt(),undefined);
  assert.doesNotMatch(hint(),/Reazione Instabile/);
  meta("b").initiativeCard.enabledClassFeatureIds.push(unstable);
  assert.equal(prompt()?.flow,"feature-sheet");
  assert.match(hint(),/Reazione Instabile/);
  assert.equal(prompt("before"),undefined);
  assert.equal(prompt("after","t"),undefined);
  await runtime.useClassFeatureReaction({sourceId:"b",featureId:unstable,instanceId,trigger:"damage",choiceId:"7"});
  assert.equal(prompt(),undefined);
  assert.doesNotMatch(hint(),/Reazione Instabile/);
  await undo();
  assert.ok(prompt());
  meta("b").classFeatureState.instances.find(i=>i.featureId===surge).parentInstanceId="scaduta";
  assert.equal(prompt(),undefined);
  assert.doesNotMatch(hint(),/Reazione Instabile/);
});

test("E4 · le scansioni richiedono il GM, l’istanza attuale e la griglia, anche senza risultati",async()=>{
  await scene();await use();
  const id=meta("b").classFeatureState.instances.find(i=>i.featureId===awareness).instanceId;
  const scan=()=>runtime.magicSchoolsNearby("b",id);
  await assert.rejects(runtime.magicSchoolsNearby("b","old"),/attiva/);
  setRole("PLAYER");
  try {await assert.rejects(scan(),/GM/);} finally {setRole("GM");}
  assert.deepEqual(await scan(),await scan());
  assert.equal(uses(awareness),1);
  sdk.scene.grid.getDpi=async()=>0;
  await assert.rejects(scan(),/scala/i);
});
