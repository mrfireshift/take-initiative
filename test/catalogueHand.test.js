import test from "node:test";
import assert from "node:assert/strict";
import { handLayers } from "../src/catalogueHand.js";
import { handMotion } from "../src/platform/vtt/portraitHand.js";
import { buildMatchedVisualEvent, matchedVisualAssetUrls, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { directionFor } from "../src/spellDirection.js";

const center={x:75,y:90}, target={x:75,y:315}, dpi=150;
const layers=(cue,size=1)=>handLayers({cue,size,center,target,dpi,handId:"hand",targetId:"ogre"});
const phases=items=>items.map(l=>[l.effect.asset.slice(12,-7),Math.round(l.delay*.03),l.persistent]);
test("R7 never emits an idle over a not-yet-created piece and preloads no old effects",()=>{
  assert.equal(directionFor("arcane-hand").phases.length,32);
  assert.deepEqual(matchedVisualAssetUrls(),[]);
  const unconfirmed=buildMatchedVisualEvent({spellId:"arcane-hand",casterId:"c",sceneDpi:dpi,
    preview:{type:"circle",start:center,end:target,dpi},eventId:"before"});
  assert(!unconfirmed?.layers?.length);
  assert.deepEqual(phases(layers("invoca")),[["invoca",0,false],["vigile",34,true]]);
  assert.deepEqual(phases(layers("interponi")),[["interponi",0,false],["riparo",29,true]]);
  for(const name of ["vigile","volo","riparo"])assert.deepEqual(phases(layers(name)),[[name,0,true]]);
  for(const name of ["libera","frantuma","finisce","resiste","spingi","scarto"])assert.deepEqual(phases(layers(name)),[[name,0,false]]);
});
for(const size of [1,2,3])test("R7 contact and failed grasp for size "+size,()=>{
  const tag=size===1?"":String(size);
  for(const [cue,at] of [["afferra",35],["stritola",37]]){
    const sequence=layers(cue,size);
    assert.deepEqual(phases(sequence),[[cue+tag,0,false],["presa"+tag,at,true]]);
    for(const layer of sequence){
      const plan=matchedVisualLayerPlan(layer,dpi);
      assert.equal(plan.scale,1);assert.equal(plan.rotation,90);
      assert.deepEqual(plan.position,center);assert.equal(layer.targetId,"hand");
      assert.equal(layer.pose,"replace");assert.equal(plan.width,960);
    }
  }
  for(const cue of ["sfugge","lascia","fallita","presa"]){
    const sequence=layers(cue,size);
    assert.deepEqual(phases(sequence),[[cue+tag,0,cue==="presa"]]);
    if(cue==="fallita")assert.equal(Math.round(matchedVisualLayerPlan(sequence[0],dpi).duration*.03),56);
  }
});
test("R7 dodges use the right footprint, direction and a local return",()=>{
  for (const [cue,size,frame,x,y] of [["fallita",1,35,.64,.93],["fallita",2,35,.33,.89],["fallita",3,35,.33,.89],
      ["sfugge",1,24,.77/2,-.68/2],["sfugge",2,24,.37/2,-.76/2],["sfugge",3,24,.37/2,-.76/2]]) {
    const [track]=handMotion(layers(cue,size)[0]);
    assert(Math.abs(track.keys[frame][1]+dpi*y)<.001);
    assert(Math.abs(track.keys[frame][2]-dpi*x)<.001);
    assert.equal(Math.hypot(...track.keys.at(-1).slice(1,3)),0);
  }
});
test("R7 hit aligns at F17 and moves the portrait alone",()=>{
  for(const cue of ["pugno","critico"]){
    const [fist,contact]=layers(cue);
    assert.equal(contact.effect.asset,"/vfx/s-hand-"+(cue==="pugno"?"urto":"critico")+"-A.webm");
    assert.equal(contact.targetId,"ogre");assert.deepEqual(contact.center,target);
    assert.equal(Math.round((contact.delay+contact.effect.accentMs)*.03),17);
    assert.equal(fist.effect.accentMs,17*1000/30);
    assert.deepEqual(handMotion(fist),[]);
    const [track]=handMotion(contact);
    assert.equal(track.id,"ogre");
    assert.equal(track.keys[3][2],0);
    assert(track.keys[5][2]>0 && track.keys[5][4]<1);
  }
  assert.deepEqual(handMotion(layers("scarto")[0]),[]);
  assert(handMotion(layers("spingi")[0])[0].keys.every(k=>k[1]===0&&k[2]===0));
  assert.deepEqual(target,{x:75,y:315});
});
