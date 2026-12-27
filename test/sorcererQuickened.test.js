import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {metamagicOffers,metamagicSpend}=await import("../src/metamagicCast.js");
const {elderCastBlock}=await import("../src/elderCast.js");
const {getSpellDefinition}=await import("../src/spells-srd.js");
const {planSpellCastCost}=await import("../src/spellSlotSpendCore.js");
test.after(cleanup);
const {distantRange}=await import("../src/metamagicRange.js");
const quick="stregone-metamagia-incantesimo-rapido",points="stregone-punti-stregoneria",
  adept="talento-adepto-di-metamagia-punti-usi";
const classCard={characterBuild:[{classId:"stregone",level:5}],classFeaturesConfigured:true,
  enabledClassFeatureIds:["stregone-fonte-di-magia","stregone-metamagia",quick]};
const featCard={characterBuild:[{classId:"mago",level:20}],
  feats:[{id:"adepto-di-metamagia",choice:{optionIds:["incantesimo-rapido","incantesimo-mirato"]}}]};
const state={order:["c","a"],current:0,round:1};
const caster=()=>({id:"c",metadata:{[ID+"/meta"]:meta("c")}});
const spell=getSpellDefinition("heroism");
const offers=(id="heroism",turn=state,session={})=>metamagicOffers(caster(),getSpellDefinition(id),turn,session);
const spend=(choice,s=state,magic=spell)=>metamagicSpend(caster(),magic,s,{},choice,"cast");
async function setup(card=classCard,current=4) {
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:card,
    classFeatureState:{resources:{[points]:{current},[adept]:{current:2}}}}),token("a",{})]);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
}
test("ST5l · l’Impulso rende obbligatoria la bonus, impedisce Rapido e conserva l’altra Metamagia", async()=>{
  const {surgeBonusCast}=await import("../src/metamagicCast.js");
  await setup();
  const c=caster();
  c.metadata[ID+"/meta"].conditions={instances:[{id:"swift",effectId:"buff:wild-magic-27-28:swift",active:true}]};
  assert.deepEqual(metamagicOffers(c,spell,state,{}).filter(o=>o.id===quick),[]);
  const other={extendedSpell:true,pointCost:{id:"cost"},spent:"1 punto · Esteso",patch:{id:"c",fields:{initiativeCard:{mode:"assert"}}}};
  const spend=surgeBonusCast(c,spell,state,{},other);
  assert.equal(spend.extendedSpell,true);
  assert.equal(spend.pointCost,other.pointCost);
  assert.equal(spend.patch.fields.initiativeCard.mode,"assert");
  assert.equal(spend.patch.fields.pcAttackState.value.monkTurn.bonus,"wild-magic-27-28");
  assert.equal(spend.checks.length,3);
  assert.equal(surgeBonusCast(c,spell,state,{},null).pointCost,undefined);
  assert.throws(()=>surgeBonusCast(c,spell,state,{castContext:{readied:true}},null),/preparare/i);
  assert.throws(()=>surgeBonusCast(c,spell,{...state,current:1},{},null),/bonus/i);
  for (const session of [{castContext:{ritual:true}},{readiedRelease:{}},{activeActionId:"x"},{phase:"resolve",activeConcentration:{instanceId:"held"}},{castContext:{wildMagicSurge:"heroism"}}])
    assert.equal(surgeBonusCast(c,spell,state,session,null),null);
  assert.equal(surgeBonusCast(c,getSpellDefinition("misty-step"),state,{},null),null);
  c.metadata[ID+"/meta"].pcAttackState=spend.patch.fields.pcAttackState.value;
  assert.throws(()=>surgeBonusCast(c,spell,state,{},null),/bonus/i);
  assert.ok(surgeBonusCast(c,spell,{...state,round:2},{},null));
  c.metadata[ID+"/meta"].conditions.instances[0].active=false;
  assert.equal(surgeBonusCast(c,spell,state,{},null),null);
});

