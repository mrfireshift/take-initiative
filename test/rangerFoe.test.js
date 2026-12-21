import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk,effects,apply } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { buildPcAttackMutation,pcAttackPreview,pcAttackRiderOptions } from "../src/pcAttackCore.js";
import { foeView } from "../src/rangerFoe.js";
import { spellLifecycleOperations } from "../src/spellLifecycleOperationsCore.js";
const runtime=await import("../src/classFeatureRuntime.js");
const foe="ranger-favored-foe",old="ranger-nemico-prescelto",slayer="ranger-sterminatore-di-nemici";
const pool=foe+"-usi",conc=ID+"/concentration",spells=ID+"/spells";
const turn={round:4,current:0,order:["r","t","u"]};
const bow={id:"bow",kind:"attack",label:"Arco",range:"ranged",components:[{type:"piercing",formula:"1d8+4"}]};
const uses=()=>meta("r").classFeatureState?.resources?.[pool]?.current;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function start(level=6,enabled=true) {
  const card={characterBuild:[{classId:"ranger",level}],abilityModifiers:{dex:4,wis:3},quickActions:[bow],
    classFeaturesConfigured:enabled,enabledClassFeatureIds:[foe,old,slayer]};
  await reset([token("r",{attitude:"pc",inInitiative:true,initiativeCard:card}),
    ...["t","u"].map(id=>token(id,{hp:42,hpMax:42,attitude:"enemy"}))]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  return getEnabledClassFeatures(card).map(f=>f.id);
}
const attack=(target=1,extra={})=>({sourceItem:items[0],targetItem:items[target],turnState:turn,action:bow,
  outcome:"hit",attackInstanceId:"shot",componentAmounts:{c1:10},amounts:{c1:10},...extra});
const mark=(target=1,state=turn)=>foeView(items[0],items[target],state).choice;
const hit=(amount=3)=>[{id:foe,amount,type:"piercing"}];
const option=s=>pcAttackRiderOptions(s).find(o=>o.id===foe);
const submit=async plan=>{
  const result=await effects.runEffectsMutation(plan.operations,plan.options);
  assert.ok(result.committed,JSON.stringify(result.conflicts || result.reason));
};
test.after(cleanup);
test("R9f · alternativa opzionale, progressione di classe, critico e rifiuto di scelta scaduta o mancante",async()=>{
  assert.ok((await start(6,false)).includes(old));
  assert.ok(!mark());
  for(const [level,faces] of [[1,4],[5,4],[6,6],[13,6],[14,8]]) {
    const ids=await start(level);
    assert.ok(ids.includes(foe) && !ids.includes(old));
    const favoredFoe=mark(),s=attack(1,{favoredFoe,outcome:"critical",riders:hit(faces*2)});
    assert.ok(favoredFoe);
    assert.equal(option(s)?.dice,"1d"+faces);
    assert.equal(pcAttackPreview(s).total,10+faces*2);
    assert.equal(buildPcAttackMutation(s).change.afterHP,32-faces*2);
    for(const riders of [[],hit(1),hit(faces*2+1)]) {
      assert.match(pcAttackPreview({...s,riders}).blocker,/2d/);
      assert.throws(()=>buildPcAttackMutation({...s,riders}),/2d/);
    }
    assert.throws(()=>buildPcAttackMutation(attack(2,{favoredFoe,riders:hit()})));
    assert.throws(()=>buildPcAttackMutation(attack(1,{favoredFoe,outcome:"miss",componentAmounts:{}})));
    assert.throws(()=>buildPcAttackMutation(attack(1,{riders:hit()})));
  }
});
test("R9f · concentrazione sostituita al colpo, un danno per turno, fine e Annulla",async()=>{
  await start();
  const stale=mark();
  await apply(spellLifecycleOperations({casterId:"r",targetIds:["u"],turns:5,name:"Altra",instanceId:"before",concentration:true}));
  assert.throws(()=>buildPcAttackMutation(attack(1,{favoredFoe:stale,riders:hit()})),/concentrazione/);
  const s=attack(1,{favoredFoe:mark(),riders:hit()});
  await submit(buildPcAttackMutation(s));
  assert.equal(uses(),2);
  assert.equal(meta("t").hp,29);
  assert.equal(meta("t")[spells][0].turns,10);
  assert.equal(meta("u")[spells].length,0);
  assert.equal(Object.values(meta("r")[conc])[0].spellId,foe);
  assert.ok(!option(attack())?.available);
  assert.throws(()=>buildPcAttackMutation(attack(1,{riders:hit()})));
  const next=attack(1,{turnState:{...turn,round:5}});
  assert.equal(option(next)?.mandatory,true);
  assert.throws(()=>buildPcAttackMutation(next),/1d6/);
  assert.ok(!option(attack(2,{turnState:next.turnState}))?.available);
  assert.ok(!option(attack(1,{turnState:{...turn,current:1}}))?.available);
  await apply([{type:"concentration:break",casterIds:["r"]}]);
  assert.ok(!option(attack(1,{turnState:next.turnState}))?.available);
  await undo();
  assert.ok(option(attack(1,{turnState:next.turnState}))?.mandatory);
  await undo();
  assert.equal(meta("t").hp,42);
  assert.equal(uses(),undefined);
  assert.equal(meta("u")[spells][0].instanceId,"before");
});
test("R9f · fuori turno si può marcare senza danno extra. Nessuna spesa se cambia la concentrazione",async()=>{
  await start();
  const turnState={...turn,current:1};
  await sdk.scene.setMetadata({[ID+"/state"]:turnState});
  const s=attack(1,{turnState,favoredFoe:mark(1,turnState)});
  assert.throws(()=>buildPcAttackMutation({...s,riders:hit()}));
  const plan=buildPcAttackMutation(s);
  meta("r")[conc]={new:{name:"Altra",targets:["u"],instanceId:"other"}};
  const result=await effects.runEffectsMutation(plan.operations,plan.options);
  assert.ok(!result.committed);
  assert.equal(meta("t").hp,42);
  assert.equal(uses(),undefined);
  const fresh=attack(1,{turnState,attackInstanceId:"react",favoredFoe:mark(1,turnState)});
  await submit(buildPcAttackMutation(fresh));
  assert.equal(meta("t").hp,32);
  assert.equal(uses(),2);
  assert.ok(option(attack(1,{turnState:{...turn,round:5}}))?.mandatory);
  await runtime.shortRestClassFeatureResources("r");
  assert.equal(uses(),2);
  await runtime.resetClassFeatureResources("r");
  assert.equal(uses(),3);
});
test("R9f · Sterminatore può migliorare i danni del colpo che marca. Il tiro richiede un marchio precedente",async()=>{
  await start(20);
  const s=attack(1,{favoredFoe:mark(),riders:hit(),foeSlayer:{mode:"damage",targetId:"t"}});
  assert.equal(pcAttackPreview(s).total,16);
  const plan=buildPcAttackMutation(s);
  assert.equal(plan.change.afterHP,26);
  const roll={mode:"attack",total:14,targetId:"t",confirmed:true};
  assert.throws(()=>buildPcAttackMutation({...s,foeSlayer:roll}));
  await submit(plan);
  assert.doesNotThrow(()=>buildPcAttackMutation(attack(1,{turnState:{...turn,round:5},riders:hit(),foeSlayer:roll})));
});

test("R9f · scadenza dopo dieci round, Ira e usi esauriti",async()=>{
  await start(1);
  await submit(buildPcAttackMutation(attack(1,{favoredFoe:mark(),riders:hit()})));
  const advance=delta=>apply([{type:"spell:adjust",targetIds:["t"],delta}]);
  await advance(-9);
  assert.equal(foeView(items[0],items[1],turn).active,true);
  await advance(-1);
  assert.equal(foeView(items[0],items[1],turn).active,false);
  assert.equal(Object.keys(meta("r")[conc]).length,0);
  meta("r").conditions={instances:[{type:"class-feature",effectId:"barbaro-ira",condition:"Ira"}]};
  assert.ok(!mark());
  meta("r").conditions.instances=[];
  const choice=mark();
  assert.ok(choice);
  meta("r").classFeatureState.resources[pool].current=0;
  assert.ok(!mark());
  assert.throws(()=>buildPcAttackMutation(attack(1,{favoredFoe:choice})),/esauriti/);
});

test("R9f · anche un attacco con trucchetto può marcare. L’immunità non consuma il primo danno",async()=>{
  await start();
  meta("t").initiativeCard={damageDefenses:{immunities:["force"],vulnerabilities:[],resistances:[]}};
  const action={id:"cantrip",label:"Trucchetto",kind:"attack",source:{kind:"cantrip",spellIds:["eldritch-blast"]}};
  const s=attack(1,{action,spellId:"eldritch-blast",favoredFoe:mark(),riders:[{id:foe,amount:4,type:"force"}]});
  assert.equal(pcAttackPreview(s).total,0);
  await submit(buildPcAttackMutation(s));
  assert.equal(uses(),2);
  assert.equal(meta("t").hp,42);
  assert.equal(option(attack())?.mandatory,true);
});

const {buildSpellUnifiedPanelContract}=await import("../src/spellUnifiedPanelCore.js");
const {buildSpellAreaResolutionCommand}=await import("../src/spellAreaResolutionCommandCore.js");
const {executeSpellAreaResolution}=await import("../src/spellAreaResolutionExecutor.js");

async function cast(askFoe,spellId="guiding-bolt",attackOutcome="hit",extra={}) {
  const contract=buildSpellUnifiedPanelContract({spellId,phase:"cast"});
  const command=buildSpellAreaResolutionCommand({contract,spellId,phase:"cast",casterId:"r",slotLevel:1,
    targetIds:["t"],attackOutcome,hpAmount:10,validateSpatial:false,...extra});
  assert.ok(command.valid,JSON.stringify(command.errors));
  return executeSpellAreaResolution(command,{askFoe,isCurrent:()=>true,syncHPVisuals:async()=>{},
    emitMatchedSpellVisual:async()=>{},getInitiativeActorId:async()=>"r"});
}

test("R9f · attacco da incantesimo, concentrazione e danno prima delle difese, storico e consumo condiviso",async()=>{
  await start();
  meta("t").initiativeCard={damageDefenses:{resistances:["radiant"]}};
  const questions=[];
  const result=await cast(async q=>{questions.push(q);return q.field?"4":true});
  assert.equal(result.status,"applied",JSON.stringify(result.errors));
  assert.equal(questions.length,2);
  assert.equal(meta("t").hp,35);
  assert.equal(uses(),2);
  assert.ok(!option(attack())?.available);
  assert.ok(foeView(items[0],items[1],turn).active);
  assert.ok(option(attack(1,{turnState:{...turn,round:5}}))?.mandatory);
  await undo();
  assert.equal(meta("t").hp,42);
  assert.equal(uses(),undefined);
  assert.ok(!foeView(items[0],items[1],turn).active);
  assert.ok(!meta("r").pcAttackState?.riderUses?.length);
});

test("R9f · rifiuto del marchio e annullamento della richiesta di danno da incantesimo",async()=>{
  await start();
  const cancel=await cast(async q=>q.field?null:true);
  assert.equal(cancel.status,"rejected");
  assert.equal(meta("t").hp,42);
  assert.equal(uses(),undefined);
  assert.equal((await cast(async()=>false)).status,"applied");
  assert.equal(meta("t").hp,32);
  assert.equal(uses(),undefined);
});

test("R9f · Coltello di Ghiaccio aggiunge il dado alla sola scheggia, mai all’esplosione",async()=>{
  await start();
  const spellId="xanathar-coltello-di-ghiaccio",targetIds=["t","u"];
  const placement={status:"confirmed",spellId,ruleId:spellId+":cast",casterId:"r",
    preview:{start:{x:0,y:0},end:{x:3,y:0},gridOrigin:{x:0,y:0},targetIds}};
  const result=await cast(async q=>q.field?"4":true,spellId,"hit",{targetIds,primaryTargetId:"t",primaryDamageAmount:7,
    placement,outcomes:{t:"failed",u:"failed"}});
  assert.equal(result.status,"applied",JSON.stringify(result.errors));
  assert.equal(meta("t").hp,21);
  assert.equal(meta("u").hp,32);
  assert.equal(uses(),2);
  assert.ok(foeView(items[0],items[1],turn).active);
  assert.ok(!foeView(items[0],items[2],turn).active);
});
test("R9f · marcare con un incantesimo e annullare ripristina la concentrazione e i bersagli originari",async()=>{
  await start();
  await apply(spellLifecycleOperations({casterId:"r",targetIds:["u"],turns:5,name:"Altra",instanceId:"before",concentration:true}));
  const q=[];
  const result=await cast(async prompt=>{q.push(prompt);return prompt.field?"4":true});
  assert.equal(result.status,"applied",JSON.stringify(result.errors));
  assert.match(q[0].subject,/Altra/);
  assert.equal(meta("u")[spells].length,0);
  await undo();
  assert.equal(meta("u")[spells]?.[0]?.instanceId,"before");
  assert.equal(Object.values(meta("r")[conc])[0].instanceId,"before");
});

const {buildSpellActiveResolutionPayload}=await import("../src/spellActiveResolutionCore.js");
const {executeSpellActiveResolution}=await import("../src/spellApplicationExecutor.js");
const {getSpellDefinition}=await import("../src/spells-srd.js");

async function activeSpell(blade=false) {
  await start();
  const spellId=blade?"tasha-lama-del-disastro":"spiritual-weapon";
  const spell=getSpellDefinition(spellId),instanceId="parent";
  const parent={spellId,instanceId,casterId:"r",name:spell.displayName,conc:blade,turns:10,
    castContext:{slotLevel:blade?9:2,boardToken:true}};
  meta("r")[spells]=[parent];
  if (blade) meta("r")[conc]={blade:{...parent,targets:["r"]}};
  const root=token("weapon");
  root.layer="PROP";
  root.position={x:50,y:50};
  items[1].position={x:150,y:50};
  root.metadata[ID+"/spellBoardToken"]={kind:"spell-board-token",spellId,instanceId,casterId:"r"};
  items.push(root);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  sdk.scene.items.getItemBounds=async([id])=>{
    const x=id==="weapon"?0:100;
    return {min:{x,y:0},max:{x:x+100,y:100},center:{x:x+50,y:50},width:100,height:100};
  };
  return {...buildSpellActiveResolutionPayload({spell,action:spell.activeActions.find(a=>a.resolutionKind==="single-attack"),
    group:{...parent,casterName:"Ranger"},sceneEpoch:currentSceneEpoch()}),zoneItemId:"weapon"};
}
test("R9f · Arma Spirituale applica il marchio su critico, senza interrompere l’arma né consumare slot",async()=>{
  const payload=await activeSpell(),questions=[];
  await executeSpellActiveResolution({payload,targetIds:["t"],attackOutcome:"critical",damageRoll:10,
    askFoe:async q=>{questions.push(q);return q.field?"9":true}});
  assert.equal(questions.length,2);
  assert.equal(questions[1].field.max,12);
  assert.equal(uses(),2);
  assert.equal(meta("t").hp,23);
  assert.ok(foeView(items[0],items[1],turn).active);
  assert.equal(meta("r")[spells][0].instanceId,"parent");
  assert.ok(!option(attack())?.available);
  await undo();
  assert.equal(meta("t").hp,42);
  assert.equal(uses(),undefined);
});

test("R9f · marcare al primo attacco della Lama del Disastro interrompe la concentrazione e il secondo attacco",async()=>{
  const payload=await activeSpell(true),questions=[];
  const attacks=[10,20].map(damageRoll=>({targetId:"t",attackOutcome:"hit",damageRoll}));
  await executeSpellActiveResolution({payload,targetIds:["t"],attacks,askFoe:async q=>{
    questions.push(q);return q.field?"3":true;
  }});
  assert.match(questions[0].subject,/secondo attacco/);
  assert.equal(questions.length,2);
  assert.equal(meta("t").hp,29);
  assert.equal(uses(),2);
  assert.ok(foeView(items[0],items[1],turn).active);
  assert.ok(!meta("r")[spells].length);
  await undo();
  assert.equal(meta("t").hp,42);
  assert.equal(meta("r")[spells][0].instanceId,"parent");
});
