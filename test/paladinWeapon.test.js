import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk,effects,damage } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
import { SACRED_WEAPON,sacredWeaponOptions,sacredWeaponBenefit } from "../src/sacredWeapon.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const weapon={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",attackBonus:6,
  components:[{id:"c1",formula:"1d8+3",type:"slashing"}]};
const alternate={...weapon,id:"bow",range:"ranged",label:"Arco"};
const card={characterBuild:[{classId:"paladino",subclassId:"paladino-giuramento-di-devozione",level:5}],
  abilityModifiers:{cha:3},quickActions:[weapon,alternate]};
const setup=async(profile=card)=>{
  await reset([token("p",{hp:300,hpMax:400,attitude:"pc",inInitiative:true,initiativeCard:profile})]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["p"],current:0,round:1}});
};
const use=choiceId=>activateClassFeature({sourceId:"p",featureId:SACRED_WEAPON,choiceId});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("P5a · opzioni limitate alle armi reali, scelta obsoleta senza spesa",async()=>{
  assert.deepEqual(sacredWeaponOptions({...card,quickActions:[weapon,alternate,{...weapon,monkWeapon:"unarmed"},
    {...weapon,kind:"spell"},{...weapon,save:"dex"},{...weapon,source:{kind:"spell"}}]}).map(a=>a.id),["blade","bow"]);
  await setup();
  await assert.rejects(use("missing"),/arma/i);
  assert.ok(!meta("p").pcAttackState && !meta("p").classFeatureState);
});

test("P5a · arma scelta, azione, bonus solo al tiro, nessuna modifica permanente e Annulla",async()=>{
  await setup();
  await use("blade");
  assert.equal(meta("p").pcAttackState.monkTurn.actionFeature,SACRED_WEAPON);
  assert.equal(sacredWeaponBenefit(items[0],weapon,1)?.bonus,3);
  assert.equal(sacredWeaponBenefit(items[0],alternate,1),null);
  assert.equal(sacredWeaponBenefit(items[0],weapon,11),null);
  assert.deepEqual(meta("p").initiativeCard.quickActions[0],weapon);
  assert.equal(meta("p").classFeatureState.resources["paladino-incanalare-divinita-usi"].current,0);
  await undo();
  assert.equal(sacredWeaponBenefit(items[0],weapon,1),null);
  assert.ok(!meta("p").pcAttackState?.monkTurn?.actionFeature);
});

test("P5a · perdita di sensi termina Arma Consacrata nello stesso comando del danno",async()=>{
  await setup({...card,abilityModifiers:{cha:-1}});
  await use("bow");
  assert.equal(sacredWeaponBenefit(items[0],alternate,1)?.bonus,1);
  effects.requireAppliedEffectsMutation(await effects.runEffectsMutation([damage("p",300,"ko")],{operationId:"weapon-ko"}));
  assert.equal(meta("p").hp,0);
  assert.ok(!meta("p").classFeatureState.instances.some(i=>i.featureId===SACRED_WEAPON));
  await undo();
  assert.equal(meta("p").hp,300);
  assert.equal(sacredWeaponBenefit(items[0],alternate,1)?.bonus,1);
});

test("P5a · la resistenza alle armi non magiche è superata solo con l’arma scelta",async()=>{
  const {pcAttackPreview}=await import("../src/pcAttackCore.js");
  await setup();
  await use("blade");
  const targetItem=token("devil",{attitude:"enemy",initiativeCard:{damageDefenses:{resistances:["slashing"]},
    monster:{source:"5etools",nonmagicalDefenses:{types:["slashing"],except:["silvered"]}}}});
  const hit=action=>pcAttackPreview({action,sourceItem:items[0],targetItem,outcome:"hit",amounts:{c1:9}});
  assert.equal(hit(weapon).total,9);
  assert.equal(hit(alternate).total,4);
});
