import test from "node:test";
import assert from "node:assert/strict";
import {cleanup,token} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {DREAD,GLOOM,ambushMovement} from "../src/rangerGloom.js";
const {getEnabledClassFeatures}=await import("../src/classFeatureCatalog.js");
const {initiativeCheck}=await import("../src/classInitiative.js");
const {canCountAttacks,monkAttackChoices}=await import("../src/monkTurn.js");
const {buildPcAttackMutation,pcAttackPreview,pcAttackRiderOptions}=await import("../src/pcAttackCore.js");
const {resolveConditionSpeed}=await import("../src/conditionSpeedCore.js");
test.after(cleanup);
const key=ID+"/meta";
const bow={id:"arco",label:"Arco",kind:"attack",range:"ranged",components:[{type:"piercing",formula:"1d8+3"}]};
const extra={id:DREAD,type:"piercing",amount:6};
function scene(level=3) {
  const initiativeCard={characterBuild:[{classId:"ranger",level,subclassId:GLOOM}],abilityModifiers:{dex:3,wis:2},quickActions:[bow]};
  const sourceItem=token("r",{attitude:"pc",inInitiative:true,initiativeCard});
  const targetItem=token("t",{hp:50,hpMax:50});
  return {sourceItem,targetItem,action:bow,turnState:{round:1,current:0,order:["r","t"]},
    attackInstanceId:"shot",monkMode:"attack",outcome:"hit",componentAmounts:{c1:7},amounts:{c1:7}};
}
const card=s=>s.sourceItem.metadata[key].initiativeCard;
const modes=s=>monkAttackChoices(s.sourceItem,s.turnState,s.action,s.targetItem).map(c=>c.id);
function shoot(s,options={}) {
  const result=buildPcAttackMutation({...s,...options});
  s.sourceItem.metadata[key].pcAttackState=result.options.metadataPatches.find(p=>p.id==="r").fields.pcAttackState.value;
  return result;
}
test("R7a · iniziativa e movimento a piedi al primo turno normale dal 3°, con privilegio abilitato",()=>{
  const s=scene();
  const features=getEnabledClassFeatures(card(s));
  assert.equal(initiativeCheck(card(s),features).modifier,5);
  assert.equal(initiativeCheck(card(s),getEnabledClassFeatures(card(scene(2)))),null);
  const fly={id:"fly",mechanics:{movement:{modes:{fly:{grantMeters:15}}}}};
  const walk=(turn,enabled=features)=>ambushMovement([fly],enabled,"r",turn);
  assert.equal(resolveConditionSpeed(9,walk("1:2:r")).speedMeters,12);
  assert.equal(resolveConditionSpeed(9,walk("1:2:r"),[],"fly").speedMeters,15);
  for (const turn of ["1:0:t","2:0:r","1:3:r::p1",""]) assert.equal(resolveConditionSpeed(9,walk(turn)).speedMeters,9);
  assert.equal(resolveConditionSpeed(9,walk("1:2:r",[])).speedMeters,9);
});
test("R7b · solo un attacco aggiuntivo per azione Attacco, dado obbligatorio al colpo, mai sul tiro normale",()=>{
  const s=scene();
  assert.ok(canCountAttacks(card(s)));
  assert.ok(!modes(s).includes("dread"));
  shoot(s);
  assert.ok(modes(s).includes("dread"));
  assert.ok(!modes(s).includes("attack"));
  const request={...s,monkMode:"dread"};
  const option=pcAttackRiderOptions(request).find(o=>o.id===DREAD);
  assert.equal(option.mandatory,true);
  assert.equal(option.available,true);
  assert.match(pcAttackPreview(request).blocker,/Imboscata/);
  assert.throws(()=>shoot(s,{monkMode:"dread"}),/Imboscata/);
  assert.throws(()=>shoot(s,{monkMode:"dread",riders:[{...extra,amount:9}]}),/1d8/);
  assert.equal(pcAttackPreview({...request,riders:[extra]}).total,13);
  assert.equal(shoot(s,{monkMode:"dread",riders:[extra]}).change.afterHP,37);
  assert.ok(!modes(s).includes("dread"));
  assert.throws(()=>shoot(s,{monkMode:"dread",riders:[extra]}),/Imboscata/);
  const other=scene(5);
  shoot(other);
  assert.throws(()=>shoot(other,{riders:[extra]}),/Imboscata/);
  other.turnState.round=2;
  shoot(other);
  assert.ok(!modes(other).includes("dread"));
});
test("R7b · critico, mancato e azione Impetuosa con un’altra Imboscata",()=>{
  const s=scene(5);
  card(s).characterBuild.push({classId:"guerriero",level:2});
  shoot(s);
  const missed=shoot(s,{monkMode:"dread",outcome:"miss",componentAmounts:{}});
  assert.deepEqual(missed.options.sceneMetadataPreconditions.map(c=>c.field),["round","current"]);
  assert.ok(modes(s).includes("attack"));
  assert.ok(!modes(s).includes("dread"));
  const state=s.sourceItem.metadata[key].pcAttackState.monkTurn;
  state.surge=true;
  state.surgeAttacks=0;
  shoot(s,{monkMode:"surge"});
  assert.ok(modes(s).includes("dread-surge"));
  const plan=shoot(s,{monkMode:"dread-surge",outcome:"critical",riders:[{...extra,amount:14}]});
  assert.equal(plan.change.afterHP,29);
  assert.ok(!modes(s).includes("dread-surge"));
});
test("R7b · Raffica del Cacciatore dopo un mancato con arma, una volta per turno proprio",()=>{
  for (const level of [10,11]) {
    const s=scene(level);
    s.turnState.round=3;
    assert.ok(!modes(s).includes("stalker"));
    shoot(s,{outcome:"miss",componentAmounts:{}});
    assert.equal(modes(s).includes("stalker"),level===11);
    if (level===11) {
      const missed=shoot(s,{monkMode:"stalker",outcome:"miss",componentAmounts:{}});
      assert.deepEqual(missed.options.sceneMetadataPreconditions.map(c=>c.field),["round","current"]);
      assert.ok(!modes(s).includes("stalker"));
      assert.ok(modes(s).includes("attack"));
      shoot(s,{outcome:"miss",componentAmounts:{}});
      assert.ok(!modes(s).includes("stalker"));
      s.turnState.round=4;
      assert.ok(!modes(s).includes("stalker"));
    }
  }
});

