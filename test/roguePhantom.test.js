import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sdk,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {changeTrinket,shortRestClassFeatureResources,resetClassFeatureResources,takeGroupRest}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const sub="ladro-fantasma",pegni=sub+"-pegni-dei-defunti";
const turn={round:1,current:0,order:["r","t"]};
const start=current=>sdk.scene.setMetadata({[ID+"/state"]:current===null?{}:{...turn,current}});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
async function scene(level=9,position=600,trinkets=[]) {
  const initiativeCard={characterBuild:[{classId:"ladro",level,subclassId:sub}]};
  await reset([token("r",{hp:25,inInitiative:true,initiativeCard,attitude:"pc",phantomTrinkets:trinkets}),
    {...token("t",{hp:0,inInitiative:true}),position:{x:position,y:0}}]);
  await start(1);
}
const capture=()=>changeTrinket("r",{action:"capture",targetId:"t"});
const trinkets=()=>meta("r").phantomTrinkets;
const one={id:"a",spirit:"Eco",carried:true};

test("L9b · Pegni dei Defunti, limite di 9 m e reazione annullabile con il pegno",async()=>{
  await scene(8);
  await assert.rejects(capture());
  await scene(9,700);
  await assert.rejects(capture(),/9 m/);
  await scene();
  await capture();
  assert.equal(trinkets()[0].spirit,"t");
  assert.equal(trinkets()[0].carried,true);
  await assert.rejects(capture(),/reazione/i);
  await undo();
  assert.deepEqual(trinkets(),[]);
  await capture();
  assert.equal(trinkets().length,1);
  assert.equal(meta("t").hp,0);
});

test("L9b · La domanda distrugge anche un pegno distante e usa l’azione",async()=>{
  await scene(9,0,[one]);
  await changeTrinket("r",{action:"leave",id:"a"});
  assert.equal(trinkets()[0].carried,false);
  const ask=()=>changeTrinket("r",{action:"ask",id:"a"});
  await assert.rejects(ask(),/turno/);
  await start(0);
  await ask();
  assert.deepEqual(trinkets(),[]);
  assert.equal(meta("r").pcAttackState.monkTurn.actionFeature,pegni);
  await assert.rejects(ask());
  await undo();
  assert.equal(trinkets()[0].carried,false);
  assert.ok(!meta("r").pcAttackState);
  await changeTrinket("r",{action:"carry",id:"a"});
  assert.equal(trinkets()[0].carried,true);
});

test("L9b · Anche i pegni lasciati contano per il limite di competenza",async()=>{
  await scene(9,0,[1,2,3,4].map(n=>({...one,id:String(n),carried:false})));
  await start(null);
  await assert.rejects(capture(),/limite/);
  meta("r").initiativeCard.characterBuild.push({classId:"guerriero",level:4});
  await changeTrinket("r",{action:"capture",spirit:"  Guardiano "});
  assert.equal(trinkets()[4].spirit,"Guardiano");
});

test("L9b · Compagno della Morte dona un solo pegno dopo un riposo lungo individuale o di gruppo",async()=>{
  await scene(16);
  await resetClassFeatureResources("r");
  assert.deepEqual(trinkets(),[]);
  await scene(17);
  await shortRestClassFeatureResources("r");
  assert.deepEqual(trinkets(),[]);
  await resetClassFeatureResources("r");
  assert.equal(trinkets().length,1);
  await undo();
  assert.deepEqual(trinkets(),[]);
  await takeGroupRest({sourceIds:["r"],longRest:true});
  assert.equal(trinkets()[0].carried,true);
  const id=trinkets()[0].id;
  await resetClassFeatureResources("r");
  assert.deepEqual(trinkets().map(t=>t.id),[id]);
});

