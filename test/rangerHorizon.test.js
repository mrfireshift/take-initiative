import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const runtime=await import("../src/classFeatureRuntime.js");
const horizon="ranger-viandante-dell-orizzonte",slayer="ranger-uccisore-di-mostri";
const portal=horizon+"-individuazione-dei-portali",planar=horizon+"-combattente-planare",ethereal=horizon+"-passo-etereo";
const prey=slayer+"-preda-dell-uccisore";
const key=ID+"/meta",turn={round:3,current:0,order:["r","t","u"]};
const bow={id:"bow",kind:"attack",label:"Arco",range:"ranged",components:[{type:"piercing",formula:"1d8+4"}]};
async function scene(subclassId=horizon,level=11) {
  const ranger=token("r",{attitude:"pc",inInitiative:true,initiativeCard:{quickActions:[bow],
    characterBuild:[{classId:"ranger",subclassId,level}],abilityModifiers:{dex:4,wis:3}}});
  await reset([ranger,token("t",{hp:42,hpMax:50}),token("u",{hp:10,hpMax:10})]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
}
const activate=(featureId,targetIds=[])=>runtime.activateClassFeature({sourceId:"r",featureId,targetIds});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
test.after(cleanup);
test("R8a · Individuazione dei Portali usa l’azione, mostra solo distanza e direzione, recupera con riposo breve",async()=>{
  await scene();
  items[1].position.x=500;
  items[2].position.y=-300;
  const {detectPortal}=await import("../src/rangerHorizon.js");
  sdk.player.getSelection=async()=>["t","r","u"];
  const detect=()=>detectPortal("r",sdk,runtime.activateClassFeature);
  const result=await detect();
  assert.match(result.rangerReport,/4,5 m.*alto/);
  assert.equal(meta("r").pcAttackState.monkTurn.actionFeature,portal);
  assert.equal(meta("r").classFeatureState.resources[portal+"-usi"].current,0);
  await assert.rejects(detect(),/usata|esaurit|disponibil|risors/i);
  await undo();
  assert.ok(!meta("r").pcAttackState?.monkTurn?.actionFeature);
  items[2].position.y=150000;
  items[1].position.x=-150000;
  assert.match((await detect()).rangerReport,/Nessun.*1,5 km/);
  await runtime.shortRestClassFeatureResources("r");
  assert.notEqual(meta("r").classFeatureState.resources[portal+"-usi"]?.current,0);
});
test("R8a · Passo Etereo e i due marchi usano il bonus, rispettano il turno e verificano la distanza",async()=>{
  for (const [mark,range,subclass] of [[planar,6,horizon],[prey,12,slayer]]) {
    await scene(subclass);
    items[1].position.x=(range+1)*100;
    await assert.rejects(activate(mark,["t"]),/portata/);
    items[1].position.x=range*100;
    await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
    await assert.rejects(activate(mark,["t"]),/turno/);
    await sdk.scene.setMetadata({[ID+"/state"]:turn});
    await activate(mark,["t"]);
    assert.ok(meta("r").pcAttackState.monkTurn.bonus);
    if (mark===planar) await assert.rejects(activate(ethereal),/bonus/);
    await undo();
    assert.ok(!meta("r").pcAttackState?.monkTurn?.bonus);
  }
  await scene();
  await activate(ethereal);
  assert.ok(meta("r").pcAttackState.monkTurn.bonus);
  assert.equal(meta("r").classFeatureState.resources[ethereal+"-usi"].current,0);
  await assert.rejects(activate(planar,["t"]),/bonus/);
});

const {buildPcAttackMutation,pcAttackPreview,pcAttackRiderOptions}=await import("../src/pcAttackCore.js");
const {effects}=await import("../test-support/sharedHpHarness.js");
const attack=(target=1,extra={})=>({sourceItem:items[0],targetItem:items[target],turnState:turn,action:bow,
  outcome:"hit",attackInstanceId:"shot",componentAmounts:{c1:10},amounts:{c1:10},...extra});
const hit=(id,amount,type="force")=>({id,amount,type});
const option=(s,id)=>pcAttackRiderOptions(s).find(o=>o.id===id);
test("R8b · il colpo planare converte l’intero attacco prima delle difese, consuma il marchio anche a zero, Annulla lo restituisce",async()=>{
  for (const [level,immune] of [[10,false],[11,true]]) {
    await scene(horizon,level);
    meta("t").initiativeCard={damageDefenses:{resistances:["piercing","cold"],immunities:immune?["force"]:[],vulnerabilities:[]}};
    await activate(planar,["t"]);
    const offered=option(attack(),planar);
    assert.deepEqual([offered.available,offered.mandatory,offered.dice],[true,true,level===10?"1d8":"2d8"]);
    assert.ok(!option(attack(2),planar)?.available);
    assert.match(pcAttackPreview(attack()).blocker,/Planare/);
    assert.throws(()=>buildPcAttackMutation(attack()),/Planare/);
    const miss=buildPcAttackMutation(attack(1,{outcome:"miss",componentAmounts:{}}));
    assert.ok(!miss.options.metadataPatches[0].fields.classFeatureState?.value);
    const s=attack(1,{riders:[hit(planar,7)],extras:[{type:"cold",amount:3}]});
    assert.equal(pcAttackPreview(s).total,immune?0:20);
    const plan=buildPcAttackMutation(s);
    assert.ok(plan.options.history.payload.damageComponents.every(d=>d.type==="force"));
    assert.equal(plan.causality.extras[0].type,"force");
    const result=await effects.runEffectsMutation(plan.operations,plan.options);
    assert.ok(result.committed,result.reason);
    assert.equal(meta("t").hp,immune?42:22);
    assert.ok(!meta("t").conditions?.instances?.some(c=>c.effectId===planar));
    assert.ok(!meta("r").classFeatureState.instances.some(c=>c.featureId===planar));
    await undo();
    assert.equal(meta("t").hp,42);
    assert.equal(option(attack(),planar).mandatory,true);
  }
});
test("R8b · il critico del Viandante raddoppia i dadi. Un altro turno non riusa il marchio",async()=>{
  await scene();
  await activate(planar,["t"]);
  const s=attack(1,{outcome:"critical",riders:[hit(planar,31)]});
  assert.equal(buildPcAttackMutation(s).change.afterHP,1);
  assert.throws(()=>buildPcAttackMutation({...s,riders:[hit(planar,33)]}),/4d8/);
  assert.throws(()=>buildPcAttackMutation({...s,turnState:{...turn,current:1}}),/turno/);
});
test("R8b · Preda obbligatoria sul primo colpo con arma di ciascun turno, anche altrui",async()=>{
  await scene(slayer);
  await activate(prey,["t"]);
  assert.throws(()=>buildPcAttackMutation(attack()),/Preda/);
  const s=attack(1,{riders:[hit(prey,3,"piercing")]});
  const first=buildPcAttackMutation(s);
  assert.equal(first.change.afterHP,29);
  meta("r").pcAttackState=first.options.metadataPatches[0].fields.pcAttackState.value;
  assert.equal(buildPcAttackMutation(attack()).change.afterHP,32);
  assert.equal(option(attack(),prey).available,false);
  const other=attack(1,{turnState:{...turn,current:1},useReaction:true});
  assert.equal(option(other,prey).mandatory,true);
  assert.throws(()=>buildPcAttackMutation({...other,riders:[hit(prey,7,"piercing")]}),/1d6/);
});

test("R8c · si può spostare la preda al turno seguente. Il riposo del bersaglio non scioglie il marchio",async()=>{
  for (const group of [false,true]) {
    await scene(slayer);
    await activate(prey,["t"]);
    const marked=id=>!!meta(id).conditions?.instances?.some(c=>c.effectId===prey);
    const targets=()=>meta("r").classFeatureState.instances.filter(i=>i.featureId===prey).flatMap(i=>i.targetIds);
    await assert.rejects(activate(prey,["u"]),/bonus/);
    await sdk.scene.setMetadata({[ID+"/state"]:{...turn,round:4}});
    await activate(prey,["u"]);
    assert.deepEqual(targets(),["u"]);
    assert.equal(marked("t"),false);
    assert.ok(marked("u"));
    await runtime.shortRestClassFeatureResources("u");
    assert.ok(marked("u"));
    if (group) await runtime.takeGroupRest({sourceIds:["r"],longRest:true});
    else await runtime.shortRestClassFeatureResources("r");
    assert.equal(marked("u"),false);
    assert.deepEqual(targets(),[]);
    await undo();
    assert.ok(marked("u"));
    assert.deepEqual(targets(),["u"]);
    await undo();
    assert.ok(marked("t"));
    assert.deepEqual(targets(),["t"]);
  }
});
test("R8c · un riposo chiude il marchio anche se la preda ha lasciato la scena, senza ripristinare altri usi",async()=>{
  await scene(slayer);
  await activate(prey,["t"]);
  const state=meta("r").classFeatureState;
  state.resources["spell-slot-1"]={current:0};
  await sdk.scene.items.deleteItems(["t"]);
  await runtime.shortRestClassFeatureResources("r");
  assert.equal(meta("r").classFeatureState.instances.length,0);
  assert.equal(meta("r").classFeatureState.resources["spell-slot-1"].current,0);
});

const distant=horizon+"-colpo-distante";
test("R8d · Colpo Distante tiene separati gli attacchi delle due azioni. Anche due mancati su bersagli diversi consentono il terzo",async()=>{
  for (const repeated of [false,true]) {
    await scene();
    meta("r").initiativeCard.characterBuild.push({classId:"guerriero",level:2});
    const shoot=(targetItem,monkMode="attack")=>{
      const result=buildPcAttackMutation(attack(1,{targetItem,monkMode,outcome:"miss",componentAmounts:{}}));
      meta("r").pcAttackState=result.options.metadataPatches[0].fields.pcAttackState.value;
      return result;
    };
    const third=token("v");
    shoot(items[1]);
    shoot(items[repeated?1:2]);
    assert.throws(()=>shoot(items[1],"distant"),/due bersagli|terzo/);
    if (!repeated) {
      shoot(third,"distant");
      assert.throws(()=>shoot(token("w"),"distant"),/già|terzo/);
    } else assert.throws(()=>shoot(third,"distant"),/due bersagli/);
    Object.assign(meta("r").pcAttackState.monkTurn,{surge:true,surgeAttacks:0});
    shoot(items[1],"surge");
    assert.throws(()=>shoot(third,"distant-surge"),/due bersagli/);
    shoot(items[2],"surge");
    assert.ok(shoot(third,"distant-surge").options.sceneMetadataPreconditions);
  }
});
test("R8d · prima di ogni attacco un solo salto del Viandante, senza passeggeri e solo nel suo turno",async()=>{
  const {distantStepTurn}=await import("../src/monkTurn.js");
  await scene();
  assert.throws(()=>distantStepTurn(items[0],{...turn,current:1}),/turno/);
  const step=()=>distantStepTurn(items[0],turn);
  meta("r").pcAttackState={monkTurn:step()};
  assert.throws(step,/attacco/);
  const shot=()=>buildPcAttackMutation(attack(1,{monkMode:"attack"})).options.metadataPatches[0].fields.pcAttackState.value;
  meta("r").pcAttackState=shot();
  meta("r").pcAttackState.monkTurn=step();
  meta("r").pcAttackState=shot();
  assert.throws(step,/attacchi/);
  await scene(horizon,10);
  assert.throws(step,/disponibile/);
});

const shunt = () => meta("r").conditions?.instances?.find(i => i.effectId === ethereal+"-rientro");
const endTurn = () => effects.advanceTurnBoundaryEffects(turn.order,[{phase:"end",actorId:"r",turnKey:"3:0:r"}]);

test("R8e · rientro nello spazio di una creatura, quota, danni da forza una sola volta e Annulla",async()=>{
  await scene();
  await activate(ethereal);
  await endTurn();
  const id=shunt()?.id;
  assert.ok(id);
  await assert.rejects(runtime.resolveEtherealReturn("r",id),/libero/);
  items[0].position.x=100;
  assert.equal((await runtime.etherealReturnPreview("r",id)).feet,5);
  await assert.rejects(runtime.resolveEtherealReturn("r",id,10),/distanza/i);
  assert.equal(meta("r").hp,300);
  await runtime.resolveEtherealReturn("r",id,5);
  assert.equal(meta("r").hp,290);
  assert.equal(shunt(),undefined);
  await assert.rejects(runtime.resolveEtherealReturn("r",id),/rientro/i);
  await undo();
  assert.ok(shunt());
  assert.equal(meta("r").hp,300);
  await scene();
  items[0].metadata[key].elevation=3;
  await activate(ethereal);
  await endTurn();
  assert.equal(shunt(),undefined);
});

test("R8e · rientro volontario usa l’azione, distingue gli oggetti e rispetta la resistenza",async()=>{
  await scene();
  items[1].layer="PROP";
  items[2].position.x=300;
  items[0].metadata[key].initiativeCard.damageDefenses={resistances:["force"]};
  await activate(ethereal);
  const instance=meta("r").classFeatureState.instances.find(i=>i.featureId===ethereal);
  await runtime.deactivateClassFeature("r",instance.instanceId,{voluntary:true});
  assert.equal(meta("r").pcAttackState.monkTurn.actionFeature,ethereal);
  assert.ok(shunt());
  items[0].position.x=100;
  await runtime.resolveEtherealReturn("r",shunt().id);
  assert.equal(meta("r").hp,295);
});

test("R8e · chi attacca o subisce un attacco da un altro piano riceve un avviso",async()=>{
  const {pcAttackTargetNotes}=await import("../src/pcAttackTurnActionCore.js");
  await scene();
  const notes=(source=0,target=1)=>pcAttackTargetNotes({attack:bow,sourceItem:items[source],targetItem:items[target],distance:()=>20}).join(" ");
  assert.doesNotMatch(notes(),/Etereo/);
  await activate(ethereal);
  assert.match(notes(),/Oltre 18/);
  assert.match(notes(1,0),/attraversare i piani/);
  assert.doesNotMatch(notes(0,0),/Etereo/);
});

const sense=slayer+"-percezione-del-cacciatore";
const inspectTarget=(protectedTarget=false)=>runtime.activateClassFeature({sourceId:"r",featureId:sense,targetIds:["t"],
  visibleTarget:true,protectedTarget});
test("R8f · Percezione del Cacciatore verifica la portata e spende un’azione e un uso",async()=>{
  await scene(slayer,3);
  items[1].position.x=1300;
  await assert.rejects(inspectTarget(),/portata|distanza|raggio|fuori/i);
  items[1].position.x=1200;
  meta("t").initiativeCard={damageDefenses:{immunities:["fire"],resistances:["slashing"],vulnerabilities:["cold"]},
    monster:{nonmagicalDefenses:{types:["slashing"],except:[]}}};
  await assert.rejects(activate(sense,["t"]),/visibile/);
  const {rangerReport}=await inspectTarget();
  assert.match(rangerReport,/fuoco/);
  assert.match(rangerReport,/taglienti.*non magici/);
  assert.match(rangerReport,/freddo/);
  assert.equal(meta("r").pcAttackState.monkTurn.actionFeature,sense);
  const remaining=()=>meta("r").classFeatureState.resources[sense+"-usi"].current;
  assert.equal(remaining(),2);
  await assert.rejects(inspectTarget(),/Azione/);
  await runtime.shortRestClassFeatureResources("r");
  assert.equal(remaining(),2);
  await runtime.takeGroupRest({sourceIds:["r"],longRest:true});
  assert.equal(remaining(),3);
});
test("R8f · la divinazione protetta appare priva di difese, minimo un uso, Annulla",async()=>{
  await scene(slayer,3);
  meta("r").initiativeCard.abilityModifiers.wis=-1;
  meta("t").initiativeCard={damageDefenses:{immunities:["fire"]}};
  const {rangerReport}=await inspectTarget(true);
  assert.doesNotMatch(rangerReport,/fuoco|divinazione/i);
  assert.equal(meta("r").classFeatureState.resources[sense+"-usi"].current,0);
  await undo();
  assert.ok(!meta("r").pcAttackState?.monkTurn?.actionFeature);
  meta("t")[ID+"/spells"]=[{spellId:"nondetection",active:true}];
  assert.equal((await inspectTarget()).rangerReport,rangerReport);
});

test("R8g · Difesa Soprannaturale solo dal 7° e solo sui TS imposti dalla preda attuale",async()=>{
  const {pcAttackTargetNotes}=await import("../src/pcAttackTurnActionCore.js");
  const {concentrationSaveWarningsForItems}=await import("../src/concentrationSaveReminderCore.js");
  const save=i=>pcAttackTargetNotes({attack:{save:"dex"},sourceItem:items[i],targetItem:items[0]}).join(" ");
  const concentration=id=>concentrationSaveWarningsForItems({items,changes:[{itemId:"r",damage:8,sourceId:id}],eventId:"c"})[0].notice.saveHint?.roll || "";
  await scene(slayer,6);
  await activate(prey,["t"]);
  assert.doesNotMatch(save(1),/1d6/);
  await scene(slayer,7);
  await activate(prey,["t"]);
  meta("r")[ID+"/concentration"]={bless:{instanceId:"bless-1",name:"Benedizione"}};
  assert.match(save(1),/Difesa Soprannaturale.*1d6/);
  assert.match(concentration("t"),/1d6/);
  assert.doesNotMatch(save(2),/1d6/);
  assert.doesNotMatch(concentration("u"),/1d6/);
  meta("r").initiativeCard.classFeaturesConfigured=true;
  meta("r").initiativeCard.enabledClassFeatureIds=[prey];
  assert.doesNotMatch(save(1),/1d6/);
});

test("R8h · Nemesi risponde al teletrasporto entro 18 m, senza offrire Controincantesimo",async()=>{
  const {reactionCandidates}=await import("../src/reactionCandidatesCore.js");
  await scene(slayer,11);
  const event={trigger:"teleport",casterId:"t"};
  const offers=(meters=18,options)=>reactionCandidates(event,{items,state:turn,distance:()=>meters,options}).candidates;
  assert.deepEqual(offers().map(c=>c.reactionId),["magic-users-nemesis"]);
  assert.equal(offers(18.01).length,0);
  assert.equal(offers(9,{triggers:{spellCast:false}}).length,0);
  meta("r").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  assert.equal(offers().length,0);
  await scene(slayer,10);
  assert.equal(offers().length,0);
});
test("R8h · Nemesi annulla solo il teletrasporto, rispetta la rinuncia, registra TS e consumo annullabile",async()=>{
  const {teleportChallenge}=await import("../src/rangerNemesis.js");
  await scene(slayer,11);
  const plan=answers=>teleportChallenge(sdk,"t","move",currentSceneEpoch(),{options:{},ask:async()=>answers.shift()});
  assert.equal((await plan([false])).operations.length,0);
  const passed=await plan([true,true]);
  assert.equal(passed.blocked,false);
  assert.ok(passed.operations.length);
  const failed=await plan([true,false]);
  assert.equal(failed.blocked,true);
  effects.requireAppliedEffectsMutation(await effects.runEffectsMutation(failed.operations,{
    sceneEpoch:currentSceneEpoch(),targetIds:["t",...failed.ids],kind:"class-feature",label:"Teletrasporto fallito"}));
  assert.equal(meta("r").classFeatureState.resources[slayer+"-nemesi-degli-incantatori-usi"].current,0);
  assert.ok(meta("r").conditions.instances.some(c=>c.condition==="Reazione usata"));
  assert.equal((await plan([true,false])).operations.length,0);
  await undo();
  assert.ok((await plan([true,false])).blocked);
});

test("E4 · un portale cambiato durante la misurazione non consuma l’uso",async()=>{
  await scene();
  const {detectPortal}=await import("../src/rangerHorizon.js");
  let reads=0;
  sdk.player.getSelection=async()=>[++reads===1?"t":"u"];
  await assert.rejects(detectPortal("r",sdk,runtime.activateClassFeature,["t"]),/selezione/i);
  assert.equal(meta("r").classFeatureState?.resources?.[portal+"-usi"],undefined);
  sdk.player.getSelection=async()=>["t"];
  sdk.scene.grid.getDpi=async()=>0;
  await assert.rejects(detectPortal("r",sdk,runtime.activateClassFeature,["t"]),/scala/);
});