test("R7b · il colpo a segno con Imboscata non consuma il d8 della seconda azione. Non ripete il bonus sulla stessa azione",()=>{
  const s=scene();
  card(s).characterBuild.push({classId:"guerriero",level:2});
  shoot(s);
  shoot(s,{monkMode:"dread",riders:[extra]});
  const state=s.sourceItem.metadata[key].pcAttackState.monkTurn;
  state.surge=true;
  state.surgeAttacks=0;
  shoot(s,{monkMode:"surge"});
  assert.equal(shoot(s,{monkMode:"dread-surge",riders:[extra]}).change.afterHP,37);
  assert.throws(()=>shoot(s,{monkMode:"dread-surge",riders:[extra]}),/Imboscata/);
});

const iron=GLOOM+"-mente-di-ferro",umbral=GLOOM+"-vista-dell-ombra";
test("R7c · Mente di Ferro, TS Saggezza o un TS alternativo effettivo se già competente",async()=>{
  const {derivedCharacterStats}=await import("../src/characterDerivedStatsCore.js");
  const {classChoiceStatus}=await import("../src/classChoiceCore.js");
  const c=card(scene(7));
  Object.assign(c.abilityModifiers,{int:1,cha:3});
  const saves=()=>derivedCharacterStats(c).savingThrows;
  assert.equal(saves().wis,5);
  Object.assign(c,{classFeaturesConfigured:true,enabledClassFeatureIds:[iron,iron+"-int"]});
  assert.equal(saves().int,1);
  assert.equal(classChoiceStatus(c).get(iron).limit,0);
  c.characterBuild.unshift({classId:"chierico",level:1});
  assert.equal(saves().int,4);
  assert.equal(saves().wis,5);
  assert.equal(classChoiceStatus(c).get(iron).warnings.length,0);
  c.enabledClassFeatureIds=[iron];
  assert.ok(classChoiceStatus(c).get(iron).warnings.length);
  c.enabledClassFeatureIds=[iron+"-int"];
  assert.equal(saves().int,1);
  c.characterBuild.shift();
  assert.equal(saves().wis,2);
  assert.equal(derivedCharacterStats(card(scene(6))).savingThrows.wis,2);
});
test("R7c · Samurai con Mente di Ferro, prima fonte di Saggezza e una sola alternativa",async()=>{
  const {derivedCharacterStats}=await import("../src/characterDerivedStatsCore.js");
  const {COURT,SAMURAI}=await import("../src/classProgression.js");
  const {classChoiceStatus}=await import("../src/classChoiceCore.js");
  const profile=card(scene(7));
  profile.characterBuild.push({classId:"guerriero",level:7,subclassId:SAMURAI});
  Object.assign(profile,{classFeaturesConfigured:true,enabledClassFeatureIds:[iron,COURT,COURT+"-cha"]});
  assert.equal(classChoiceStatus(profile).get(COURT).limit,1);
  assert.ok(!classChoiceStatus(profile).has(iron));
  assert.deepEqual(derivedCharacterStats(profile).proficientSaves,["str","dex","wis","cha"]);
});
test("R7d · Vista dell’Ombra dà 18 m o prolunga quella della specie di 9 m, correzione manuale prioritaria",async()=>{
  const {tokenSensesOf}=await import("../src/tokenSensesCore.js");
  const s=scene();
  const sight=()=>tokenSensesOf(s.sourceItem)?.darkvision;
  assert.equal(sight(),18);
  card(s).species={id:"elfo"};
  assert.equal(sight(),27);
  card(s).species.ancestryId="drow";
  assert.equal(sight(),45);
  Object.assign(card(s),{classFeaturesConfigured:true,enabledClassFeatureIds:[]});
  assert.equal(sight(),36);
  card(s).enabledClassFeatureIds=[umbral];
  card(s).senses={darkvision:6};
  assert.equal(sight(),6);
});
test("R7d · l’invisibilità dipende dall’osservatore, dalla luce e dagli altri sensi",async()=>{
  const {pcAttackTargetNotes}=await import("../src/pcAttackTurnActionCore.js");
  const s=scene(),observer=s.targetItem;
  const senses=observer.metadata[key].initiativeCard={senses:{darkvision:18}};
  const notes=(light,reverse=false)=>pcAttackTargetNotes({attack:bow,distance:()=>6,
    sourceItem:reverse?s.sourceItem:observer,targetItem:reverse?observer:s.sourceItem,
    map:{light,sees:"yes",reverse:{light,sees:"yes"}}}).join(" ");
  assert.match(notes("dark"),/Vista dell’Ombra.*svantaggio/);
  assert.match(notes("dark",true),/Vista dell’Ombra.*vantaggio/);
  assert.doesNotMatch(notes("bright"),/Vista dell’Ombra/);
  senses.senses.blindsight=9;
  assert.doesNotMatch(notes("dark"),/Vista dell’Ombra/);
});

