import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {getPcAttackPresentation}=await import("../src/pcAttackExecution.js");
const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
const {creatureCastableSpellIds}=await import("../src/attackReactionsCore.js");
test.after(cleanup);
const sub="ladro-mistificatore-arcano",featureId=sub+"-ladro-di-incantesimi";
const ray="scorching-ray",turn={order:["t","r"],current:0,round:3};
const actor=id=>items.find(item=>item.id===id);
const knows=(id,spell=ray)=>creatureCastableSpellIds(actor(id)).has(spell);
async function scene(level=17) {
  const card={characterBuild:[{classId:"ladro",level,subclassId:sub}],abilityModifiers:{int:4}};
  await reset([token("r",{hp:25,inInitiative:true,initiativeCard:card,attitude:"pc"}),
    token("t",{hp:50,inInitiative:true,attitude:"enemy",initiativeCard:{spellbook:{spellIds:[ray,"shield"]}}})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
}
const steal=(spellId=ray,spellMode="steal")=>activateClassFeature({sourceId:"r",targetIds:["t"],featureId,
  spellMode,spellId,spellLevelConfirmed:true});
test("L6b · il furto abilita la console solo finché dura e lascia intatto il libro",async()=>{
  await scene();
  assert.equal(knows("r"),false);
  assert.equal(knows("t"),true);
  await steal();
  assert.equal(knows("r"),true);
  assert.equal(knows("t"),false);
  assert.equal(knows("t","shield"),true);
  assert.equal(meta("r").initiativeCard.spellbook,undefined);
  const choice=(await getPcAttackPresentation("r")).picker.find(entry=>entry.spellId===ray);
  assert.ok(choice?.actionId);
  assert.ok((await getPcAttackPresentation("r",choice.actionId)).action);
  const [instance]=meta("r").classFeatureState.instances;
  await deactivateClassFeature("r",instance.instanceId);
  assert.equal(knows("r"),false);
  assert.equal(knows("t"),true);
});
test("L6b · annulla restituisce magia, reazione e uso",async()=>{
  await scene();
  await steal("shield");
  assert.equal(knows("r","shield"),true);
  assert.equal(knows("t","shield"),false);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(knows("r","shield"),false);
  assert.equal(knows("t","shield"),true);
  await steal("shield");
});
test("L6b · oltre il proprio livello è ammessa solo la negazione",async()=>{
  await scene();
  await assert.rejects(steal("banishment"),/livello/iu);
  await steal("banishment","deny");
  assert.equal(knows("r","banishment"),false);
  assert.equal(meta("r").classFeatureState.resources[featureId+"-usi"].current,0);
  await scene(19);
  await steal("banishment");
  assert.equal(knows("r","banishment"),true);
});

test("L6b · scadenza, slot propri, rifiuto del nuovo lancio e reazione già spesa",async()=>{
  const {hasReactionUsed}=await import("../src/reactionTrackerCore.js");
  const {pcAttackSpellCastPlan}=await import("../src/pcAttackCore.js");
  const {theftProfile,theftGrants}=await import("../src/spellTheft.js");
  const {reactionSpellAvailable}=await import("../src/reactionCandidatesCore.js");
  const plan=id=>pcAttackSpellCastPlan({sourceItem:actor(id),turnState:turn,attack:{spell:{spellId:ray}},
    spellCast:{slotLevel:2,castId:"new"}});
  await scene();
  await steal();
  const grants=round=>theftGrants(theftProfile(meta("r").initiativeCard,actor("r"),round));
  assert.equal(grants(turn.round+4799)[0]?.spellId,ray);
  assert.deepEqual(grants(turn.round+4800),[]);
  assert.equal(hasReactionUsed(meta("r").conditions),true);
  assert.equal(plan("r").ok,true);
  assert.match(plan("t").reason,/sottratta/iu);
  assert.equal(reactionSpellAvailable(actor("t"),ray,2),false);
  assert.equal(reactionSpellAvailable(actor("t"),"shield",1),true);
  const conditions=structuredClone(meta("r").conditions);
  await scene();
  await sdk.scene.items.updateItems(["r"],([item])=>{ item.metadata[ID+"/meta"].conditions=conditions; });
  await assert.rejects(steal(),/reazione/iu);
  assert.equal(knows("r"),false);
});

test("L6b · TS e livello effettivo, anche con slot superiore e trucchetti",async()=>{
  const {theftDC,theftMode}=await import("../src/spellTheft.js");
  await scene();
  const card=meta("r").initiativeCard;
  assert.equal(theftDC(card),18);
  assert.equal(theftDC({spellSaveDC:15}),15);
  assert.equal(theftMode(card,0,2),"deny");
  assert.equal(theftMode(card,2,4),"deny");
  assert.equal(theftMode(card,2,3),"steal");
  assert.equal(theftMode(card,2,null),"steal");
});
test("L6b · bersaglio unico, costo del lancio e furto nello stesso Annulla",async()=>{
  const {planSpellCastCost}=await import("../src/spellSlotSpendCore.js");
  const {theftCastingBlock}=await import("../src/spellTheft.js");
  await scene();
  const characterBuild=[{classId:"mago",level:5}];
  await sdk.scene.items.updateItems(["t"],([target])=>{target.metadata[ID+"/meta"].initiativeCard.characterBuild=characterBuild;});
  const {operation}=planSpellCastCost({sourceId:"t",characterBuild,spellLevel:2,slotLevel:2});
  const result=await activateClassFeature({sourceId:"r",targetIds:["t"],featureId,spellMode:"steal",
    spellId:ray,spellLevelConfirmed:true,deniedCast:{casterId:"t",extraOperations:[operation]}});
  const slots=()=>meta("t").classFeatureState?.resources?.["spell-slot-2"]?.current;
  assert.equal(slots(),2);
  assert.equal(theftCastingBlock(meta("t"),ray,result.instance.instanceId),"");
  assert.ok(theftCastingBlock(meta("t"),ray,"other"));
  assert.equal(knows("r"),true);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(slots(),undefined);
  assert.equal(knows("r"),false);
  assert.equal(knows("t"),true);
});
test("L6b · il TS superato consuma reazione e uso senza furto",async()=>{
  const {useReactionFeature}=await import("../src/reactionFeatureRuntime.js");
  const {hasReactionUsed}=await import("../src/reactionTrackerCore.js");
  await scene();
  const save=()=>useReactionFeature({sourceId:"r",featureId});
  assert.equal((await save()).ok,true);
  assert.equal(hasReactionUsed(meta("r").conditions),true);
  assert.equal(knows("t"),true);
  assert.equal(meta("r").classFeatureState.resources[featureId+"-usi"].current,0);
  assert.equal((await save()).ok,false);
});

test("L6b · Blocca persone e Ragnatela condividono il percorso ma solo la zona rimane",async()=>{
  const {buildSpellUnifiedPanelContract}=await import("../src/spellUnifiedPanelCore.js");
  const {theftEndsCast}=await import("../src/spellTheft.js");
  const ends=(spellId,targets=["r"])=>theftEndsCast(buildSpellUnifiedPanelContract({spellId}).execution,targets,"r");
  assert.equal(ends("hold-person"),true);
  assert.equal(ends("hold-person",["r","a"]),false);
  assert.equal(ends("hold-person",["a"]),false);
  assert.equal(ends("web"),false);
  assert.equal(ends("spiritual-weapon"),false);
});
