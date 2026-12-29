import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { buildMatchedVisualEvent, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles, rehydrationLayers, zoneVisualMetadata, EMBERS_ZONE_VISUAL_KEY } from "../src/embersVisualRehydrationCore.js";
import { directionFor } from "../src/spellDirection.js";
import { receiverViews } from "../src/visualAudience.js";

const spellId = "phb2014-allucinazione-di-forza";
const caster = { id:"creator", center:{ x:75, y:75 }, diameter:150, createdUserId:"owner" };
const target = { id:"subject", center:{ x:1275, y:525 }, diameter:300, createdUserId:"receiver" };
const preview = { type:"square", start:{ x:300, y:150 }, end:{ x:600, y:450 }, dpi:150 };
const center = { x:450, y:300 };
const context = { spellId, casterId:caster.id, caster, sceneDpi:150, targetIds:[target.id], targets:[target],
  lifecycleId:"illusion", zoneId:"area", preview };
const cast = (facts, extra) => buildMatchedVisualEvent({ ...context, facts, ...extra });
const failed = { outcomes:{ subject:"failed" } };
const score = directionFor(spellId);

test("Phantasmal Force places its private vision at the square, irrespective of token size", () => {
  const event = cast(failed);
  assert.equal(event.layers.length, 1);
  const [layer] = event.layers;
  assert.equal(layer.effect.asset, "/vfx/p-vision-A.webm");
  assert.deepEqual([layer.anchor,layer.attachedTo,layer.targetId,layer.persistent], ["area","zone","subject",true]);
  const plan = matchedVisualLayerPlan(layer,150);
  assert.deepEqual(plan.position,center);
  assert.equal(plan.scale,1);
  const [view] = receiverViews(score,event,[caster,target]);
  assert.equal(view.remote,null);
  assert.deepEqual(view.players,["receiver"]);
  assert.deepEqual(view.personal.layers,[layer]);
  assert.equal(receiverViews(score,event,[caster,{...target,visible:false}])[0].personal,null);
});

test("A passed, immune or unknown save cannot create a vision, nor can a missing placement", () => {
  for (const result of ["passed","immune",undefined]) assert.equal(cast({outcomes:{subject:result}}),null);
  assert.equal(cast(failed,{preview:null}),null);
  assert.equal(cast(failed,{mode:"end"}).layers.length,0);
  const other = { ...target,id:"other",createdUserId:"second" };
  const event = cast({outcomes:{subject:"failed",other:"passed"}},{targets:[target,other],targetIds:["subject","other"]});
  const views = receiverViews(score,event,[caster,target,other]);
  assert.deepEqual(views.filter(v=>v.personal).map(v=>v.players),[["receiver"]]);
});

test("Rejoining recovers the committed square, not the subject's new location, and never replays damage", () => {
  const zoneMetaKey = ID + "/spellStaticZone";
  const meta = {spellId,instanceId:"illusion",casterId:caster.id};
  const moved = {...target,center:{x:1725,y:825},metadata:{[ID + "/meta"]:{[ID + "/spells"]:[meta]}}};
  const zone = {id:"area", metadata:{[zoneMetaKey]:meta,[EMBERS_ZONE_VISUAL_KEY]:zoneVisualMetadata({preview})}};
  const [active] = activeMatchedVisualLifecycles([caster,moved,zone],{zoneMetaKey,isSpellVisual:id=>id===spellId});
  assert.equal(active.zoneId,"area");
  const event = cast({restored:active.targetIds},{preview:active.preview,targets:[moved]});
  const loops = rehydrationLayers(event.layers,{hasPreview:true});
  assert.deepEqual(loops.map(l=>[l.center,l.delay,l.targetId]),[[center,0,"subject"]]);
  assert.deepEqual(rehydrationLayers(event.layers,{hasPreview:true,shown:loops}),[]);
  assert.deepEqual(rehydrationLayers(event.layers,{hasPreview:false}),[]);
  const strike = cast({cue:"turn"},{preview:null,targets:[moved],zoneId:""});
  assert.deepEqual(strike.layers.map(l=>[l.effect.asset,l.center,l.attachedTo,l.targetId,l.persistent]),
    [["/vfx/p-sting-A.webm",moved.center,"target","subject",false]]);
  assert.deepEqual(rehydrationLayers(strike.layers,{hasPreview:true}),[]);
});

test("Owlbear rebuilds a private vision only from its area and an active spell on the subject", () => {
  const zoneMetaKey = ID + "/spellStaticZone", meta = {spellId,instanceId:"illusion",casterId:caster.id};
  const source = {...caster,metadata:{[ID + "/meta"]:{
    [ID + "/spells"]:[{...meta,castContext:{staticZoneOwner:true}}],
    [ID + "/concentration"]:{[spellId]:{...meta,targets:[caster.id,target.id]}}
  }}};
  const zone = {id:"area", metadata:{[zoneMetaKey]:meta,[EMBERS_ZONE_VISUAL_KEY]:zoneVisualMetadata({preview})}};
  const recover = (spell,root=zone) => {
    const subject = {...target,metadata:{[ID + "/meta"]:{[ID + "/spells"]:spell?[spell]:[]}}};
    const [active] = activeMatchedVisualLifecycles([source,subject,root],{zoneMetaKey,isSpellVisual:id=>id===spellId});
    if (!active) return null;
    return buildMatchedVisualEvent({...active, caster:source,sceneDpi:150,
      targets:[source,subject].filter(t=>active.targetIds.includes(t.id))});
  };
  const event = recover(meta);
  assert.deepEqual(event?.targetIds,[target.id]);
  assert.deepEqual(event.layers.map(l=>[l.center,l.targetId]),[[center,target.id]]);
  for (const invalid of [null,{...meta,active:false},{...meta,instanceId:"elsewhere"},
    {...meta,casterId:"another"},{...meta,castContext:{staticZoneOwner:true}}])
    assert.equal(recover(invalid),null);
  assert.equal(recover(meta,{}),null);
});