test("ST5l · bolle rosa solo con componente verbale effettiva",async()=>{
  const {surgeVerbalBlock}=await import("../src/metamagicCast.js");
  await setup();
  const c=caster();
  c.metadata[ID+"/meta"].conditions={instances:[{id:"mute",effectId:"buff:wild-magic-49-50:mute"}]};
  assert.match(surgeVerbalBlock(c,spell,{},"V, S"),/verbale/);
  assert.equal(surgeVerbalBlock(c,spell,{},"V, S","stregone-metamagia-incantesimo-celato"),"");
  assert.equal(surgeVerbalBlock(c,spell,{},"S, M (V)"),"");
  assert.equal(surgeVerbalBlock(c,spell,{readiedRelease:{}},"V"),"");
  c.metadata[ID+"/meta"].conditions.instances[0].active=false;
  assert.equal(surgeVerbalBlock(c,spell,{},"V"),"");
});

test("ST3c5 · Distante non aumenta il raggio del tuono e non trasforma una gittata personale",async()=>{
  const {getSpellAreaRuleForPlacement:rule}=await import("../src/spellAreaRules.js");
  const thunder="xanathar-passo-del-tuono",door="dimension-door";
  const id="stregone-metamagia-incantesimo-distante";
  await setup({...classCard,enabledClassFeatureIds:[...classCard.enabledClassFeatureIds,id]});
  for (const [spellId,meters] of [[door,150],[thunder,27],["misty-step",9],["xanathar-passo-remoto",18]]){
    const spell=getSpellDefinition(spellId);
    const choices=metamagicOffers(caster(),spell,state,{},spellId===thunder?{stepRange:meters}:{areaPoint:meters});
    const applicable=spellId===thunder || spellId===door;
    assert.equal(choices.some(o=>o.id===id),applicable,spellId);
    const context={phase:"cast",spellId,distantRangeMeters:2*meters};
    const ruleId=spellId+(spellId===thunder?":destination":":cast");
    assert.equal(rule(ruleId,"",context).placement.range.value,applicable?2*meters:meters);
    assert.equal(rule(ruleId).placement.range.value,meters);
    if (spellId===thunder) assert.equal(rule(thunder+":cast","",context).geometry.size.value,3);
  }
});

test("ST3c3 · Frantumare arriva a 36 m senza cambiare il raggio di 3 m né i lanci successivi",async()=>{
  const {getSpellAreaRuleForPlacement:rule}=await import("../src/spellAreaRules.js");
  const {spellAreaOriginWithinRange:inside}=await import("../src/spellAreaPlacementCore.js");
  const context={phase:"cast",spellId:"shatter",distantRangeMeters:36};
  const get=overrides=>rule("shatter:cast","",{...context,...overrides});
  const normal=rule("shatter:cast");
  const extended=get({});
  assert.equal(extended.placement.range.value,36);
  assert.equal(normal.placement.range.value,18);
  assert.equal(extended.geometry.size.value,3);
  assert.deepEqual(extended.geometry,normal.geometry);
  for(const other of [{phase:"resolve"},{spellId:"fireball"},{distantRangeMeters:72},{}]){
    const next=Object.keys(other).length ? get(other) : rule("shatter:cast");
    assert.equal(next.placement.range.value,18);
  }
  const position=(item,cells)=>inside({casterOrigin:{x:0,y:0},origin:{x:cells*150,y:0},
    range:item.placement.range,dpi:150,scale:{multiplier:1.5,unit:"m"}});
  assert.equal(position(normal,18),false);
  assert.equal(position(extended,18),true);
  assert.equal(position(extended,24),true);
  assert.equal(position(extended,25),false);
  await setup({...classCard,enabledClassFeatureIds:[...classCard.enabledClassFeatureIds,"stregone-metamagia-incantesimo-distante"]});
  const area=getSpellDefinition("shatter");
  const options=metamagicOffers(caster(),area,state,{}, {areaPoint:18});
  assert.equal(options.length,2);
  const choice=options.find(o=>o.id.endsWith("distante")).value;
  const payment=metamagicSpend(caster(),area,state,{},choice,"area",{areaPoint:18});
  assert.equal(payment.pointCost.adjustment.delta,-1);
  assert.ok(!payment.patch.fields.pcAttackState);
});