test("R7e · Schivata dell’Ombra solo prima del tiro e senza vantaggio, con reazione e annullamento",async()=>{
  const {reactionCandidates}=await import("../src/reactionCandidatesCore.js");
  const {useReactionFeature}=await import("../src/reactionFeatureRuntime.js");
  const harness=await import("../test-support/sharedHpHarness.js");
  const {reset,sdk,history}=harness;
  const {currentSceneEpoch}=await import("../src/sceneEpoch.js");
  const s=scene(15),state={order:["t","r"],round:2,current:0};
  const find=(override={})=>reactionCandidates({trigger:"targeted",attackerId:"t",targetIds:["r"],attackRoll:true,...override},
    {items:harness.items,state}).candidates.find(c=>c.reactionId==="shadowy-dodge");
  const sceneItems=[s.targetItem,s.sourceItem];
  await reset(sceneItems);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  const choice=find();
  assert.ok(choice);
  assert.ok(!find({trigger:"hit"}));
  assert.ok(!find({trigger:"miss"}));
  assert.ok(!find({advantage:true}));
  assert.ok(!find({attackRoll:false}));
  const request={sourceId:"r",featureId:choice.featureId};
  const result=await useReactionFeature(request);
  assert.ok(result.ok,result.message);
  assert.ok(!find());
  assert.equal((await useReactionFeature(request)).ok,false);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(find());
  card(s).characterBuild[0].level=14;
  await reset(sceneItems);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  assert.ok(!find());
});
