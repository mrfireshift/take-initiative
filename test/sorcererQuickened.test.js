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
