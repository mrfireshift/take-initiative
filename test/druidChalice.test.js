import test, { mock } from "node:test";
import assert from "node:assert/strict";

mock.module("@owlbear-rodeo/sdk", {
  exports: {
    default: { onReady() {}, scene: { items: { getItems: async () => [] } } },
    buildPath: () => ({}),
    buildLabel: () => ({}),
    buildImage: () => ({}),
    buildText: () => ({}),
    buildShape: () => ({}),
    Command: { MOVE: 0, LINE: 1, CUBIC: 2, CLOSE: 3 },
  },
});


const { buildSpellUnifiedPanelContract } = await import("../src/spellUnifiedPanelCore.js");
const { buildSpellAreaResolutionCommand } = await import("../src/spellAreaResolutionCommandCore.js");
const { buildSpellAreaResolutionExecutionPlan } = await import("../src/spellAreaResolutionExecutor.js");


const META_KEY = "com.thebigpicture.initiative/meta";
const token = (id, hp, { hpMax = 30, ...extra } = {}) => ({
  id,
  name: id,
  type: "IMAGE",
  layer: "CHARACTER",
  position: { x: 0, y: 0 },
  metadata: { [META_KEY]: { hp, hpMax, inInitiative: true, ...extra } },
});

function command(spellId, { slotLevel, targetIds = ["target"], outcomes = {}, amount, targetContexts, placement } = {}) {
  return buildSpellAreaResolutionCommand({
    contract: buildSpellUnifiedPanelContract({ spellId, phase: "cast", castContext: { slotLevel } }),
    spellId,
    phase: "cast",
    source: { kind: "cast", sceneEpoch: 3 },
    casterId: "caster",
    slotLevel,
    targetIds,
    candidateTargetIds: targetIds,
    outcomes,
    hpAmount: amount,
    ...(targetContexts ? { targetContexts } : {}),
    ...(placement ? { placement } : {}),
    targetLocked: true,
    sceneEpoch: 3,
    currentSceneEpoch: 3,
    validateSpatial: false,
  });
}

async function plan(areaCommand, items, askChalice, extraOperations=[slot]) {
  assert.equal(areaCommand.valid, true, JSON.stringify(areaCommand.errors));
  return buildSpellAreaResolutionExecutionPlan(areaCommand, {
    askChalice, extraOperations,
    sceneEpoch: 3,
    isCurrent: () => true,
    readItems: async (ids) => items.filter((item) => ids.includes(item.id)),
    readAllItems: async () => items,
    readSceneMetadata: async () => ({"com.thebigpicture.initiative/state":{round:3}}),
    getInitiativeActorId: async () => null,
    createSpellInstanceId: async () => "instance",
  });
}

const {STARRY}=await import("../src/druidOptions.js");
const {spellSlotSpendOperation}=await import("../src/spellSlotSpendCore.js");
const {spellSlotPoolId,SPELL_SLOT_PACT_POOL_ID}=await import("../src/spellSlotCore.js");
const {sharedHpIntents}=await import("../src/sharedHpViewCore.js");
const characterBuild=[{classId:"druido",level:5,subclassId:"druido-circolo-delle-stelle"},{classId:"warlock",level:5}];
const slot=spellSlotSpendOperation({sourceId:"caster",poolId:spellSlotPoolId(1),characterBuild});
const pact=spellSlotSpendOperation({sourceId:"caster",poolId:SPELL_SLOT_PACT_POOL_ID,characterBuild});
const caster=(choiceId="calice",level=5,wis=3)=>{
  const pill={id:"form",type:"class-feature",condition:"Forma Siderale",active:true,effectId:STARRY,
    sourceId:"caster",parentEffectId:"parent",choiceId};
  const form={instanceId:"parent",featureId:STARRY,sourceId:"caster",targetIds:["caster"],choiceId,startedRound:1,expiresRound:101};
  return token("caster",5,{initiativeCard:{characterBuild:[{...characterBuild[0],level},characterBuild[1]],abilityModifiers:{wis}},
    conditions:{instances:[pill]},classFeatureState:{version:1,instances:[form]}});
};
const hp=result=>Object.fromEntries(result.entries.map(e=>[e.item.id,e.change.afterHP]));
const spell=()=>command("healing-word",{slotLevel:1,amount:6});

