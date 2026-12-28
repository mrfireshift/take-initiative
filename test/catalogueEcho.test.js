import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import { buildMatchedVisualEvent, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles } from "../src/embersVisualRehydrationCore.js";
import { chill, holdsBeacon } from "../src/catalogueBellFacts.js";
import { catalogueFacts } from "../src/catalogueFacts.js";
import { areaVisualFacts } from "../src/partyResults.js";
import { publicRays } from "../src/visualAudience.js";
import { attackVisualResult } from "../src/catalogueAttack.js";

const caster={id:"wizard",center:{x:50,y:50},diameter:100};
const actors=["a","b"].map((id,i)=>({id,diameter:100,center:{x:250,y:150*i+50}}));
const source={spellId:chill,casterId:"wizard",targetIds:["a","b"],instanceId:"cast",outcomes:{a:"miss",b:"hit"}};
const build = (facts,extra={})=>buildMatchedVisualEvent({...source,targets:actors,caster,
  lifecycleId:"cast",eventId:"opening",sceneDpi:100,facts,...extra});
const pill={id:"cold",sourceId:"wizard",targetId:"b",spellId:chill,condition:"Niente recupero PF",effectId:"healing-blocked"};
const condition = (linked=false)=>({
  id:"b",before:{conditions:[],spells:[]},after:{conditions:[linked?{...pill,parentEffectId:"cast"}:{...pill}],
    spells:linked?[{instanceId:"cast",spellId:chill,casterId:"wizard"}]:[]},
});
const factsFor=change=>catalogueFacts(source,{status:"applied",changes:[change]});
const actor=(change,visible=true)=>({id:"b",layer:"CHARACTER",visible,metadata:{
  [ID+"/meta"]:{conditions:{instances:change.after.conditions},[ID+"/spells"]:change.after.spells},
}});

test("Tocco R2 interrompe il mancato prima della presa. Una sola giunzione sul secondo bersaglio",()=>{
  const change=condition(), facts=factsFor(change);
  const event=build(facts);
  assert.deepEqual(event.layers.map(l=>[l.targetId,l.persistent,l.effect.asset,Math.round(l.delay*.03)]),[
    ["a",false,"/vfx/s-echo-reach-R.webm",0],
    ["b",false,"/vfx/s-echo-reach-R.webm",0],
    ["b",true,"/vfx/s-echo-clasp-R.webm",57],
  ]);
  const [miss,reach,grip]=event.layers;
  assert.equal(miss.duration,1100);
  assert.equal(miss.fadeOutMs,400);
  assert.equal(miss.quiet,true);
  assert.equal(grip.fadeOutMs,14*1000/30);
  const film=matchedVisualLayerPlan(reach,100);
  assert.equal(film.duration,grip.delay);
  assert.equal(film.width,400);
  assert.equal(film.scale,1);
  assert.deepEqual(film.position,actors[1].center);
  assert.equal(grip.beacon,pill.id);
  const allowed=publicRays(event,[caster,actors[0],actor(change,false)].map(t=>({visible:true,layer:"CHARACTER",...t})));
  assert.deepEqual(allowed.targetIds,["a"]);
  assert.deepEqual(allowed.layers,[miss]);
  assert(!JSON.stringify(allowed).includes('"cold"'));
});

test("Il ciclo richiede un blocco delle cure attivo. Un vecchio segno o una duplicazione non basta",()=>{
  for (const linked of [true,false]){
    const change=condition(linked), token=actor(change);
    assert(holdsBeacon(token,"cold",chill));
    assert(!holdsBeacon(token,"cold"));
    const snapshot=()=>activeMatchedVisualLifecycles([token],{isSpellVisual:id=>id===chill});
    const rows=snapshot();
    assert.equal(rows.length,1);
    assert.equal(rows[0].lifecycleId,linked?"cast":"cold:film");
    const resume=build(rows[0].facts,{targetIds:rows[0].targetIds});
    assert.deepEqual(resume.layers.map(l=>[l.targetId,l.effect.asset,l.delay]),[["b","/vfx/s-echo-clasp-R.webm",0]]);
    const duplicate=catalogueFacts(source,{status:"applied",duplicate:true,changes:[change]});
    assert.equal(build(duplicate),null);
    assert.deepEqual(factsFor({...change,before:change.after}).applied,[]);
    if(linked) {
      const compact=attackVisualResult(change);
      assert.deepEqual(compact,{attackVisual:{clasp:{id:"cold",instanceId:"cast"}}});
      assert.deepEqual(factsFor({id:"b",...compact}),factsFor(change));
      compact.attackVisual.clasp.instanceId="other";
      assert.deepEqual(factsFor({id:"b",...compact}).applied,[]);
    }
    change.after.conditions[0].active=false;
    assert(!holdsBeacon(token,"cold",chill));
    assert.equal(snapshot().length,0);
    assert(!build(factsFor(change)).layers.some(l=>l.persistent));
  }
});

test("Il risultato di ciascun attacco Raddoppiato ha precedenza su una scelta globale",()=>{
  const plan={spell:{id:chill},spellInstanceId:"cast",caster,matchedVisualContext:{targetIds:["a","b"]},
    command:{targeting:{targetIds:["a","b"]},outcomes:{attack:"hit",attacks:[{id:"b",outcome:"critical"},{id:"a",outcome:"miss"}]}}};
  const facts=areaVisualFacts(plan,{status:"applied",changes:[condition()]});
  assert.deepEqual(facts.applied,["b"]);
  assert.equal(facts.outcomes.b,"critical");
  assert.equal(facts.outcomes.a,"miss");
});
