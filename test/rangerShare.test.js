import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,items,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {executeSpellUnifiedLifecycle}=await import("../src/spellUnifiedLifecycleAdapter.js");
const {executeSpellUnifiedArea}=await import("../src/spellUnifiedAreaAdapter.js");
const {buildSpellUnifiedPanelContract,createSpellPanelSession}=await import("../src/spellUnifiedPanelCore.js");
const {planSpellCastCost}=await import("../src/spellSlotSpendCore.js");
test.after(cleanup);
const get=id=>items.find(i=>i.id===id);
const subclassId="ranger-signore-delle-bestie";
const featureId=subclassId+"-compagno-del-ranger";
const spells=id=>meta(id)[ID+"/spells"] || [];
async function scene(level=15) {
  const initiativeCard={characterBuild:[{classId:"ranger",level,subclassId}]};
  await reset([token("r",{attitude:"pc",hp:30,hpMax:70,initiativeCard}),
    token("b",{attitude:"ally",hp:5,hpMax:11,creatureType:"bestia"}),token("t",{})]);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await activateClassFeature({featureId,sourceId:"r",targetIds:["b"]});
  get("b").position.x=600;
}
function cast(spellId,slotLevel=1,targets=["r"]) {
  const contract=buildSpellUnifiedPanelContract({spellId,phase:"cast",castContext:{slotLevel}});
  const session=createSpellPanelSession({contract,casterId:"r",targetIds:targets,slotLevel,hpValues:{healing:7}});
  const cost=planSpellCastCost({sourceId:"r",characterBuild:meta("r").initiativeCard.characterBuild,
    resources:meta("r").classFeatureState?.resources,spellLevel:slotLevel,slotLevel,phase:"cast"});
  return {contract,session,runtime:{extraOperations:[cost.operation],sceneEpoch:currentSceneEpoch(),isCurrent:()=>true,
    getItems:sdk.scene.items.getItems,updateItems:sdk.scene.items.updateItems,getSceneMetadata:sdk.scene.getMetadata,
    setSceneMetadata:sdk.scene.setMetadata,currentSceneEpoch,withItemMetaHistory:history.withItemMetaHistory,
    syncHPVisuals:async()=>{}}};
}
async function share(input) {
  const {shareOffer,resolveShare}=await import("../src/rangerShare.js");
  const offer=shareOffer(get("r"),input.contract,input.session);
  assert.ok(offer);
  const companionId=await resolveShare(sdk,offer,input.contract,input.session);
  return {...input,runtime:{...input.runtime,companionId}};
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("R6c · una sola concentrazione e un solo slot su Ranger e bestia, anche oltre la gittata di contatto, un annullamento",async()=>{
  await scene();
  const result=await executeSpellUnifiedLifecycle(await share(cast("barkskin",2)));
  assert.equal(result.status,"committed",JSON.stringify(result.error));
  const spell=id=>spells(id).find(s=>s.spellId==="barkskin");
  assert.ok(spell("r"));
  assert.equal(spell("b").instanceId,spell("r").instanceId);
  assert.equal(meta("r").classFeatureState.resources["spell-slot-2"].current,2);
  assert.equal(Object.keys(meta("r")[ID+"/concentration"]).length,1);
  assert.equal(Object.keys(meta("b")[ID+"/concentration"] || {}).length,0);
  await undo();
  assert.ok(!spell("r") && !spell("b"));
  assert.ok(!meta("r").classFeatureState.resources?.["spell-slot-2"]);
});

test("R6c · Cura Ferite con un tiro, uno slot e annullamento su entrambi",async()=>{
  await scene();
  const result=await executeSpellUnifiedArea(await share(cast("cure-wounds")));
  assert.equal(result.status,"applied",JSON.stringify(result.errors));
  assert.deepEqual([meta("r").hp,meta("b").hp],[37,12]);
  assert.equal(meta("r").classFeatureState.resources["spell-slot-1"].current,3);
  await undo();
  assert.deepEqual([meta("r").hp,meta("b").hp],[30,5]);
  assert.ok(!meta("r").classFeatureState.resources?.["spell-slot-1"]);
});

test("R6c · verifica soglia, bersaglio, magia personale, area, distanza attuale e legame",async()=>{
  const {shareOffer,resolveShare}=await import("../src/rangerShare.js");
  const offer=input=>shareOffer(get("r"),input.contract,input.session);
  await scene(14);
  assert.ok(!offer(cast("jump")));
  await scene();
  assert.ok(!offer(cast("jump",1,["t"])));
  assert.ok(!offer(cast("aid",2,["b","r"])));
  assert.ok(!offer(cast("pass-without-trace",2)));
  const self=await share(cast("absorb-elements",1,[]));
  const got=await executeSpellUnifiedLifecycle({...self,runtime:{...self.runtime,executor:async req=>req.targetIds}});
  assert.deepEqual(got.changedIds,["r","b"]);
  const input=cast("jump");
  const selected=offer(input);
  const confirm=()=>resolveShare(sdk,selected,input.contract,input.session);
  get("b").position.x=700;
  await assert.rejects(confirm(),/9 m/);
  get("b").position.x=400;
  meta("b").conditions.instances=[];
  await assert.rejects(confirm(),/legame/i);
  assert.ok(!meta("r").classFeatureState.resources?.["spell-slot-1"]);
});
