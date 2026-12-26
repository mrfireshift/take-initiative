import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,damage,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {TURN_UNDEAD,turningNote,turnedActionBlock} from "../src/paladinTurning.js";
import {CLERIC_CHANNEL} from "../src/clericOptions.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {creatureCanReact}=await import("../src/reactionCandidatesCore.js");
test.after(cleanup);

const {inspectUndead}=await import("../src/classFeatureRuntime.js");
const {destroyLimit}=await import("../src/clericOptions.js");
const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
const confirmed=(preview,targetIds=["a","b"],values={})=>activateClassFeature({sourceId:"c",featureId:TURN_UNDEAD,
  mode:"failed-targets",targetIds,undead:{preview,values}});
test("CH3b · il limite segue il Chierico anche multiclasse",()=>{
  for (const [level,limit] of [[4,null],[5,.5],[7,.5],[8,1],[10,1],[11,2],[13,2],[14,3],[16,3],[17,4],[20,4]]) {
    assert.equal(destroyLimit({characterBuild:[{classId:"mago",level:20-level},{classId:"chierico",level}]}),limit);
  }
});
test("CH3b · distruzione senza danni, superstite scacciato, una sola spesa e Annulla",async()=>{
  await setup();
  meta("a").initiativeCard={monster:{cr:"1/2"}};
  meta("a").tempHp=12;
  meta("b").challengeRating=1;
  const previous=(await history.getHistoryEntries()).length;
  const preview=await inspectUndead("c",["a","b"]);
  assert.deepEqual(preview.rows.map(r=>r.outcome),["destroy","turn"]);
  assert.equal(preview.choices.length,0);
  assert.ok(!meta("c").pcAttackState);
  const {instance}=await confirmed(preview);
  assert.equal(meta("a").hp,0);
  assert.equal(meta("a").hpMax,400);
  assert.ok(!meta("a").tempHp);
  assert.ok(!turned("a") && turned("b"));
  assert.deepEqual(instance.targetIds,["b"]);
  assert.ok(meta("a").conditions?.instances?.some(c=>c.condition==="Morto"),JSON.stringify(meta("a").conditions));
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  assert.equal((await history.getHistoryEntries()).length,previous+1);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,TURN_UNDEAD);
  await undo();
  assert.equal(meta("a").hp,300);
  assert.equal(meta("a").tempHp,12);
  assert.ok(!turned("b") && !meta("c").pcAttackState);
});

test("CH3b · console, GS mancante e conferma esplicita, nessun effetto residuo se tutti distrutti",async()=>{
  await setup();
  meta("b").challengeRating=0;
  const feature=getClassFeatureDefinition(TURN_UNDEAD);
  const values={mode:"failed-targets"};
  const context={card:meta("c").initiativeCard,values};
  const targets={sourceId:"c",targetIds:["a","b"]};
  const request=()=>pcAttackFeatureRequest(feature,pcAttackFeatureForm(feature,{},{...context}),values,targets);
  const scan=request();
  assert.equal(scan.fn,"inspectUndead");
  context.inspection=await inspectUndead(...scan.args);
  assert.equal(context.inspection.choices.length,1);
  values.destroy0=true;
  await activateClassFeature(request().params);
  assert.equal(meta("a").hp,0);
  assert.equal(meta("b").hp,0);
  assert.ok(!meta("c").classFeatureState.instances?.some(i=>i.featureId===TURN_UNDEAD) && !turned("c") && !turned("a"));
  await undo();
  await confirmed(await inspectUndead("c",["a","b"]));
  assert.ok(turned("a") && meta("a").hp===300);
});

test("CH3b · selezione, GS, PF, turno e collegamenti obsoleti non spendono nulla",async()=>{
  await setup();
  meta("a").challengeRating=0;
  const preview=await inspectUndead("c",["a","b"]);
  await assert.rejects(confirmed(preview,["a"]),/verifica/);
  meta("a").challengeRating=1;
  await assert.rejects(confirmed(preview),/verifica/);
  meta("a").challengeRating=0;
  meta("a").hp=12;
  await assert.rejects(confirmed(preview),/verifica/);
  meta("a").hp=300;
  meta("other").sharedHpSourceId="a";
  await assert.rejects(confirmed(preview),/condivisi/);
  delete meta("other").sharedHpSourceId;
  await sdk.scene.setMetadata({[ID+"/state"]:{...turnState,round:2}});
  await assert.rejects(confirmed(preview),/verifica/);
  assert.equal(meta("a").hp,300);
  assert.ok(!meta("c").pcAttackState && !turned("b"));
});