test("DR8e · Calice entro 9 m dal druido anche con paziente lontano, esclusi morti e illesi",async()=>{
  const target=token("target",10);target.position.x=30;
  const ally=token("ally",0);ally.position.x=9;
  let prompts=0;
  const result=await plan(spell(),[caster(),target,ally,token("full",30),
    token("dead",0,{conditions:{instances:[{condition:"Morto",active:true}]}})],async request=>{
    prompts++;
    assert.deepEqual(request.field.recipients.map(o=>o.value),["caster","ally"]);
    assert.equal(request.field.max,8);
    return {id:"ally",roll:7};
  });
  assert.equal(result.valid,true,JSON.stringify(result.errors));
  assert.equal(prompts,1);
  assert.deepEqual(hp(result),{target:16,ally:10});
  const {classHealingVisuals}=await import("../src/classHealingVisuals.js");
  const args={entries:result.entries,casterId:"caster",primaryIds:["target"],eventId:"cast"};
  assert.deepEqual(classHealingVisuals(args).map(e=>[e.featureId,e.targetIds]),
    [["druido-circolo-delle-stelle-forma-siderale-calice",["ally"]]]);
  assert.deepEqual(classHealingVisuals({...args,primaryIds:["target","ally"]}),[]);
  assert.deepEqual(classHealingVisuals({...args,mutation:{changes:[]}}),[]);
  assert.ok(result.historyIds.includes("ally"));
});

test("DR8e · dal decimo livello da druido, slot del Patto, stesso paziente e tetto PF",async()=>{
  const result=await plan(command("cure-wounds",{slotLevel:3,amount:10}),[caster("calice",10),token("target",5)],
    async request=>{
      assert.equal(request.field.max,16);
      return {id:"target",roll:15};
    },[pact]);
  assert.deepEqual(hp(result),{target:30});
  assert.deepEqual(sharedHpIntents(result.entries[0]).map(i=>i.amount),[10,18]);
});

test("DR8e · una sola proposta su più creature, facoltativa, anche per il druido stesso",async()=>{
  let prompts=0;
  for (const accept of [true,false]) {
    const result=await plan(command("mass-healing-word",{slotLevel:3,amount:5,targetIds:["target","ally"]}),
      [caster(),token("target",12),token("ally",4)],async()=>{prompts++;return accept?{id:"caster",roll:1}:false;},[pact]);
    assert.deepEqual(hp(result),{target:17,ally:9,...(accept?{caster:9}:{})});
  }
  assert.equal(prompts,2);
});

test("DR8e · senza slot, con altra costellazione, scaduta o senza PF recuperati la domanda non compare",async()=>{
  let prompts=0;
  const ask=async()=>{prompts++;return false;};
  await plan(spell(),[caster(),token("target",3)],ask,[]);
  await plan(spell(),[caster("drago"),token("target",3)],ask);
  await plan(spell(),[caster(),token("target",30)],ask);
  await plan(spell(),[caster(),token("target",3)],ask,[{...slot,sourceId:"target"}]);
  const expired=caster();expired.metadata[META_KEY].classFeatureState.instances[0].expiresRound=2;
  await plan(spell(),[expired,token("target",3)],ask);
  assert.equal(prompts,0);
});

test("DR8e · annullamento, destinatario errato e tiro fuori scala bloccano la spesa",async()=>{
  for (const choice of [null,{id:"wrong",roll:4},{id:"caster",roll:9},{id:"target",roll:1.5}]) {
    const result=await plan(spell(),[caster(),token("target",5)],async()=>choice);
    assert.equal(result.valid,false);
    assert.equal(result.errors[0].code,"chalice-healing");
  }
});