test("ST3c · Distante spende un punto anche fuori turno e lascia libera l’azione bonus",async()=>{
  const id="stregone-metamagia-incantesimo-distante";
  await setup({...classCard,enabledClassFeatureIds:[...classCard.enabledClassFeatureIds,id]});
  const turn={...state,current:1};
  const targeting={casterRange:{maxMeters:1.5}};
  const options=metamagicOffers(caster(),spell,turn,{},targeting);
  assert.deepEqual(options.map(o=>o.id),[id]);
  const payment=metamagicSpend(caster(),spell,turn,{},options[0].value,"cast",targeting);
  assert.equal(payment.pointCost.adjustment.delta,-1);
  assert.equal(payment.distantSpell,true);
  assert.ok(!payment.patch.fields.pcAttackState);
  assert.equal(distantRange(spell),9);
  assert.equal(distantRange({range:"Contatto"}),9);
  assert.equal(distantRange(getSpellDefinition("eldritch-blast"),90),180);
  assert.equal(distantRange(getSpellDefinition("eldritch-blast"),180),360);
  for(const range of ["Self","Incantatore (raggio di 6 metri)","Vista","Sight","1 foot"])
    assert.equal(distantRange({range}),null);
  await apply([payment.pointCost],{kind:"spell",operationId:"distant",metadataPatches:[payment.patch]});
  assert.equal(meta("c").classFeatureState.resources[points].current,3);
  assert.ok(!meta("c").pcAttackState?.monkTurn?.bonus);
});
test("ST3l6 · Potenziato segue i bersagli della perla alla detonazione e tiene conto di Elusione",async()=>{
  const {detonationEmpoweredOffers}=await import("../src/delayedBlastFireballResolutionCore.js");
  const {EMPOWERED}=await import("../src/metamagicCast.js");
  await setup({...classCard,enabledClassFeatureIds:[...classCard.enabledClassFeatureIds,EMPOWERED]},1);
  const spellId="delayed-blast-fireball",instanceId="pearl";
  const castContext={slotLevel:7,transmutedType:"cold"};
  meta("c")[ID+"/concentration"]={pearl:{instanceId,spellId,castContext}};
  const target=token("a",{initiativeCard:{characterBuild:[{classId:"ladro",level:8}]}});
  const context={valid:true,instanceId,caster:caster(),targetIds:["a"],allItems:[target],castContext};
  const options=(outcomes,patch={})=>detonationEmpoweredOffers({...context,...patch},outcomes,state);
  assert.equal(options({}).length,0);
  assert.equal(options({a:"passed"}).length,0);
  assert.equal(options({a:"failed"}).length,1);
  assert.equal(options({a:"passed"},{allItems:[token("a",{})]}).length,1);
  assert.equal(options({a:"failed"},{targetIds:[]}).length,0);
  assert.equal(options({a:"failed"},{instanceId:"other"}).length,0);
  assert.equal(options({a:"failed"},{valid:false}).length,0);
  castContext.empoweredSpell=true;
  assert.equal(options({a:"failed"}).length,0);
});