test("L9c · Vantaggio a Costituzione, concentrazione e morte solo con il pegno portato",async()=>{
  const {classSaveHints}=await import("../src/barbarianCore.js");
  const {deathSaveNotice}=await import("../src/deathSaveCore.js");
  const {concentrationSaveWarningsForItems,concentrationSaveHint}=await import("../src/concentrationSaveReminderCore.js");
  const check=present=>{
    const data=meta("r"),item=token("r",{...data,[ID+"/concentration"]:{anatema:{name:"Anatema",instanceId:"spell"}}});
    const note=deathSaveNotice({item,eventKey:"ts"}).instruction;
    const [warning]=concentrationSaveWarningsForItems({items:[item],changes:[{itemId:"r",damage:4}],eventId:"hit"});
    assert.equal(/Pegni dei Defunti/.test(classSaveHints(data).con),present);
    assert.equal(/Pegni dei Defunti/.test(note),present);
    assert.equal(JSON.stringify(warning).includes("Pegni dei Defunti"),present);
  };
  await scene(9,0,[one]);
  check(true);
  await changeTrinket("r",{action:"leave",id:"a"});
  check(false);
  await undo();
  check(true);
  meta("r").initiativeCard.classFeaturesConfigured=true;
  meta("r").initiativeCard.enabledClassFeatureIds=[];
  check(false);
  await scene(8,0,[one]);
  check(false);
  assert.match(concentrationSaveHint({soulTrinket:true,disadvantage:true}).roll,/annullati/);
});

const walk=sub+"-cammino-fantasma";
const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
const enter=trinketId=>activateClassFeature({sourceId:"r",featureId:walk,trinketId});
const walkInstance=()=>meta("r").conditions?.instances?.find(i=>i.effectId===walk && i.active!==false);
const finish=()=>deactivateClassFeature("r",walkInstance().parentEffectId,{voluntary:true});
const next=round=>sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:0,round}});

test("L9e · Cammino Fantasma usa il bonus per entrare e uscire, si recupera solo al riposo lungo",async()=>{
  await scene(13);
  await assert.rejects(enter(),/turno/);
  await start(0);
  await enter();
  assert.equal(meta("r").pcAttackState.monkTurn.bonus,"ghost");
  assert.equal(meta("r").classFeatureState.resources[walk+"-usi"].current,0);
  await assert.rejects(finish(),/bonus/);
  await next(2);
  await finish();
  assert.ok(!walkInstance());
  assert.equal(meta("r").pcAttackState.monkTurn.bonus,"ghost");
  await next(3);
  await shortRestClassFeatureResources("r");
  await assert.rejects(enter());
  await resetClassFeatureResources("r");
  await enter();
  assert.ok(walkInstance());
});

test("L9e · Il riuso può distruggere un pegno distante. Annulla ripristina pegno, bonus e forma",async()=>{
  await scene(13,0,[{...one,carried:false}]);
  await start(0);
  await enter();
  await next(2);
  await finish();
  await next(3);
  await assert.rejects(enter("old"),/pegno/i);
  await enter("a");
  assert.equal(trinkets().length,0);
  assert.equal(meta("r").classFeatureState.resources[walk+"-usi"].current,0);
  assert.ok(walkInstance());
  const {pcAttackTargetNotes}=await import("../src/pcAttackTurnActionCore.js");
  const notes=pcAttackTargetNotes({attack:{range:"melee",components:[]},targetItem:token("r",meta("r")),sourceItem:token("t")});
  assert.ok(notes.some(s=>/Cammino Fantasma.*svantaggio/.test(s)));
  await undo();
  assert.ok(!walkInstance());
  assert.equal(trinkets()[0].id,"a");
  assert.equal(trinkets()[0].carried,false);
  await enter("a");
});

