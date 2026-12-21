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
const arrow=slug=>shot+"-freccia-"+slug;
const fire=(slug,type,extra={},overrides={})=>attack({outcome:"hit",componentAmounts:{c1:1},
  activations:[{id:arrow(slug),type,amount:2,...extra}],...overrides});
const pills=id=>meta(id).conditions?.instances?.filter(c=>c.active!==false)||[];
test("G6b · Esiliante termina alla fine del prossimo turno del bersaglio",async()=>{
  await scene(card(18,[arrow("esiliante")]));
  await apply(fire("esiliante","force",{saveOutcome:"failed"}));
  const [pill]=pills("t");
  assert.deepEqual([pill.expiry.actor,pill.expiry.actorId,pill.expiry.mode,pill.expiry.anchor],["target","t","turn-end","next-turn"]);
});
test("G6b · Indebolente dimezza anche un critico magico, mai un incantesimo",async()=>{
  const {pcAttackPreview}=await import("../src/pcAttackCore.js");
  await scene(card(10,[arrow("indebolente")]));
  await apply(fire("indebolente","necrotic",{saveOutcome:"failed"}));
  const hit=args({action:{...bow,magical:true},monkMode:"",sourceItem:items[1],targetItem:items[2],outcome:"critical",
    componentAmounts:{c1:9},amounts:{c1:9},attackInstanceId:"critical"});
  assert.equal(pcAttackPreview(hit).total,4);
  assert.equal(buildPcAttackMutation(hit).damageComponents[0].amount,4);
  assert.equal(pcAttackPreview({...hit,action:{...bow,spellAttack:true}}).total,9);
});
test("G6b · Rovi, danno confermato anche fuori turno, nuovo tiro sostituisce e Annulla ripristina",async()=>{
  const {planBrambleMovementNotices}=await import("../src/compulsionMovementReminderCore.js");
  const {buildReminderResolutionPlan}=await import("../src/reminderResolutionCore.js");
  for(const level of [3,18]) {
    await scene(card(level,[arrow("afferrante")]));
    await apply(fire("afferrante","poison"));
    const moved={items,initiativeState:turn,changedRecords:[{flags:{movement:true},after:{id:"t"}}]};
    const [notice]=planBrambleMovementNotices(moved);
    assert.equal(notice.resolution.damage.dice,level===3?"2d6":"4d6");
    assert.equal(planBrambleMovementNotices(moved)[0].activationId,notice.activationId);
    const plan=buildReminderResolutionPlan({notice,items,outcome:"confirmed",damageRoll:5,
      sceneMetadata:{"com.thebigpicture.initiative/state":turn}});
    assert.equal(plan.status,"ready");
    assert.ok(plan.operations.some(op=>op.type==="hp:set")||plan.metadataPatches?.some(p=>p.fields?.hp));
    assert.ok(!plan.operations.some(op=>op.type==="condition:remove-instances"));
    const again=overrides=>fire("afferrante","poison",{},{attackInstanceId:"again",turnState:{...turn,round:3},...overrides});
    await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{...turn,round:3}});
    assert.ok(again());
    await apply(again({targetItem:items[2]}));
    assert.equal(pills("t").length,0);
    assert.equal(pills("u")[0].effectId,arrow("afferrante"));
    await undo();
    assert.equal(pills("t")[0].effectId,arrow("afferrante"));
  }
});
test("G6b · Ammaliante lega l’alleato senza reazione, attacco mancato e Annulla",async()=>{
  await scene(card(10,[arrow("ammaliante")]));
  meta("u").attitude="ally";
  const aim=(allyId="")=>fire("ammaliante","psychic",{saveOutcome:"failed",allyId},{tempHpItems:items});
  assert.ok(aim(),"alleato senza token al tavolo");
  assert.throws(()=>aim("t"),/alleato/);
  await apply(aim("u"));
  const [charm]=pills("t");
  assert.equal(charm.mechanics.charmedBy,"u");
  assert.equal(charm.expiry.actorId,"f");
  assert.equal(pills("u").length,0);
  await apply(attack({attackInstanceId:"ally",monkMode:"",sourceItem:items[2]}));
  assert.equal(pills("t").length,0);
  await undo();
  assert.equal(pills("t")[0].mechanics.charmedBy,"u");
});
test("G6b · le otto frecce usano il livello di classe, le sei con TS usano Intelligenza",async()=>{
  const {pcAttackActivationOptions,pcAttackModeOptions}=await import("../src/pcAttackCore.js");
  const ids=["ammaliante","esiliante","indebolente","d-ombra","esplosiva","afferrante","perforante","cercatrice"].map(arrow);
  for (const level of [3,17,18]) {
    await scene({...card(level,ids),abilityModifiers:{int:2}});
    const ctx=args({outcome:"hit"});
    const options=[...pcAttackActivationOptions(ctx),...pcAttackModeOptions(ctx)].filter(o=>ids.includes(o.id));
    assert.equal(options.length,8);
    assert.equal(options.filter(o=>o.save).length,6);
    for(const o of options) {
      if(o.save) assert.equal(o.save.dc,level===3?12:16);
      const small=ids.slice(-2).includes(o.id);
      const dice=o.id===arrow("esiliante") ? (level>=18?"2d6":"") : small ? (level>=18?"2d6":"1d6") : level>=18?"4d6":"2d6";
      assert.equal(o.dice||"",dice,o.id);
    }
  }
});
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
