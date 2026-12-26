import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,sdk,meta,setRole,history} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {GRAVE_EYES,graveEyesPool,MORTALITY} from "../src/clericOptions.js";
import {getSpellDefinition} from "../src/spells-srd.js";
const {elderOffer,elderSpend,elderCastBlock}=await import("../src/elderCast.js");
const {validateSpellCasterRange}=await import("../src/spellUnifiedPanelSceneProvider.js");
const {buildSpellUnifiedPanelContract}=await import("../src/spellUnifiedPanelCore.js");
test.after(cleanup);
const grave=level=>({characterBuild:[{classId:"chierico",level,subclassId:"chierico-dominio-della-tomba"}]});
const spell=getSpellDefinition("spare-the-dying");
const {activateClassFeature,divineSenseReport,takeGroupRest}=await import("../src/classFeatureRuntime.js");
const {activeChoices,featureReport}=await import("../src/pcAttackActiveChoices.js");
const eyes=()=>activateClassFeature({sourceId:"c",featureId:GRAVE_EYES});
async function graveScene(wis=2) {
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:{...grave(1),abilityModifiers:{wis}}}),
    token("Segreto",{creatureType:"undead"}),token("Diavolo",{creatureType:"fiend"}),token("Angelo",{creatureType:"celestial"}),
    token("Nascosto",{creatureType:"Non morto",conditions:{instances:[{id:"mask",active:true,effectId:"nondetection"}]}})]);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  items[1].position.x=1200;
  await sdk.scene.setMetadata({[ID+"/state"]:{round:1,current:0,order:["c","Segreto"]}});
}
const scan=id=>divineSenseReport("c",id,true);
const balance=()=>meta("c").classFeatureState.resources[graveEyesPool.id].current;
test("CH8e · posizione aggiornata solo al GM, senza identità né presenza schermata",async()=>{
  await graveScene();
  await eyes();
  const instance=meta("c").classFeatureState.instances.find(i=>i.featureId===GRAVE_EYES);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,GRAVE_EYES);
  assert.equal(balance(),1);
  const rows=await scan(instance.instanceId);
  assert.equal(rows.length,1);
  assert.match(rows[0],/12 a destra/);
  assert.doesNotMatch(JSON.stringify(rows),/Segreto|Diavolo|Nascosto|Angelo/);
  const form=activeChoices({id:GRAVE_EYES},{active:{[GRAVE_EYES]:[instance]}},{values:{follow:"scan:"+instance.instanceId}});
  assert.equal(form.activeId,instance.instanceId);
  assert.match(featureReport("divineSenseReport",rows,GRAVE_EYES),/Chierico/);
  await assert.rejects(divineSenseReport("c",instance.instanceId),/attiva/);
  await assert.rejects(scan("altro"),/attivi/);
  items[1].position.x=1300;
  assert.deepEqual(await scan(),[]);
  assert.equal(balance(),1);
  setRole("PLAYER");
  try { await assert.rejects(scan(),/GM/); } finally {setRole("GM");}
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  await assert.rejects(scan(),/attivi/);
});
test("CH8e · almeno un uso al giorno e solo nel turno del Chierico",async()=>{
  await graveScene(-1);
  const state={round:1,order:["c","Segreto"]};
  await sdk.scene.setMetadata({[ID+"/state"]:{...state,current:1}});
  await assert.rejects(eyes(),/turno/);
  await sdk.scene.setMetadata({[ID+"/state"]:{...state,current:0}});
  await eyes();
  assert.equal(balance(),0);
  await takeGroupRest({sourceIds:["c"],longRest:false});
  assert.equal(balance(),0);
  await takeGroupRest({sourceIds:["c"],longRest:true});
  assert.equal(balance(),1);
});
const setup=async()=>{
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:grave(1)}),token("a",{hp:0,hpMax:20,attitude:"pc"})]);
};
test("CH8c · Salvare i Morenti arriva a 9 m solo con Cerchio di Mortalità",async()=>{
  await setup();
  const contract=buildSpellUnifiedPanelContract({spellId:spell.id});
  const session={casterId:"c",targetIds:["a"]};
  let x=900;
  sdk.scene.items.getItemBounds=async([id])=>{
    const left=id==="c"?0:x;
    return {min:{x:left,y:0},max:{x:left+150,y:150},center:{x:left+75,y:75},width:150,height:150};
  };
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  const check=async()=> (await validateSpellCasterRange(sdk,{contract,session,items})).valid;
  assert.ok(await check());
  x=1050;
  assert.equal(await check(),false);
  x=450;
  meta("c").initiativeCard={...grave(1),classFeaturesConfigured:true,enabledClassFeatureIds:[]};
  assert.equal(await check(),false);
  x=150;
  assert.ok(await check());
});
test("CH8c · azione bonus facoltativa, nuova verifica di turno e di dominio",async()=>{
  await setup();
  const state={order:["c","a"],current:0,round:2};
  const offer=elderOffer(items[0],spell);
  assert.ok(offer);
  assert.ok(!elderOffer(items[0],getSpellDefinition("sacred-flame")));
  const spend=()=>elderSpend(items[0],spell,state,offer);
  assert.throws(()=>elderSpend(items[0],spell,{...state,current:1},offer),/Chierico/);
  const plan=spend();
  assert.ok(!meta("c").pcAttackState);
  meta("c").pcAttackState=plan.patch.fields.pcAttackState.value;
  assert.equal(meta("c").pcAttackState.monkTurn.bonus,MORTALITY);
  assert.throws(spend,/bonus/);
  assert.match(elderCastBlock(items[0],getSpellDefinition("bless"),state),/trucchetti/);
  assert.equal(elderCastBlock(items[0],getSpellDefinition("sacred-flame"),state),"");
  state.round++;
  meta("c").initiativeCard.characterBuild[0].subclassId="chierico-dominio-della-vita";
  assert.ok(!elderOffer(items[0],spell));
  assert.throws(spend,/Mortalità/);
});
