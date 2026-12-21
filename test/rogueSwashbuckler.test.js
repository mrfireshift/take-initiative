import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {executePcManeuver}=await import("../src/pcAttackExecution.js");
const {buildPcGrappleEndMutation}=await import("../src/pcAttackManeuverCore.js");
test.after(cleanup);
const sub="ladro-spadaccino",elegant=sub+"-manovra-elegante";
const turn={round:1,current:0,order:["r","t","u"]};
const start=current=>sdk.scene.setMetadata({[ID+"/state"]:{...turn,current}});
async function scene(level=17) {
  const initiativeCard={characterBuild:[{classId:"ladro",level,subclassId:sub}],abilityModifiers:{cha:3,str:2,dex:4}};
  await reset([token("r",{hp:25,inInitiative:true,initiativeCard,attitude:"pc"}),
    token("t",{hp:35,inInitiative:true,attitude:"enemy"}),token("u",{hp:25,inInitiative:true,attitude:"ally"})]);
  await start(0);
}
const item=id=>items.find(actor=>actor.id===id);
const use=()=>activateClassFeature({sourceId:"r",featureId:elegant});
const pill=(id,feature)=>meta(id).conditions?.instances?.find(i=>i.effectId===feature && i.active!==false);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("L8f · Manovra Elegante, soglia e bonus sul turno del Ladro",async()=>{
  await scene(12);
  await assert.rejects(use());
  await scene(13);
  await start(1);
  await assert.rejects(use(),/turno/);
  await start(0);
  await use();
  assert.equal(meta("r").pcAttackState.monkTurn.bonus,"elegant");
  assert.equal(pill("r",elegant).expiry.mode,"turn-end");
  await assert.rejects(use());
});
test("L8f · la prova di Lotta o Spinta, anche fallita, consuma il vantaggio una volta e si annulla",async()=>{
  for (const [kind,outcome] of [["grapple","failure"],["shove","success"]]) {
    await scene();
    await use();
    await executePcManeuver({sourceId:"r",targetId:"t",kind,outcome,effect:kind==="shove"?"prone":""});
    assert.equal(pill("r",elegant),undefined);
    assert.ok(!meta("r").classFeatureState.instances.some(i=>i.featureId===elegant));
    assert.equal(meta("r").pcAttackState.monkTurn.bonus,"elegant");
    await undo();
    assert.ok(pill("r",elegant));
    assert.ok(meta("r").classFeatureState.instances.some(i=>i.featureId===elegant));
  }
});
test("L8f · sfuggire alla presa consuma Manovra Elegante, il rilascio o un TS no",async()=>{
  await scene();
  await use();
  const hold={id:"presa",condition:"Afferrato",sourceId:"t",active:true};
  meta("r").conditions.instances.push(hold);
  const plan=(outcome,sourceId="r")=>buildPcGrappleEndMutation({sourceItem:item(sourceId),grappledItem:item("r"),
    items,outcome,instanceId:"presa",attackInstanceId:"escape",turnState:turn});
  assert.equal(plan("escape-failed").causality.maneuver.elegant,"r");
  assert.equal(plan("release","t").causality.maneuver.elegant,undefined);
  hold.escapeDC=14;
  assert.equal(plan("escaped").causality.maneuver.elegant,undefined);
});

const panache=sub+"-spavalderia";
const tryCharm=(targetId,persuasion=18,insight=13,choiceId="auto")=>activateClassFeature({
  sourceId:"r",targetIds:[targetId],featureId:panache,choiceId,contest:{persuasion,insight}});
test("L8g · Persuasione e Intuizione obbligatorie in console, la parità consuma l’azione senza effetto",async()=>{
  await scene(9);
  const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
  const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
  const feature=getClassFeatureDefinition(panache),form=pcAttackFeatureForm(feature,{});
  const read=values=>pcAttackFeatureRequest(feature,form,values,{sourceId:"r",targetIds:["t"]});
  assert.match(read({}).error,/Persuasione/);
  const request=read({persuasion:"11",insight:"11"});
  await activateClassFeature(request.params);
  assert.equal(pill("t",panache),undefined);
  assert.equal(meta("r").pcAttackState.monkTurn.actionFeature,panache);
  await assert.rejects(tryCharm("t"),/azione/i);
  await undo();
  assert.ok(!meta("r").pcAttackState?.monkTurn?.actionFeature);
});
test("L8g · ostile, svantaggio e niente AdO salvo contro il Ladro, senza sopprimere altre reazioni",async()=>{
  await scene();
  const {movementReactionEvents}=await import("../src/opportunityAttackCore.js");
  const {pcAttackTargetNotes}=await import("../src/pcAttackTurnActionCore.js");
  await tryCharm("t");
  assert.equal(pill("t",panache).condition,"Spavalderia");
  const notes=id=>pcAttackTargetNotes({attack:{range:"melee"},sourceItem:item("t"),targetItem:item(id)}).join(" ");
  assert.match(notes("u"),/Spavalderia.*svantaggio/);
  assert.doesNotMatch(notes("r"),/Spavalderia/);
  const move=id=>movementReactionEvents({mover:item(id),path:[{x:1,y:0},{x:3,y:0}],others:[item("t")],
    distance:(_a,b)=>b.position.x*1.5}).some(e=>e.trigger==="move-leave");
  assert.equal(move("u"),false);
  assert.equal(move("r"),true);
  await undo();
  assert.equal(move("u"),true);
});
test("L8g · la variante non ostile affascina, l’atteggiamento si può confermare al tavolo",async()=>{
  await scene();
  await tryCharm("u");
  assert.equal(pill("u",panache).condition,"Affascinato");
  await undo();
  await tryCharm("t",19,12,"non-ostile");
  assert.equal(pill("t",panache).condition,"Affascinato");
  await undo();
  meta("t").conditions={instances:[{id:"s",condition:"Assordato",active:true}]};
  await assert.rejects(tryCharm("t"),/sentire/);
});

