import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,damage,meta,META_KEY,items,replaceItems,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {creatureCanReact}=await import("../src/reactionCandidatesCore.js");
const {pcTurnActionBlocker}=await import("../src/pcAttackTurnActionCore.js");
const {pcAttackPreview}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const turnState={order:["p","a","b"],current:0,round:1};
const options=[
  ["di-devozione","scacciare-i-sacrileghi","undead",false],
  ["degli-antichi","scacciare-gli-infedeli","fey",false],
  ["delle-sentinelle","abiurare-creature-extraplanari","celestial",true],
];
const setup=async([oath,slug,type])=>{
  const subclassId="paladino-giuramento-"+oath;
  const featureId=subclassId+"-incanalare-divinita-"+slug;
  const card={characterBuild:[{classId:"paladino",subclassId,level:5}],abilityModifiers:{cha:3}};
  await reset([token("p",{attitude:"pc",inInitiative:true,initiativeCard:card}),token("a",{creatureType:type,inInitiative:true}),
    token("b",{creatureType:"immondo",inInitiative:true}),token("h",{creatureType:"humanoid"})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turnState});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  return (targetIds,mode="failed-targets")=>activateClassFeature({sourceId:"p",featureId,targetIds,mode});
};
const turned=id=>meta(id).conditions?.instances?.some(c=>c.condition==="Scacciato") || false;
for (const option of options) test("P5c · "+option[0]+" conferma i fallimenti e libera solo il bersaglio danneggiato",async()=>{
  const use=await setup(option);
  await assert.rejects(use(["a","h"]),/tipo/i);
  assert.ok(!turned("a") && !meta("p").pcAttackState);
  await use(["a","b"]);
  assert.ok(turned("a") && turned("b"));
  assert.equal(creatureCanReact(items[1]),option[3]);
  const turn={sourceItem:items[1],turnState:{...turnState,current:1}};
  assert.match(pcTurnActionBlocker({...turn,kind:"disengage"}),/Scacciato/);
  assert.equal(pcTurnActionBlocker({...turn,kind:"dodge"}),"");
  assert.match(pcAttackPreview({...turn,targetItem:items[0],action:{kind:"attack",id:"sword",label:"Spada",range:"melee",
    components:[{type:"slashing",formula:"1d8+3"}]}}).blocker,/Scacciato/);
  await apply([damage("a",1)],{operationId:"hit-a"});
  assert.ok(!turned("a") && turned("b") && creatureCanReact(items[1]));
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(turned("a") && turned("b"));
  assert.equal(meta("p").classFeatureState.resources["paladino-incanalare-divinita-usi"].current,0);
});
test("P5c · senza fallimenti consuma l’azione e un uso, senza applicare condizioni",async()=>{
  for (const option of options) {
    const use=await setup(option);
    await use([],"no-targets");
    assert.ok(meta("p").pcAttackState.monkTurn.actionFeature);
    assert.ok(!turned("p") && !turned("a"));
    assert.equal(meta("p").classFeatureState.resources["paladino-incanalare-divinita-usi"].current,0);
  }
});

test("P5c · 9 metri, vista o udito per Devozione, udito obbligatorio per gli altri giuramenti",async()=>{
  for (const option of options) {
    const use=await setup(option);
    const change=(x,names)=>replaceItems(items.map(t=>t.id!=="a"?t:{...t,position:{x,y:0},
      metadata:{[META_KEY]:{...meta("a"),conditions:{instances:names.map(condition=>({condition,id:condition,active:true}))}}}}));
    change(900,[]);
    await assert.rejects(use(["a"]),/distanza|portata|raggio|lontan/i);
    change(150,["Assordato","Accecato"]);
    await assert.rejects(use(["a"]),/percepire/);
    change(150,["Assordato"]);
    if (option===options[0]) { await use(["a"]); assert.ok(turned("a")); }
    else await assert.rejects(use(["a"]),/percepire/);
  }
});
