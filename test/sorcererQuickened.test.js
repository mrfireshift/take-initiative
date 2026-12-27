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
