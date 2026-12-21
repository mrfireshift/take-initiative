import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,meta,history,items } from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const runtime=await import("../src/classFeatureRuntime.js");
const {naturalOutcome}=await import("../src/pcAttackTargetFactsCore.js");
const {pcAttackTargetSaveBonus}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const subclassId="ranger-signore-delle-bestie";
const featureId=subclassId+"-compagno-del-ranger";
const bond=(target="b",sourceId="r")=>runtime.activateClassFeature({featureId,sourceId,targetIds:[target]});
const wolf=()=>items.find(i=>i.id==="b");
const ranger=()=>({attitude:"pc",initiativeCard:{characterBuild:[{classId:"ranger",level:7,subclassId},{classId:"ladro",level:2}]}});
async function scene(extra={}) {
  await reset([token("r",ranger()),token("s",ranger()),token("b",{
    attitude:"ally",hp:6,hpMax:11,creatureType:"bestia",
    initiativeCard:{armorClass:13,monster:{tokenSize:"medium",cr:"1/4"},abilityModifiers:{dex:2,con:1},savingThrows:{dex:4}},
    ...extra}),token("c",{hp:9,hpMax:12})]);
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("R6a · il livello di classe determina i PF, quello totale determina la competenza, senza curare",async()=>{
  await scene();
  await bond();
  assert.equal(meta("b").hpMax,28);
  assert.equal(meta("b").hp,6);
  assert.equal(naturalOutcome(15,{targetItem:wolf(),attackBonus:1}),"miss");
  assert.equal(naturalOutcome(16,{targetItem:wolf(),attackBonus:1}),"hit");
  assert.equal(pcAttackTargetSaveBonus(wolf(),"dex"),8);
  assert.equal(pcAttackTargetSaveBonus(wolf(),"con"),1);
  await assert.rejects(bond("c"));
  await assert.rejects(bond("b","s"));
  await undo();
  assert.equal(meta("b").hpMax,11);
  assert.equal(meta("b").hp,6);
  assert.equal(pcAttackTargetSaveBonus(wolf(),"dex"),4);
  assert.equal(naturalOutcome(15,{targetItem:wolf(),attackBonus:1}),"hit");
});

test("R6a · il legame considera il massimo ordinario, rispetta Aiuto e si può sciogliere",async()=>{
  for (const base of [11,34]) {
    const aid={id:"aid",type:"spell",condition:"Aiuto",mechanics:{maxHp:{amount:5,raisesCurrent:true,stack:"aid"}}};
    await scene({hpMax:base+5,conditions:{instances:[aid]}});
    await bond();
    assert.equal(meta("b").hpMax,Math.max(28,base)+5);
    const id=meta("r").classFeatureState.instances.find(i=>i.featureId===featureId).instanceId;
    await runtime.deactivateClassFeature("r",id);
    assert.equal(meta("b").hpMax,base+5);
    assert.equal(meta("b").hp,6);
    await bond("c");
    assert.equal(meta("c").hpMax,28);
  }
});

test("R6a · esclude tipo, taglia, sciami e GS incompatibili senza scritture",async()=>{
  for(const extra of [{creatureType:"dragon"},{creatureType:"swarm of Tiny beasts"},
    {initiativeCard:{monster:{tokenSize:"large"}}},{initiativeCard:{monster:{cr:"1/2"}}}]) {
    await scene(extra);
    await assert.rejects(bond(),/bestia|taglia|GS|sciame/i);
    assert.equal(meta("b").hpMax,11);
    assert.ok(!meta("r").classFeatureState?.instances?.length);
  }
});

test("R6a · la competenza si aggiunge una volta, anche su critico, prima delle difese. Dal 7° gli attacchi sono magici",async()=>{
  const {buildPcAttackMutation,pcAttackPreview,pcAttackRollBonus}=await import("../src/pcAttackCore.js");
  const {companionStrike}=await import("../src/rangerCompanion.js");
  const action={id:"bite",label:"Morso",kind:"attack",range:"melee",attackBonus:4,
    components:[{type:"piercing",formula:"2d4+2"},{type:"cold",formula:"1d4"}]};
  const targetItem=token("d",{hp:40,hpMax:40,initiativeCard:{damageDefenses:{resistances:["piercing"]},
    monster:{nonmagicalDefenses:{types:["piercing"],except:["silvered"]}}}});
  for(const [level,total,bonus] of [[6,7,3],[7,13,4]]) {
    await scene();
    meta("r").initiativeCard.characterBuild[0].level=level;
    await bond();
    const sourceItem=wolf();
    assert.equal(pcAttackRollBonus(companionStrike(action,sourceItem)),4+bonus);
    assert.equal(companionStrike({...action,save:"con"},sourceItem).attackBonus,4);
    for(const outcome of ["hit","critical","miss"]) {
      const expected=outcome==="miss"?0:total;
      const options={action,sourceItem,targetItem,outcome,turnState:{round:3,current:0,order:["b","d"]}};
      const amounts=expected?{c1:7,c2:2}:{};
      const preview=pcAttackPreview({...options,amounts});
      assert.equal(preview.total,expected,preview.blocker);
      const plan=buildPcAttackMutation({...options,componentAmounts:amounts,attackInstanceId:"bite-1"});
      assert.equal(plan.change?.afterHP ?? 40,40-expected);
    }
    assert.equal(action.attackBonus,4);
    assert.ok(!action.magical);
  }
});

test("R6a · verifica i dati locali del GM e calcola le abilità senza alterare o diffondere il blocco",async()=>{
  const {linkCompanion}=await import("../src/rangerCompanionBond.js");
  const {companionChecks}=await import("../src/rangerCompanion.js");
  const {fiveToolsStatblockSections}=await import("../src/fiveToolsMonsterCore.js");
  const build=ranger().initiativeCard.characterBuild;
  const block=extra=>fiveToolsStatblockSections({name:"Lupo",size:["M"],type:"beast",cr:"1/4",
    skill:{perception:"+3",stealth:"+4"},...extra});
  for(const other of [{size:["L"]},{type:"undead"},{cr:"1/2"}])
    assert.throws(()=>linkCompanion({},build,{hpMax:10},block(other)),/bestia|taglia|GS/i);
  const pill={effectId:featureId},view=block({});
  const original=structuredClone(view);
  linkCompanion(pill,build,{hpMax:10},view);
  assert.doesNotMatch(JSON.stringify(pill),/Perception|Stealth|Lupo/i);
  assert.equal(companionChecks(view,{conditions:[pill]}),"Perception +7, Stealth +8");
  assert.equal(companionChecks(view,{}),"");
  assert.deepEqual(view,original);
});