test("ST3l5 · Potenziato sul danno del turno seguente verifica il lancio, i dadi e l’esito",async()=>{
  const {reminderEmpoweredOffers,empowerReminder}=await import("../src/metamagicReminder.js");
  const {buildEffectSaveReminderResolution,buildReminderResolutionPlan}=await import("../src/reminderResolutionCore.js");
  const {EMPOWERED}=await import("../src/metamagicCast.js");
  const spells=ID+"/spells",concentration=ID+"/concentration";
  const spellId="phb2014-punizione-incandescente",instanceId="smite",name="Punizione Incandescente";
  const castContext={slotLevel:3,phase:"resolve",transmutedType:"cold"};
  const held={spellId,instanceId,name,castContext};
  const card={...classCard,enabledClassFeatureIds:[...classCard.enabledClassFeatureIds,EMPOWERED]};
  await setup(card,1);
  const instance={id:"burn",type:"spell",sourceId:"c",parentEffectId:instanceId,
    targetId:"a",condition:"Danno",active:true,effectId:"searing-smite-burning"};
  const reminder={ability:"con",damage:{dice:"1d6",type:"cold",onPassed:"zero",onFailed:"full"}};
  Object.assign(meta("a"),{hp:20,hpMax:20,conditions:{instances:[instance]},
    [spells]:[{...held,id:"held",casterId:"c",turns:10,conc:true}]});
  meta("c")[concentration]={"punizione incandescente":{...held,targets:["a"]}};
  const items=await sdk.scene.items.getItems();
  const resolution=buildEffectSaveReminderResolution({item:items.find(it=>it.id==="a"),
    instance,reminder,dc:14,activationId:"burn1",turnKey:"1:0:c"});
  const [offer]=reminderEmpoweredOffers(resolution,items,state);
  assert.equal(offer.label,"Potenziato");
  assert.equal(offer.amount,1);
  assert.ok(offer);
  const plan=outcome=>buildReminderResolutionPlan({notice:{resolution,activationId:"burn1",targets:[{id:"a"}]},
    items,sceneMetadata:{[ID+"/state"]:state},outcome,damageRoll:5});
  const applyPower=(plan,turn=state)=>empowerReminder(plan,resolution,items,turn,offer.value,"reminder");
  const saved=plan("passed");
  assert.equal(saved.status,"ready");
  assert.equal(applyPower(saved),saved);
  const failed=plan("failed");
  assert.equal(failed.status,"ready");
  assert.equal(applyPower(failed,{...state,round:2}).status,"stale");
  assert.equal(reminderEmpoweredOffers({...resolution,damage:{dice:"5"}},items,state).length,0);
  assert.equal(reminderEmpoweredOffers({...resolution,effect:{parentEffectId:"expired"}},items,state).length,0);
  const zone={...resolution,activation:{kind:"zone",instanceId,spellId},effect:null};
  assert.equal(reminderEmpoweredOffers(zone,items,state).length,1);
  const empowered=applyPower(failed);
  assert.equal(empowered.operations[0].instanceId,instanceId);
  assert.equal(empowered.operations[1].sourceId,"c");
  assert.equal(empowered.operations[1].adjustment.delta,-1);
  assert.equal(empowered.damage.amount,5);
  items.find(it=>it.id==="c").metadata[ID+"/meta"][concentration]["punizione incandescente"].castContext.empoweredSpell=true;
  assert.equal(reminderEmpoweredOffers(resolution,items,state).length,0);
  assert.equal(applyPower(failed).status,"stale");
});

test("ST3l4 · il colpo preparato spende un punto e l’annullamento riapre la punizione",async()=>{
  const {activeRollOffers,EMPOWERED}=await import("../src/metamagicCast.js");
  const {buildPreparedSpellResolutionRequest,findPreparedSpellResolutionGroup}=await import("../src/preparedSpellResolutionCore.js");
  const {executeSpellApplication}=await import("../src/spellApplicationExecutor.js");
  const spellId="phb2014-punizione-incandescente",instanceId="smite",name="Punizione Incandescente";
  const spells=ID+"/spells",concentration=ID+"/concentration";
  const castContext={slotLevel:3,phase:"prepare",transmutedType:"cold",applyAutomatedConditions:true};
  const held={spellId,instanceId,name,castContext};
  const card={...classCard,enabledClassFeatureIds:[...classCard.enabledClassFeatureIds,EMPOWERED]};
  await setup(card,1);
  Object.assign(meta("a"),{hp:20,hpMax:20});
  meta("c")[spells]=[{...held,id:"held",casterId:"c",casterName:"Bruno",turns:10,conc:true}];
  meta("c")[concentration]={"punizione incandescente":{...held,targets:["c"]}};
  const group=findPreparedSpellResolutionGroup(await sdk.scene.items.getItems(),instanceId);
  assert.ok(group);
  const [offer]=activeRollOffers(caster(),state,group,EMPOWERED);
  assert.ok(offer);
  const request=buildPreparedSpellResolutionRequest({group,targetIds:["a"],attackOutcome:"hit",damageValue:10});
  const resolve=(commandId,extra={})=>executeSpellApplication({...request,preparedEmpoweredChoice:offer.value,
    commandId,...extra});
  assert.equal((await resolve("miss",{attackOutcome:"miss"})).status,"miss");
  assert.equal(meta("c").classFeatureState.resources[points].current,1);
  await sdk.scene.setMetadata({[ID+"/state"]:{...state,round:2}});
  await assert.rejects(resolve("late"),/Potenziato/);
  assert.equal(meta("a").hp,20);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  await resolve("hit");
  assert.equal(meta("a").hp,10);
  assert.equal(meta("c").classFeatureState.resources[points].current,0);
  assert.equal(meta("c").classFeatureState.resources[adept].current,2);
  const next=meta("a")[spells].find(entry=>entry.instanceId===instanceId);
  assert.equal(next.castContext.empoweredSpell,true);
  assert.equal(next.castContext.transmutedType,"cold");
  assert.equal((await resolve("old-window")).status,"stale");
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("c").classFeatureState.resources[points].current,1);
  assert.equal(meta("a").hp,20);
  assert.deepEqual(meta("c")[spells][0].castContext,castContext);
});

