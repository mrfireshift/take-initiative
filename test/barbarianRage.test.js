import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
import { effectDamageDefensesForItem } from "../src/damageDefensesCore.js";
const runtime=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const rage="barbaro-ira", frenzy="barbaro-cammino-del-berserker-frenesia", pool=rage+"-usi";
const turn={order:["b","t"],current:0,round:4},stateKey=ID+"/state",off={...turn,current:1};
const setTurn=state=>sdk.scene.setMetadata({[stateKey]:state});
async function scene(level=15,barbarianEquipment="bare") {
  const initiativeCard={characterBuild:[{classId:"barbaro",level,subclassId:"barbaro-cammino-del-berserker"}],
    barbarianEquipment,classFeaturesConfigured:true,enabledClassFeatureIds:[rage,rage+"-persistente",frenzy]};
  await reset([token("b",{initiativeCard,hp:18,hpMax:40,inInitiative:true,attitude:"pc"}),
    token("t",{hp:42,hpMax:42,attitude:"enemy",inInitiative:true})]);
  await setTurn(turn);
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const use=(featureId=rage)=>runtime.activateClassFeature({sourceId:"b",featureId});
const current=()=>meta("b").classFeatureState?.resources?.[pool]?.current;
const active=()=>meta("b").classFeatureState?.instances?.find(i=>i.featureId===rage);
const resistant=()=>effectDamageDefensesForItem(items[0],ID+"/meta")?.resistances?.includes("piercing")??false;

test("BA2a · dieci round anche dal 15°, un’azione bonus, una spesa, riposi e Annulla",async()=>{
  for (const [level,uses] of [[1,2],[3,3],[6,4],[12,5],[15,5],[17,6],[20,Infinity]]) {
    await scene(level);
    await use();
    assert.equal(active().expiresRound,13);
    assert.equal(current()??Infinity,uses-1);
    assert.equal(meta("b").pcAttackState?.monkTurn.bonus,"rage");
    assert.equal(resistant(),true);
    await undo();
    assert.equal(active(),undefined);
    assert.equal(resistant(),false);
    assert.equal(meta("b").pcAttackState?.monkTurn,undefined);
    assert.equal(current(),undefined);
  }
  await scene(3);
  await use();
  await runtime.shortRestClassFeatureResources("b");
  assert.equal(current(),2);
  await runtime.resetClassFeatureResources("b");
  assert.equal(current()??3,3);
});

test("BA2a · stop volontario con azione bonus, distinta dalla rimozione del GM",async()=>{
  await scene(15,"heavy");
  await setTurn(off);
  await assert.rejects(use(),/turno/);
  assert.equal(current(),undefined);
  await setTurn(turn);
  await use();
  assert.equal(resistant(),false);
  const id=active().instanceId;
  const stop=()=>runtime.deactivateClassFeature("b",id,{voluntary:true});
  await assert.rejects(stop(),/bonus/);
  await setTurn({...turn,round:5});
  await stop();
  assert.equal(active(),undefined);
  assert.equal(current(),4);
  await assert.rejects(use(),/bonus/);
  await undo();
  assert.equal(active().instanceId,id);
  await runtime.deactivateClassFeature("b",id);
  await use();
  assert.equal(current(),3);
});

test("BA2a · Frenesia fa partire il genitore e paga una sola Ira",async()=>{
  await scene(3);
  await use(frenzy);
  assert.equal(current(),2);
  assert.equal(meta("b").pcAttackState?.monkTurn.bonus,"rage");
  const child=meta("b").classFeatureState.instances.find(i=>i.featureId===frenzy);
  assert.equal(child.parentInstanceId,active().instanceId);
  await runtime.deactivateClassFeature("b",active().instanceId,{automatic:true});
  assert.equal(meta("b").classFeatureState.instances.length,0);
});

const {planEffectSaveReminderNotices}=await import("../src/effectSaveReminderCore.js");
const {resolveReminder}=await import("../src/reminderResolution.js");
const {buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
const choice=(round=4)=>planEffectSaveReminderNotices({items,previousInitiativeState:{...turn,round},
  initiativeState:{...off,round}}).find(n=>n.resolution?.choiceLabels?.failed==="Fine Ira");
const apply=async(ops,options={})=>requireAppliedEffectsMutation(await runEffectsMutation(ops,{kind:"class-feature",targetIds:["b"],...options}));
test("BA2b · il tavolo conferma l’attività mancante o chiude tutta l’Ira con un solo Annulla",async()=>{
  await scene(15);
  await use();
  assert.equal(choice(),undefined);
  await scene(14);
  await use(frenzy);
  await setTurn(off);
  const notice=choice();
  assert.ok(notice);
  assert.equal(notice.resolution.mode,"choice");
  await resolveReminder({notice,outcome:"passed"});
  assert.ok(active());
  assert.equal(choice(),undefined);
  await setTurn({...off,round:5});
  const next=choice(5);
  assert.ok(next);
  await resolveReminder({notice:next,outcome:"failed"});
  assert.equal(active(),undefined);
  assert.equal(meta("b").classFeatureState.instances.length,0);
  assert.ok(meta("b").conditions.instances.some(c=>c.condition==="Indebolimento"));
  await undo();
  assert.equal(meta("b").classFeatureState.instances.length,2);
  assert.ok(!meta("b").conditions.instances.some(c=>c.condition==="Indebolimento"));
});
test("BA2b · danni dentro e fuori turno, anche assorbiti dai PF temporanei, ripristino con Annulla",async()=>{
  await scene(6);
  await use();
  await apply([{type:"hp:set",updates:[{itemId:"b",hp:16,hpMax:40,hpIntent:{mode:"damage",amount:2}}]}]);
  assert.equal(choice(),undefined);
  assert.ok(choice(5));
  await undo();
  assert.ok(choice());
  await setTurn(off);
  await apply([{type:"hp:set",updates:[{itemId:"b",hp:18,hpMax:40,tempHp:8}]}]);
  assert.ok(choice(5));
  await apply([],{metadataPatches:[{id:"b",fields:{hp:{value:18},tempHp:{value:5}},hpIntent:{mode:"damage",amount:3}}]});
  assert.equal(choice(5),undefined);
  assert.ok(choice(6));
  await undo();
  assert.ok(choice(5));
});
test("BA2b · anche un attacco mancato prima dell’Ira conta, solo contro un nemico",async()=>{
  const action={id:"axe",kind:"attack",targetMode:"selection",label:"Ascia",range:"melee",
    components:[{id:"c1",type:"slashing",formula:"1d12+4"}]};
  for(const attitude of ["ally","enemy"]) {
    await scene(3);
    meta("b").initiativeCard.quickActions=[action];
    meta("t").attitude=attitude;
    const plan=buildPcAttackMutation({action,sourceItem:items[0],targetItem:items[1],turnState:turn,
      outcome:"miss",attackInstanceId:"axe1"});
    await apply(plan.operations,plan.options);
    await use();
    assert.equal(!!choice(),attitude==="ally");
    assert.ok(choice(5));
  }
});

test("BA2b · perdita dei sensi, anche per effetto senza danni, e morte chiudono l’Ira",async()=>{
  for (const conditionName of ["Privo di sensi","Morto"]) {
    await scene(3);
    await use(frenzy);
    await apply([{type:"condition:add",targetIds:["b"],conditionName,options:{expiry:{mode:"manual"}}}]);
    assert.equal(active(),undefined);
    assert.equal(resistant(),false);
    assert.ok(meta("b").conditions.instances.some(c=>c.condition==="Indebolimento"));
    await assert.rejects(use());
    await undo();
    assert.ok(active());
  }
});
test("BA2b · a zero PF Ira Implacabile abilitata attende il TS prima della rimozione",async()=>{
  for(const enabled of [false,true]){
    await scene(11);
    if(enabled) meta("b").initiativeCard.enabledClassFeatureIds.push(rage+"-implacabile");
    await use();
    await apply([{type:"hp:set",updates:[{itemId:"b",hp:0,hpMax:40,hpIntent:{mode:"damage",amount:18}}]}]);
    assert.equal(!!active(),enabled);
    await undo();
    assert.ok(active());
    assert.equal(meta("b").hp,18);
  }
});

const {pcAttackPreview,pcAttackRiderOptions}=await import("../src/pcAttackCore.js");
const {sanitizeQuickAction}=await import("../src/quickActionsCore.js");
test("BA2c · mischia su Forza, bonus fisso per livello di classe anche su critico, correzioni e armatura",async()=>{
  for (const [level,bonus] of [[1,2],[8,2],[9,3],[15,3],[16,4]]) {
    await scene(level);
    meta("b").initiativeCard.characterBuild.push({classId:"ladro",level:4});
    await use();
    const action={id:"axe",kind:"attack",targetMode:"selection",label:"Ascia",range:"melee",weaponAbility:"str",
      components:[{id:"c1",type:"slashing",formula:"1d12+4"}]};
    const sourceItem=items[0],targetItem=items[1],turnState=turn;
    const option=overrides=>pcAttackRiderOptions({action:{...action,...overrides},sourceItem:items[0],targetItem:items[1],turnState}).find(r=>r.id===rage);
    assert.equal(sanitizeQuickAction(action).weaponAbility,"str");
    assert.equal(option().auto,true);
    assert.equal(option().fixedAmount,bonus);
    assert.ok(!option({weaponAbility:undefined}).auto);
    assert.ok(!option({weaponAbility:"other"}).available);
    assert.ok(!option({weaponAbility:"dex"}).available);
    assert.ok(!option({range:"ranged"}).available);
    const args=amount=>({action,sourceItem,targetItem,turnState,outcome:"critical",amounts:{c1:10},componentAmounts:{c1:10},attackInstanceId:"hit",
      riders:[{id:rage,type:"slashing",amount}]});
    assert.equal(pcAttackPreview(args(bonus)).total,10+bonus);
    assert.equal(pcAttackPreview(args(2*bonus)).ready,false);
    assert.throws(()=>buildPcAttackMutation(args(2*bonus)),/Ira/);
    const attack=buildPcAttackMutation(args(bonus));
    await apply(attack.operations,attack.options);
    assert.equal(meta("t").hp,32-bonus);
    await undo();
    assert.equal(meta("t").hp,42);
    meta("b").initiativeCard.barbarianEquipment="heavy";
    assert.ok(!option().available);
  }
});

const {pcAttackAreaPreview,buildPcAttackAreaMutation}=await import("../src/pcAttackCore.js");
const {buildPcReadiedSpellMutation}=await import("../src/pcAttackTurnActionCore.js");
const {castCounterspell}=await import("../src/counterspellRuntime.js");
const {reactionSpellAvailable}=await import("../src/reactionCandidatesCore.js");
test("BA2d · l’Ira impedisce nuovi lanci gratuiti, con slot, preparati o di reazione",async()=>{
  await scene(3);
  const c=meta("b").initiativeCard;
  c.characterBuild.push({classId:"mago",level:5});
  const action={id:"cantrip",label:"Trucchetto",kind:"attack",source:{kind:"cantrip"}};
  const leveled={id:"bolt",label:"Dardo",kind:"attack",source:{kind:"spell",spellIds:["guiding-bolt"]}};
  c.quickActions=[action,leveled,{id:"r",kind:"spell",spellId:"shield",targetMode:"self",cost:"free",label:"Scudo"}];
  await use();
  const args={action,spellId:"fire-bolt",turnState:turn,sourceItem:items[0],targetItem:items[1],outcome:"hit",attackInstanceId:"ray",
    componentAmounts:{c1:10},amounts:{c1:10}};
  const area={...args,spellId:"xanathar-parola-radiosa",members:[{item:items[1],outcome:"failed"}]};
  for(const a of [args,{...args,action:leveled,spellId:"guiding-bolt",spellCast:{castId:"x",slotLevel:1}}]){
    assert.match(pcAttackPreview(a).blocker,/Ira/);
    assert.throws(()=>buildPcAttackMutation(a),/Ira/);
  }
  assert.match(pcAttackAreaPreview(area).blocker,/Ira/);
  assert.throws(()=>buildPcAttackAreaMutation(area),/Ira/);
  assert.throws(()=>buildPcReadiedSpellMutation({...args,instanceId:"ready"}),/Ira/);
  assert.equal(reactionSpellAvailable(items[0],"shield"),false);
  assert.match((await castCounterspell({casterId:"b"})).message,/Ira/);
  assert.deepEqual(Object.keys(meta("b").classFeatureState.resources),[pool]);
  await runtime.deactivateClassFeature("b",active().instanceId);
  assert.ok(reactionSpellAvailable(items[0],"shield"));
  assert.ok(pcAttackPreview({...args,sourceItem:items[0]}).ready);
});

const reckless="barbaro-attacco-irruento", brutal="barbaro-critico-brutale";
const sword={id:"blade",kind:"attack",targetMode:"selection",label:"Spadone",range:"melee",weaponAbility:"str",
  components:[{id:"c1",type:"slashing",formula:"2d6+4"},{id:"c2",type:"fire",formula:"1d6"}]};
const {pcAttackTargetNotes}=await import("../src/pcAttackTurnActionCore.js");
const {brutalDice}=await import("../src/barbarianCore.js");
const {pcAttackCriticalDice}=await import("../src/pcAttackRiderCatalog.js");
async function armed() {
  await scene(13);
  meta("b").initiativeCard.enabledClassFeatureIds.push(reckless,brutal);
  meta("b").initiativeCard.quickActions=[sword];
}
test("BA3b · Irruento al primo attacco anche mancato, cambio turno e Annulla",async()=>{
  await armed();
  await setTurn(off);
  await assert.rejects(use(reckless),/tuo turno/);
  await setTurn(turn);
  const plan=buildPcAttackMutation({action:sword,sourceItem:items[0],targetItem:items[1],turnState:turn,
    attackInstanceId:"blade",outcome:"miss"});
  await apply(plan.operations,plan.options);
  await assert.rejects(use(reckless),/primo attacco/);
  await undo();
  await use(reckless);
  const notes=(changes={},turnState=turn,reverse=false)=>pcAttackTargetNotes({attack:{...sword,...changes},
    sourceItem:items[reverse?1:0],targetItem:items[reverse?0:1],turnState}).join(" ");
  assert.match(notes(),/Irruento.*vantaggio/);
  assert.match(notes({weaponAbility:undefined}),/se usi Forza/);
  for (const change of [{weaponAbility:"dex"},{range:"ranged"},{spell:{delivery:"attack"}}])
    assert.doesNotMatch(notes(change),/Irruento/);
  assert.doesNotMatch(notes({},off),/Irruento/);
  assert.match(notes({range:"ranged"},off,true),/Irruento.*vantaggio/);
  assert.doesNotMatch(notes({save:"dex"},off,true),/Irruento/);
  await undo();
  assert.doesNotMatch(notes({},off,true),/Irruento/);
  await apply(plan.operations,plan.options);
  await setTurn({...turn,round:5});
  await use(reckless);
});
test("BA3b · Critico Brutale somma solo dadi dell’arma, indipendente dall’Ira",()=>{
  for(const [level,n] of [[8,0],[9,1],[12,1],[13,2],[16,2],[17,3]]) {
    const card={characterBuild:[{classId:"barbaro",level},{classId:"guerriero",level:3}]};
    const extra=(changes={},i=0)=>brutalDice(card,{...sword,...changes},sword.components[i]);
    assert.equal(extra(),n);
    assert.equal(pcAttackCriticalDice("2d6+4+1d8",extra()),(4+n)+"d6+4+2d8");
    assert.equal(extra({},1),0);
    for(const changes of [{range:"ranged"},{cantrip:{}},{spell:{}},{monkWeapon:"unarmed"}]) assert.equal(extra(changes),0);
    card.classFeaturesConfigured=true;
    card.enabledClassFeatureIds=[];
    assert.equal(extra(),0);
  }
});

const {relentlessRageNotice,shouldAnnounceRelentlessRage}=await import("../src/classFeatureReminderCore.js");
const {isDyingPC}=await import("../src/deathSaveCore.js");
const rageDC=()=>relentlessRageNotice({item:items[0],activationId:"hit"}).saveLabel;
const zero=()=>meta("b").conditions.instances.some(c=>c.type==="hp-zero");
async function atZero({patch=false,damage=18}={}) {
  await scene(11);
  meta("b").initiativeCard.enabledClassFeatureIds.push(rage+"-implacabile");
  await use();
  const beforeItem=structuredClone(items[0]);
  const hpIntent={mode:"damage",amount:damage};
  if (patch) await apply([{type:"condition:add",targetIds:["b"],conditionName:"Privo di sensi",options:{type:"hp-zero"}}],
    {metadataPatches:[{id:"b",fields:{hp:{value:0}},hpIntent}]});
  else await apply([{type:"hp:set",updates:[{itemId:"b",hp:0,hpMax:40,hpIntent}]}]);
  return shouldAnnounceRelentlessRage({beforeItem,afterItem:items[0]});
}
const resolveRage=(choice,dc=10)=>runtime.resolveRelentlessRage("b",choice,dc);

test("BA4a · Ira Implacabile, successo, nuova CD, altro danno e Annulla",async()=>{
  for (const patch of [false,true]) {
    assert.ok(await atZero({patch}));
    assert.equal(zero(),false);
    assert.ok(!isDyingPC(meta("b"),meta("b").conditions.instances));
    await resolveRage("passed");
    assert.equal(meta("b").hp,1);
    assert.ok(active());
    assert.match(rageDC(),/CD 15/);
    await assert.rejects(resolveRage("passed",15));
    await undo();
    assert.equal(meta("b").hp,0);
    assert.match(rageDC(),/CD 10/);
    await resolveRage("passed");
    await apply([{type:"hp:set",updates:[{itemId:"b",hp:0,hpMax:40,hpIntent:{mode:"damage",amount:1}}]}]);
    await assert.rejects(resolveRage("passed",10));
    await resolveRage("passed",15);
    assert.match(rageDC(),/CD 20/);
  }
});
test("BA4a · fallimento o rinuncia, conseguenze a 0 e morte sul colpo",async()=>{
  for(const choice of ["failed","decline","end"]) {
    await atZero();
    if(choice==="end") await runtime.deactivateClassFeature("b",active().instanceId);
    else await resolveRage(choice);
    assert.equal(meta("b").hp,0);
    assert.ok(zero());
    assert.ok(!active());
    assert.ok(isDyingPC(meta("b"),meta("b").conditions.instances));
    assert.match(rageDC(),choice==="failed"?/CD 15/:/CD 10/);
    await undo();
    assert.ok(active());
    assert.equal(zero(),false);
    assert.match(rageDC(),/CD 10/);
  }
  assert.equal(await atZero({damage:58}),false);
  assert.ok(meta("b").conditions.instances.some(c=>c.condition==="Morto"));
  await assert.rejects(resolveRage("passed"));
});
test("BA4a · entrambi i riposi azzerano la CD, anche in gruppo e con Annulla",async()=>{
  for(const group of [false,true]) for(const long of [false,true]) {
    await atZero();
    await resolveRage("passed");
    if (group) await runtime.takeGroupRest({sourceIds:["b"],longRest:long});
    else await (long?runtime.resetClassFeatureResources:runtime.shortRestClassFeatureResources)("b");
    assert.match(rageDC(),/CD 10/);
    await undo();
    assert.match(rageDC(),/CD 15/);
  }
});

test("BA4a · una presa termina solo se il Barbaro perde i sensi",async()=>{
  for(const choice of ["passed","failed"]) {
    await scene(11);
    meta("b").initiativeCard.enabledClassFeatureIds.push(rage+"-implacabile");
    await use();
    meta("t").conditions={instances:["Afferrato","Trattenuto"].map(condition=>({id:condition,active:true,
      condition,sourceId:"b",sourceName:"Barbaro",expiry:{mode:"manual"}}))};
    const held=()=>meta("t").conditions?.instances?.length || 0;
    await apply([{type:"hp:set",updates:[{itemId:"b",hp:0,hpMax:40,hpIntent:{mode:"damage",amount:18}}]}]);
    assert.equal(held(),2);
    await resolveRage(choice);
    assert.equal(held(),choice==="passed"?2:0);
    await undo();
    assert.equal(held(),2);
  }
});

test("BA4a · l’archivio segue la CD fra scene e conserva gli effetti locali",async()=>{
  const {actorStateFromMeta,actorStateRestoreMeta,sameActorState}=await import("../src/actorStateArchiveCore.js");
  await atZero();
  await resolveRage("passed");
  const saved=actorStateFromMeta(meta("b"));
  const local={hp:40,hpMax:40,attitude:"pc"};
  assert.equal(saved.rageSaveDC,15);
  assert.ok(!sameActorState(saved,{...saved,rageSaveDC:20}));
  const next=actorStateRestoreMeta(local,saved);
  assert.equal(next.rageSaveDC,15);
  assert.equal(next.conditions,undefined);
  assert.equal(actorStateRestoreMeta(next,actorStateFromMeta(local)).rageSaveDC,undefined);
});

const {pcAttackTargetConditionImmune}=await import("../src/pcAttackCore.js");
const {monkAttackChoices,canCountAttacks}=await import("../src/monkTurn.js");
const {hasEffectiveCondition}=await import("../src/conditionRulesCore.js");
const after={...turn,round:turn.round+1};
test("BA5a · Frenesia si sceglie entrando in Ira, un attacco bonus dal turno seguente",async()=>{
  await scene(3);
  meta("b").initiativeCard.quickActions=[sword];
  await use();
  await setTurn(after);
  await assert.rejects(use(frenzy),/entrando in Ira/);
  await scene(3);
  meta("b").initiativeCard.quickActions=[sword];
  await use(frenzy);
  assert.equal(canCountAttacks(meta("b").initiativeCard),true);
  const offered=(turnState,changes={})=>monkAttackChoices(items[0],turnState,{...sword,...changes},items[1]).some(c=>c.id==="frenzy");
  assert.ok(!offered(turn));
  await setTurn(after);
  assert.ok(!offered(off));
  assert.ok(!offered(after,{range:"ranged"}));
  assert.ok(offered(after));
  const args=()=>({action:sword,sourceItem:items[0],targetItem:items[1],turnState:after,
    monkMode:"frenzy",attackInstanceId:"blade",outcome:"miss"});
  const plan=buildPcAttackMutation(args());
  await apply(plan.operations,plan.options);
  assert.equal(meta("b").pcAttackState.monkTurn.bonus,"frenzy");
  assert.ok(!offered(after));
  assert.throws(()=>buildPcAttackMutation(args()),/bonus/);
  await undo();
  assert.ok(offered(after));
  await runtime.deactivateClassFeature("b",active().instanceId);
  assert.ok(!offered(after));
  assert.ok(meta("b").conditions.instances.some(c=>c.condition==="Indebolimento"));
});

test("BA5a · Ira Incontenibile sospende gli effetti già presenti, impedisce i nuovi e rispetta Annulla",async()=>{
  for(const [level,enabled] of [[5,true],[6,false],[6,true]]) {
    await scene(level);
    if(enabled) meta("b").initiativeCard.enabledClassFeatureIds.push("barbaro-cammino-del-berserker-ira-incontenibile");
    const conditions=()=>meta("b").conditions.instances;
    const effective=name=>hasEffectiveCondition(conditions(),name);
    const add=conditionName=>({type:"condition:add",targetIds:["b"],conditionName,options:{sourceId:"t",expiry:{mode:"manual"}}});
    await apply([add("Affascinato"),add("Spaventato")]);
    assert.ok(effective("Affascinato"));
    await use();
    const immune=level>=6 && enabled;
    assert.equal(pcAttackTargetConditionImmune(items[0],"Affascinato"),immune);
    assert.equal(effective("Affascinato"),!immune);
    assert.equal(effective("Spaventato"),!immune);
    assert.ok(conditions().some(c=>c.condition==="Affascinato"));
    if (!immune) continue;
    const before=conditions().length;
    const second=add("Spaventato");
    second.options.sourceId="second";
    await apply([second,add("Affascinato"),add("Avvelenato")]);
    assert.equal(conditions().length,before+1);
    assert.ok(effective("Avvelenato"));
    await runtime.deactivateClassFeature("b",active().instanceId);
    assert.ok(effective("Affascinato") && effective("Spaventato"));
    await undo();
    assert.ok(!effective("Affascinato") && !effective("Spaventato"));
  }
});

const presence="barbaro-cammino-del-berserker-presenza-intimidatoria";
async function menaceScene(){
  await scene(10);
  meta("b").initiativeCard.enabledClassFeatureIds.push(presence);
  meta("b").initiativeCard.abilityModifiers={cha:2};
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  sdk.scene.items.getItemBounds=async()=>null;
  items[1].position.x=400;
}
const menace=(presenceSave,renewInstanceId)=>runtime.activateClassFeature({sourceId:"b",featureId:presence,
  ...(renewInstanceId?{renewInstanceId}:{targetIds:["t"]}),presenceSave});
const fear=()=>meta("t").conditions?.instances?.find(i=>i.effectId===presence);

test("BA5b · Presenza, CD, distanza iniziale, TS riuscito e immunità verso la fonte",async()=>{
  await menaceScene();
  const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
  const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
  const feature=getClassFeatureDefinition(presence);
  const form=pcAttackFeatureForm(feature,{},{...meta("b").initiativeCard});
  assert.match(form.note,/CD 14/);
  const req=pcAttackFeatureRequest(feature,form,{presenceSave:"passed"},{sourceId:"b",targetIds:["t"]});
  assert.equal(req.params.presenceSave,"passed");
  items[1].position.x=1600;
  await assert.rejects(menace("passed"));
  items[1].position.x=300;
  await runtime.activateClassFeature(req.params);
  assert.ok(!fear());
  assert.ok(meta("t").conditions.instances.some(i=>i.sourceId==="b" && i.effectDetail?.includes("24 ore")));
  await setTurn(after);
  await assert.rejects(menace("failed"),/immune/);
  await undo();
  await menace("failed");
  assert.equal(fear().condition,"Spaventato");
});

test("BA5b · estensione senza secondo TS, controllo a fine turno, oltre 18 m e Annulla",async()=>{
  await menaceScene();
  await menace("failed");
  const first=fear().parentEffectId;
  assert.equal(fear().condition,"Spaventato");
  await assert.rejects(menace("renew",first));
  await setTurn(after);
  items[1].position.x=950;
  await menace("renew",first);
  assert.notEqual(fear().parentEffectId,first);
  assert.equal(fear().appliedAt.round,5);
  assert.equal(meta("t").conditions.instances.filter(i=>i.condition==="Spaventato").length,1);
  const notice=planEffectSaveReminderNotices({items,previousInitiativeState:{...after,current:1},
    initiativeState:{...turn,round:6}}).find(n=>n.resolution?.choiceLabels?.failed==="Termina paura");
  assert.ok(notice);
  const boundary={type:"effects:tick-boundaries",targetIds:["b","t"],boundaries:[{actorId:"t",phase:"end",round:5}]};
  await apply([boundary]);
  assert.ok(fear());
  items[1].position.x=1800;
  await apply([boundary]);
  assert.ok(!fear());
  await undo();
  assert.ok(fear());
  await setTurn({...turn,round:6});
  await resolveReminder({notice,outcome:"failed"});
  assert.ok(!fear());
});

test("BA5b · Presenza usa l’azione, lascia la bonus e rispetta Azione Impetuosa",async()=>{
  for (const outcome of ["passed","failed"]) {
    await menaceScene();
    await menace(outcome);
    const choices=()=>monkAttackChoices(items[0],turn,sword,items[1]).map(c=>c.id);
    assert.ok(!choices().includes("attack"));
    await use();
    assert.equal(meta("b").pcAttackState.monkTurn.bonus,"rage");
    await undo();
    await undo();
    assert.ok(choices().includes("attack"));
  }
  await menaceScene();
  const pc=meta("b").initiativeCard;
  pc.characterBuild.push({classId:"guerriero",level:2});
  pc.enabledClassFeatureIds.push("guerriero-azione-impetuosa");
  pc.quickActions=[sword];
  const plan=buildPcAttackMutation({action:sword,sourceItem:items[0],targetItem:items[1],turnState:turn,
    attackInstanceId:"blade",outcome:"miss",monkMode:"attack"});
  await apply(plan.operations,plan.options);
  await assert.rejects(menace("failed"),/azione/i);
  await use("guerriero-azione-impetuosa");
  await menace("failed");
  assert.ok(!monkAttackChoices(items[0],turn,sword,items[1]).some(c=>c.id==="surge"));
});

const totemPath="barbaro-cammino-del-combattente-totemico";
const wolfTrip=totemPath+"-sintonia-totemica-lupo", eagleDash=totemPath+"-spirito-totemico-aquila";
const {pcTurnActionViaBlocker,planPcTurnActionVia}=await import("../src/pcAttackTurnActionViaCore.js");
const {reactionCandidates}=await import("../src/reactionCandidatesCore.js");
async function totemScene(equipment="bare"){
  await scene(14,equipment);
  const card=meta("b").initiativeCard;
  card.characterBuild[0].subclassId=totemPath;
  card.enabledClassFeatureIds=[rage,totemPath+"-spirito-totemico",eagleDash,totemPath+"-sintonia-totemica",wolfTrip];
  card.quickActions=[sword];
  await use();
}
const next={...turn,round:5};
const trip=()=>runtime.activateClassFeature({sourceId:"b",featureId:wolfTrip,targetIds:["t"]});
const dash=()=>({sourceItem:items[0],turnState:next,featureId:eagleDash,kind:"dash"});

test("BA6c · Scatto dell’Aquila e Prono del Lupo impegnano la stessa azione bonus anche dalla scheda",async()=>{
  await totemScene();
  assert.match(pcTurnActionViaBlocker({...dash(),turnState:turn}),/bonus/);
  await assert.rejects(trip(),/bonus/);
  await setTurn(next);
  assert.equal(planPcTurnActionVia(dash()).monkTurn.bonus,"eagle");
  await trip();
  assert.ok(meta("t").conditions.instances.some(c=>c.condition==="Prono"));
  assert.match(pcTurnActionViaBlocker(dash()),/bonus/);
  await undo();
  assert.equal(pcTurnActionViaBlocker(dash()),"");
  meta("t").initiativeCard={monster:{tokenSize:"huge"}};
  await assert.rejects(trip(),/Grande/);
});

test("BA6c · il Lupo in Attacchi richiede colpo in mischia, taglia idonea e azione bonus disponibile",async()=>{
  await totemScene();
  const hit=(turnState=next,changes={})=>buildPcAttackMutation({sourceItem:items[0],targetItem:items[1],turnState,
    action:sword,outcome:"hit",componentAmounts:{c1:7,c2:2},attackInstanceId:"wolf-hit",activations:[{id:wolfTrip}],...changes});
  assert.throws(()=>hit(turn),/bonus/);
  assert.throws(()=>hit(off),/turno/);
  assert.throws(()=>hit(next,{outcome:"miss"}),/colp/i);
  await setTurn(next);
  meta("t").initiativeCard={monster:{tokenSize:"gargantuan"}};
  assert.throws(()=>hit(),/Grande/);
  meta("t").initiativeCard.monster.tokenSize="large";
  const plan=hit(next,{monkMode:"attack"});
  await apply(plan.operations,plan.options);
  assert.equal(meta("b").pcAttackState.monkTurn.attacks,1);
  assert.equal(meta("b").pcAttackState.monkTurn.bonus,"wolf");
  assert.ok(meta("t").conditions.instances.some(c=>c.condition==="Prono"));
  await assert.rejects(trip(),/bonus/);
  await undo();
  assert.equal(meta("t").hp,42);
  assert.equal(pcTurnActionViaBlocker(dash()),"");
});

test("BA6c · l’Aquila impone svantaggio agli AdO, in armatura pesante l’Ira parte senza di lei",async()=>{
  const prompt=()=>reactionCandidates({trigger:"move-leave",moverId:"b",reactorIds:["t"]},{items,state:turn,options:{triggers:{move:true}}}).candidates[0];
  await totemScene();
  assert.match(prompt().short,/Svantaggio.*Aquila/);
  meta("b").initiativeCard.barbarianEquipment="heavy";
  assert.match(pcTurnActionViaBlocker(dash()),/pesante/);
  await totemScene("heavy");
  assert.ok(active());
  assert.equal(meta("b").classFeatureState.instances.some(c=>c.featureId===eagleDash),false);
  assert.doesNotMatch(prompt().short,/Aquila/);
  await assert.rejects(use(eagleDash),/pesante/);
});

test("BA6d · l’Aquila in quota avvisa solo alla fine del proprio turno e conserva il volo finché dura l’Ira",async()=>{
  await scene(14);
  const card=meta("b").initiativeCard;
  card.characterBuild[0].subclassId=totemPath;
  const flight=totemPath+"-sintonia-totemica-aquila";
  card.enabledClassFeatureIds=[rage,totemPath+"-sintonia-totemica",flight];
  await use();
  const notices=(previousInitiativeState=turn,initiativeState=off)=>planEffectSaveReminderNotices({items,previousInitiativeState,initiativeState})
    .filter(n=>JSON.stringify(n).includes("sostegno"));
  assert.equal(notices().length,0);
  meta("b").elevation=3;
  const rows=notices();
  assert.equal(rows.length,1);
  assert.equal(rows[0].resolution.mode,"consume");
  assert.deepEqual(notices(off,next),[]);
  assert.equal(meta("b").elevation,3);
  assert.ok(meta("b").classFeatureState.instances.some(c=>c.featureId===flight));
});

const {planDeathSaveRoll,planDeathSaveHpChange,deathSaveNotice}=await import("../src/deathSaveCore.js");
const {creatureCanReact}=await import("../src/reactionCandidatesCore.js");
const {planStabilizeTarget}=await import("../src/stabilizeSpellRules.js");
const zealotPath="barbaro-cammino-dello-zelota",immortal=zealotPath+"-ira-imperitura";
const pillsB=()=>meta("b").conditions?.instances ?? [];
const dyingB=()=>isDyingPC(meta("b"),pillsB());
const deadB=()=>pillsB().some(c=>c.condition==="Morto");
const endB=()=>runtime.deactivateClassFeature("b",active().instanceId);
const fallB=amount=>apply([{type:"hp:set",updates:[{itemId:"b",hp:0,hpMax:40,hpIntent:{mode:"damage",amount}}]}]);
async function beyondScene(withSave=true,level=14) {
  await scene(level);
  const card=meta("b").initiativeCard;
  card.characterBuild[0].subclassId=zealotPath;
  card.enabledClassFeatureIds=[rage,immortal,...(withSave?[rage+"-implacabile"]:[])];
  await use();
  await fallB(18);
}
test("BA7c3 · lo Zelota a 0 PF resta cosciente anche dopo Ira Implacabile, il recupero riabilita il TS",async()=>{
  for (const choice of ["failed","decline"]) {
    await beyondScene();
    assert.ok(!dyingB());
    await resolveRage(choice);
    assert.ok(active() && !zero() && dyingB());
    assert.ok(creatureCanReact(items[0]));
    await assert.rejects(resolveRage("passed",choice==="failed"?15:10));
    assert.match(deathSaveNotice({item:items[0],eventKey:"1:b"}).instruction,/Ira Imperitura/);
    await endB();
    assert.ok(zero() && !active() && dyingB() && !creatureCanReact(items[0]));
    await undo();
    assert.ok(active() && !zero() && dyingB());
    await apply([{type:"hp:set",updates:[{itemId:"b",hp:3,hpMax:40,hpIntent:{mode:"heal",amount:3}}]}]);
    assert.ok(!pillsB().some(c=>c.effectId===immortal));
    await fallB(3);
    await resolveRage("passed",choice==="failed"?15:10);
    assert.equal(meta("b").hp,1);
  }
  await beyondScene(false,13);
  assert.ok(zero() && !active());
});
test("BA7c3 · tre fallimenti da danni o da dado differiscono la morte, che una cura evita",async()=>{
  for(const damage of [false,true]) {
    await beyondScene(false);
    assert.ok(dyingB() && active() && !zero());
    await fallB(1);
    if (damage) {
      await fallB(1);
      await fallB(1);
    } else {
      const plan=planDeathSaveRoll({meta:meta("b"),instances:pillsB(),outcome:"death-nat1"});
      assert.equal(plan.result,"deferred");
      assert.equal(plan.addCondition,"");
      await apply([],{metadataPatches:[{id:"b",fields:{deathSaves:plan.deathSaves}}]});
    }
    assert.equal(meta("b").deathSaves.failures,3);
    assert.ok(active() && !dyingB() && !deadB() && !zero());
    assert.ok(planStabilizeTarget({item:items[0],spellId:"spare-the-dying"}).error);
    assert.equal(planDeathSaveRoll({meta:meta("b"),instances:pillsB(),outcome:"death-nat20"}).status,"stale");
    await endB();
    assert.ok(!active() && deadB() && !zero());
    await undo();
    assert.ok(active() && !deadB() && !zero());
    await apply([{type:"hp:set",updates:[{itemId:"b",hp:2,hpMax:40,hpIntent:{mode:"heal",amount:2}}]}]);
    await endB();
    assert.ok(!deadB() && !pillsB().some(c=>c.type==="hp-zero") && !meta("b").deathSaves);
  }
});
test("BA7c3 · più colpi, danno massiccio e morte istantanea",async()=>{
  await beyondScene(false);
  const input={meta:{...meta("b"),hp:1},instances:pillsB(),damage:2,hpAfter:0,hitsAtZero:3};
  assert.equal(planDeathSaveHpChange(input).addCondition,"");
  assert.equal(planDeathSaveHpChange({...input,instantDeath:true}).addCondition,"Morto");
  await fallB(40);
  assert.ok(deadB() && !active());
});

const {consolePounce}=await import("../src/pcAttackTurnDashCore.js");
const {buildSpeedCheckSnapshot}=await import("../src/speedCheckCore.js");
const pounce="barbaro-instinctive-pounce";
test("BA8 · Balzo Istintivo solo in ingresso, mezza velocità effettiva una volta anche con Scatto",async()=>{
  for (const [level,enabled] of [[6,true],[7,false],[7,true]]) {
    await scene(level);
    if(enabled) meta("b").initiativeCard.enabledClassFeatureIds.push(pounce);
    await use();
    const instinctivePounce=consolePounce(items[0],"4:0:b");
    const has=level>=7 && enabled;
    assert.equal(instinctivePounce,has);
    assert.equal(consolePounce(items[0],"5:0:b"),false);
    const snapshot=extra=>buildSpeedCheckSnapshot({speedMeters:12,instinctivePounce,cycleMeters:3,dashCount:1,...extra});
    assert.equal(snapshot({}).remainingMeters,has?27:21);
    assert.equal(snapshot({blocked:true,speedMeters:0}).remainingMeters,0);
    assert.equal(snapshot({speedMeters:6}).remainingMeters,has?12:9);
    await undo();
    assert.equal(consolePounce(items[0],"4:0:b"),false);
  }
  await scene(7);
  meta("b").initiativeCard.enabledClassFeatureIds.push(pounce);
  await use();
  await setTurn({...turn,round:5});
  await runtime.deactivateClassFeature("b",active().instanceId,{voluntary:true});
  assert.equal(consolePounce(items[0],"5:0:b"),false);
});

const beast="barbaro-cammino-della-bestia",form=beast+"-forma-della-bestia",soul=beast+"-anima-bestiale";
const shape=choiceId=>runtime.activateClassFeature({sourceId:"b",featureId:form,choiceId});
async function beastScene(choiceId,level=6) {
  await scene(level);
  const card=meta("b").initiativeCard;
  card.characterBuild[0].subclassId=beast;
  card.abilityModifiers={str:4,con:3};
  card.enabledClassFeatureIds=[rage,form,soul,"barbaro-attacco-extra"];
  await use();
  if (choiceId) await shape(choiceId);
}
async function naturalWeapon() {
  const {beastAttack}=await import("../src/beastForm.js");
  return beastAttack(items[0],turn.round);
}
const naturalArgs=(action,monkMode="",outcome="hit",turnState=turn)=>({action,sourceItem:items[0],targetItem:items[1],turnState,
    outcome,monkMode,componentAmounts:{c1:6},amounts:{c1:6},attackInstanceId:"beast-"+monkMode+"-"+meta("t").hp});
test("BA9a1 · arma della sola forma attiva, scelta all’ingresso, attacco su Forza e magia dal 6°",async()=>{
  await beastScene();
  await setTurn(after);
  await assert.rejects(shape("morso"),/entrando in Ira/);
  await beastScene("coda",5);
  const tail=await naturalWeapon();
  assert.equal(tail.attackBonus,7);
  assert.equal(tail.reachFeet,10);
  assert.ok(!tail.magical);
  assert.equal(tail.components[0].formula,"1d8+4");
  await assert.rejects(shape("morso"));
  await endB();
  assert.equal(await naturalWeapon(),null);
  assert.throws(()=>buildPcAttackMutation(naturalArgs(tail)),/forma/i);
  await beastScene("coda");
  assert.ok((await naturalWeapon()).magical);
});
test("BA9a1 · Artigli concede un solo colpo aggiuntivo anche sul mancato, senza consumare un altro attacco",async()=>{
  await beastScene("artigli",3);
  const claw=await naturalWeapon();
  assert.equal(claw.components[0].formula,"1d6+4");
  const offered=()=>monkAttackChoices(items[0],turn,claw,items[1]).map(c=>c.id);
  assert.ok(!offered().includes("claws"));
  const plan=buildPcAttackMutation(naturalArgs(claw,"attack","miss"));
  await apply(plan.operations,plan.options);
  assert.ok(!offered().includes("attack"));
  assert.ok(offered().includes("claws"));
  assert.throws(()=>buildPcAttackMutation(naturalArgs(sword,"claws")));
  const more=buildPcAttackMutation(naturalArgs(claw,"claws"));
  await apply(more.operations,more.options);
  assert.ok(!offered().includes("claws"));
  await undo();
  assert.ok(offered().includes("claws"));
});
test("BA9a1 · Morso cura sotto metà PF solo nel proprio turno, una volta, con danno e Annulla",async()=>{
  await beastScene("morso");
  const bite=await naturalWeapon();
  const heal=state=>buildPcAttackMutation(naturalArgs(bite,"","hit",state)).casterHealChange;
  assert.ok(!heal(off));
  assert.ok(!buildPcAttackMutation(naturalArgs(bite,"","miss")).casterHealChange);
  meta("b").hp=20;
  assert.ok(!heal(turn));
  meta("b").hp=19;
  const args=naturalArgs(bite,"attack");
  const plan=buildPcAttackMutation(args);
  assert.equal(plan.casterHealChange.change.afterHP,22);
  await apply(plan.operations,plan.options);
  assert.equal(meta("b").hp,22);
  assert.equal(meta("t").hp,36);
  meta("b").hp=16;
  assert.ok(!heal(turn));
  assert.ok(heal(after));
  meta("b").hp=22;
  await undo();
  assert.equal(meta("b").hp,19);
  assert.equal(meta("t").hp,42);
  assert.ok(heal(turn));
});

const {useReactionFeature}=await import("../src/reactionFeatureRuntime.js");
const {resolveItemMovementProfile}=await import("../src/movementProfileItemCore.js");
test("BA9a2 · Coda richiede la forma attiva, verifica distanza, calcola la CA e spende la reazione",async()=>{
  const prompt=(meters=3)=>reactionCandidates({trigger:"hit",attackerId:"t",targetIds:["b"],attackRoll:true,range:"ranged"},
    {items,state:turn,distance:()=>meters}).candidates.find(c=>c.reactionId==="beast-tail");
  await beastScene("artigli");
  meta("b").initiativeCard.enabledClassFeatureIds.push(form+"-coda");
  assert.ok(!prompt());
  await beastScene("coda");
  meta("b").initiativeCard.armorClass=16;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  assert.ok(!prompt(3.1));
  assert.equal(prompt().featureId,form+"-coda");
  const strike=(tailRoll=4,tailTotal=19)=>useReactionFeature({sourceId:"b",featureId:form+"-coda",visualTargetIds:["t"],tailRoll,tailTotal});
  items[1].position.x=900;
  assert.ok(!(await strike()).ok);
  items[1].position.x=100;
  assert.ok(!(await strike(9)).ok);
  assert.ok(!!prompt());
  const result=await strike();
  assert.ok(result.ok,result.message);
  assert.match(result.message,/CA 16 → 20/);
  assert.equal(result.missed,true);
  assert.ok(!prompt());
  assert.ok(!(await strike()).ok);
  await undo();
  assert.ok(prompt());
  assert.equal((await strike(4,20)).missed,false);
  await undo();
  await endB();
  assert.ok(!(await strike()).ok);
});
test("BA9a2 · Anima Bestiale copia il passo e termina con il riposo breve e lungo anche in gruppo",async()=>{
  for(const group of [false,true]) for(const long of [false,true]) {
    await beastScene();
    await endB();
    const card=meta("b").initiativeCard;
    card.enabledClassFeatureIds.push("barbaro-movimento-veloce");
    const mode=long?"climb":"swim";
    await runtime.bestialAdaptation("b",mode);
    const profile=()=>resolveItemMovementProfile(items[0],9,mode);
    assert.equal(profile().activeMode,mode);
    assert.equal(profile().speedMeters,12);
    if(group) await runtime.takeGroupRest({sourceIds:["b"],longRest:long});
    else await (long?runtime.resetClassFeatureResources:runtime.shortRestClassFeatureResources)("b");
    assert.equal(profile().activeMode,"walk");
    await undo();
    assert.equal(profile().activeMode,mode);
  }
  await beastScene(null,5);
  await assert.rejects(runtime.bestialAdaptation("b","climb"));
});
test("BA9a2 · salto dopo il riposo, estensione in metri e un solo uso nel turno",async()=>{
  await beastScene();
  await runtime.bestialAdaptation("b","swim");
  await runtime.bestialAdaptation("b","jump");
  assert.equal(pillsB().filter(c=>c.effectId===soul).length,1);
  assert.equal(resolveItemMovementProfile(items[0],9,"swim").activeMode,"walk");
  assert.equal(await runtime.bestialAdaptation("b","jump",15),4.5);
  await assert.rejects(runtime.bestialAdaptation("b","jump",15));
  await undo();
  assert.equal(await runtime.bestialAdaptation("b","jump",20),6);
});

const hunt=beast+"-chiamata-alla-caccia";
const callHunt=targetIds=>runtime.activateClassFeature({sourceId:"b",featureId:hunt,targetIds});
async function huntScene(con=3) {
  await beastScene(null,14);
  meta("b").initiativeCard.enabledClassFeatureIds.push(hunt);
  meta("b").initiativeCard.abilityModifiers.con=con;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  sdk.scene.items.getItemBounds=async()=>null;
  items.push(token("a",{hp:10,hpMax:10,attitude:"ally",inInitiative:true}));
}
test("BA9a3 · Chiamata alla Caccia, scelta all’ingresso, limite di Cos, distanza e usi",async()=>{
  await huntScene(-1);
  await assert.rejects(callHunt(["a","t"]));
  await assert.rejects(callHunt(["b"]));
  items[1].position.x=900;
  await assert.rejects(callHunt(["t"]));
  await setTurn(after);
  await assert.rejects(callHunt(["a"]),/entrando in Ira/);
  await huntScene();
  await callHunt(["a","t"]);
  const spent=()=>meta("b").classFeatureState?.resources?.[hunt+"-usi"]?.current;
  assert.equal(spent(),4);
  assert.equal(meta("b").tempHp,10);
  assert.ok(!meta("t").tempHp);
  assert.ok(meta("t").conditions.instances.some(c=>c.effectId===hunt));
  await assert.rejects(callHunt(["a"]));
  await undo();
  assert.ok(!meta("b").tempHp);
  assert.ok(!meta("t").conditions?.instances?.some(c=>c.effectId===hunt));
  await callHunt(["t"]);
  await endB();
  assert.ok(!meta("t").conditions?.instances?.some(c=>c.effectId===hunt));
  await runtime.shortRestClassFeatureResources("b");
  assert.equal(spent(),4);
  await runtime.resetClassFeatureResources("b");
  assert.equal(spent(),5);
});
test("BA9a3 · il dado è solo per chi ha accettato, una volta nel proprio turno su tiro per colpire",async()=>{
  await huntScene();
  const extra=(actor,other,turnState,action=sword)=>pcAttackRiderOptions({sourceItem:actor,targetItem:other,turnState,action}).find(r=>r.id===hunt);
  await callHunt(["t"]);
  assert.ok(!extra(items[0],items[1],turn)?.available);
  assert.ok(!extra(items[1],items[0],turn)?.available);
  await setTurn(off);
  assert.ok(extra(items[1],items[0],off)?.available);
  const grant=(amount,outcome="hit")=>({...naturalArgs(sword,"",outcome,off),sourceItem:items[1],targetItem:items[0],
    componentAmounts:{c1:6,c2:1},amounts:{c1:6,c2:1},riders:[{id:hunt,type:sword.components[0].type,amount}]});
  assert.equal(pcAttackPreview(grant(6)).ready,true);
  assert.equal(pcAttackPreview(grant(7)).ready,false);
  assert.throws(()=>buildPcAttackMutation(grant(7)),/Caccia/);
  const attack=buildPcAttackMutation(grant(4));
  await apply(attack.operations,attack.options);
  assert.ok(!extra(items[1],items[0],off)?.available);
  await undo();
  assert.ok(extra(items[1],items[0],off)?.available);
});

const infection=beast+"-furia-contagiosa";
const {pcAttackActivationOptions}=await import("../src/pcAttackCore.js");
test("BA9a4 · Furia Contagiosa, TS Sag, danni psichici separati e reazione del bersaglio",async()=>{
  await beastScene("artigli",10);
  meta("b").initiativeCard.enabledClassFeatureIds.push(infection);
  const action=await naturalWeapon();
  const options=a=>pcAttackActivationOptions(naturalArgs(a)).find(o=>o.id===infection);
  assert.ok(!options(sword)?.available);
  assert.equal(options(action).choices[0].save.dc,15);
  assert.equal(options(action).choices[0].save.ability,"wis");
  const args=(choice,saveOutcome,amount)=>({...naturalArgs(action),attackInstanceId:"infect-"+choice+"-"+saveOutcome,activations:[{id:infection,type:"psychic",choice,saveOutcome,amount}]});
  const spent=()=>meta("b").classFeatureState.resources[infection+"-usi"]?.current;
  assert.throws(()=>buildPcAttackMutation(args("psychic","failed",25)),/2d12/);
  assert.equal(pcAttackPreview(args("psychic","failed",1)).ready,false);
  for (const [choice,save,amount,damage,react] of [["psychic","failed",15,21,false],["psychic","passed",9,6,false],
      ["strike","passed",0,6,false],["strike","failed",15,6,true]]) {
    assert.equal(pcAttackPreview(args(choice,save,amount)).total,damage);
    const plan=buildPcAttackMutation(args(choice,save,amount));
    await apply(plan.operations,plan.options);
    assert.equal(meta("t").hp,42-damage);
    assert.equal(spent(),3);
    assert.equal(creatureCanReact(items[0]),true);
    assert.equal(creatureCanReact(items[1]),!react);
    assert.equal(!!plan.forcedAttack,react);
    await undo();
    assert.equal(meta("t").hp,42);
    assert.ok(creatureCanReact(items[1]));
  }
});

test("C4 · Tenacia e Ira sullo stesso PG, una sola risalita e Annulla",async()=>{
  const {relentlessEnduranceFeature}=await import("../src/classFeatureReminderCore.js");
  for(const id of ["mezzorco","orco-multiverso"]){
    await atZero();
    meta("b").initiativeCard.species={id};
    const feature=relentlessEnduranceFeature(items[0]);
    assert.match(relentlessRageNotice({item:items[0],activationId:"hit"}).instruction,/Tenacia implacabile/);
    const endure=()=>runtime.applySpeciesHpTrait({sourceId:"b",featureId:feature.id});
    await endure();
    assert.equal(meta("b").hp,1);
    await assert.rejects(resolveRage("passed"));
    await undo();
    assert.equal(meta("b").hp,0);
    await resolveRage("passed");
    await assert.rejects(endure());
    assert.equal(meta("b").hp,1);
    await undo();
    await resolveRage("failed");
    assert.ok(zero());
    await endure();
    assert.equal(meta("b").hp,1);
    assert.ok(!zero());
    assert.match(rageDC(),/CD 15/);
  }
});
