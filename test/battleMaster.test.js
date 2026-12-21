import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
import { pcAttackFeatureForm,pcAttackFeatureRequest } from "../src/pcAttackFeatureFormCore.js";
import { planReactionSpend } from "../src/reactionTrackerCore.js";
import { targetArmorClassEffects } from "../src/pcAttackTargetFactsCore.js";
import { MANEUVER, RALLY, COMMAND, EVADE, SUPERIORITY, relentlessOperation, commandStrike, compareEnemy } from "../src/battleMaster.js";
const { createPcAttackRuntime }=await import("../src/pcAttackExecution.js");
const { activateClassFeature,regainSuperiority }=await import("../src/classFeatureRuntime.js");
const { buildPcAttackMutation, pcAttackPreview }=await import("../src/pcAttackCore.js");
const { runEffectsMutation, requireAppliedEffectsMutation }=await import("../src/effectsMutations.js");
test.after(cleanup);
const turn={order:["f","p","t"],current:0,round:2};
const die=()=>meta("f").classFeatureState?.resources?.[SUPERIORITY]?.current;
const card=(level=15)=>({characterBuild:[{classId:"guerriero",level,subclassId:"guerriero-maestro-di-battaglia"}],
  classFeaturesConfigured:true, enabledClassFeatureIds:[RALLY,COMMAND,EVADE,MANEUVER,"guerriero-maestro-di-battaglia-implacabile"],
  abilityModifiers:{cha:2,str:4},armorClass:15});
