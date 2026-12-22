import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sdk,items,apply,damage,META_KEY} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {activateClassFeature,shortRestClassFeatureResources,takeGroupRest}=await import("../src/classFeatureRuntime.js");
const {relentlessEnduranceNotice,shouldAnnounceRelentlessEndurance}=await import("../src/classFeatureReminderCore.js");
const {spellDamageResistanceForItem,damageDefensesForItem}=await import("../src/damageDefensesCore.js");
test.after(cleanup);
const oath="paladino-giuramento-degli-antichi",sentinel=oath+"-sentinella-imperitura";
const card=level=>({characterBuild:[{classId:"paladino",level,subclassId:oath}]});
const actor=(level,hp,extra={})=>token("p",{hp,hpMax:400,attitude:"pc",inInitiative:true,initiativeCard:card(level),...extra});
const use=()=>activateClassFeature({featureId:sentinel,sourceId:"p"});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const remaining=()=>meta("p").classFeatureState?.resources?.[sentinel+"-usi"]?.current ?? 1;

test("P6a · Sentinella Imperitura interviene a 0 PF, una volta per riposo lungo e con un solo Annulla",async()=>{
  await reset([actor(15,300)]);
  await assert.rejects(use(),/solo a 0/);
  const before=structuredClone(items[0]);
  await apply([damage("p",300)],{operationId:"drop"});
  assert.ok(shouldAnnounceRelentlessEndurance({beforeItem:before,afterItem:items[0]}));
  const notice=relentlessEnduranceNotice({item:items[0],activationId:"sentinel"});
  assert.match(notice.effectName,/Sentinella Imperitura/);
  await use();
  assert.deepEqual([meta("p").hp,remaining()],[1,0]);
  assert.ok(!meta("p").conditions?.instances?.some(c=>c.condition==="Privo di sensi"));
  await undo();
  assert.deepEqual([meta("p").hp,remaining()],[0,1]);
  await use();
  await shortRestClassFeatureResources("p");
  assert.equal(remaining(),0);
  await takeGroupRest({sourceIds:["p"],longRest:true});
  assert.equal(remaining(),1);
});

test("P6a · non scatta prima del 15°, alla morte o se sono già iniziati i TS contro morte",async()=>{
  assert.equal(shouldAnnounceRelentlessEndurance({beforeItem:actor(14,2),afterItem:actor(14,0)}),false);
  for (const extra of [{conditions:{instances:[{id:"dead",condition:"Morto",active:true}]}},{deathSaves:{successes:1,failures:0}}]) {
    await reset([actor(15,0,extra)]);
    await assert.rejects(use(),/morto|morte/);
    assert.deepEqual([meta("p").hp,remaining()],[0,1]);
  }
});

test("P6a · Interdizione resiste ai soli danni da incantesimi e termina all’uscita",()=>{
  const pill={condition:"Resistenza ai danni degli incantesimi",effectId:oath+"-aura-di-interdizione:area",type:"class-feature-area"};
  const target=token("ally",{conditions:{instances:[pill]}});
  assert.ok(spellDamageResistanceForItem(target,META_KEY));
  assert.ok(!damageDefensesForItem(target,META_KEY)?.resistances?.length);
  pill.active=false;
  assert.equal(spellDamageResistanceForItem(target,META_KEY),false);
});

