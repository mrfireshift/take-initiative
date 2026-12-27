import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { HAWK_SPIRIT,SPIRIT_TOTEM } from "../src/druidOptions.js";
import { ID } from "../src/constants.js";
const {reactionPromptCandidates}=await import("../src/reactionPromptView.js");
const {useReactionFeature}=await import("../src/reactionFeatureRuntime.js");
const {pcAttackFeatureForm}=await import("../src/pcAttackFeatureFormCore.js");
const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
test.after(cleanup);
const state={order:["e","d","a"],round:1,current:0};
const find=id=>items.find(i=>i.id===id);
const setup=async()=>{
  const characterBuild=[{classId:"druido",subclassId:"druido-circolo-del-pastore",level:5}];
  const spirit={point:{x:0,y:0},parentId:"parent",featureId:SPIRIT_TOTEM,element:"falco",instanceId:"placed",
    geometry:{dpi:100,multiplier:5,radius:30,elevation:0}};
  const pill={id:"totem",type:"class-feature",condition:"Totem Spirituale",active:true,effectId:SPIRIT_TOTEM,
    sourceId:"d",parentEffectId:"parent",choiceId:"falco",mechanics:{spirit}};
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild,abilityModifiers:{wis:3}},
    conditions:{instances:[pill]}}),token("a",{attitude:"ally",inInitiative:true}),token("e",{attitude:"enemy",inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  for (const t of items) t.position={x:t.id==="e"?0:1400,y:0};
};
const offers=(extra={})=>reactionPromptCandidates({items,state,event:{
  trigger:"targeted",attackerId:"a",targetIds:["e"],attackRoll:true,...extra}},"before").filter(c=>c.featureId===HAWK_SPIRIT);
const use=()=>useReactionFeature({sourceId:"d",featureId:HAWK_SPIRIT,visualTargetIds:["a"],protectedId:"e"});
test("DR6d · il Falco misura dal punto al bersaglio, chiunque effettui il tiro",async()=>{
  await setup();
  assert.equal(offers().length,1);
  assert.equal(offers({attackerId:"d"}).length,1);
  assert.equal(offers({trigger:"hit"}).length,0);
  assert.equal(offers({attackRoll:false}).length,0);
  assert.equal(offers({attackerId:"e",targetIds:["a"]}).length,0);
  find("a").position.x=0;
  find("e").position.x=1500;
  assert.equal(offers({attackerId:"e",targetIds:["a"]}).length,1);
  assert.equal((await use()).ok,false);
  find("e").position.x=0;
  assert.equal(offers().length,1);
});
test("DR6d · la reazione del Pastore si spende una volta, Annulla la ripristina",async()=>{
  await setup();
  const result=await use();
  assert.ok(result.ok,result.message);
  assert.equal(offers().length,0);
  assert.equal((await use()).ok,false);
  assert.equal(meta("d").classFeatureState?.resources?.[SPIRIT_TOTEM+"-usi"],undefined);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(offers().length,1);
});
test("DR6d2 · per un attacco di gruppo si distingue ciascun bersaglio ancora in attesa",async()=>{
  await setup();
  find("d").position.x=0;
  const rows=offers({groupAttack:true,targetIds:["e","d"]});
  assert.deepEqual(rows.map(row=>row.protectedId).sort(),["d","e"]);
  assert.notEqual(rows[0].key,rows[1].key);
  assert.deepEqual(offers({groupAttack:true,targetIds:["d"]}).map(row=>row.protectedId),["d"]);
  assert.ok((await use()).ok);
  assert.equal(offers({groupAttack:true,targetIds:["d"]}).length,0);
});
test("DR6d · senza Falco attivo nessuna reazione, anche in console",async()=>{
  await setup();
  const form=()=>pcAttackFeatureForm(getClassFeatureDefinition(HAWK_SPIRIT),{},{item:find("d"),reaction:{inCombat:true}});
  assert.ok(!form().disabledReason);
  meta("d").conditions.instances[0].mechanics.spirit.element="orso";
  assert.equal(offers().length,0);
  assert.match(form().disabledReason,/Falco/);
  assert.equal((await use()).ok,false);
});