test("CH3b · PG, tipo ignoto e opzione disattivata",async()=>{
  await setup();
  meta("a").attitude="pc";
  meta("a").challengeRating=0;
  delete meta("b").creatureType;
  meta("b").challengeRating=0;
  const preview=await inspectUndead("c",["a","b"]);
  assert.deepEqual(preview.rows.map(r=>r.outcome),["turn","ask"]);
  Object.assign(meta("c").initiativeCard,{classFeaturesConfigured:true,enabledClassFeatureIds:[TURN_UNDEAD]});
  await assert.rejects(confirmed(preview),/Distruggere/);
  assert.equal(meta("a").hp,300);
  await setup(4);
  await assert.rejects(inspectUndead("c",["a"]),/Distruggere/);
});

const turnState={order:["c","a","b"],current:0,round:1};
const setup=async(level=6)=>{
  const initiativeCard={characterBuild:[{classId:"chierico",level}],abilityModifiers:{wis:3,cha:0}};
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard}),
    token("a",{creatureType:"undead",inInitiative:true}),token("b",{creatureType:"non morto",inInitiative:true}),
    token("other",{creatureType:"humanoid"}),{...token("far"),position:{x:2000,y:0}}]);
  await sdk.scene.setMetadata({[ID+"/state"]:turnState});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
};
const use=(targetIds,mode="failed-targets")=>activateClassFeature({sourceId:"c",featureId:TURN_UNDEAD,targetIds,mode});
const turned=id=>meta(id).conditions?.instances?.find(c=>c.effectId===TURN_UNDEAD);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("CH3a · tipo, portata, percezione e CD di Saggezza. Basta vedere o sentire",async()=>{
  await setup();
  assert.match(turningNote(TURN_UNDEAD,meta("c").initiativeCard),/CD 14/);
  await assert.rejects(use(["a","other"]),/tipo/);
  await assert.rejects(use(["a","far"]),/portata/);
  await assert.rejects(use(["a","missing"]));
  await apply([{type:"condition:add",targetIds:["a","b"],conditionName:"Assordato"},
    {type:"condition:add",targetIds:["b"],conditionName:"Accecato"}]);
  await assert.rejects(use(["a","b"]),/percepire/);
  assert.ok(!meta("c").pcAttackState);
  await use(["a"]);
  assert.ok(turned("a"));
  assert.equal(turned("b"),undefined);
});

test("CH3a · azione e riserva una volta, niente reazioni, il danno libera il singolo. Annulla",async()=>{
  await setup();
  const {instance}=await use(["a","b"]);
  assert.equal(instance.expiresRound,10);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,TURN_UNDEAD);
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  assert.ok(turned("a") && turned("b") && !creatureCanReact(items[1]));
  const turn={...turnState,current:1};
  assert.match(turnedActionBlock(items[1],turn),/Scacciato/);
  for (const kind of ["dash","escape","dodge"]) assert.equal(turnedActionBlock(items[1],turn,kind),"");
  await assert.rejects(use([],"no-targets"),/Azione/);
  await apply([damage("a",1)],{operationId:"hit-a"});
  assert.ok(!turned("a") && turned("b") && creatureCanReact(items[1]));
  await undo();
  assert.ok(turned("a") && turned("b"));
  await undo();
  assert.ok(!turned("a") && !turned("b") && !meta("c").pcAttackState);
});

test("CH3a · nessun fallimento, nessuna condizione. Annulla anche il costo",async()=>{
  await setup(2);
  await use([],"no-targets");
  assert.ok(!turned("c") && !turned("a"));
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,0);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,TURN_UNDEAD);
  await undo();
  assert.ok(!meta("c").classFeatureState?.resources?.[CLERIC_CHANNEL]);
});