const turn={order:["p","a"],current:0,round:1};
const channel="paladino-incanalare-divinita-usi";
const setupOath=async (profile=card(20))=>{
  await reset([actor(20,240,{initiativeCard:profile}),token("a",{inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
};
const vines=(vineSave,targetIds=["a"])=>activateClassFeature({sourceId:"p",featureId:oath+"-incanalare-divinita-collera-della-natura",vineSave,targetIds});
const restrained=()=>meta("a").conditions?.instances?.find(i=>i.condition==="Trattenuto");

test("P6b · Collera spende azione e Incanalare anche a TS superato, Annulla restituisce entrambi",async()=>{
  await setupOath();
  await assert.rejects(vines("passed",["p"]));
  await assert.rejects(vines("unknown"));
  assert.ok(!meta("p").pcAttackState);
  await vines("passed");
  assert.ok(!restrained() && meta("p").pcAttackState?.monkTurn);
  assert.equal(meta("p").classFeatureState.resources[channel].current,0);
  assert.equal(meta("p").classFeatureState.instances.length,0);
  await undo();
  assert.ok(!meta("p").pcAttackState?.monkTurn && !meta("p").classFeatureState?.resources?.[channel]);
});

test("P6b · Collera usa il Carisma del Paladino multiclasse e conserva la scelta del bersaglio a fine turno",async()=>{
  await setupOath({characterBuild:[...card(3).characterBuild,{classId:"mago",level:2}],abilityModifiers:{cha:3,int:5},spellSaveDC:16});
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await assert.rejects(vines("failed"),/turno/);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  await vines("failed");
  assert.equal(restrained().saveReminder.dc,14);
  assert.match(restrained().saveReminder.label,/Forza o Destrezza/);
  assert.equal(restrained().saveReminder.timing,"turn-end");
  await undo();
  assert.ok(!restrained());
});

test("P6b · senza Carisma non ricicla la CD del Mago, conserva la CD esplicita di un Paladino puro",async()=>{
  const {paladinSpellDC}=await import("../src/paladinTurning.js");
  assert.equal(paladinSpellDC({...card(3),spellSaveDC:14}),14);
  assert.equal(paladinSpellDC({characterBuild:[...card(3).characterBuild,{classId:"mago",level:2}],spellSaveDC:16}),null);
});

const elder=oath+"-campione-degli-antichi";
const transform=()=>activateClassFeature({sourceId:"p",featureId:elder});
const {planEffectSaveReminderNotices}=await import("../src/effectSaveReminderCore.js");
const {resolveReminder}=await import("../src/reminderResolution.js");
function regeneration(round,scene=items) {
  const notice=planEffectSaveReminderNotices({items:scene,
    previousInitiativeState:{...turn,current:1,round:round-1},initiativeState:{...turn,round}})
    .find(n=>n.target?.id==="p" && n.effectName==="Campione degli Antichi");
  return notice ? {...notice,targets:[notice.target]} : null;
}

test("P6c · Campione dura dieci round e impiega l’azione, non cura nel turno di attivazione",async()=>{
  await setupOath();
  await transform();
  assert.equal(meta("p").pcAttackState?.monkTurn.actionFeature,elder);
  assert.equal(meta("p").classFeatureState.instances.find(i=>i.featureId===elder).expiresRound,10);
  assert.equal(meta("p").classFeatureState.resources[elder+"-usi"].current,0);
  await assert.rejects(vines("passed"),/Azione già usata/);
  assert.equal(regeneration(1),null);
  assert.equal(regeneration(2).resolution.activation.resolutionData.suggestedAmount,10);
  await undo();
  assert.equal(regeneration(2),null);
});

test("P6c · Campione cura una volta per turno, rispetta massimo, morte e Annulla",async()=>{
  await setupOath();
  await transform();
  for (const [hp,expected] of [[240,250],[396,400],[0,10]]) {
    meta("p").hp=hp;
    await sdk.scene.setMetadata({[ID+"/state"]:{...turn,round:2}});
    const notice=regeneration(2);
    assert.ok(notice);
    const result=await resolveReminder({notice,outcome:"apply",damageRoll:"10",sceneEpoch:currentSceneEpoch()});
    assert.equal(result.status,"applied",JSON.stringify(result));
    assert.equal(meta("p").hp,expected);
    assert.equal(regeneration(2),null);
    assert.equal(!!regeneration(3),expected<400);
    await undo();
    assert.equal(meta("p").hp,hp);
  }
  meta("p").conditions.instances.push({id:"dead",condition:"Morto",active:true});
  assert.equal(regeneration(3),null);
});

test("P6c · il Campione segnala solo i nemici nell’area, con riferimento al Paladino che li minaccia",async()=>{
  const {collectActiveClassFeatureAuras,classFeatureAuraTargetIds,classFeatureAuraMembershipPlan}=await import("../src/classFeatureAuraCore.js");
  const {CLASS_FEATURE_BY_ID}=await import("../src/classFeatureCatalog.js");
  const {buildCircleArea}=await import("../src/aoeGeometryCore.js");
  const {elderSaveNote}=await import("../src/paladinAncients.js");
  await setupOath();
  await transform();
  const scene=[...items,token("ally",{attitude:"ally"}),token("neutral",{attitude:"neutral"}),token("far")];
  const options={metaKey:META_KEY,featureById:CLASS_FEATURE_BY_ID,currentRound:1};
  const [aura]=collectActiveClassFeatureAuras(scene,options);
  assert.equal(aura?.radiusMeters,3);
  assert.deepEqual(collectActiveClassFeatureAuras(scene,{...options,currentRound:11}),[]);
  const area=buildCircleArea({x:0,y:0},{x:2,y:0},1,{x:0,y:0});
  const candidates=scene.map(item=>{
    const x=item.id==="far" ? 5 : 1;
    return {item,bounds:{min:{x,y:0},max:{x:x+1,y:1}}};
  });
  const desiredTargetIds=classFeatureAuraTargetIds({aura,area,candidates,metaKey:META_KEY});
  assert.deepEqual(desiredTargetIds,["a"]);
  const plan=classFeatureAuraMembershipPlan({aura,desiredTargetIds,items:scene,metaKey:META_KEY});
  await apply(plan.operations,{operationId:"elder-enter"});
  assert.match(elderSaveNote(items[1],"p"),/Svantaggio/);
  assert.equal(elderSaveNote(items[1],"ally"),"");
  const leave=classFeatureAuraMembershipPlan({aura,desiredTargetIds:[],items,metaKey:META_KEY});
  await apply(leave.operations,{operationId:"elder-leave"});
  assert.equal(elderSaveNote(items[1],"p"),"");
});

test("P6c · svantaggio ai TS del solo giuramento, degli incantesimi da Paladino e di Collera",async()=>{
  const {elderMagicNote}=await import("../src/paladinAncients.js");
  const {ancientsSpells}=await import("../src/paladinSpellIds.js");
  const {subclassGrantedSpells}=await import("../src/subclassSpellsCatalog.js");
  assert.deepEqual(ancientsSpells,subclassGrantedSpells(card(20)).map(s=>s.spellId));
  const source=actor(20,240);
  const target=token("victim",{conditions:{instances:[{effectId:elder+":area",sourceId:"p"}]}});
  for (const id of ["command",...ancientsSpells]) assert.match(elderMagicNote(target,source,id),/Svantaggio/);
  assert.equal(elderMagicNote(target,source,"fireball"),"");
  assert.equal(elderMagicNote(target,source,""),"");
  source.metadata[META_KEY].initiativeCard.spellbook={classBySpell:{command:"chierico"}};
  assert.equal(elderMagicNote(target,source,"command"),"");
  await setupOath();
  await vines("failed");
  meta("a").conditions.instances.push({id:"zone",effectId:elder+":area",sourceId:"p"});
  const notice=planEffectSaveReminderNotices({items,previousInitiativeState:{...turn,current:1},initiativeState:{...turn,round:2}});
  assert.match(notice.find(n=>n.target?.id==="a").instruction,/Svantaggio/);
});

const {getSpellDefinition}=await import("../src/spells-srd.js");
const {planSpellCastCost}=await import("../src/spellSlotSpendCore.js");
const {executeSpellApplication}=await import("../src/spellApplicationExecutor.js");
const {elderOffer,elderSpend}=await import("../src/elderCast.js");

test("P6d · Campione offre soltanto magie da Paladino di un’azione nel proprio turno",async()=>{
  await setupOath();
  const offer=id=>elderOffer(items[0],getSpellDefinition(id));
  assert.equal(offer("bless"),"");
  await transform();
  for (const id of ["bless","moonbeam","cure-wounds"]) assert.ok(offer(id));
  for (const id of ["fireball","misty-step","shield-of-faith","raise-dead"]) assert.equal(offer(id),"");
  for (const state of [{...turn,current:1},{...turn,round:11}])
    assert.throws(()=>elderSpend(items[0],getSpellDefinition("bless"),state,offer("bless")),/turno|Campione/);
  assert.throws(()=>elderSpend(items[0],getSpellDefinition("command"),turn,offer("bless")),/Campione/);
  assert.equal(meta("p").pcAttackState.monkTurn.bonus,undefined);
});

test("P6d · registra il lancio insieme allo slot, rifiuta il riuso e annulla insieme",async()=>{
  await setupOath();
  await transform();
  const spell=getSpellDefinition("command");
  const offer=elderOffer(items[0],spell);
  const spend=()=>elderSpend(items[0],spell,turn,offer);
  const {operation}=planSpellCastCost({sourceId:"p",characterBuild:card(20).characterBuild,spellLevel:1,slotLevel:1});
  const cast=elderCast=>executeSpellApplication({recordOnly:true,casterId:"p",targetIds:["a"],spell,
    sceneEpoch:currentSceneEpoch(),extraOperations:[operation],elderCast});
  const request=spend();
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await assert.rejects(cast(request));
  assert.ok(!meta("p").pcAttackState.monkTurn.bonus);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  await cast(spend());
  assert.equal(meta("p").pcAttackState.monkTurn.bonus,"elder");
  assert.equal(meta("p").classFeatureState.resources[operation.pool.id].current,3);
  assert.throws(spend,/bonus/);
  await undo();
  assert.ok(!meta("p").pcAttackState.monkTurn.bonus);
  assert.ok(!meta("p").classFeatureState.resources[operation.pool.id]);
});

test("P6d · la magia attiva spende il bonus, fallisce se il Campione termina prima della conferma",async()=>{
  await setupOath();
  await transform();
  const spell=getSpellDefinition("detect-magic");
  const offer=elderOffer(items[0],spell);
  const spend=elderSpend(items[0],spell,turn,offer);
  const cast=()=>executeSpellApplication({casterId:"p",targetIds:["p"],spell,turns:100,castContext:{slotLevel:1},
    sceneEpoch:currentSceneEpoch(),elderCast:spend});
  const forms=meta("p").classFeatureState.instances;
  meta("p").classFeatureState.instances=[];
  await assert.rejects(cast());
  assert.ok(!meta("p").pcAttackState.monkTurn.bonus);
  meta("p").classFeatureState.instances=forms;
  await cast();
  assert.equal(meta("p").pcAttackState.monkTurn.bonus,"elder");
  await undo();
  assert.ok(!meta("p").pcAttackState.monkTurn.bonus);
});

test("P6d · l’area di Tempesta di Ghiaccio coordina azione bonus e danni",async()=>{
  const {buildSpellUnifiedPanelContract}=await import("../src/spellUnifiedPanelCore.js");
  const {buildSpellAreaResolutionCommand}=await import("../src/spellAreaResolutionCommandCore.js");
  const {buildSpellAreaResolutionExecutionPlan}=await import("../src/spellAreaResolutionExecutor.js");
  await setupOath();
  await transform();
  const spellId="ice-storm",spell=getSpellDefinition(spellId),targetIds=["a"];
  const elderCast=elderSpend(items[0],spell,turn,elderOffer(items[0],spell));
  const contract=buildSpellUnifiedPanelContract({spellId,phase:"cast",castContext:{slotLevel:4}});
  const command=buildSpellAreaResolutionCommand({contract,spellId,phase:"cast",source:{kind:"cast",sceneEpoch:3},casterId:"p",
    slotLevel:4,targetIds,candidateTargetIds:targetIds,outcomes:{a:"passed"},hpAmount:12,secondDamageAmount:8,
    placement:{status:"confirmed",spellId,ruleId:spellId+":cast",casterId:"p",sceneEpoch:3,
      preview:{type:"circle",start:{x:0,y:0},end:{x:600,y:0},gridOrigin:{x:0,y:0},dpi:150,targetIds,targetLocked:true}},
    targetLocked:true,sceneEpoch:3,currentSceneEpoch:3,validateSpatial:false});
  const plan=await buildSpellAreaResolutionExecutionPlan(command,{sceneEpoch:3,isCurrent:()=>true,elderCast,
    readItems:async ids=>items.filter(i=>ids.includes(i.id)),readAllItems:async()=>items,
    buildStaticZoneItems:()=>[{id:"zone-1"}],readSceneMetadata:sdk.scene.getMetadata,getInitiativeActorId:async()=>"p",createSpellInstanceId:async()=>"ice-1"});
  assert.equal(plan.valid,true,JSON.stringify(plan.errors));
  assert.equal(plan.sharedHpPreview.updates[0].hp,290);
  assert.ok(plan.historyIds.includes("p"));
  assert.equal(plan.coordinatedMetadataPatches.find(p=>p.id==="p").fields.pcAttackState.value.monkTurn.bonus,"elder");
});

test("P6d · dopo il lancio bonus solo trucchetti da un’azione nello stesso turno", async()=>{
  const {elderCastBlock}=await import("../src/elderCast.js");
  await setupOath();
  await transform();
  const spell=getSpellDefinition("command");
  const spend=elderSpend(items[0],spell,turn,elderOffer(items[0],spell));
  meta("p").pcAttackState=spend.patch.fields.pcAttackState.value;
  assert.match(elderCastBlock(items[0],spell,turn),/trucchetti/);
  assert.equal(elderCastBlock(items[0],getSpellDefinition("fire-bolt"),turn),"");
  assert.equal(elderCastBlock(items[0],spell,{...turn,current:1}),"");
});
