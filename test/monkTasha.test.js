import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { DEDICATED, FUELED, QUICK_HEAL, FOCUS } from "../src/monkOptions.js";
import { monkAttackChoices, monkStrike, focusResult } from "../src/monkTurn.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
const { sanitizeQuickActions } = await import("../src/quickActionsCore.js");
const { buildPcAttackMutation } = await import("../src/pcAttackCore.js");
const { activateClassFeature } = await import("../src/classFeatureRuntime.js");
const { runEffectsMutation, requireAppliedEffectsMutation } = await import("../src/effectsMutations.js");
test.after(cleanup);
const ki="monaco-punti-ki";
const fist={id:"x",kind:"attack",label:"Pugno",targetMode:"selection",range:"melee",monkWeapon:"unarmed",
  components:[{id:"c1",type:"bludgeoning",formula:"1+1"}]};
const weapon={...fist,id:"y",label:"Arco",monkWeapon:"dedicated",range:"ranged",
  components:[{id:"c1",type:"piercing",formula:"1d8+1"}]};
const optional=[DEDICATED,FUELED,QUICK_HEAL,FOCUS];
const card=(level,features=optional)=>({characterBuild:[{classId:"monaco",level},{classId:"mago",level:4}],
  abilityModifiers:{dex:3,str:1},monkEquipment:"martial",
  classFeaturesConfigured:true,enabledClassFeatureIds:["monaco-ki","monaco-arti-marziali","monaco-ki-raffica-di-colpi",...features],
  quickActions:[fist,weapon]});
const turn={order:["m","t"],current:0,round:2};
let serial=0;
async function scene(current=5) {
  await reset([token("m",{initiativeCard:card(5),attitude:"pc",hp:8,hpMax:18,
    classFeatureState:{resources:{[ki]:{current}}}}),token("t",{hp:20,hpMax:20,initiativeCard:{armorClass:15}})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const balance=()=>meta("m").classFeatureState.resources[ki].current;
const attack=(mode,extra={})=>buildPcAttackMutation({sourceItem:items[0],targetItem:items[1],action:weapon,
  turnState:turn,attackInstanceId:"monk-"+(++serial),outcome:"miss",monkMode:mode,...extra});
const apply=async plan=>requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const ready=state=>monkAttackChoices(items[0],state,weapon).some(o=>o.id==="fueled");

test("M9a · quattro privilegi separati e mai automatici",()=>{
  const enabled=profile=>getEnabledClassFeatures(profile).map(f=>f.id).filter(id=>optional.includes(id));
  assert.deepEqual(enabled({characterBuild:card(16).characterBuild}),[]);
  for (const [i,id] of optional.entries()) {
    assert.deepEqual(enabled(card(i+1,[id])),[]);
    assert.deepEqual(enabled(card(i+2,[id])),[id]);
  }
});
test("M9a · una sola arma dedicata, idoneità condizionata alla scelta",()=>{
  const [a,b]=sanitizeQuickActions([weapon,{...weapon,id:"z"}]);
  assert.equal(a.monkWeapon,"dedicated");
  assert.ok(!b.monkWeapon);
  assert.equal(monkStrike(a,card(2,[]),"dex"),a);
  assert.equal(monkStrike(a,card(2),"dex").components[0].formula,"1d8+3");
});
test("M9a · cura rapida, competenza totale, bonus esclusivo e Annulla",async t=>{
  await scene();
  const visuals=[];
  t.after(sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>{
    if(data.spellId===QUICK_HEAL) visuals.push(data.layers.map(layer=>layer.effect.asset));
  }));
  const heal=value=>activateClassFeature({sourceId:"m",featureId:QUICK_HEAL,value});
  await assert.rejects(heal(7),/d6/);
  assert.equal(balance(),5);
  assert.equal(ready(turn),false);
  await heal(3);
  assert.equal(meta("m").hp,15);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(visuals,[["/vfx/f-balm-A.webm"]]);
  assert.equal(balance(),3);
  assert.equal(ready(turn),true);
  assert.equal(ready({...turn,round:3}),false);
  await apply(attack("fueled"));
  assert.equal(balance(),3);
  assert.throws(()=>attack("fueled"),/bonus/);
  await undo();
  assert.equal(ready(turn),true);
  await undo();
  assert.equal(meta("m").hp,8);
  assert.equal(balance(),5);
  assert.equal(ready(turn),false);
  await scene(1);
  await assert.rejects(heal(3));
  assert.equal(meta("m").hp,8);
});
test("M9a · lancio con ki durante l’azione, una sola spesa con beneficio annullabile",async()=>{
  await scene();
  const { CLASS_FEATURE_RESOURCE_POOL_BY_ID } = await import("../src/classFeatureCatalog.js");
  const spend={type:"class-feature:adjust-resource",operationId:"shadow-action",sourceId:"m",kiAction:true,
    pool:CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(ki),characterBuild:card(5).characterBuild,adjustment:{delta:-2},requireAvailable:true};
  const use=op=>runEffectsMutation([op],{kind:"class-feature",targetIds:["m"],label:"Azione con ki"});
  requireAppliedEffectsMutation(await use(spend));
  assert.equal(ready(turn),true);
  assert.equal(balance(),3);
  await undo();
  assert.equal(ready(turn),false);
  assert.equal(balance(),5);
  requireAppliedEffectsMutation(await use({...spend,operationId:"other",kiAction:false}));
  assert.equal(ready(turn),false);
});

test("M9a · mira, bonus di +2 per ki anche se il tiro manca ancora",async()=>{
  await scene();
  assert.equal(focusResult(items[0],items[1],{total:10,ki:2}).outcome,"miss");
  assert.equal(focusResult(items[0],items[1],{total:10,ki:3}).outcome,"hit");
  for (const focus of [{total:15,ki:1},{total:10,ki:4},{total:10,ki:0}]) {
    assert.ok(focusResult(items[0],items[1],focus).reason);
  }
  assert.throws(()=>attack("attack",{focus:{total:10,ki:3}}),/esito/);
  await apply(attack("attack",{focus:{total:10,ki:3},outcome:"hit",componentAmounts:{c1:6}}));
  assert.equal(meta("t").hp,14);
  assert.equal(balance(),2);
  assert.equal(ready(turn),true);
  await undo();
  assert.equal(meta("t").hp,20);
  assert.equal(balance(),5);
  await apply(attack("attack",{focus:{total:10,ki:1}}));
  assert.equal(balance(),4);
  assert.equal(meta("t").hp,20);
});
