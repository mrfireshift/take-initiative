import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,items,effects,damage,history} from "../test-support/sharedHpHarness.js";
import {FORGE_BLESSING,ARTISAN,CLERIC_CHANNEL} from "../src/clericOptions.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {forgeOptions,forgeBonus,FORGE_ARMOR} from "../src/clericForge.js";
import {targetArmorClassEffects} from "../src/pcAttackTargetFactsCore.js";
const {pcAttackPreview,buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {getEnabledClassFeatures}=await import("../src/classFeatureCatalog.js");
const {takeGroupRest,activateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const forge=level=>({characterBuild:[{classId:"chierico",level,subclassId:"chierico-dominio-della-forgia"}]});
test("CH8a · il rituale dell’Artigiano usa Incanalare, fuori dalla sequenza delle azioni di attacco",async()=>{
  assert.ok(!getEnabledClassFeatures(forge(1)).some(f=>f.id===ARTISAN));
  const feature=getEnabledClassFeatures(forge(2)).find(f=>f.id===ARTISAN);
  assert.equal(feature.activation.primary,"rituale_di_1_ora");
  assert.equal(feature.quickActionEligible,false);
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:forge(2)})]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["c"],round:1,current:0}});
  const use=()=>activateClassFeature({sourceId:"c",featureId:ARTISAN});
  await use();
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,0);
  assert.ok(!meta("c").pcAttackState?.monkTurn?.actionFeature);
  await assert.rejects(use);
  await takeGroupRest({sourceIds:["c"],longRest:false});
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
});

const sword={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",attackBonus:6,
  components:[{id:"c1",formula:"1d8+3",type:"slashing"}]};
const equip=async(distance=1)=>{
  await reset([token("c",{attitude:"pc",hp:300,hpMax:400,inInitiative:true,initiativeCard:forge(4)}),
    token("a",{attitude:"pc",hp:30,hpMax:30,inInitiative:true,initiativeCard:{armorClass:15,quickActions:[sword,
      {...sword,id:"magic",magical:true},{...sword,id:"fist",monkWeapon:"unarmed"}]}}),
    token("b",{attitude:"enemy",hp:30,hpMax:30,inInitiative:true,initiativeCard:{characterBuild:[
      {classId:"chierico",level:17,subclassId:"chierico-dominio-della-guerra"}]}})]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a","b"],round:1,current:0}});
  sdk.scene.items.getItemBounds=async([id])=>{
    const x=id==="c"?0:distance*150;
    return {min:{x,y:0},max:{x:x+150,y:150},center:{x:x+75,y:75},width:150,height:150};
  };
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
};
const use=(choiceId="blade",id="a")=>activateClassFeature({sourceId:"c",featureId:FORGE_BLESSING,targetIds:[id],choiceId});
const left=()=>meta("c").classFeatureState?.resources?.[FORGE_BLESSING+"-usi"]?.current ?? 1;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
test("CH8b · solo un oggetto non magico entro contatto. CA temporanea e Annulla",async()=>{
  await equip(5);
  await assert.rejects(use());
  assert.equal(left(),1);
  await equip();
  assert.deepEqual(forgeOptions(items[1]).map(o=>o.id),[FORGE_ARMOR,"blade","weapon:table"]);
  await assert.rejects(use("magic"));
  await assert.rejects(use("missing"));
  assert.equal(left(),1);
  await use(FORGE_ARMOR);
  assert.equal(left(),0);
  assert.equal(targetArmorClassEffects(meta("a"))[0]?.bonus,1);
  assert.equal(meta("a").initiativeCard.armorClass,15);
  await assert.rejects(use());
  await undo();
  assert.equal(left(),1);
  assert.equal(targetArmorClassEffects(meta("a")).length,0);
  await use("weapon:table","c");
  assert.equal(left(),0);
  assert.equal(targetArmorClassEffects(meta("c")).length,0);
});
test("CH8b · Spada +1, magica anche per le resistenze. Il portatore conserva la scheda",async()=>{
  await equip();
  const options={action:sword,sourceItem:items[1],targetItem:items[2],outcome:"hit",amounts:{c1:10}};
  assert.equal(pcAttackPreview(options).total,5);
  await use();
  assert.equal(forgeBonus(items[1],sword),1);
  assert.equal(forgeBonus(items[1],{...sword,id:"magic"}),0);
  const after={...options,sourceItem:items[1]};
  assert.equal(pcAttackPreview(after).total,11);
  const p=buildPcAttackMutation({...after,componentAmounts:options.amounts,attackInstanceId:"forged"});
  effects.requireAppliedEffectsMutation(await effects.runEffectsMutation(p.operations,p.options));
  assert.equal(meta("b").hp,19);
  assert.deepEqual(meta("a").initiativeCard.quickActions[0],sword);
});
test("CH8b · solo il riposo lungo del fabbro termina la benedizione su un alleato",async()=>{
  await equip();
  await use();
  await takeGroupRest({sourceIds:["a"],longRest:true});
  await takeGroupRest({sourceIds:["c"],longRest:false});
  assert.equal(forgeBonus(items[1],sword),1);
  assert.equal(left(),0);
  await takeGroupRest({sourceIds:["c"],longRest:true});
  assert.equal(forgeBonus(items[1],sword),0);
  assert.equal(left(),1);
  await undo();
  assert.equal(forgeBonus(items[1],sword),1);
  assert.equal(left(),0);
});
test("CH8b · la morte del Chierico termina il bonus, perdere i sensi lo conserva",async()=>{
  await equip();
  await use();
  for (const [amount,bonus] of [[300,1],[700,0]]) {
    const hit=damage("c",amount,"ko"+amount);
    hit.updates[0].hp=0;
    effects.requireAppliedEffectsMutation(await effects.runEffectsMutation([hit],{operationId:"forge-"+amount}));
    assert.equal(meta("c").hp,0);
    assert.equal(meta("c").conditions.instances.some(c=>c.condition==="Morto"),bonus===0);
    assert.equal(forgeBonus(items[1],sword),bonus);
    await undo();
    assert.equal(forgeBonus(items[1],sword),1);
  }
});
