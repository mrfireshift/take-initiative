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

async function plan(areaCommand, items) {
  assert.equal(areaCommand.valid, true, JSON.stringify(areaCommand.errors));
  return buildSpellAreaResolutionExecutionPlan(areaCommand, {
    sceneEpoch: 3,
    isCurrent: () => true,
    readItems: async (ids) => items.filter((item) => ids.includes(item.id)),
    readAllItems: async () => items,
    readSceneMetadata: async () => ({}),
    getInitiativeActorId: async () => null,
    createSpellInstanceId: async () => "instance",
  });
}

const {createSpellPanelSession}=await import("../src/spellUnifiedPanelCore.js");
const {buildUnifiedPanelViewModel}=await import("../src/spellUnifiedPanelViewCore.js");
const {lifeDomain,lifeRepeat,lifeCast}=await import("../src/clericHealing.js");
const character=level=>({characterBuild:[{classId:"chierico",level,subclassId:"chierico-dominio-della-vita"}],
  abilityModifiers:{wis:3}});
const caster=level=>token("caster",5,{hpMax:70,initiativeCard:character(level)});
test("CH5c · Bacche Benefiche, una cura da 4 PF ciascuna con lo slot del 1°",()=>{
  const card=character(1);
  card.characterBuild.push({classId:"druido",level:1});
  assert.deepEqual(lifeRepeat(card,"goodberry",1),{fixed:1,bonus:3});
  assert.deepEqual(lifeRepeat(card,"goodberry",2),{fixed:1,bonus:4});
  assert.equal(lifeRepeat({...card,classFeaturesConfigured:true,enabledClassFeatureIds:[]},"goodberry",1),null);
  assert.equal(lifeRepeat(character(17),"guiding-bolt",3),null);
});

test("CH5e · Debilitazione di 6° cura della metà per difetto più 8, senza massimizzare i danni",async()=>{
  for (const [amount,expected] of [[17,21],[0,5]]) {
    const cmd=command("xanathar-debilitazione",{slotLevel:6,amount,outcomes:{target:"failed"}});
    const result=await plan(cmd,[caster(17),token("target",27)]);
    assert.equal(result.valid,true,JSON.stringify(result.errors));
    assert.equal(result.entries.find(e=>e.item.id==="caster")?.change.afterHP ?? 5,expected);
    assert.equal(result.entries.find(e=>e.item.id==="target")?.change.afterHP ?? 27,27-amount);
  }
});

const resultHp=result=>Object.fromEntries(result.entries.map(e=>[e.item.id,e.change.afterHP]));
test("CH5b · Cura Ferite con slot superiore, nessun bonus a Guaritore Benedetto prima del 6° o su di sé",async()=>{
  for (const [level,expected] of [[5,{target:20}],[6,{target:20,caster:10}]]) {
    const result=await plan(command("cure-wounds",{slotLevel:3,amount:10}),[caster(level),token("target",5)]);
    assert.deepEqual(resultHp(result),expected);
  }
  const self=await plan(command("healing-word",{slotLevel:1,targetIds:["caster"],amount:6}),[caster(6)]);
  assert.deepEqual(resultHp(self),{caster:14});
});

test("CH5b · Guaritore Benedetto si somma alla cura ricevuta una sola volta",async()=>{
  const result=await plan(command("mass-healing-word",{slotLevel:4,amount:8,targetIds:["caster","one","two"]}),
    [caster(8),token("one",2),token("two",28)]);
  assert.deepEqual(resultHp(result),{caster:25,one:16,two:30});
  const full=await plan(command("healing-word",{slotLevel:1,amount:8}),[caster(8),token("target",30)]);
  assert.deepEqual(resultHp(full),{});
  const fixed=await plan(command("heal",{slotLevel:6}),[caster(11),token("target",5,{hpMax:100})]);
  assert.deepEqual(resultHp(fixed),{caster:13,target:83});
});

test("CH5b · Guarigione Suprema massimizza i dadi del livello usato. Il modificatore resta al tavolo",()=>{
  for (const [id,slot,formula] of [["cure-wounds",2,"16 + mod"],["healing-word",3,"12 + mod"],
    ["mass-cure-wounds",5,"24 + mod"],["mass-healing-word",3,"4 + mod"],["prayer-of-healing",4,"32 + mod"]]) {
    assert.equal(lifeCast(lifeDomain(character(17)),id,slot).max,formula);
    assert.ok(!lifeCast(lifeDomain(character(16)),id,slot).max);
  }
  assert.equal(lifeDomain({characterBuild:[{classId:"bardo",level:20}]}),null);
  const card={...character(17),classFeaturesConfigured:true,enabledClassFeatureIds:[]};
  const cast=lifeCast(lifeDomain(card),"cure-wounds",3);
  assert.ok(!cast.max && !cast.bonus && !cast.self);
  assert.equal(lifeCast(lifeDomain(character(17)),"guiding-bolt",1),null);
});

test("CH5b · anteprima coerente con la cura e con i PF del Chierico fuori selezione",()=>{
  const contract=buildSpellUnifiedPanelContract({spellId:"cure-wounds",phase:"cast",castContext:{slotLevel:2}});
  const session=createSpellPanelSession({contract,casterId:"caster",slotLevel:2,targetIds:["other"],hpValues:{healing:19}});
  const view=buildUnifiedPanelViewModel({contract,session,targetCandidates:[
    {key:"caster",label:"Chierico",hp:5,hpMax:70,lifeDomain:lifeDomain(character(17))},
    {key:"other",label:"Altra",hp:1,hpMax:32}]});
  const field=view.effects.fields.find(f=>f.id==="healing");
  assert.match(field.label,/16 \+ mod.*\+4 automatici/);
  assert.deepEqual(view.effects.preview.targets.map(t=>[t.key,t.afterHP]),[["other",24],["caster",9]]);
});
