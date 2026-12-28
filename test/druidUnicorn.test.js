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

async function plan(areaCommand, items, askUnicorn, extraOperations=[slot]) {
  assert.equal(areaCommand.valid, true, JSON.stringify(areaCommand.errors));
  return buildSpellAreaResolutionExecutionPlan(areaCommand, {
    askUnicorn, extraOperations,
    sceneEpoch: 3,
    isCurrent: () => true,
    readItems: async (ids) => items.filter((item) => ids.includes(item.id)),
    readAllItems: async () => items,
    readSceneMetadata: async () => ({}),
    getInitiativeActorId: async () => null,
    createSpellInstanceId: async () => "instance",
  });
}

const {SPIRIT_TOTEM}=await import("../src/druidOptions.js");
const {spellSlotSpendOperation}=await import("../src/spellSlotSpendCore.js");
const {spellSlotPoolId,SPELL_SLOT_PACT_POOL_ID}=await import("../src/spellSlotCore.js");
const {sharedHpIntents}=await import("../src/sharedHpViewCore.js");
const characterBuild=[{classId:"druido",level:5,subclassId:"druido-circolo-del-pastore"},{classId:"warlock",level:5}];
const slot=spellSlotSpendOperation({sourceId:"caster",poolId:spellSlotPoolId(1),characterBuild});
const pact=spellSlotSpendOperation({sourceId:"caster",poolId:SPELL_SLOT_PACT_POOL_ID,characterBuild});
const caster=(element="unicorno")=>{
  const spirit={point:{x:0,y:0},parentId:"parent",featureId:SPIRIT_TOTEM,element,instanceId:"placed",
    geometry:{dpi:100,multiplier:5,radius:30,elevation:0}};
  const pill={id:"totem",type:"class-feature",condition:"Totem Spirituale",active:true,effectId:SPIRIT_TOTEM,
    sourceId:"caster",parentEffectId:"parent",choiceId:element,mechanics:{spirit}};
  return token("caster",5,{initiativeCard:{characterBuild},conditions:{instances:[pill]}});
};
const hp=result=>Object.fromEntries(result.entries.map(e=>[e.item.id,e.change.afterHP]));
const spell=()=>command("healing-word",{slotLevel:1,amount:6});
test("DR6e · cura effettiva con slot fuori aura, beneficiari a scelta nell’aura anche a 0 PF",async()=>{
  const target=token("target",10);target.position.x=1000;
  let prompts=0;
  const result=await plan(spell(),[caster(),target,token("ally",0),token("full",30),token("enemy",29),
    token("dead",0,{conditions:{instances:[{condition:"Morto",active:true}]}})],async request=>{
    prompts++;
    assert.deepEqual(request.field.checks.map(o=>o.value),["caster","ally","enemy"]);
    return ["ally","enemy"];
  });
  assert.equal(result.valid,true,JSON.stringify(result.errors));
  assert.equal(prompts,1);
  assert.deepEqual(hp(result),{target:16,ally:5,enemy:30});
  const {classHealingVisuals}=await import("../src/classHealingVisuals.js");
  const args={entries:result.entries,casterId:"caster",primaryIds:["target"],eventId:"cast"};
  assert.deepEqual(classHealingVisuals(args).map(e=>[e.featureId,e.targetIds]),
    [["druido-circolo-del-pastore-totem-spirituale-spirito-unicorno",["ally","enemy"]]]);
  assert.deepEqual(classHealingVisuals({...args,mutation:{duplicate:true}}),[]);
  assert.ok(result.historyIds.includes("ally"));
});
test("DR6e · slot del Patto, un’unica cura aggiuntiva per il bersaglio dell’incantesimo",async()=>{
  const result=await plan(command("cure-wounds",{slotLevel:3,amount:10}),[caster(),token("target",5)],
    async()=>["target","target","caster"],[pact]);
  assert.deepEqual(hp(result),{target:20,caster:10});
  const target=result.entries.find(e=>e.item.id==="target");
  assert.deepEqual(sharedHpIntents(target).map(i=>i.amount),[10,5]);
  assert.equal(sharedHpIntents(result.entries.find(e=>e.item.id==="caster"))[0].eventId,sharedHpIntents(target)[1].eventId);
});
test("DR6e · un solo innesco su più creature e nessun obbligo di usarlo",async()=>{
  let prompts=0;
  const result=await plan(command("mass-healing-word",{slotLevel:3,amount:5,targetIds:["target","ally"]}),
    [caster(),token("target",12),token("ally",4)],async()=>{prompts++;return false;},[pact]);
  assert.equal(prompts,1);
  assert.deepEqual(hp(result),{target:17,ally:9});
});
test("DR6e · senza slot, Totem diverso, nessun PF restituito o nessun ferito nell’aura",async()=>{
  let prompts=0;
  const ask=async()=>{prompts++;return false;};
  await plan(spell(),[caster(),token("target",3)],ask,[]);
  await plan(spell(),[caster("orso"),token("target",3)],ask);
  await plan(spell(),[caster(),token("target",30)],ask);
  await plan(spell(),[caster(),token("target",3)],ask,[{...slot,sourceId:"target"}]);
  const full=caster();full.metadata[META_KEY].hp=30;
  await plan(spell(),[full,token("target",27)],ask);
  assert.equal(prompts,0);
});
test("DR6e · una scelta scaduta o estranea all’aura ferma tutto prima della spesa",async()=>{
  for (const choice of [null,["wrong"]]) {
    const result=await plan(spell(),[caster(),token("target",5)],async()=>choice);
    assert.equal(result.valid,false);
    assert.equal(result.errors[0].code,"unicorn-healing");
  }
});

test("DR6e · gli accenti del Calice e dell’Unicorno seguono la cura effettiva",async()=>{
  const {sendClassHealing}=await import("../src/classHealingVisuals.js");
  const {UNICORN_SPIRIT,STARRY}=await import("../src/druidOptions.js");
  const {directionFor}=await import("../src/spellDirection.js");
  const {buildMatchedVisualEvent}=await import("../src/embersMatchedVisualCore.js");
  const at=(id,x)=>({id,center:{x,y:75},diameter:150});
  for (const [spell,primary] of [["healing-word",22],["cure-wounds",20],["mass-cure-wounds",21],["mass-healing-word",22]]) {
    for (const [featureId,gap,ids] of [[STARRY+"-calice",16,["ally"]],[UNICORN_SPIRIT,18,["ally","second"]]]) {
      for (const startAt of [22222,undefined]) {
        const events=[];
        let start;
        const pending=new Promise(resolve=>{start=resolve;});
        const cue={featureId,casterId:"caster",targetIds:ids,eventId:"heal",persistent:false};
        sendClassHealing(async e=>events.push(e),[cue],pending,directionFor(spell));
        assert.equal(events.length,0);
        start({sent:true,startAt});await pending;
        assert.equal(events.length,1);
        assert.equal(events[0].facts.healingStart,startAt);
        const {layers}=buildMatchedVisualEvent({spellId:featureId,casterId:"caster",caster:at("caster",75),
          targets:ids.map((id,i)=>at(id,225+i*150)),targetIds:ids,eventId:"heal",lifecycleId:"heal",
          sceneDpi:150,gridScale:{multiplier:1.5,unit:"m"},facts:events[0].facts});
        assert.deepEqual(layers.map(l=>[l.targetId,Math.round(l.delay*.03)+16]),
          ids.map((id,i)=>[id,primary+gap+6*i]));
      }
    }
  }
});