test("L9f · Fine turno dentro una creatura o un oggetto, il danno non interrompe la forma",async()=>{
  const {planEffectSaveReminderNotices}=await import("../src/effectSaveReminderCore.js");
  const {buildReminderResolutionPlan}=await import("../src/reminderResolutionCore.js");
  const {readAbsoluteElevation}=await import("../src/distance3d.js");
  const {endsInside}=await import("../src/ghostTerrain.js");
  await scene(13);
  await start(0);
  await enter();
  const actor=token("r",meta("r")),occupant=token("other");
  const previousInitiativeState={...turn,current:0},initiativeState={...turn,current:1};
  const items=[actor,occupant];
  const end=()=>planEffectSaveReminderNotices({items,previousInitiativeState,initiativeState,
    insideObstacle:item=>endsInside(items,item,100,readAbsoluteElevation)}).filter(n=>n.effectName==="Cammino Fantasma");
  occupant.position.x=100;
  assert.equal(end().length,0);
  occupant.position.x=0;
  occupant.metadata[ID+"/meta"].elevation=3;
  assert.equal(end().length,0);
  occupant.metadata[ID+"/meta"].elevation=0;
  const [notice]=end();
  assert.equal(notice.resolution.mode,"manual-damage");
  assert.equal(notice.resolution.damage.dice,"1d10");
  assert.equal(notice.resolution.damage.type,"force");
  const plan=buildReminderResolutionPlan({notice,items,outcome:"confirmed",damageRoll:7,sceneMetadata:{[ID+"/state"]:initiativeState}});
  assert.equal(plan.status,"ready",plan.message);
  assert.equal(plan.hpChange.after,18);
  assert.ok(!plan.operations.some(o=>o.type==="condition:remove-instances"));
  occupant.layer="PROP";
  assert.equal(end().length,1);
  occupant.attachedTo="r";
  assert.equal(end().length,0);
});

test("L9f · Solo gli spazi attraversati in forma spettrale alla stessa quota costano il doppio",async()=>{
  const {ghostTerrain}=await import("../src/ghostTerrain.js");
  const {movementCostForSegment}=await import("../src/speedCheckCore.js");
  await scene(13);
  await start(0);
  const target=token("r",meta("r")),other=token("t"),duplicate=token("u");
  const items=[target,other,duplicate];
  const cost=()=>movementCostForSegment({movedCells:3,beforePosition:{x:-150,y:0},afterPosition:{x:150,y:0},
    terrainModifiers:ghostTerrain(items,target,100,item=>Number(item.metadata[ID+"/meta"].elevation)||0)}).chargedCells;
  assert.equal(cost(),3);
  await enter();
  target.metadata[ID+"/meta"]=meta("r");
  assert.equal(cost(),4);
  other.metadata[ID+"/meta"].elevation=3;
  duplicate.attachedTo="t";
  assert.equal(cost(),3);
  other.metadata[ID+"/meta"].elevation=0;
  other.image={width:200,height:200};
  other.grid={dpi:100};
  assert.equal(cost(),5);
});

test("D6 · cattura proposta a 0 PF, esclusi il limite e la reazione usata, conferma sulla creatura ancora a 0",async()=>{
  const {reactionCandidates}=await import("../src/reactionCandidatesCore.js");
  const offer=()=>reactionCandidates({trigger:"damage",attackerId:"r",targetIds:["t"],confirmedDamage:["t"],attackInstanceId:"hit"},
    {items,state:turn,distance:()=>9}).candidates.find(c=>c.featureId===pegni);
  await scene(9,300,Array.from({length:4},(_,i)=>({...one,id:String(i)})));
  assert.equal(offer(),undefined);
  await scene();
  assert.equal(offer().protectedId,"t");
  meta("t").hp=2;
  meta("r").pcAttackState={version:1,lastAttack:{attackInstanceId:"hit",targetId:"t"}};
  const accept=()=>changeTrinket("r",{action:"capture",targetId:"t",attackerId:"r",attackInstanceId:"hit"});
  await assert.rejects(accept(),/0 PF/);
  meta("t").hp=0;
  await accept();
  assert.equal(offer(),undefined);
  assert.equal(trinkets().length,1);
  await undo();
  assert.deepEqual(trinkets(),[]);
});
