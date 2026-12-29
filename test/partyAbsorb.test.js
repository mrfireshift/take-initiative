import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {absorbId, absorbedCharge, absorbedRelease} from "../src/partyAbsorb.js";
import {buildMatchedVisualEvent} from "../src/embersMatchedVisualCore.js";
import {activeMatchedVisualLifecycles} from "../src/embersVisualRehydrationCore.js";

const caster={id:"m",center:{x:120,y:150},diameter:150};
const target={id:"t",center:{x:270,y:150},diameter:150};
function layers(placementChoice,cue="") {
  return buildMatchedVisualEvent({spellId:absorbId,caster,casterId:"m",targets:[target],targetIds:["t"],placementChoice,
    sceneDpi:150,facts:{cue}})?.layers || [];
}
for(const [choice,element] of Object.entries({acido:"acid",freddo:"cold",fulmine:"lightning",fuoco:"fire",tuono:"thunder"})){
  test("Assorbire Elementi · "+choice,()=>{
    const spell={spellId:absorbId,instanceId:"cast",casterId:"m",active:true};
    const item={id:"m",metadata:{[ID+"/meta"]:{[ID+"/spells"]:[spell],conditions:{instances:[
      {parentEffectId:"other",effectId:"next-melee-hit-fuoco"},
      {parentEffectId:"cast",effectId:"next-melee-hit-"+choice,spellId:absorbId},
    ]}}}};
    assert.equal(absorbedCharge(item,spell),element);
    const recovered=activeMatchedVisualLifecycles([item],{isSpellVisual:()=>true}).find(s=>s.spellId===absorbId);
    assert.equal(recovered.placementChoice,element);
    const attack=absorbedRelease(item,{type:"slashing"});
    assert.equal(attack,element);
    assert.deepEqual(layers(choice).map(l=>l.effect.asset),["intake","charge"].map(k=>"/vfx/p-"+k+"-"+element+"-B.webm"));
    assert.deepEqual(layers(attack,"hit").map(l=>[l.effect.asset,l.targetId]),[["/vfx/p-release-"+element+"-B.webm","t"]]);
    assert.deepEqual(layers(choice,"miss"),[]);
  });
}
test("Una variante non confermata non viene resa come fuoco",()=>{
  assert.deepEqual(layers(""),[]);
  assert.deepEqual(layers("poison","hit"),[]);
});
