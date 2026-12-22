import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,meta,items,sdk,history } from "../test-support/sharedHpHarness.js";
import { ID } from "../src/constants.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { pcAttackFeatureForm,pcAttackFeatureRequest } from "../src/pcAttackFeatureFormCore.js";
import { getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
import { SPIRIT,TIRELESS,ARCANE_SHOT,EVER_READY } from "../src/classProgression.js";
import { PERFECT } from "../src/monkOptions.js";
import { MIND,DICE } from "../src/psiWarrior.js";
import { RELENTLESS,SUPERIORITY } from "../src/battleMaster.js";
const runtime=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn={order:["p","t"],current:0,round:2};
const stateKey=ID+"/state";
async function scene(id,pool,current) {
  const {classId,subclassId}=getClassFeatureDefinition(id);
  await reset([token("p",{initiativeCard:{characterBuild:[{classId,subclassId,level:20}]},
    initiative:14,initTouched:true,classFeatureState:{resources:{[pool]:{current}}}}),token("t")]);
  await sdk.scene.setMetadata({[stateKey]:turn});
}
function choice(id,state=turn) {
  const feature=getClassFeatureDefinition(id);
  const form=pcAttackFeatureForm(feature,{}, {item:items[0],sourceId:"p",meta:meta("p"),card:meta("p").initiativeCard,turnState:state});
  const send=v=>pcAttackFeatureRequest(feature,form,v,{sourceId:"p"});
  return {form,send};
}
for(const [id,pool,amount] of [[RELENTLESS,SUPERIORITY,1],[TIRELESS,SPIRIT+"-usi",1],
  [EVER_READY,ARCANE_SHOT+"-usi",1],[PERFECT,"monaco-punti-ki",4]]) {
  test("D5 · iniziativa confermata, stesso evento e nuovo round · "+id,async()=>{
    await scene(id,pool,1);
    assert.ok(choice(id).form.disabledReason);
    await scene(id,pool,0);
    const {initiativeInputPatch}=await import("../src/pcAttackInitiativeCore.js");
    assert.ok(choice(id).send().error);
    const manual=choice(id).send({initiative:true});
    assert.ok(manual.args);
    Object.assign(meta("p"),initiativeInputPatch(items[0],14));
    const {form,send}=choice(id);
    assert.ok(form.offer);
    assert.ok(send().error);
    const request=send({initiative:true});
    const apply=q=>runtime[q.fn](...q.args);
    await assert.rejects(apply(manual));
    await apply(request);
    const count=()=>meta("p").classFeatureState.resources[pool].current;
    assert.equal(count(),amount);
    assert.deepEqual((await sdk.scene.getMetadata())[stateKey].order,turn.order);
    await assert.rejects(apply(request));
    await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
    assert.equal(count(),0);
    await apply(choice(id).send({initiative:true}));
    meta("p").classFeatureState.resources[pool].current=0;
    await sdk.scene.setMetadata({[stateKey]:{...turn,round:3}});
    assert.ok(!choice(id).form.offer);
    await assert.rejects(apply(request));
    assert.equal(count(),0);
    await apply(choice(id,{...turn,round:3}).send({initiative:true}));
    assert.equal(count(),amount);
  });
}
test("D5 · Scudo Mentale solo per l’inizio del turno confermato, prima di agire",async()=>{
  await scene(MIND,DICE,2);
  assert.ok(choice(MIND).form.disabledReason);
  meta("p").conditions={instances:[{id:"a",condition:"Spaventato",active:true}]};
  assert.ok(choice(MIND,{...turn,current:1}).form.disabledReason);
  assert.ok(choice(MIND).send().error);
  const q=choice(MIND).send({start:true});
  assert.equal(q.fn,"usePsiPower");
  meta("p").pcAttackState={monkTurn:{turnKey:"2:0:p",attacks:1}};
  assert.ok(choice(MIND).form.disabledReason);
  await assert.rejects(runtime.usePsiPower(...q.args));
  delete meta("p").pcAttackState;
  await sdk.scene.setMetadata({[stateKey]:{...turn,round:3}});
  await assert.rejects(runtime.usePsiPower(...q.args));
  assert.equal(meta("p").classFeatureState.resources[DICE].current,2);
});

test("D5 · lo Scudo non segue un mancato, uno scatto o un movimento già registrato",async()=>{
  await scene(MIND,DICE,2);
  const target=meta("p"),turnKey="2:0:p";
  target.conditions={instances:[{id:"f",condition:"Affascinato",active:true}]};
  const command=choice(MIND).send({start:true});
  for(const key of ["lastAttack","turnActions"]) {
    target.pcAttackState={[key]:{turnKey,outcome:"miss",dashes:1}};
    assert.ok(!choice(MIND).form.offer);
    await assert.rejects(runtime.usePsiPower(...command.args));
  }
  target.pcAttackState={};
  target.speedCheckMovement={turnKey,totalMeters:1.5};
  assert.ok(!choice(MIND).form.offer);
  await assert.rejects(runtime.usePsiPower(...command.args));
});
