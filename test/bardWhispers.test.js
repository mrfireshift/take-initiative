import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,damage,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {WHISPERS_COLLEGE,WHISPER_BLADES,TERROR,SHADOW_LORE,WHISPER_MANTLE,shadowCount,shadowPool} from "../src/bardWhispers.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
const {activateClassFeature,deactivateClassFeature,takeGroupRest,shortRestClassFeatureResources,resetClassFeatureResources,adjustClassFeatureResource}=await import("../src/classFeatureRuntime.js");
const {pcAttackLinkEnds,buildPcAttackMutation,pcAttackActivationOptions}=await import("../src/pcAttackCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const turn={order:["b","a"],current:0,round:2};
const sword={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
const profile=level=>({characterBuild:[{classId:"bardo",subclassId:WHISPERS_COLLEGE,level}],abilityModifiers:{cha:3,dex:4}});
const setup=async level=>{
  await reset([token("b",{attitude:"pc",inInitiative:true,initiativeCard:profile(level)}),token("a",{inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
};

const pool="bardo-ispirazione-bardica-usi";
const context=(turnState=turn)=>({sourceItem:items[0],targetItem:items[1],action:sword,turnState,outcome:"hit",componentAmounts:{c1:1},
  expectedDefenses:{},attackInstanceId:"sting",activations:[{id:WHISPER_BLADES,type:"psychic",amount:8}]});
const blades=(extra={})=>pcAttackActivationOptions({...context(),...extra}).find(o=>o.id===WHISPER_BLADES);
const commit=async p=>requireAppliedEffectsMutation(await runEffectsMutation(p.operations,p.options));
const spend=()=>adjustClassFeatureResource("b",pool,{delta:-1},{featureId:WHISPER_BLADES});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

const words=async()=>{
  await setup(14);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
};
const use=(featureId,mode="failed-targets")=>activateClassFeature({sourceId:"b",featureId,targetIds:["a"],mode});
const effect=id=>meta("a").conditions?.instances?.find(i=>i.effectId===id);
const left=id=>meta("b").classFeatureState?.resources?.[id+"-usi"]?.current??1;

test("BD7b · avvisa della CD, spende anche su successo, distingue riposi e azione",async()=>{
  for (const id of [TERROR,SHADOW_LORE]){
    await words();
    const feature=getClassFeatureDefinition(id);
    const form=pcAttackFeatureForm(feature,{},{card:profile(14),values:{mode:"no-targets"}});
    assert.match(form.note,/CD 16/);
    const result=pcAttackFeatureRequest(feature,form,{mode:"no-targets"},{sourceId:"b"});
    await activateClassFeature(result.params);
    assert.equal(left(id),0);
    assert.equal(!!effect(id),false);
    assert.equal(meta("b").pcAttackState?.monkTurn?.actionFeature,id===TERROR?undefined:id);
    await undo();
    assert.equal(left(id),1);
    await use(id,"no-targets");
    await shortRestClassFeatureResources("b");
    assert.equal(left(id),id===TERROR?1:0);
    await resetClassFeatureResources("b",{longRest:true});
    assert.equal(left(id),1);
  }
});

test("BD7b · tipo, udito, distanza e immunità prima della spesa",async()=>{
  await words();
  meta("a").creatureType="undead";
  await assert.rejects(use(TERROR),/umanoide/);
  meta("a").creatureType="humanoid";
  meta("a").conditions={version:2,instances:[{id:"d",active:true,condition:"Assordato"}]};
  await assert.rejects(use(SHADOW_LORE),/sente/);
  delete meta("a").conditions;
  items[1].position.x=950;
  await assert.rejects(use(SHADOW_LORE));
  items[1].position.x=100;
  meta("a").initiativeCard={monster:{conditionImmunities:["Affascinato","Spaventato"]}};
  for (const id of [TERROR,SHADOW_LORE]){
    await assert.rejects(use(id),/immune/);
    assert.equal(left(id),1);
  }
});

test("BD7b · Terrore termina per danni o attacco anche mancato",async()=>{
  await words();
  await use(TERROR);
  assert.equal(effect(TERROR).expiry.remaining,600);
  await commit(buildPcAttackMutation({...context(),activations:[],outcome:"miss"}));
  assert.ok(!effect(TERROR));
  await undo();
  assert.ok(effect(TERROR));
  requireAppliedEffectsMutation(await apply([damage("a",1)]));
  assert.ok(!effect(TERROR));
});

test("BD7b · Conoscenze finisce per attacchi e danni del Bardo o di un alleato, non per un TS",async()=>{
  await words();
  await use(SHADOW_LORE);
  assert.equal(effect(SHADOW_LORE).expiry.remaining,4800);
  const ends=(sourceItem,extra)=>pcAttackLinkEnds({targetItem:items[1],linkItems:items,sourceItem,...extra})
    .some(c=>c.featureId===SHADOW_LORE);
  assert.ok(!ends(items[0],{saveForced:true}));
  assert.ok(ends(items[0],{attackRoll:true}));
  assert.ok(ends(token("f",{attitude:"ally"}),{damaged:true}));
  assert.ok(!ends(token("e",{attitude:"enemy"}),{attackRoll:true,damaged:true}));
  requireAppliedEffectsMutation(await apply([damage("a",1)]));
  assert.ok(effect(SHADOW_LORE));
});

const mantle=mode=>activateClassFeature({sourceId:"b",featureId:WHISPER_MANTLE,mode});
const reserve=()=>meta("b").classFeatureState?.resources?.[shadowPool.id]?.current??1;
const disguise=()=>meta("b").classFeatureState?.instances?.find(i=>i.featureId===WHISPER_MANTLE);
const available=()=>shadowCount(items[0]);

test("BD7c · cattura e travestimento in momenti diversi. Annulla ricostruisce ombra, uso e reazione",async()=>{
  const {hasReactionUsed}=await import("../src/reactionTrackerCore.js");
  await setup(6);
  await assert.rejects(mantle("use"),/ombra/);
  const feature=getClassFeatureDefinition(WHISPER_MANTLE);
  const form=pcAttackFeatureForm(feature,{},{item:items[0],card:profile(6),turnState:turn});
  assert.match(form.label,/Cattura/);
  const request=pcAttackFeatureRequest(feature,form,{},{sourceId:"b"});
  await activateClassFeature(request.params);
  assert.deepEqual([reserve(),available(),!!disguise(),hasReactionUsed(meta("b").conditions)],[0,1,false,true]);
  await assert.rejects(mantle("capture"));
  await mantle("use");
  assert.deepEqual([reserve(),available(),!!disguise(),meta("b").pcAttackState?.monkTurn?.actionFeature],[0,0,true,WHISPER_MANTLE]);
  const instance=meta("b").conditions.instances.find(c=>c.effectId===WHISPER_MANTLE);
  assert.equal(instance.expiry.remaining,600);
  await deactivateClassFeature("b",disguise().instanceId,{voluntary:true});
  assert.equal(meta("b").pcAttackState.monkTurn.bonus,"endShadow");
  assert.ok(!disguise());
  await undo();
  assert.ok(disguise());
  await undo();
  assert.deepEqual([reserve(),available(),!!disguise()],[0,1,false]);
  await undo();
  assert.deepEqual([reserve(),available(),hasReactionUsed(meta("b").conditions)],[1,0,false]);
});

test("BD7c · cattura fuori turno, una per riposo, conserva le ombre fino al riposo lungo",async()=>{
  await setup(6);
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await mantle("capture");
  await assert.rejects(mantle("use"),/turno/);
  await shortRestClassFeatureResources("b");
  assert.deepEqual([reserve(),available()],[1,1]);
  await assert.rejects(mantle("capture"),/reazione/);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:[],round:1,current:0}});
  requireAppliedEffectsMutation(await apply([{type:"effects:tick-boundaries",targetIds:["b"],
    boundaries:[{phase:"start",actorId:"b",turnKey:"3:0:b"}]}]));
  await mantle("capture");
  assert.deepEqual([reserve(),available()],[0,2]);
  await mantle("use");
  assert.equal(available(),1);
  await resetClassFeatureResources("b",{longRest:true});
  assert.deepEqual([reserve(),available()],[1,0]);
});

test("BD7c · il riposo lungo del gruppo elimina l’ombra inutilizzata",async()=>{
  await setup(6);
  await mantle("capture");
  await takeGroupRest({sourceIds:["b"],longRest:true});
  assert.deepEqual([reserve(),available()],[1,0]);
});

test("BD7a · progressione delle Lame, bersaglio e turno del Bardo",async()=>{
  for (const [level,dice] of [[3,"2d6"],[4,"2d6"],[5,"3d6"],[9,"3d6"],[10,"5d6"],[15,"8d6"],[20,"8d6"]]){
    await setup(level);
    assert.deepEqual([blades().dice,blades().available],[dice,true]);
    for (const more of [{turnState:{...turn,current:1}},{outcome:"miss"},{action:{...sword,spellAttack:true}},
      {action:{...sword,monkWeapon:"unarmed"}}]){
      assert.equal(blades(more).available,false);
      assert.throws(()=>buildPcAttackMutation({...context(),...more}));
    }
  }
});

test("BD7a · un solo uso nel round anche dopo una reazione, con ripristino da Annulla",async()=>{
  await setup(5);
  await commit(buildPcAttackMutation(context()));
  assert.equal(meta("b").classFeatureState.resources[pool].current,2);
  assert.equal(blades().available,false);
  await assert.rejects(spend(),/round/);
  const reactionTurn={...turn,current:1};
  await sdk.scene.setMetadata({[ID+"/state"]:reactionTurn});
  await commit(buildPcAttackMutation({...context(reactionTurn),attackInstanceId:"reaction",activations:[]}));
  assert.equal(blades({turnState:{order:["a","b"],current:1,round:2}}).available,false);
  assert.equal(blades({turnState:{...turn,round:3}}).available,true);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  await undo();
  await undo();
  assert.ok(blades().available);
});

test("BD7a · un colpo risolto al tavolo occupa lo stesso uso e non infligge danni",async()=>{
  await setup(3);
  const hp=meta("a").hp;
  await spend();
  assert.equal(meta("b").classFeatureState.resources[pool].current,2);
  assert.equal(meta("a").hp,hp);
  assert.throws(()=>buildPcAttackMutation(context()),/round/);
  await undo();
  assert.ok(blades().available);
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await assert.rejects(spend(),/turno/);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  await spend();
  await assert.rejects(spend(),/round/);
  assert.equal(blades().available,false);
});