const {executePcAttack}=await import("../src/pcAttackExecution.js");
const {runEffectsMutation}=await import("../src/effectsMutations.js");
const swing=async(sourceId,targetId,outcome)=>{
  const card=meta(sourceId).initiativeCard || {};
  meta(sourceId).initiativeCard={...card,quickActions:[{kind:"attack",id:"arma",label:"Spada",range:"melee",
    components:[{id:"c1",type:"slashing",formula:"1d8"}]}]};
  return executePcAttack({sourceId,actionId:"arma",targetId,outcome,componentAmounts:outcome==="miss"?{}:{c1:6}});
};
test("L8h · l’alleato manca il nemico e termina Spavalderia, il Ladro e gli altri bersagli non la interrompono",async()=>{
  await scene();
  await tryCharm("t");
  await start(1);
  await swing("r","t","miss");
  await swing("u","r","miss");
  assert.ok(pill("t",panache));
  await swing("u","t","miss");
  assert.equal(pill("t",panache),undefined);
  assert.ok(!meta("r").classFeatureState.instances.some(c=>c.featureId===panache));
  await undo();
  assert.ok(pill("t",panache));
  assert.ok(meta("r").classFeatureState.instances.some(c=>c.featureId===panache));
});
test("L8h · danni inflitti dal Ladro a una creatura non ostile e annullamento",async()=>{
  await scene();
  await tryCharm("u");
  await start(1);
  const hp=meta("u").hp;
  await swing("r","u","hit");
  assert.equal(meta("u").hp,hp-6);
  assert.equal(pill("u",panache),undefined);
  await undo();
  assert.equal(meta("u").hp,hp);
  assert.ok(pill("u",panache));
});
test("L8h · incantesimo di un alleato, immunità, effettiva influenza e distanza oltre 18 m",async()=>{
  const {panacheBreaks,panachePairs}=await import("../src/roguePanache.js");
  await scene();
  await tryCharm("t");
  const spell=(result)=>panacheBreaks(items,{source:"spell-area",spellId:"x",casterId:"u",
    targets:[{id:"t",...result}]});
  assert.equal(spell({outcome:"immune"}).length,0);
  assert.equal(spell({outcome:"passed",appliedHpDelta:0}).length,0);
  assert.equal(spell({outcome:"passed",appliedHpDelta:-5}).length,1);
  assert.equal(spell({appliedHpDelta:5}).length,1);
  assert.equal(spell({outcome:"failed"}).length,1);
  assert.equal(panachePairs(items,["u"]).length,0);
  assert.equal(panachePairs(items,["t"]).length,1);
  const old=sdk.scene.grid;
  try {
    sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
    for(const n of [12,13]) {
      item("t").position={x:100*n,y:0};
      await runEffectsMutation([],{kind:"panache-distance",targetIds:["r"],label:"Spavalderia"});
      assert.equal(!!pill("t",panache),n===12);
    }
    await undo();
    assert.ok(pill("t",panache));
  } finally {sdk.scene.grid=old;}
});

test("L8h · lo stato causale del pannello incantesimi rimuove anche il genitore nello stesso comando",async()=>{
  const {spellAreaCausality}=await import("../src/spellAreaResolutionExecutor.js");
  await scene();
  await tryCharm("t");
  const causality=spellAreaCausality({allItems:items,caster:item("u"),spell:{id:"hold-person"},
    command:{targeting:{targetIds:["t"]},outcomes:{byTarget:{t:"failed"}}}});
  const result=await runEffectsMutation([{type:"condition:add",targetIds:["t"],conditionName:"Paralizzato",
    instanceIds:{t:"test-hold"},options:{type:"automatic",sourceId:"u"}}],
    {kind:"spell",sourceId:"u",targetIds:["t"],history:{kind:"spell",label:"Blocca Persone",payload:{causality}}});
  assert.equal(result.status,"applied");
  assert.equal(pill("t",panache),undefined);
  assert.ok(!meta("r").classFeatureState.instances.some(c=>c.featureId===panache));
  await undo();
  assert.ok(pill("t",panache));
  assert.ok(!meta("t").conditions.instances.some(c=>c.id==="test-hold"));
});
