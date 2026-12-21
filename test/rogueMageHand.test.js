import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {executePcTurnAction}=await import("../src/pcAttackExecution.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
const {pcAttackTargetNotes}=await import("../src/pcAttackTurnActionCore.js");
const {thirdCasterStatus}=await import("../src/thirdCaster.js");
test.after(cleanup);
const sub="ladro-mistificatore-arcano",hand=sub+"-gioco-di-prestigio-della-mano-magica";
const trick=sub+"-ingannatore-versatile",ambush=sub+"-imboscata-magica";
const card=level=>({characterBuild:[{classId:"ladro",level,subclassId:sub}],abilityModifiers:{int:4,dex:3}});
const turn={order:["r","t"],current:0,round:3};
async function scene(level=13) {
  await reset([token("r",{hp:25,inInitiative:true,initiativeCard:card(level),attitude:"pc"}),
    token("t",{hp:50,inInitiative:true,attitude:"enemy"})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
}
const activate=featureId=>activateClassFeature({sourceId:"r",targetIds:["t"],featureId});
test("L6a · scuole, Mano Magica e soglie del libro dal 3° al 20°",()=>{
  const read=(n,spellIds)=>thirdCasterStatus({...card(n),spellbook:{spellIds}})[0];
  const book=read(3,["mage-hand","charm-person","silent-image","shield"]);
  assert.equal(book.other,1);
  assert.deepEqual(book.warnings,[]);
  assert.equal(read(10,[]).cantrips,4);
  assert.equal(read(20,[]).spells,13);
  assert.deepEqual([3,8,14,20].map(n=>read(n,[]).open),[1,2,3,4]);
  assert.match(read(3,["shield","magic-missile"]).summary,/Mano Magica.*scuola libera/);
});
test("L6a · controllare la Mano, distraendo o usando gli arnesi, spende una sola azione bonus del Ladro",async()=>{
  await scene();
  const f=getClassFeatureDefinition(hand);
  const request=pcAttackFeatureRequest(f,pcAttackFeatureForm(f),{action:"handTools"},{sourceId:"r"});
  assert.deepEqual(request.turnAction,{kind:"handTools",via:hand});
  await executePcTurnAction({...request.turnAction,sourceId:"r",attackInstanceId:"hand"});
  await assert.rejects(activate(trick),/bonus/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  await activate(trick);
  assert.ok(meta("r").pcAttackState?.monkTurn.bonus);
  const notes=sourceItem=>pcAttackTargetNotes({attack:{range:"melee"},sourceItem,targetItem:items[1],turnState:turn}).join(" ");
  assert.match(notes(items[0]),/Ingannatore Versatile.*vantaggio/);
  assert.doesNotMatch(notes(token("z")),/Ingannatore Versatile/);
  await assert.rejects(executePcTurnAction({...request.turnAction,sourceId:"r",attackInstanceId:"hand2"}),/bonus/);
});
test("L6a · Imboscata Magica distingue il lanciatore e il bersaglio nel pannello dei TS",async()=>{
  await scene();
  await activate(ambush);
  const {ambushSources}=await import("../src/arcaneTrickster.js");
  const sources=ambushSources(items[1]);
  assert.deepEqual(sources,["r"]);
  const {buildSpellUnifiedPanelContract,createSpellPanelSession}=await import("../src/spellUnifiedPanelCore.js");
  const {buildUnifiedPanelViewModel}=await import("../src/spellUnifiedPanelViewCore.js");
  const contract=buildSpellUnifiedPanelContract({spellId:"fireball",phase:"cast"});
  const view=buildUnifiedPanelViewModel({contract,session:createSpellPanelSession({contract,casterId:"r",targetIds:["t","u"]}),
    selectedCatalogKey:"fireball",casterOptions:[{value:"r",label:"Ladro"}],
    targetCandidates:["t","u"].map(key=>({key,label:key,hp:30,hpMax:30,dodging:true,ambushSources:key==="t"?sources:["other"]}))});
  assert.match(view.targets.candidates[0].saveNote,/Schivata.*Imboscata Magica/);
  assert.doesNotMatch(view.targets.candidates[1].saveNote,/Imboscata Magica/);
});
