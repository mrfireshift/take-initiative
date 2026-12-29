import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles } from "../src/embersVisualRehydrationCore.js";
import { buildSpellApplicationIntent,buildSpellApplicationPlan } from "../src/spellApplicationPlanCore.js";
import { buildEffectsMutationPlan } from "../src/effectsMutationCore.js";
import { getSpellDefinition } from "../src/spells-srd.js";
import { catalogueFacts } from "../src/catalogueFacts.js";
import { buffActions,buffDanger,buffEvent,buffOperations,buffRemoved } from "../src/revBuffActions.js";
import { purity,vitality } from "../src/revBuff.js";
import { portraitMotion } from "../src/platform/vtt/portraitMotion.js";
import { foresightPose } from "../src/platform/vtt/revBuffMotion.js";

const caster = { id:"caster",center:{x:50,y:50},diameter:300 };
const a = { id:"a",center:{x:250,y:150},diameter:100 };
const b = { id:"b",center:{x:350,y:150},diameter:100 };
const play = (spellId,facts,targets=[a,b],extra={}) => buildMatchedVisualEvent({
  spellId,caster,casterId:caster.id,targets,targetIds:targets.map(t=>t.id),facts,sceneDpi:100,
  eventId:"command",lifecycleId:"instance",...extra,
});
const items = plan => plan.states.map(s=>({ id:s.id,metadata:{ [ID+"/meta"]:{
  [ID+"/spells"]:s.spells,[ID+"/concentration"]:s.concentrations,
} } }));
function cast(spellId) {
  const spell = getSpellDefinition(spellId);
  const targetIds = ["a","b"];
  const intent = buildSpellApplicationIntent({ spell,enteredName:spell.displayName,turns:spell.defaultTurns,
    casterId:"caster",targetIds,castContext:{},requestedConcentration:spell.concentration });
  const plan = buildSpellApplicationPlan({ intent,instanceId:"instance",appliedAt:{round:1},casterName:"Caster" });
  const entries = ["caster",...targetIds].map(id=>({id,name:id,spells:[],conditions:[],concentrations:{}}));
  const result = buildEffectsMutationPlan(entries,plan.operations);
  const facts = catalogueFacts({spellId,instanceId:"instance",casterId:"caster",targetIds},{ status:"applied",changes:result.changes });
  return { result,facts };
}

test("aure di 9 metri · una sola emanazione sul lanciatore e raggio indipendente dall’impronta",()=>{
  for (const id of [purity,vitality]) {
    const event=play(id,{active:true},[],{ gridScale:{unit:"m",multiplier:3} });
    assert.equal(event.layers.length,1);
    const [field]=event.layers;
    assert.equal(field.attachedTo,"caster");
    assert.equal(field.layer,"DRAWING");
    assert.equal(field.radius,25);
    assert.deepEqual(field.center,caster.center);
    assert.equal(field.persistent,true);
    assert.equal(play(id,{active:false},[]),null);
    assert.equal(play(id,{active:true},[],{mode:"end"}).layers.length,0);
  }
});

test("Vitalità · polline e croci sulla cura confermata anche su di sé, nessun altro ingresso",()=>{
  for (const t of [a,caster]) {
    const hp=value=>({hp:{present:true,value}});
    const mutation={status:"applied",changes:[{id:t.id,beforeMetadata:hp(10),afterMetadata:hp(12)}]};
    const {healed}=catalogueFacts({spellId:vitality,casterId:caster.id,targetIds:[t.id]},mutation);
    const event=play(vitality,{cue:"heal",healed},[t,b]);
    assert.deepEqual(event.layers.map(l=>l.targetId),[t.id,t.id]);
    assert.ok(event.layers.every(l=>l.oneShot && !l.persistent));
    assert.deepEqual(event.layers.map(l=>l.delay),[0,2000/30]);
  }
  assert.equal(play(vitality,{cue:"heal",healed:[]}),null);
});

for (const [spellId,cue] of [["resistance","spend"],["feather-fall","ground"]]) {
  test(spellId+" · il comando termina il singolo beneficio, la seconda creatura resta protetta",()=>{
    const { result,facts }=cast(spellId);
    const event=play(spellId,facts);
    assert.deepEqual(event.layers.map(l=>l.targetId),["a","b"]);
    const action=buffActions(items(result).find(i=>i.id==="a"))[0];
    assert.equal(action.cue,cue);
    const closed=buildEffectsMutationPlan(result.states,buffOperations(action));
    const committed={status:"applied",changes:closed.changes};
    assert.ok(buffRemoved(action,committed));
    assert.equal(buffRemoved(action,{...committed,duplicate:true}),false);
    assert.equal(buffRemoved(action,{...committed,committed:false}),false);
    assert.deepEqual(closed.states.find(s=>s.id==="a").spells,[]);
    assert.equal(closed.states.find(s=>s.id==="b").spells.length,1);
    if (spellId==="resistance") assert.deepEqual(Object.values(closed.states.find(s=>s.id==="caster").concentrations)[0].targets,["b"]);
    const restored=activeMatchedVisualLifecycles(items(closed),{isSpellVisual:id=>id===spellId});
    const loops=play(spellId,restored[0].facts);
    assert.deepEqual(loops.layers.map(l=>l.targetId),["b"]);
    const after=play(spellId,buffEvent(action,"command").facts,[a]);
    assert.equal(after.layers.length,1);
    assert.ok(after.layers[0].oneShot);
    assert.equal(play(spellId,{},[a],{mode:"end"}).layers.length,0);
  });
}

test("Caduta morbida · la scala dei due ritratti si riassorbe senza toccare la posizione",()=>{
  const event=play("feather-fall",{applied:["a","b"]});
  const all=[caster,a,b],copy=structuredClone(all);
  const tracks=portraitMotion(event,event.layers,all);
  assert.deepEqual(event.layers.map(l=>tracks.get(l)[0].keys),[
    [[0,0,0,1,1.31],[71,0,0,1,1]],[[0,0,0,1,1.31],[102,0,0,1,1]],
  ]);
  assert.equal(portraitMotion({...event,eventId:"rehydrate:abcd"},event.layers,all).size,0);
  assert.deepEqual(all,copy);
});

test("Pelle coriacea · mantiene il fotogramma finale sulla creatura e non ricresce al rientro",()=>{
  const {result,facts}=cast("barkskin");
  const live=play("barkskin",facts);
  assert.ok(live.layers.every(l=>l.hold && l.persistent && l.attachedTo==="target"));
  const [effect]=activeMatchedVisualLifecycles(items(result),{isSpellVisual:id=>id==="barkskin"});
  assert.ok(play("barkskin",effect.facts).layers.every(l=>l.restored));
});

test("Previsione · reazione al solo attacco registrato, nessun automatismo sull’esito",()=>{
  const {result,facts}=cast("foresight");
  const token=items(result).find(i=>i.id==="a");
  assert.equal(play("foresight",facts),null);
  for (const outcome of ["miss","hit","critical"]) {
    const action=buffDanger(token,{outcome},"roll",{status:"applied"});
    assert.equal(action.facts.cue,"danger");
    assert.equal(play("foresight",action.facts,[a]).layers[0].effect.asset,"/vfx/s-rev-future-A.webm");
  }
  assert.equal(buffDanger(token,{outcome:"failed"},"save",{status:"applied"}),null);
  assert.equal(buffDanger(token,{outcome:"hit"},"roll",{status:"applied",duplicate:true}),null);
  assert.equal(foresightPose(0,3,100).opacity,0);
  assert.equal(foresightPose(12,3,100).x,-36);
  assert.equal(foresightPose(28,3,100).opacity,0);
});