async function scene(overrides={},other={}) {
  await reset([token("f",{initiativeCard:card(),attitude:"pc",hp:8,hpMax:48,inInitiative:true,...overrides}),
    token("p",{hp:12,hpMax:30,attitude:"pc",inInitiative:true,...other}),
    token("t",{hp:70,hpMax:80,attitude:"enemy",inInitiative:true})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const activate=(featureId,value)=>activateClassFeature({sourceId:"f",targetIds:["p"],featureId,value});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("G4a · Incoraggiamento, azione bonus e migliori PF temporanei con Annulla",async()=>{
  for (const [level,sides] of [[3,8],[9,8],[10,10],[18,12]]) {
    const feature=getClassFeatureDefinition(RALLY);
    const form=pcAttackFeatureForm(feature,{},card(level));
    assert.equal(form.selectionTargets,true);
    assert.equal(form.fields[0].max,sides);
    assert.ok(pcAttackFeatureRequest(feature,form,{value:sides+1},{sourceId:"f",targetIds:["p"]}).error);
  }
  await scene();
  await assert.rejects(activate(RALLY,11),/d10/);
  await activate(RALLY,8);
  assert.equal(meta("p").tempHp,10);
  assert.equal(die(),5);
  await assert.rejects(activate(RALLY,3),/bonus/);
  await undo();
  assert.ok(!meta("p").tempHp);
  assert.equal(die(),undefined);
  await scene({}, {tempHp:14});
  await activate(RALLY,8);
  assert.equal(meta("p").tempHp,14);
});
test("G4a · Scarto Elusivo dalla manovra di Adepto Marziale usa il d6 e la riserva propria",async()=>{
  const feature="talento-adepto-marziale-scarto-elusivo";
  await scene({initiativeCard:{...card(),feats:[{id:"adepto-marziale",choice:{optionIds:["scarto-elusivo"]}}]}});
  await assert.rejects(activate(feature,7),/d6/);
  await activate(feature,5);
  assert.equal(die(),undefined);
  assert.equal(targetArmorClassEffects(meta("f"))[0].bonus,5);
  await undo();
  assert.equal(targetArmorClassEffects(meta("f")).length,0);
});
test("G4a · Implacabile recupera un dado solo da zero",async()=>{
  await scene();
  assert.equal(relentlessOperation(items[0]),null);
  await scene({classFeatureState:{version:1,resources:{[SUPERIORITY]:{current:0,maximum:6}}}});
  await regainSuperiority("f");
  assert.equal(die(),1);
  await assert.rejects(regainSuperiority("f"),/iniziativa/);
  await undo();
  assert.equal(die(),0);
});
test("G4a · Colpo del Comandante spende un attacco e la reazione del compagno, il dado non si ripete",async()=>{
  await scene();
  await activate(COMMAND);
  assert.equal(meta("f").pcAttackState.monkTurn.attacks,1);
  assert.equal(meta("f").pcAttackState.monkTurn.bonus,"command");
  assert.equal(planReactionSpend({casterId:"p",conditions:meta("p").conditions,initiativeState:turn}).alreadyUsed,true);
  assert.equal(commandStrike(items[1],turn)?.sides,10);
  const action={id:"x",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
  const request={sourceItem:items[1],targetItem:items[2],action,amounts:{c1:12},outcome:"critical",turnState:turn,commandRoll:19};
  assert.equal(pcAttackPreview(request).total,31);
  assert.equal(pcAttackPreview({...request,commandRoll:21}).ready,false);
  const plan=buildPcAttackMutation({...request,attackInstanceId:"command",componentAmounts:request.amounts});
  requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
  assert.equal(meta("t").hp,39);
  assert.equal(commandStrike(items[1],turn),null);
  await undo();
  assert.equal(commandStrike(items[1],turn).sides,10);
  await undo();
  assert.equal(commandStrike(items[1],turn),null);
  assert.equal(die(),undefined);
  await scene({pcAttackState:{monkTurn:{turnKey:"2:0:f",attacks:3}}});
  await assert.rejects(activate(COMMAND),/attacco/i);
  await scene({}, {conditions:{version:2,instances:[{id:"used",condition:"Reazione usata",active:true}]}});
  await assert.rejects(activate(COMMAND),/reazione/);
  assert.equal(die(),undefined);
});
test("G4a · la console consegna il dado all’esecutore e lo include nel controllo di ripetizione",async()=>{
  const action={id:"x",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
  await scene({}, {initiativeCard:{quickActions:[action]}});
  await activate(COMMAND);
  const runtime=createPcAttackRuntime({postDamage:async()=>[],refreshLabels:async()=>{}});
  const {sceneIdentity}=await runtime.getPcAttackPresentation("p","x");
  const request={sourceId:"p",actionId:"x",attackInstanceId:"colpo-alleato",sceneIdentity,targetId:"t",outcome:"hit",componentAmounts:{c1:7},commandRoll:5};
  await runtime.executePcAttack(request);
  assert.equal(meta("t").hp,58);
  await assert.rejects(runtime.executePcAttack({...request,commandRoll:6}),/decisioni/);
});

const swap=MANEUVER+"-bait-and-switch";
const checks=["ambush","commanding-presence","tactical-assessment"].map(id=>MANEUVER+"-"+id);
const trained={...card(),enabledClassFeatureIds:[MANEUVER,swap,...checks]};
test("G4c · le tre prove aggiungono un dado valido e Imboscata richiede di poter agire",async()=>{
  await scene({initiativeCard:trained});
  for (const id of checks) {
    const feature=getClassFeatureDefinition(id);
    const form=pcAttackFeatureForm(feature,{},trained);
    const request=pcAttackFeatureRequest(feature,form,{value:3,checkTotal:"-1"},{sourceId:"f"});
    assert.equal(form.selectionTargets,false);
    assert.ok(pcAttackFeatureRequest(feature,form,{value:3,checkTotal:""},{sourceId:"f"}).error);
    const result=await activateClassFeature(request.params);
    assert.equal(result.checkResult,2);
  }
  assert.equal(die(),3);
  await scene({initiativeCard:trained,hp:0});
  await assert.rejects(activateClassFeature({sourceId:"f",featureId:checks[0],value:2,checkTotal:4}),/incapacitat/i);
  assert.equal(die(),undefined);
});
test("G4c · Scambio, controllo della distanza, movimento e CA del compagno, Annulla di entrambi",async()=>{
  const {consoleMovementCost}=await import("../src/pcAttackTurnDashCore.js");
  const {buildSpeedCheckSnapshot}=await import("../src/speedCheckCore.js");
  const run=()=>activateClassFeature({sourceId:"f",targetIds:["p"],featureId:swap,value:7,armorRecipient:"ally"});
  const key="2:0:f";
  const speed="com.thebigpicture.initiative/speed-state";
  let remaining=0;
  const off=sdk.broadcast.onMessage(speed,async({data})=>{
    if(data.type==="request-speed-state") await sdk.broadcast.sendMessage(speed,{type:"speed-state",snapshot:{available:true,turnKey:key,remainingMeters:remaining}});
  });
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  sdk.scene.items.getItemBounds=async()=>null;
  try {
    await scene({initiativeCard:trained,pcAttackState:{turnActions:{turnKey:key,dashes:1}}});
    await history.mountMovementHistoryWatcher();
    items[1].position.x=500;
    await assert.rejects(run(),/distanz|portata|raggio/i);
    items[1].position.x=100;
    await assert.rejects(run(),/movimento/);
    remaining=3;
    meta("p").hp=0;
    await assert.rejects(run(),/incapacitat/i);
    meta("p").hp=12;
    await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{...turn,current:1}});
    await assert.rejects(run(),/turno/);
    await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
    assert.equal(die(),undefined);
    await run();
    assert.equal(die(),5);
    assert.deepEqual(items.slice(0,2).map(i=>i.position.x),[100,0]);
    assert.equal(targetArmorClassEffects(meta("p"))[0].bonus,7);
    assert.equal(targetArmorClassEffects(meta("f")).length,0);
    assert.equal(meta("f").pcAttackState.turnActions.dashes,1);
    assert.equal(consoleMovementCost(items[1],key),0);
    assert.equal(consoleMovementCost(items[0],"3:0:f"),0);
    const actionCostMeters=consoleMovementCost(items[0],key);
    assert.equal(actionCostMeters,1.5);
    assert.equal(buildSpeedCheckSnapshot({speedMeters:9,cycleMeters:3,actionCostMeters}).remainingMeters,4.5);
    await undo();
    assert.deepEqual(items.slice(0,2).map(i=>i.position.x),[0,100]);
    assert.equal(consoleMovementCost(items[0],key),0);
    assert.equal(die(),undefined);
    assert.equal(targetArmorClassEffects(meta("p")).length,0);
  } finally { off(); delete sdk.scene.items.getItemBounds; delete sdk.scene.grid; }
});

test("G4a · Conosci il tuo nemico, due confronti senza esporre i valori del bersaglio",()=>{
  const compare=(other,keys)=>compareEnemy({initiativeCard:card(),hp:14},other,keys);
  assert.deepEqual(compare({initiativeCard:{armorClass:13},hp:28},["hp","ac"]),["PF superiori","CA inferiore"]);
  assert.deepEqual(compare({initiativeCard:{abilityModifiers:{str:4}}},["str","con"]),["For da verificare","Cos da verificare"]);
  assert.throws(()=>compare({},["dex","dex"]));
});
