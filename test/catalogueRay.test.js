import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { areaVisualFacts } from "../src/partyResults.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles } from "../src/embersVisualRehydrationCore.js";
import { publicRays, independentRays, layerAnchors } from "../src/visualAudience.js";
import { sickness, holdsPoison } from "../src/catalogueRay.js";
const c = {id:"caster",center:{x:75,y:75}};
const a = {id:"a",center:{x:825,y:75}}, b = {id:"b",center:{x:75,y:1950}};
const cast = {spellId:sickness, instanceId:"cast", casterId:c.id};
const poison = {condition:"Avvelenato", parentEffectId:"cast", spellId:sickness};
const active = conditions => ({
  id:"a",metadata:{[ID+"/meta"]:{[ID+"/spells"]:[cast],conditions:{instances:conditions}}},
});
test("A target with a recorded ray needs its own active poison on cast and after reconnect",()=>{
  for (const [conditions,expected] of [
    [[poison],true],[[{...poison,active:false}],false],[[{...poison,parentEffectId:"else"}],false],
    [[],false],[[{...poison,condition:"Prono"}],false],[[{...poison,spellId:"other"}],false],
  ]) {
    const facts = areaVisualFacts({spell:{id:sickness},spellInstanceId:"cast",visualOutcomes:{a:"failed"}},
      {changes:[{id:"a",after:{spells:[cast],conditions}}]});
    assert.deepEqual(facts.applied,expected?["a"]:[]);
    assert.equal(holdsPoison(active(conditions),"cast"),expected);
    const entries = activeMatchedVisualLifecycles([active(conditions)],{isSpellVisual:id=>id===sickness});
    assert.equal(entries.length,expected?1:0);
  }
});
test("Twinned rays show only independently visible endpoints, never their hidden partner or a hidden source",()=>{
  for (const spellId of [sickness,"ray-of-frost","phb2014-dardo-stregato"]) {
    const event=buildMatchedVisualEvent({spellId,eventId:"action",casterId:c.id,caster:c,
      targets:[a,b],targetIds:["a","b"],sceneDpi:150,lifecycleId:"cast",
      facts:{outcomes:spellId===sickness?{a:"failed",b:"passed"}:{a:"hit",b:"miss"},applied:["a"]}});
    assert(independentRays(event));
    assert.deepEqual(publicRays(event,[c,a,b]),event);
    for(const hidden of [{...b,visible:false},{...b,metadata:{[ID+"/meta"]:{conditions:[{condition:"Invisibile"}]}}},null]) {
      const shown=publicRays(event,hidden?[c,a,hidden]:[c,a]);
      assert.deepEqual(shown.targetIds,["a"]);
      assert.deepEqual(shown.layers,event.layers.filter(l=>l.targetId==="a"));
      assert(!JSON.stringify(shown).includes("1950"));
      for(const layer of shown.layers)assert.deepEqual(layerAnchors(event,layer),[c.id,"a"]);
    }
    assert.equal(publicRays(event,[{...c,visible:false},a,b]),null);
    assert.equal(publicRays(event,[c]),null);
    assert.deepEqual(publicRays({...event,layers:[],mode:"end"},[c,b]).targetIds,["b"]);
  }
});