test("ST3k · Potenziato richiede un tiro di danno al lancio",async()=>{
  const {castHasDamageRoll}=await import("../src/metamagicCast.js");
  const {buildSpellUnifiedPanelContract,createSpellPanelSession}=await import("../src/spellUnifiedPanelCore.js");
  const {buildUnifiedPanelViewModel}=await import("../src/spellUnifiedPanelViewCore.js");
  function check(spellId,outcome,expected,context={},targetIds=["a"]) {
    const contract=buildSpellUnifiedPanelContract({spellId,phase:"cast"});
    const session=createSpellPanelSession({contract,casterId:"c",targetIds,outcomes:{a:outcome},
      attackOutcome:outcome,targetContext:{a:context}});
    const model=buildUnifiedPanelViewModel({contract,session,targetCandidates:[{key:"a",label:"A"}]});
    assert.equal(castHasDamageRoll(spellId,session,model),expected,spellId+" "+outcome);
  }
  check("flame-strike","failed",true);
  check("fireball","passed",true);
  check("shatter","immune",false);
  check("cure-wounds","",false);
  check("guiding-bolt","miss",false);
  check("guiding-bolt","hit",true);
  check("acid-arrow","miss",true);
  check("xanathar-flusso-di-energia-negativa","immune",false);
  check("prismatic-spray","failed",true,{ray:"1"});
  check("prismatic-spray","failed",false,{ray:"6"});
  check("magic-missile","",true,{darts:"4 3 2"});
  check("magic-missile","",true); // Assegnazione automatica al solo bersaglio.
  check("magic-missile","",false,{},[]);
});
test("ST3k · Potenziato riserva un punto dopo Rapido e Mirato e si annulla con entrambi",async()=>{
  const {addRollMetamagic,SEEKING,EMPOWERED}=await import("../src/metamagicCast.js");
  const bolt=getSpellDefinition("guiding-bolt"),session={slotLevel:1,targetIds:["a"]};
  const roll=(rollOption,reserved=[])=>metamagicOffers(caster(),bolt,state,session,{rollOption,reserved});
  for (const mixed of [false,true]) {
    const card={...classCard,abilityModifiers:{cha:mixed?-1:3},feats:mixed?featCard.feats:[],
      enabledClassFeatureIds:[...classCard.enabledClassFeatureIds,EMPOWERED,...(mixed?[]:[SEEKING])]};
    const initial=mixed?3:5;
    await setup(card,initial);
    const primary=offers("guiding-bolt").find(o=>o.poolId===points);
    const [seek]=roll(SEEKING,[primary]);
    const [power]=roll(EMPOWERED,[primary,seek]);
    assert.equal(power.limit,mixed?1:3);
    assert.equal(roll(EMPOWERED,[primary,seek,power]).length,0);
    const base=metamagicSpend(caster(),bolt,state,session,primary.value,"spell");
    const reroll=addRollMetamagic(base,caster(),bolt,state,session,seek.value,"spell",SEEKING);
    const empower=()=>addRollMetamagic(reroll,caster(),bolt,state,session,power.value,"spell",EMPOWERED);
    const payment=empower();
    assert.equal(payment.pointCost.adjustment.delta,-initial);
    assert.equal(payment.rollCost?.adjustment.delta,mixed?-2:undefined);
    await apply([payment.pointCost,payment.rollCost].filter(Boolean),{kind:"spell",operationId:"power",
      metadataPatches:[payment.patch],sceneMetadataPreconditions:payment.checks});
    assert.equal(meta("c").classFeatureState.resources[points].current,0);
    assert.equal(meta("c").classFeatureState.resources[adept].current,mixed?0:2);
    await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
    assert.equal(meta("c").classFeatureState.resources[points].current,initial);
    assert.equal(meta("c").classFeatureState.resources[adept].current,2);
    assert.ok(!meta("c").pcAttackState?.monkTurn?.bonus);
    await setup(card,initial-1);
    assert.equal(roll(EMPOWERED,[primary,seek]).length,0);
    assert.throws(empower);
  }
});
test("ST3j · Mirato segue il singolo mancato, anche sul primario di Coltello di Ghiaccio",async()=>{
  const {seekingMiss}=await import("../src/metamagicCast.js");
  const row={key:"a",selected:true,outcome:{value:"miss"}};
  assert.ok(seekingMiss(row,{},"attack",false));
  for (const extra of [{selected:false},{eligible:false},{outcome:{value:"hit"}},{outcome:{value:"critical"}}])
    assert.equal(seekingMiss({...row,...extra},{},"attack",false),false);
  const splash={primaryTargetId:"a",attackOutcome:"miss"};
  assert.ok(seekingMiss(row,splash,"attack-and-save",false));
  assert.equal(seekingMiss({...row,key:"b"},splash,"attack-and-save",false),false);
  const immune={...row,outcome:{value:"immune"}};
  assert.equal(seekingMiss(immune,{},"save",false),false);
  assert.ok(seekingMiss(immune,{},"save",true));
});
test("ST3j · Mirato si somma a Rapido, con uno o due serbatoi e un solo Annulla",async()=>{
  const {addRollMetamagic,SEEKING}=await import("../src/metamagicCast.js");
  const bolt=getSpellDefinition("guiding-bolt"),session={slotLevel:1,targetIds:["a"]};
  const roll=(base)=>metamagicOffers(caster(),bolt,state,session,{rollOption:SEEKING,reserved:base});
  for (const mixed of [false,true]) {
    const card=mixed?{...classCard,feats:featCard.feats}
      :{...classCard,enabledClassFeatureIds:[...classCard.enabledClassFeatureIds,SEEKING]};
    await setup(card);
    const primary=offers("guiding-bolt").find(o=>o.poolId===points);
    assert.ok(primary);
    assert.ok(!offers("guiding-bolt").some(o=>o.id===SEEKING));
    const [option]=roll(primary);
    assert.equal(option.poolId,mixed?adept:points);
    const base=metamagicSpend(caster(),bolt,state,session,primary.value,"spell");
    const payment=addRollMetamagic(base,caster(),bolt,state,session,option.value,"spell",SEEKING);
    assert.equal(payment.pointCost.adjustment.delta,mixed?-2:-4);
    assert.equal(payment.rollCost?.adjustment.delta,mixed?-2:undefined);
    assert.match(payment.spent,/Mirato/);
    await apply([payment.pointCost,payment.rollCost].filter(Boolean),{kind:"spell",operationId:"seek",
      metadataPatches:[payment.patch],sceneMetadataPreconditions:payment.checks});
    const pools=meta("c").classFeatureState.resources;
    assert.equal(pools[points].current,mixed?2:0);
    assert.equal(pools[adept].current,mixed?0:2);
    assert.equal(meta("c").pcAttackState.monkTurn.bonus,quick);
    await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
    assert.equal(meta("c").classFeatureState.resources[points].current,4);
    assert.equal(meta("c").classFeatureState.resources[adept].current,2);
    assert.ok(!meta("c").pcAttackState?.monkTurn?.bonus);
    assert.throws(()=>addRollMetamagic(base,caster(),bolt,{...state,round:2},session,option.value,"spell",SEEKING));
    if (!mixed) {
      await setup(card,3);
      assert.equal(roll(primary).length,0);
      assert.throws(()=>addRollMetamagic(base,caster(),bolt,state,session,option.value,"spell",SEEKING));
      assert.equal(addRollMetamagic(null,caster(),bolt,state,session,option.value,"spell",SEEKING).pointCost.adjustment.delta,-2);
    }
  }
});
test("ST3b · azione singola, incluso il trucchetto, solo nel proprio turno o fuori iniziativa",async()=>{
  await setup();
  assert.equal(offers().length,1);
  assert.equal(offers("fire-bolt").length,1);
  for(const id of ["shield","healing-word","find-familiar"])assert.deepEqual(offers(id),[]);
  assert.deepEqual(offers("heroism",{...state,current:1}),[]);
  for(const session of [{castContext:{ritual:true}},{castContext:{readied:true}},{phase:"resolve"},
    {activeActionId:"x"},{triggerRuntime:{}},{monsterActionContext:{}},{readiedRelease:true}])
    assert.deepEqual(offers("heroism",state,session),[]);
  const free=spend(offers("heroism",{})[0].value,{});
  assert.equal(free.pointCost.adjustment.delta,-2);
  assert.ok(!free.patch.fields.pcAttackState);
  await setup({characterBuild:[{classId:"mago",level:20}]});
  assert.deepEqual(offers(),[]);
  await setup(classCard,1);
  assert.deepEqual(offers(),[]);
});
test("ST3b · rifiuta cambio turno, incantesimo, fonte o punti durante la conferma",async()=>{
  await setup();
  const choice=offers()[0].value;
  assert.throws(()=>spend(choice,{...state,round:2}),/Metamagia/);
  assert.throws(()=>spend(choice,state,getSpellDefinition("fire-bolt")),/Metamagia/);
  meta("c").classFeatureState.resources[points].current=1;
  assert.throws(()=>spend(choice),/Metamagia/);
  await setup(featCard);
  assert.throws(()=>spend(choice),/Metamagia/);
});
for (const [label,card,pool] of [["classe",classCard,points],["talento",featCard,adept]])
test("ST3b · "+label+", punti, slot e azione bonus in una sola voce di Cronologia",async()=>{
  await setup(card);
  const slot=planSpellCastCost({sourceId:"c",characterBuild:card.characterBuild,
    spellLevel:1,slotLevel:1,resources:meta("c").classFeatureState.resources});
  const option=offers()[0],payment=spend(option.value);
  const {pointCost,checks,patch}=payment;
  assert.equal(pointCost.pool.id,pool);
  const use=()=>apply([slot.operation,pointCost],{kind:"spell",operationId:"rapid",
    metadataPatches:[patch],sceneMetadataPreconditions:checks});
  await use();
  const pools=meta("c").classFeatureState.resources;
  assert.equal(pools[slot.operation.pool.id].current,3);
  assert.equal(pools[points].current,pool===points?2:4);
  assert.equal(pools[adept].current,pool===adept?0:2);
  assert.equal(meta("c").pcAttackState.monkTurn.bonus,quick);
  assert.deepEqual(offers(),[]);
  assert.match(elderCastBlock(caster(),spell,state),/trucchetti/);
  assert.equal(elderCastBlock(caster(),getSpellDefinition("fire-bolt"),state),"");
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("c").classFeatureState.resources[pool].current,pool===points?4:2);
  assert.equal(meta("c").classFeatureState.resources[slot.operation.pool.id]?.current ?? 4,4);
  assert.ok(!meta("c").pcAttackState?.monkTurn?.bonus);
});
