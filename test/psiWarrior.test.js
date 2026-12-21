import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { classFeatureResourceStatus } from "../src/classFeatureCatalog.js";
const runtime=await import("../src/classFeatureRuntime.js");
const {planReactionFeatureSpend}=await import("../src/reactionFeatureRuntime.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
const {buildPcAttackMutation,pcAttackActivationOptions}=await import("../src/pcAttackCore.js");
test.after(cleanup);
// Acknowledge the move as the static-zone controller does when Undo restores a position.
sdk.broadcast.onMessage("com.thebigpicture.initiative/history-control",async ({data})=>{
  if (data.type==="suppress-history-undo" && data.requestId)
    await sdk.broadcast.sendMessage("com.thebigpicture.initiative/history-control-ack",
      {type:"suppress-history-undo-ack",requestId:data.requestId});
});
const psi="guerriero-guerriero-psionico", power=psi+"-potere-psionico", dice=power+"-usi",
  field=power+"-campo-protettivo", mind=psi+"-scudo-mentale";
const card=(level,int=3)=>({characterBuild:[{classId:"guerriero",subclassId:psi,level}],
  abilityModifiers:{int},classFeaturesConfigured:true,enabledClassFeatureIds:[power,field,mind]});
const turn={order:["f","t","u"],current:0,round:2},stateKey="com.thebigpicture.initiative/state",off={...turn,current:1};
async function scene(level,extras={}) {
  await reset([token("f",{initiativeCard:card(level),hp:18,hpMax:40,inInitiative:true,attitude:"pc",...extras}),
    token("t",{hp:42,hpMax:42,attitude:"enemy",inInitiative:true}),token("u",{attitude:"enemy",inInitiative:true})]);
  await sdk.scene.setMetadata({[stateKey]:turn});
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const current=(poolId=dice)=>classFeatureResourceStatus({resourceCosts:[{poolId,amount:1}]},
  meta("f").initiativeCard,meta("f").classFeatureState).entries[0].current;
const fieldPlan=(die,amount)=>planReactionFeatureSpend({reactorItem:items[0],initiativeState:turn,operationId:"field",
  reaction:{featureId:field,reactionId:"protective-field",die,amount,targetId:"u"}});
const use=id=>runtime.usePsiPower("f",id);
test("G9e · Campo, soglie da Guerriero e riduzione minima, bersaglio anche ostile a 9 m",async()=>{
  for (const [level,size] of [[3,6],[5,8],[11,10],[17,12]]) {
    const c=card(level);
    c.characterBuild.push({classId:"mago",level:3});
    await scene(level,{initiativeCard:c});
    assert.ok(fieldPlan(size,size+3).ok);
    assert.ok(!fieldPlan(size+1,size+4).ok);
    assert.ok(!fieldPlan(size,size+2).ok);
  }
  await scene(3,{initiativeCard:card(3,-3)});
  assert.ok(fieldPlan(1,1).ok);
  const {reactionPromptCandidates}=await import("../src/reactionPromptView.js");
  const offered=d=>reactionPromptCandidates({event:{trigger:"damage",attackerId:"t",targetIds:["u"]},items,state:off,
    distance:()=>d}).some(c=>c.featureId===field);
  assert.ok(offered(9));
  assert.ok(!offered(9.1));
});
test("G9e · recupero, azione bonus, Annulla e riposi distinti",async()=>{
  await scene(3);
  assert.equal(current(),4);
  await assert.rejects(use(power));
  requireAppliedEffectsMutation(await runEffectsMutation(fieldPlan(3,6).operations,{kind:"class-feature",targetIds:["f"]}));
  assert.equal(current(),3);
  await sdk.scene.setMetadata({[stateKey]:off});
  await assert.rejects(use(power));
  await sdk.scene.setMetadata({[stateKey]:turn});
  await use(power);
  assert.equal(current(),4);
  assert.equal(meta("f").pcAttackState.monkTurn.bonus,"recover");
  assert.equal(current(power+"-recupero"),0);
  await undo();
  assert.equal(current(),3);
  assert.ok(!meta("f").pcAttackState?.monkTurn?.bonus);
  await use(power);
  await runtime.shortRestClassFeatureResources("f");
  assert.equal(current(power+"-recupero"),1);
});
test("G9e · Scudo Mentale termina tutti e soli i due effetti all'inizio del proprio turno",async()=>{
  const conditions={instances:["Affascinato","Spaventato","Prono"].map((condition,i)=>({condition,id:"p"+i,active:true}))};
  await scene(10,{conditions});
  await sdk.scene.setMetadata({[stateKey]:off});
  await assert.rejects(use(mind));
  await sdk.scene.setMetadata({[stateKey]:turn});
  await use(mind);
  assert.deepEqual(meta("f").conditions.instances.filter(c=>c.active!==false).map(c=>c.condition),["Prono"]);
  assert.equal(current(),7);
  await assert.rejects(use(mind));
  await undo();
  assert.equal(current(),8);
  assert.equal(meta("f").conditions.instances.length,3);
  await use(mind);
  await runtime.shortRestClassFeatureResources("f");
  assert.equal(current(),7);
  await runtime.resetClassFeatureResources("f");
  assert.equal(current(),8);
});

const sword={id:"sword",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",
  components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
const strike=power+"-colpo-psionico",adept=psi+"-adepto-telecinetico";
const args=(extra={},other={})=>({action:sword,sourceItem:items[0],targetItem:items[1],turnState:turn,
  outcome:"critical",componentAmounts:{c1:3},attackInstanceId:"hit",...other,
  activations:[{id:strike,type:"force",amount:6,...extra}]});
async function fighter(level){
  const c=card(level);
  c.enabledClassFeatureIds.push(strike,adept);
  c.quickActions=[sword];
  await scene(level,{initiativeCard:c});
}
test("G9f · Colpo Psionico dopo danno di arma, anche su critico, Spinta solo dal 7° e dopo danno da forza",async()=>{
  await fighter(6);
  const option=()=>pcAttackActivationOptions(args()).find(a=>a.id===strike);
  assert.ok(option().noCriticalDouble);
  assert.ok(!option().choices);
  const hit=()=>buildPcAttackMutation(args({choice:"prone",saveOutcome:"failed"}));
  assert.throws(hit);
  await fighter(7);
  assert.equal(option().choices.find(c=>c.id==="prone").save.dc,14);
  assert.throws(()=>buildPcAttackMutation(args({},{componentAmounts:{c1:0}})),/arma/);
  assert.throws(()=>buildPcAttackMutation(args({choice:"push",amount:0,saveOutcome:"failed"})),/forza/);
  assert.throws(()=>buildPcAttackMutation(args({choice:"prone",saveOutcome:"failed"},{turnState:off})));
  const passed=buildPcAttackMutation(args({choice:"push",saveOutcome:"passed"}));
  assert.equal(passed.causality.activations[0].amount,6);
  assert.equal(passed.causality.activations[0].effect.applied,false);
  const p=hit();
  requireAppliedEffectsMutation(await runEffectsMutation(p.operations,p.options));
  assert.equal(meta("t").hp,33);
  assert.ok(meta("t").conditions.instances.some(c=>c.condition==="Prono"));
  assert.equal(current(),5);
  assert.throws(hit);
  await undo();
  assert.equal(meta("t").hp,42);
  assert.equal(current(),6);
});
test("G9f · la console misura i 9 m prima di spendere il dado",async()=>{
  await fighter(7);
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  const pc=createPcAttackRuntime({postDamage:async()=>{},emitFeature:async()=>{}});
  const attack=()=>pc.executePcAttack({sourceId:"f",actionId:sword.id,targetId:"t",outcome:"hit",componentAmounts:{c1:5},
    attackInstanceId:"hit",activations:[{id:strike,type:"force",amount:6,choice:"solo"}]});
  items[0].position={x:0,y:0};
  items[1].position={x:1500,y:0};
  await assert.rejects(attack(),/9 m/);
  assert.equal(current(),6);
  items[1].position.x=900;
  await attack();
  assert.equal(current(),5);
  assert.equal(meta("t").hp,31);
});

test("G9f · Spinta in una direzione scelta, attacco e spostamento in un comando",async()=>{
  await fighter(7);
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  let moved;
  const pc=createPcAttackRuntime({postDamage:async()=>{},emitFeature:async()=>{},runMutation:async (ops,options)=>{
    moved=options.sideEffects;
    return runEffectsMutation(ops,options);
  }});
  const attack=y=>pc.executePcAttack({sourceId:"f",actionId:sword.id,targetId:"t",outcome:"hit",componentAmounts:{c1:5},
    attackInstanceId:"thrust",activations:[{id:strike,type:"force",amount:6,choice:"push",position:{x:150,y},saveOutcome:"failed"}]});
  items[0].position={x:0,y:0};
  items[1].position={x:150,y:0};
  await assert.rejects(attack(450),/3 m/);
  assert.equal(current(),6);
  await attack(300);
  assert.equal(moved[0].targetId,"t");
  assert.deepEqual(moved[0].position,{x:150,y:300});
  assert.equal(current(),5);
  assert.equal(meta("t").hp,31);
  assert.deepEqual(items[1].position,{x:150,y:300});
  const result=await undo();
  assert.equal(result.status,"applied",result.result?.commitResult?.reason);
  assert.equal(current(),6);
  assert.equal(meta("t").hp,42);
  assert.deepEqual(items[1].position,{x:150,y:0});
});

test("G9g · Movimento e Balzo senza pedina, usi separati e Annulla",async()=>{
  const moving=power+"-movimento-telecinetico",leap=adept+"-balzo";
  const c=card(7);
  c.enabledClassFeatureIds.push(adept,moving);
  await scene(7,{initiativeCard:c});
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  const track=(featureId,manualSpeed)=>runtime.placeClassFeatureVisual({sourceId:"f",featureId,manualSpeed,trackOnly:true});
  await track(moving);
  assert.equal(current(moving+"-usi"),0);
  assert.equal(current(leap+"-usi"),1);
  await track(moving);
  assert.equal(current(),5);
  await assert.rejects(track(leap),/velocità/);
  await track(leap,10.5);
  assert.equal(current(leap+"-usi"),0);
  assert.equal(current(),5);
  assert.equal(meta("f").conditions.instances[0].mechanics.movement.modes.fly.grantMeters,21);
  assert.deepEqual(items[0].position,{x:0,y:0});
  await undo();
  assert.equal(current(leap+"-usi"),1);
  assert.ok(!meta("f").pcAttackState?.monkTurn?.bonus);
  await track(leap,10.5);
  await runtime.shortRestClassFeatureResources("f");
  assert.equal(current(),5);
  assert.equal(current(moving+"-usi"),1);
  assert.equal(current(leap+"-usi"),1);
});

test("G9g · oggetto libero fino a Grande, mai un elemento bloccato o un allegato",async()=>{
  const moving=power+"-movimento-telecinetico";
  const c=card(3);
  c.enabledClassFeatureIds.push(moving);
  await scene(3,{initiativeCard:c});
  const {psiMove}=await import("../src/psiWarriorCore.js");
  const target={...items[1],layer:"PROP"};
  const move=(overrides={},width=300)=>psiMove({source:items[0],id:moving,turn,eventId:"move",point:{x:150,y:0},
    target:{...target,...overrides},dpi:150,scale:{parsed:{multiplier:1.5,unit:"m"}},bounds:{width,height:150}});
  assert.throws(()=>move({locked:true}));
  assert.throws(()=>move({attachedTo:"t"}));
  assert.throws(()=>move({layer:"MAP"}));
  assert.throws(()=>move({},450));
  assert.equal(move().operations[0].pool.id,moving+"-usi");
});

const bulwark=psi+"-baluardo-della-forza";
async function protect(int=2) {
  const c=card(15,int);
  c.enabledClassFeatureIds.push(bulwark);
  c.savingThrows={dex:3,str:9};
  c.armorClass=16;
  await scene(15,{initiativeCard:c});
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  sdk.scene.items.getItemBounds=async()=>null;
}
const shield=(...targetIds)=>runtime.activateClassFeature({sourceId:"f",featureId:bulwark,targetIds});
test("G9h · Baluardo, massimo su Int, gittata, copertura una sola volta, due costi e riposo",async()=>{
  await protect(-1);
  await assert.rejects(shield("f","u"));
  await protect();
  await assert.rejects(shield("f","t","u"));
  items[2].position.x=1200;
  await assert.rejects(shield("f","u"));
  items[2].position.x=900;
  await shield("f","u");
  assert.equal(current(bulwark+"-usi"),0);
  assert.equal(current(),10);
  assert.equal(meta("f").pcAttackState.monkTurn.bonus,"bulwark");
  await assert.rejects(shield("t"),/bonus/i);
  await sdk.scene.setMetadata({[stateKey]:{...turn,round:3}});
  await shield("f","t");
  assert.equal(current(),9);
  const {pcAttackTargetFacts,naturalOutcome}=await import("../src/pcAttackTargetFactsCore.js");
  const {pcAttackTargetSaveBonus}=await import("../src/pcAttackCore.js");
  const {pcAttackTargetNotes,ignoresAttackCover}=await import("../src/pcAttackTurnActionCore.js");
  const targetItem=items[0],args={targetItem,rollsToHit:true,attackBonus:5};
  assert.equal(pcAttackTargetFacts(args).main,"CA 18");
  assert.equal(naturalOutcome(12,args),"miss");
  assert.equal(naturalOutcome(12,{...args,ignoreCover:true}),"hit");
  assert.equal(pcAttackTargetFacts({...args,ignoreCover:true}).main,"CA 16");
  assert.equal(pcAttackTargetSaveBonus(targetItem,"dex"),5);
  assert.equal(pcAttackTargetSaveBonus(targetItem,"str"),9);
  assert.ok(!pcAttackTargetNotes({targetItem,attack:sword,map:{cover:"half"}}).some(n=>n.includes("+2")));
  assert.match(pcAttackTargetNotes({targetItem,attack:sword,map:{cover:"three-quarters"}}).join(" "),/Sostituisce/);
  const archer=token("archer",{initiativeCard:{feats:[{id:"tiratore-scelto"}]}});
  assert.ok(ignoresAttackCover({...sword,range:"ranged"},archer));
  assert.ok(!ignoresAttackCover(sword,archer));
  assert.ok(!ignoresAttackCover({range:"ranged",spell:{}},archer));
  await undo();
  assert.equal(current(),10);
  assert.equal(meta("f").conditions.instances.filter(c=>c.effectId===bulwark).length,1);
  await runtime.shortRestClassFeatureResources("f");
  assert.equal(current(bulwark+"-usi"),0);
  await runtime.resetClassFeatureResources("f");
  assert.equal(current(bulwark+"-usi"),1);
});
test("G9h · l'incapacità del Guerriero termina Baluardo su tutte le creature, Annulla lo ripristina",async()=>{
  await protect();
  await shield("f","u");
  const isProtected=id=>meta(id).conditions?.instances?.some(c=>c.effectId===bulwark && c.active!==false);
  assert.ok(isProtected("u"));
  requireAppliedEffectsMutation(await runEffectsMutation([
    {type:"condition:add",targetIds:["f"],conditionName:"Stordito",options:{expiry:{mode:"manual"}}},
    {type:"condition:automate",subjectIds:["f"]}],{commandId:"stun-psi",kind:"condition",targetIds:["f"]}));
  assert.ok(!isProtected("f") && !isProtected("u"));
  await undo();
  assert.ok(isProtected("f") && isProtected("u"));
});

test("G9i · Telecinesi gratuita poi un dado, concentrazione del Guerriero e attacco bonus",async()=>{
  const mastery=psi+"-maestro-della-telecinesi",pool=mastery+"-usi";
  const {speciesSpellCast,planSpeciesSpellCost,speciesSpellActionId}=await import("../src/speciesInnateSpellCore.js");
  const {getSpellDefinition}=await import("../src/spells-srd.js");
  const {buildSpellApplicationIntent,buildSpellApplicationPlan}=await import("../src/spellApplicationPlanCore.js");
  const {monkAttackChoices,monkAttackPlan}=await import("../src/monkTurn.js");
  const c=card(17);
  c.enabledClassFeatureIds.push(mastery);
  c.quickActions=[sword];
  const cast=(resources={},spellId="telekinesis")=>speciesSpellCast({spellId,card:c,actionId:speciesSpellActionId(mastery),resources});
  assert.equal(cast(),null);
  c.characterBuild[0].level=18;
  await scene(18,{initiativeCard:c});
  assert.equal(cast({},"fireball"),null);
  assert.equal(cast().ability,"int");
  assert.equal(cast().slotLevel,5);
  const cost=resources=>planSpeciesSpellCost({cast:cast(resources),sourceId:"f",card:c,resources});
  assert.equal(cost({[pool]:{current:0}}).operation.pool.id,dice);
  assert.ok(cost({[pool]:{current:0},[dice]:{current:0}}).exhausted);
  const first=cost({});
  assert.equal(first.operation.pool.id,pool);
  assert.ok(!first.slotOperation);
  const intent=buildSpellApplicationIntent({spell:getSpellDefinition("telekinesis"),turns:100,
    casterId:"f",targetIds:["t"],castContext:first.castContext,saveOutcome:"passed"});
  const plan=buildSpellApplicationPlan({intent,instanceId:"psi-cast",casterName:"f",appliedAt:{round:2,actorId:"f",turnKey:"2:0:f"}});
  const canAttack=(state=turn)=>monkAttackChoices(items[0],state,sword,items[1]).some(m=>m.id==="telekinesis");
  assert.ok(!canAttack());
  requireAppliedEffectsMutation(await runEffectsMutation([...plan.operations,first.operation],{kind:"spell",targetIds:["f","t"]}));
  assert.equal(current(pool),0);
  assert.equal(current(),12);
  assert.ok(canAttack());
  assert.ok(!canAttack(off));
  assert.ok(monkAttackPlan(items[0],turn,{...sword,monkWeapon:"unarmed"},"telekinesis").reason);
  const hit=buildPcAttackMutation({...args(),activations:[],monkMode:"telekinesis"});
  requireAppliedEffectsMutation(await runEffectsMutation(hit.operations,hit.options));
  assert.ok(!canAttack());
  assert.ok(canAttack({...turn,round:3}));
  await undo();
  assert.ok(canAttack());
  await undo();
  assert.ok(!canAttack());
  assert.equal(current(pool),1);
  meta("f")["com.thebigpicture.initiative/concentration"]={other:{spellId:"telekinesis",castContext:{slotLevel:5}}};
  assert.ok(!canAttack());
});
