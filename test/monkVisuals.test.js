import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { ID } from "../src/constants.js";
import * as M from "../src/monkOptions.js";
import { monkScores, DEFLECT, FLURRY, STUN } from "../src/monkScores.js";
import { monkStrikes, monkReactions } from "../src/monkVisuals.js";
import { monkLoops, windStep, wind, tranquilityLoops } from "../src/monkVisualState.js";
import { buildMatchedVisualEvent, EMBERS_MATCHED_CLASS_FEATURE_IDS, isMatchedClassFeatureVisual,
  matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { flightPose, flightPath } from "../src/flight.js";

const at = (id,x,y=0)=>({id,center:{x,y},diameter:160});
const monk=at("m",0), enemy=at("t",320), point={x:480,y:50};
const preview={type:"circle",start:point,destination:point,origin:monk.center};
function build(spellId,facts={},targets=[enemy],area=null,mode="start") {
  return buildMatchedVisualEvent({spellId,casterId:"m",caster:monk,targets,targetIds:targets.map(t=>t.id),
    eventId:"roll",lifecycleId:"state",sceneDpi:160,facts,preview:area,mode})?.layers || [];
}
const names = layers=>layers.map(layer=>layer.effect.asset.split("/").pop().replace(/^f-monk-|-[ABR]\.webm$/g,""));
const close = (x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+" vs "+y);
const projected = (layer,frame)=>flightPose(layer.flight,frame*1000/30);

test("Monaco · catalogo completo, risorse condivise, nessuna variante provvisoria",()=>{
  assert.equal(monkScores.length,26);
  assert.deepEqual(new Set(EMBERS_MATCHED_CLASS_FEATURE_IDS.filter(id=>id.startsWith("monaco-"))),
    new Set([...monkScores.map(s=>s.id),M.QUICK_HEAL]));
  const clips = new Set();
  for (const score of monkScores) {
    assert.ok(score.visibleOnly && score.party && isMatchedClassFeatureVisual(score.id));
    for (const p of score.phases) {
      assert.equal(p.dpi,160);
      assert.ok(existsSync(new URL("../public/vfx/"+p.clip+".webm",import.meta.url)),p.clip);
      if (p.clip!=="f-freed-B") clips.add(p.clip);
    }
    const layers = build(score.id,{rotation:0},score.id===M.SWAY?[at("a",-160),enemy]:[enemy],preview);
    assert.ok(layers.length,score.name);
    for (const l of layers) {
      assert.equal(l.slide,undefined);
      assert.ok(matchedVisualLayerPlan(l,160).url.endsWith(".webm"),l.effectId);
      if (l.flight) {
        const {path}=flightPath(l.flight);
        assert.ok(path.length<=64 && path.every(f=>[f.x,f.y,f.rotation].every(Number.isFinite)));
      }
    }
  }
  assert.equal(clips.size,47);
});

test("Raffica · solo i colpi confermati, anche con due bersagli o più modificatori",()=>{
  const base={mode:"flurry",outcome:"hit",onId:"t"};
  const hit = props=>monkStrikes({...base,...props});
  assert.deepEqual(hit({outcome:"miss"}),[]);
  assert.deepEqual(hit({outcome:"immune"}),[]);
  for (const [hits,name] of [[1,"raffica-diretto"],[2,"raffica-incrocio"]]) {
    const [entry]=hit({hits});
    assert.equal(entry.featureId,FLURRY);
    const layers=build(FLURRY,{element:entry.element},[at("victim",hits===1?-320:480)]);
    assert.deepEqual(names(layers),[name]);
    assert.equal(layers[0].targetId,"victim");
    close(projected(layers[0],hits===1?9:10).x,hits===1?-320:480);
  }
  const stun={featureId:STUN,effect:{applied:true}};
  assert.deepEqual(hit({activations:[stun]}),[]);
  assert.equal(hit({activations:[{featureId:STUN,effect:{applied:false}}]})[0].featureId,FLURRY);
  const [harm]=hit({activations:[stun,{featureId:M.HARM}]});
  assert.deepEqual(names(build(M.HARM,{element:harm.element})),["dolore"]);
  assert.deepEqual(names(build(M.HARM)),["palmo-dolore","dolore"]);
  assert.deepEqual(hit({mode:"attack",activations:[{featureId:M.PALM}]}),[]);
  assert.deepEqual(names(build(M.PALM,{},[monk])),["tremore"]);
  assert.equal(hit({fiery:true})[0].featureId,M.FANGS);
  assert.deepEqual(names(build(M.FANGS,{cue:"hit"})),["zanne"]);
  assert.deepEqual(names(build(M.ARMS,{cue:"hit"})),["raffica-diretto"]);
});

test("Deviazioni · la sola riduzione non concede una presa o un rilancio",()=>{
  const reaction = {reactionId:"deflect-missiles",amount:6,reactorId:"m",caughtType:"piercing"};
  const show = patch=>monkReactions([{...reaction,...patch}],"t","command");
  assert.deepEqual(show({amount:0}),[]);
  assert.deepEqual(names(build(DEFLECT,show({})[0].facts)),["scarto"]);
  assert.deepEqual(names(build(DEFLECT,show({caught:true})[0].facts)),["presa"]);
  const [back]=monkStrikes({outcome:"hit",returning:true,onId:"t"});
  assert.deepEqual(names(build(back.featureId,{element:back.element})),["rilancio"]);
  const [parry]=show({reactionId:"deflect-energy"});
  assert.deepEqual(names(build(parry.featureId,parry.facts)),["sostegno","devia"]);
  const redirect=build(M.SWAY,{from:"a"},[at("a",-160),enemy]);
  assert.deepEqual(names(redirect),["dirotta","raffica-diretto","secondo-arco"]);
  assert.equal(redirect[1].flight.start.x,-160);
  assert.equal(redirect[1].targetId,"t");
  assert.equal(redirect[2].targetId,"t");
});

test("Sole e discipline · traiettorie e accenti sul punto o sul ricevente effettivo",()=>{
  const [hand,bolt]=build(M.BOLT);
  close(hand.effect.accentMs,bolt.delay+100);
  close(projected(bolt,14).x,320-69.47+69);
  const [,sun,echo]=build(M.BURST,{},[enemy],preview);
  close(projected(sun,18).x,point.x);
  close(projected(sun,18).y,point.y);
  assert.equal(echo.targetId,"t");
  assert.deepEqual(names(build(M.BURST,{},[],preview)),["lancio","sole"]);
  assert.deepEqual(names(build(M.SHIELD,{cue:"hit"})),["dardo","riverbero"]);
  assert.deepEqual(names(build(M.AIR_FIST)),["aria"]);
  assert.deepEqual(names(build(M.AIR_FIST,{outcomes:{t:"failed"}})),["aria","spinta"]);
  assert.deepEqual(names(build(M.WHIP)),["frusta"]);
  assert.deepEqual(build(M.RIVER),[]);
  assert.deepEqual(build(M.RIVER,{},[],preview)[1].center,point);
  assert.deepEqual(build(M.SHADOW_STEP,{},[],preview).map(l=>l.center),[monk.center,point]);
});

test("Cure, ritorno e Passo del Vento · nessuna scia da fermo o fuori turno",()=>{
  assert.deepEqual(names(build(M.HEALING,{},[monk])),["cura"]);
  assert.deepEqual(names(build(M.MERCY_FLURRY)),["soccorso","cura"]);
  assert.deepEqual(names(build(M.ULTIMATE)),["ritorno","rianima","cura"]);
  for(const [id,clip] of [[M.CLOAK,"riappare"],[M.EMPTY_BODY,"inspira"]])
    assert.deepEqual(names(build(id,{},[],null,"end")),[clip]);
  const turn={order:["m"],current:0,round:2};
  const item={position:{x:0,y:160},metadata:{[ID+"/meta"]:{pcAttackState:{monkTurn:{bonus:"wind",turnKey:"2:0:m"}}}}};
  assert.equal(windStep(item,item.position,turn),null);
  assert.equal(windStep(item,monk.center,{...turn,round:3}),null);
  const rotation=windStep(item,monk.center,turn);
  assert.equal(build(wind,{rotation})[0].rotation,90);
  assert.deepEqual(build(wind),[]);
});

test("Tranquillità · la condizione del riposo usa Santuario solo finché attiva",()=>{
  const ward={id:"p",effectId:M.TRANQUILITY,sourceId:"m",type:"automatic"};
  const [entry]=tranquilityLoops([ward],"m");
  assert.deepEqual(names(rehydrationLayers(build(entry.spellId,{},[monk]))),["v-sanctuary-haven"]);
  const item={id:"m",layer:"CHARACTER",metadata:{[ID+"/meta"]:{conditions:{instances:[ward]}}}};
  const restored=()=>activeMatchedVisualLifecycles([item],{isSpellVisual:id=>id==="sanctuary"});
  assert.equal(restored()[0].lifecycleId,entry.lifecycleId);
  ward.active=false;
  assert.deepEqual(restored(),[]);
});

test("Sé Astrale · sovrapposizioni, incapacità, ripristino senza nuovo colpo, luce dello Scudo",()=>{
  const card={characterBuild:[{classId:"monaco",subclassId:"monaco-via-del-se-astrale",level:17}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[M.ARMS,M.VISAGE,M.BODY,M.AWAKENED]};
  const data={initiativeCard:card,hp:12,conditions:{instances:[]}};
  const item={id:"m",layer:"CHARACTER",metadata:{[ID+"/meta"]:data}};
  const pill=id=>({id,effectId:id,sourceId:"m",parentEffectId:"instance:"+id,type:"class-feature"});
  const active=()=>activeMatchedVisualLifecycles([item],{isFeatureVisual:isMatchedClassFeatureVisual}).map(e=>e.featureId);
  data.conditions.instances=[pill(M.VISAGE)];
  assert.deepEqual(active(),[M.VISAGE]);
  data.conditions.instances.push(pill(M.ARMS));
  assert.deepEqual(active(),[M.ARMS,M.BODY]);
  data.conditions.instances.push(pill(M.AWAKENED));
  assert.deepEqual(active(),[M.AWAKENED]);
  assert.deepEqual(names(rehydrationLayers(build(M.AWAKENED))),["braccia-respiro","volto-busto","corpo","risveglio"]);
  data.hp=0;
  assert.deepEqual(active(),[]);
  data.hp=12;
  data.conditions.instances=[pill(M.PALM)];
  assert.deepEqual(active(),[]);
  card.characterBuild[0].subclassId="monaco-via-dell-anima-solare";
  card.enabledClassFeatureIds=[M.SHIELD];
  assert.equal(monkLoops(item)[0].featureId,M.SHIELD);
  data.conditions.instances=[{condition:M.LIGHT_OFF}];
  assert.deepEqual(active(),[]);
});
