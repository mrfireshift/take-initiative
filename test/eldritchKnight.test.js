import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { sanitizeQuickActions } from "../src/quickActionsCore.js";
import { getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
import { pcAttackFeatureForm,pcAttackFeatureRequest } from "../src/pcAttackFeatureFormCore.js";
import { getSpellDefinition } from "../src/spells-srd.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {wizardOptions,thirdCasterStatus}=await import("../src/thirdCaster.js");
test.after(cleanup);
const knight="guerriero-cavaliere-mistico", rogue="ladro-mistificatore-arcano";
const bond=knight+"-arma-vincolata";
const sword=id=>({id,kind:"attack",targetMode:"selection",label:"Spada "+id,range:"melee",bondedWeapon:true,
  components:[{id:"c1",type:"slashing",formula:"1d8+4"}]});
const card=(level=3,subclassId=knight)=>({characterBuild:[{classId:subclassId.split("-")[0],subclassId,level}],
  enabledClassFeatureIds:[subclassId+"-incantesimi",bond],classFeaturesConfigured:true,quickActions:[sword("one"),sword("two")]});
const turn={order:["f","t"],current:0,round:2};
async function scene(profile=card(),overrides={}) {
  await reset([token("f",{initiativeCard:profile,inInitiative:true,attitude:"pc",...overrides}),token("t",{attitude:"enemy",inInitiative:true})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

const war=knight+"-magia-da-guerra";
const charge=knight+"-carica-arcana";
const surge="guerriero-azione-impetuosa";
const veteran=level=>({...card(level),enabledClassFeatureIds:[war,war+"-migliorata",surge,charge,bond]});
const {buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
const attack=(extra={})=>buildPcAttackMutation({action:sword("one"),sourceItem:items[0],targetItem:items[1],turnState:turn,
  outcome:"miss",attackInstanceId:"sword",...extra});
const apply=async plan=>requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
test("G5b · un trucchetto mancato dà un solo attacco bonus, non un’azione Attacco",async()=>{
  await scene(veteran(7));
  const cantrip={id:"fire",label:"Trucchetto",kind:"attack",source:{kind:"cantrip"}};
  const bonus=()=>attack({monkMode:"war"});
  assert.throws(bonus,/lancio/);
  await apply(attack({attackInstanceId:"cantrip",action:cantrip,spellId:"fire-bolt"}));
  assert.equal(meta("f").pcAttackState.monkTurn.warSpell,"fire-bolt");
  assert.throws(()=>attack({monkMode:"war",action:cantrip,spellId:"fire-bolt"}),/incantesimo|arma/);
  await apply(bonus());
  assert.equal(meta("f").pcAttackState.monkTurn.bonus,"war");
  assert.equal(meta("f").pcAttackState.monkTurn.attacks,0);
  assert.throws(bonus,/bonus/);
  await undo();
  assert.ok(bonus());
  assert.throws(()=>attack({monkMode:"war",turnState:{...turn,round:3}}),/lancio/);
});

test("G5b · il pannello considera Palla di Fuoco dal 18°, esclude reazioni e azioni bonus",async()=>{
  const {buildSpellUnifiedPanelContract}=await import("../src/spellUnifiedPanelCore.js");
  const {buildSpellAreaResolutionCommand}=await import("../src/spellAreaResolutionCommandCore.js");
  const {buildSpellAreaResolutionExecutionPlan}=await import("../src/spellAreaResolutionExecutor.js");
  const {warMagicTurn}=await import("../src/monkTurn.js");
  const contract=buildSpellUnifiedPanelContract({spellId:"fireball",phase:"cast",castContext:{slotLevel:3}});
  const targetIds=["t"];
  const command=buildSpellAreaResolutionCommand({contract,spellId:"fireball",phase:"cast",source:{kind:"cast",sceneEpoch:3},casterId:"f",
    slotLevel:3,targetIds,candidateTargetIds:targetIds,outcomes:{t:"passed"},hp:{mode:"damage",amount:10},
    placement:{status:"confirmed",spellId:"fireball",ruleId:"fireball:cast",casterId:"f",sceneEpoch:3,
      preview:{type:"circle",start:{x:0,y:0},end:{x:600,y:0},gridOrigin:{x:0,y:0},dpi:150,targetIds,targetLocked:true}},
    targetLocked:true,sceneEpoch:3,currentSceneEpoch:3,validateSpatial:false});
  for (const level of [17,18]) {
    await scene(veteran(level));
    const plan=await buildSpellAreaResolutionExecutionPlan(command,{sceneEpoch:3,isCurrent:()=>true,
      readItems:async ids=>items.filter(i=>ids.includes(i.id)),readAllItems:async()=>items,
      readSceneMetadata:sdk.scene.getMetadata,getInitiativeActorId:async()=>"f",createSpellInstanceId:async()=>"fireball-1"});
    assert.equal(plan.valid,true);
    const patch=plan.coordinatedMetadataPatches.find(p=>p.id==="f");
    assert.equal(patch?.fields.pcAttackState.value.monkTurn.warSpell,level>=18?"fireball":undefined);
    if (patch) assert.ok(plan.historyIds.includes("f"));
    for (const id of ["shield","misty-step"]) assert.equal(warMagicTurn(items[0],turn,getSpellDefinition(id)),null);
  }
});
test("G5b · Carica Arcana richiede l’azione aggiuntiva, una volta, senza passeggero",async()=>{
  const {arcaneChargeTurn}=await import("../src/monkTurn.js");
  const {placeClassFeatureVisual}=await import("../src/classFeatureRuntime.js");
  await scene(veteran(15));
  const use=(targetIds=[],x=150)=>placeClassFeatureVisual({sourceId:"f",featureId:charge,position:{x,y:0},targetIds});
  await assert.rejects(use(),/Impetuosa/);
  await activateClassFeature({sourceId:"f",featureId:surge});
  await assert.rejects(use(["t"]),/solo/i);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  try { await assert.rejects(use([],700),/9 m/); }
  finally { delete sdk.scene.grid; }
  const next=arcaneChargeTurn(items[0],turn);
  assert.equal(next.surge,true);
  meta("f").pcAttackState.monkTurn=next;
  assert.throws(()=>arcaneChargeTurn(items[0],turn),/già/);
  assert.throws(()=>arcaneChargeTurn(items[0],{...turn,round:3}),/Impetuosa/);
});

test("G5a · progressione del terzo d’incantatore e scelte di scuola libera",()=>{
  assert.equal(new Set(wizardOptions).size,196);
  for(const id of wizardOptions) assert.ok(getSpellDefinition(id)?.level<=4,id);
  const known=[3,4,4,4,5,6,6,7,8,8,9,10,10,11,11,11,12,13];
  for (const subclass of [knight,rogue]) for(let level=3;level<=20;level++) {
    const [row]=thirdCasterStatus(card(level,subclass));
    assert.deepEqual([row.spells,row.cantrips,row.open,row.maximum],[known[level-3],(subclass===rogue?3:2)+(level>=10?1:0),
      [3,8,14,20].filter(n=>n<=level).length,level>=19?4:level>=13?3:level>=7?2:1]);
  }
  assert.deepEqual(thirdCasterStatus(card(2)),[]);
  assert.deepEqual(thirdCasterStatus({...card(),enabledClassFeatureIds:[]}),[]);
});
test("G5a · lista del Mago, Invocazione distinta da Evocazione, livello proprio anche multiclasse",()=>{
  const read=(profile,spellIds,manualIds=[])=>thirdCasterStatus({...profile,spellbook:{spellIds,manualIds}})[0];
  const row=read(card(),["shield","phb2014-globo-cromatico","find-familiar","fire-bolt","light","cure-wounds"],["cure-wounds"]);
  assert.deepEqual([row.spellCount,row.cantripCount,row.other,row.warnings.length],[3,2,1,0]);
  const extra=read(card(7),["tasha-miscela-caustica-di-tasha","xanathar-assorbire-elementi","xanathar-coltello-di-ghiaccio","fog-cloud"]);
  assert.equal(extra.other,2);
  assert.match(extra.warnings.join(),/scuola/);
  const multi=read({...card(),characterBuild:[...card().characterBuild,{classId:"mago",level:5}]},["fireball","cure-wounds"]);
  assert.match(multi.warnings.join(),/condiviso/i);
  assert.match(multi.warnings.join(),/livello/);
  assert.match(multi.warnings.join(),/lista/);
  assert.match(read(card(4,rogue),["light"]).warnings.join(),/Mano Magica/i);
  assert.equal(read(card(3,rogue),["mage-hand","light","message","sleep","silent-image","shield"]).warnings.length,0);
});
test("G5a · due vincoli, richiamo sul proprio turno, conservazione del patto e Annulla",async()=>{
  const actions=sanitizeQuickActions([{...sword("one"),pactWeapon:true},sword("two"),sword("three"),{...sword("pugno"),monkWeapon:"unarmed"}]);
  assert.deepEqual(actions.filter(a=>a.bondedWeapon).map(a=>a.id),["one","two"]);
  assert.equal(actions[0].pactWeapon,true);
  assert.ok(!sanitizeQuickActions([{...sword("x"),monkWeapon:"unarmed"}])[0].bondedWeapon);
  const feature=getClassFeatureDefinition(bond),form=pcAttackFeatureForm(feature,{},card());
  assert.deepEqual(form.fields[0].options.map(o=>o.value),["one","two"]);
  const use=weaponId=>activateClassFeature({sourceId:"f",featureId:bond,weaponId});
  await scene();
  await assert.rejects(use("missing"),/vincolata/);
  const request=pcAttackFeatureRequest(feature,form,{weaponId:"two"},{sourceId:"f"});
  await activateClassFeature(request.params);
  assert.equal(meta("f").pcAttackState.monkTurn.bondedWeaponId,"two");
  await assert.rejects(use("one"),/bonus/);
  await undo();
  assert.ok(!meta("f").pcAttackState?.monkTurn?.bonus);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{...turn,current:1}});
  await assert.rejects(use("one"),/turno/);
});
