import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round,current}});
const id="druido-circolo-delle-spore-infestazione-fungina";
const pool=id+"-usi";
const dead={id:"dead",condition:"Morto",active:true,type:"manual"};
async function setup(data={}) {
  const characterBuild=[{classId:"druido",level:6,subclassId:"druido-circolo-delle-spore"}];
  const corpse={attitude:"enemy",inInitiative:true,hp:0,hpMax:18,creatureType:"beast",
    initiativeCard:{monster:{tokenSize:"small"}},conditions:{instances:[dead]},...data};
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild,abilityModifiers:{wis:3}},hp:17,hpMax:31}),
    token("a",structuredClone(corpse)),token("b",structuredClone(corpse))]);
  items[0].position={x:0,y:0};items[1].position={x:200,y:0};items[2].position={x:100,y:0};
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  await turn(1,1);
}
const use=(targetId="a",params={})=>activateClassFeature({sourceId:"d",featureId:id,targetIds:[targetId],...params});
const left=()=>meta("d").classFeatureState?.resources?.[pool]?.current;
const pill=()=>meta("a").conditions?.instances?.find(i=>i.effectId===id && i.active!==false);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
test("DR7i · reazione, 600 round e usi per Saggezza, un solo Annulla",async()=>{
  await setup();
  const result=await use();
  assert.equal(left(),2);
  assert.equal(result.instance.expiresRound,600);
  assert.ok(pill());
  await assert.rejects(use("b"),/reazione/i);
  assert.equal(left(),2);
  await undo();
  assert.ok(!pill() && !meta("d").conditions?.instances?.some(c=>/Reazione usata/.test(c.condition)));
  assert.equal(left(),undefined);
});
test("DR7i · vivi, non morti, Grandi, fuori portata e reazione indisponibile",async()=>{
  for (const [data,error] of [[{hp:8,conditions:{instances:[]}},/mort/i],[{creatureType:"undead"},/bestia/i],
    [{initiativeCard:{monster:{tokenSize:"large"}}},/taglia/i]]) {
    await setup(data);
    await assert.rejects(use(),error);
    assert.ok(!pill() && left()===undefined);
  }
  await setup();
  items[1].position.x=500;
  await assert.rejects(use());
  items[1].position.x=100;
  await assert.rejects(use("a",{spendReaction:false}),/reazione/i);
  assert.equal(left(),undefined);
});
test("DR7i · uno zero non certifica la morte e una pedina non rivela la taglia",async()=>{
  const {infestationCheck}=await import("../src/druidInfestation.js");
  await setup({hp:0,conditions:{instances:[]}});
  assert.equal(infestationCheck(items[1]).confirm,true);
  await setup({creatureType:"humanoid"});
  assert.equal(infestationCheck(items[1]).confirm,false);
  await setup({initiativeCard:{}});
  assert.equal(infestationCheck(items[1]).confirm,true);
});
