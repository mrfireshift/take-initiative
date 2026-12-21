import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { classChoiceStatus } from "../src/classChoiceCore.js";
import { subclassGrantedSpells } from "../src/subclassSpellsCatalog.js";
import { sanitizeQuickActions } from "../src/quickActionsCore.js";
const {regainSuperiority}=await import("../src/classFeatureRuntime.js");
const {buildPcAttackMutation }=await import("../src/pcAttackCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const archer="guerriero-arciere-arcano",shot=archer+"-tiro-arcano",pool=shot+"-usi";
const lore=archer+"-conoscenze-dell-arciere-arcano",ready=archer+"-tiro-sempre-pronto";
const bow={id:"bow",kind:"attack",targetMode:"selection",label:"Arco",range:"ranged",magicArrow:true,
  components:[{id:"c1",type:"piercing",formula:"1d8+4"}]};
const card=(level=15,more=[])=>({characterBuild:[{classId:"guerriero",subclassId:archer,level}],
  enabledClassFeatureIds:[lore,shot,ready,archer+"-tiro-curvo",archer+"-freccia-magica",...more],classFeaturesConfigured:true,quickActions:[bow]});
const turn={order:["f","t","u"],current:0,round:2};
async function scene(profile=card(),overrides={}) {
  await reset([token("f",{initiativeCard:profile,inInitiative:true,attitude:"pc",...overrides}),
    ...["t","u"].map(id=>token(id,{attitude:"enemy",inInitiative:true}))]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const args=(extra={})=>({action:bow,sourceItem:items[0],targetItem:items[1],turnState:turn,
  outcome:"miss",attackInstanceId:"shot",monkMode:"attack",...extra});
const attack=extra=>buildPcAttackMutation(args(extra));
const apply=async plan=>requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));

test("G6a · otto frecce, da due a sei scelte, una competenza e un trucchetto aggiunto al libro",()=>{
  for (const [level,limit] of [[3,2],[6,2],[7,3],[10,4],[15,5],[18,6],[20,6]]) {
    const choices=classChoiceStatus(card(level,[shot+"-freccia-ammaliante",shot+"-freccia-afferrante"]));
    assert.equal(choices.get(shot).limit,limit);
    assert.equal(choices.get(shot).count,2);
    assert.ok(choices.get(lore).warnings.length);
  }
  for(const id of ["prestidigitation","druidcraft"]) {
    const profile=card(3,[lore+"-arcana",lore+"-"+id]);
    assert.deepEqual(classChoiceStatus(profile).get(lore).warnings,[]);
    assert.deepEqual(subclassGrantedSpells(profile).map(s=>s.spellId),[id]);
  }
});
test("G6a · Tiro Sempre Pronto solo al 15° a riserva vuota, Annulla ripristina lo zero",async()=>{
  const empty={classFeatureState:{version:1,resources:{[pool]:{current:0,maximum:2}}}};
  await scene(card(14),empty);
  await assert.rejects(regainSuperiority("f",ready),/iniziativa/);
  await scene(card(15),empty);
  await regainSuperiority("f",ready);
  assert.equal(meta("f").classFeatureState.resources[pool].current,1);
  await assert.rejects(regainSuperiority("f",ready),/iniziativa/);
  await undo();
  assert.equal(meta("f").classFeatureState.resources[pool].current,0);
});
test("G6a · Tiro Curvo richiede un altro bersaglio, lo stesso arco e il tiro magico appena mancato",async()=>{
  assert.equal(sanitizeQuickActions([bow])[0].magicArrow,true);
  assert.ok(!sanitizeQuickActions([{...bow,range:"melee"}])[0].magicArrow);
  await scene();
  const curve=extra=>attack({targetItem:items[2],monkMode:"curve",attackInstanceId:"curve",...extra});
  assert.throws(()=>curve(),/mancat/);
  await apply(attack());
  assert.throws(()=>curve({targetItem:items[1]}),/diverso/);
  assert.throws(()=>curve({action:{...bow,id:"other"}}),/mancat/);
  assert.throws(()=>curve({turnState:{...turn,round:3}}),/mancat/);
  await apply(curve());
  assert.equal(meta("f").pcAttackState.monkTurn.attacks,1);
  assert.equal(meta("f").pcAttackState.monkTurn.bonus,"curve");
  assert.throws(()=>curve(),/bonus/);
  await undo();
  assert.ok(curve());
  await scene();
  await apply(attack({action:{...bow,magicArrow:false}}));
  assert.throws(()=>curve(),/mancat/);
});
