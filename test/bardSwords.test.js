import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {SWORDS,SWORD_STYLE,FLOURISH} from "../src/bardSwords.js";
import {classChoiceStatus} from "../src/classChoiceCore.js";
import {fightingStyleDamage} from "../src/fightingStyle.js";
import {monkAttackChoices} from "../src/monkTurn.js";
import {resolveMovementProfile} from "../src/movementProfileCore.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const turn={order:["b","a"],current:0,round:2};
const sword={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
const profile=level=>({characterBuild:[{classId:"bardo",subclassId:SWORDS,level}],abilityModifiers:{cha:3,dex:4}});
const setup=async (level,classes=[])=>{
  const card=profile(level);
  card.characterBuild.push(...classes);
  await reset([token("b",{attitude:"pc",inInitiative:true,initiativeCard:card}),token("a",{inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
};
const options=()=>monkAttackChoices(items[0],turn,sword).map(c=>c.id);
const attack=(id,mode="attack")=>buildPcAttackMutation({action:sword,sourceItem:items[0],targetItem:items[1],turnState:turn,
  outcome:"miss",monkMode:mode,attackInstanceId:id});
const commit=async p=>requireAppliedEffectsMutation(await runEffectsMutation(p.operations,p.options));
const speed=()=>resolveMovementProfile(9,meta("b").conditions?.instances).speedMeters;

test("BD6a · uno stile dal terzo, niente cumulo con un secondo stile uguale",()=>{
  const duel=SWORD_STYLE+"-duellare",off=SWORD_STYLE+"-combattere-con-due-armi";
  const card={...profile(3),classFeaturesConfigured:true,enabledClassFeatureIds:[SWORD_STYLE]};
  const status=()=>classChoiceStatus(card).get(SWORD_STYLE);
  assert.match(status().warnings.join(),/Manca/);
  card.enabledClassFeatureIds.push(duel);
  assert.deepEqual(status().warnings,[]);
  assert.equal(fightingStyleDamage(card,{...sword,fightingStyle:"duel"}).bonus,2);
  card.enabledClassFeatureIds.push(off);
  assert.match(status().warnings.join(),/eccesso/);
  assert.equal(fightingStyleDamage(card,{...sword,fightingStyle:"off-dex"}).bonus,4);
  card.characterBuild.push({classId:"guerriero",level:1});
  card.enabledClassFeatureIds.push("guerriero-stile-di-combattimento-duellare");
  assert.match(status().warnings.join(),/già scelto/);
  assert.equal(fightingStyleDamage(card,{...sword,fightingStyle:"duel"}).bonus,2);
});

test("BD6a · Attacco anche mancato, velocità una volta sola e fine turno",async()=>{
  for (const level of [3,5,6,14]){
    await setup(level);
    assert.ok(options().includes("attack"));
    await commit(attack("first"));
    assert.equal(speed(),12);
    assert.equal(options().includes("attack"),level>=6);
    await assert.rejects(activateClassFeature({sourceId:"b",featureId:FLOURISH}),/già applicata/);
    if (level>=6) await commit(attack("second"));
    assert.equal(speed(),12);
    assert.equal(options().includes("attack"),false);
    requireAppliedEffectsMutation(await apply([{type:"effects:tick-boundaries",targetIds:["b"],
      boundaries:[{phase:"end",actorId:"b",turnKey:"2:0:b"}]}]));
    assert.equal(speed(),9);
  }
});

test("BD6a · Azione Impetuosa riapre gli attacchi senza raddoppiare la velocità",async()=>{
  await setup(6,[{classId:"guerriero",level:2}]);
  await commit(attack("first"));
  await commit(attack("second"));
  await activateClassFeature({sourceId:"b",featureId:"guerriero-azione-impetuosa"});
  assert.ok(options().includes("surge"));
  await commit(attack("third","surge"));
  await commit(attack("fourth","surge"));
  assert.equal(speed(),12);
  assert.equal(options().includes("surge"),false);
});

test("BD6a · nessun bonus per un attacco isolato. Annulla restituisce l’azione e la velocità",async()=>{
  await setup(3);
  await commit(attack("loose",""));
  assert.equal(speed(),9);
  await commit(attack("first"));
  assert.equal(speed(),12);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(speed(),9);
  assert.ok(options().includes("attack"));
});
