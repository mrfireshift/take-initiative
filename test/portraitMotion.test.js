import test from "node:test";
import assert from "node:assert/strict";
import { portraitMotion } from "../src/platform/vtt/portraitMotion.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { buildSceneTokenLooks, tokenLookKindForItem, visualTransitionCueFromEvent } from "../src/tokenLooksCore.js";
import { ID } from "../src/constants.js";

const caster = { id:"self",center:{x:120,y:150},diameter:150 };
const target = { id:"other",center:{x:420,y:150},diameter:150 };
const event = { type:"embers-matched",eventId:"cast",lifecycleId:"l1",mode:"start",
  casterId:caster.id, targetIds:[target.id], caster,targets:[target],sceneDpi:150 };
const actors = [caster,target];
const jump = (spellId, at) => buildMatchedVisualEvent({ ...event,spellId,targetIds:[],targets:[],
  preview:{ type:"circle",start:target.center,destination:target.center,origin:caster.center },
  facts:{moved:at} });
const asTarget = row => ({ id:target.id,layer:"CHARACTER",metadata:{[ID+"/meta"]:{[ID+"/spells"]:[row]}} });

test("a change of portrait stays local, uses the family mask and never replays on return to a scene", () => {
  const shape = (spellId, clip, mode = "start", eventId = "cast") => {
    const layer = { effectId:"s-" + clip, attachedTo:spellId==="shapechange"?"caster":"target", targetId:target.id };
    return portraitMotion({...event,mode,eventId,spellId},[layer],actors).get(layer)?.[0];
  };
  const entry = shape("polymorph","illusion-silk-A");
  const exit = shape("polymorph","metamorphosis-release-B","end");
  const arising = shape("animal-shapes","metamorphosis-release-B","end");
  assert.equal(entry.id,target.id);
  assert.deepEqual([entry.transition.from,entry.transition.to],[16,37]);
  assert.deepEqual([exit.transition.from,exit.transition.to],[2,23]);
  assert.equal(entry.transition.mask,exit.transition.mask);
  assert.notEqual(entry.transition.mask,arising.transition.mask);
  assert.equal(atob(arising.transition.mask).length, arising.transition.side**2);
  assert.equal(shape("shapechange","metamorphosis-turn-A").id,caster.id);
  assert.equal(shape("polymorph","illusion-silk-A","start","rehydrate:scene"),undefined);
  assert.equal(shape("xanathar-trasformazione-di-tenser","illusion-silver-B","end"),undefined);
  const eventInGame=buildMatchedVisualEvent({...event,spellId:"polymorph",facts:{forms:[{id:target.id,span:2}]}});
  assert.equal(eventInGame.layers.length,1);
  assert.equal("transition" in eventInGame.layers[0],false);
  assert(!JSON.stringify(eventInGame).includes(entry.transition.mask));
});

test("the two silver veils follow one committed trip, with the correct local frames", () => {
  for (const [id,from,out,enter,back] of [["misty-step",12,17,21,25], ["xanathar-passo-remoto",9,13,17,21]]) {
    const e = jump(id,true), found = portraitMotion(e,e.layers,actors);
    assert.equal(found.size,1);
    const [actor] = found.get(e.layers[0]);
    assert.equal(actor.id,caster.id);
    assert.equal(actor.keys[from][3],1);
    assert.equal(actor.keys[out][3],0);
    assert.equal(actor.keys[enter][3],0);
    assert.equal(actor.keys[back][3],1);
    const landed = [{...caster,center:target.center}];
    const arrived = portraitMotion(e,e.layers,landed).get(e.layers[0])[0];
    assert.deepEqual(arrived.keys[from].slice(1),[-300,0,1]);
    assert.deepEqual(arrived.keys[back].slice(1),[0,0,1]);
    assert.equal(jump(id,false),null);
    assert.equal(portraitMotion(e,e.layers,[{...caster,center:{x:0,y:55}}]).size,0);
  }
});

test("no track without the local actors, after undo, during a real slide or from packet keys", () => {
  const e = jump("misty-step",true);
  const old = structuredClone(e), live = structuredClone(actors);
  assert.equal(portraitMotion(e,e.layers,[]).size,0);
  assert.equal(portraitMotion(e,[e.layers[0]],actors).size,0);
  for (const id of ["rehydrate:scene:1","x:rehydrate:3","personal:cast"]) {
    assert.equal(portraitMotion({...e,eventId:id},e.layers,actors).size,0);
  }
  assert.equal(portraitMotion(e,[...e.layers,{slide:{id:caster.id}}],actors).size,0);
  assert.equal(portraitMotion(e,[{effectId:"other",portraitMotion:[{id:caster.id,keys:[[0,1,1],[10,4,0]]}]}],actors).size,0);
  assert.deepEqual(e,old);
  assert.deepEqual(live,actors);
});

test("a spirit fades at its own entrance. The summoner and later rehydration are untouched", () => {
  const layer = { effectId:"s-summoning-ghost-A--arrival",targetId:target.id };
  const tracks = portraitMotion(event,[layer],actors);
  assert.deepEqual(tracks.get(layer).map(x=>x.id),[target.id]);
  assert.equal(tracks.get(layer)[0].keys[23][3],0);
  assert.equal(tracks.get(layer)[0].keys[31][3],1);
  assert.equal(portraitMotion(event,[{...layer,targetId:caster.id}],actors).size,0);
  assert.equal(portraitMotion(event,[{...layer,restored:true}],actors).size,0);
  assert.equal(portraitMotion(event,[layer],[caster]).size,0);
});

test("a banishment, blink or maze follows the confirmed state and exact passage window", () => {
  for (const [spellId,clip,offset,duration,back,reveal] of [
    ["banishment","ti-banishment-0",12,11,"ti-banishment-1",23],
    ["blink","s-spatial-phase-B",6,5,"s-spatial-resume-B",8],
    ["maze","s-spatial-labyrinth-A",24,5,"s-spatial-egress-A",17],
  ]) {
    const row={spellId,instanceId:"live",castContext:{blink:{plane:"ethereal"}}};
    const item=asTarget(row);
    assert.equal(tokenLookKindForItem(item),"absent");
    assert.deepEqual(buildSceneTokenLooks([item]),[{id:target.id,kind:"absent",durationMs:0}]);
    assert.equal(tokenLookKindForItem({...item,attachedTo:caster.id}),null);
    assert.notEqual(tokenLookKindForItem(asTarget({...row,active:false})),"absent");
    const cueOf=(effectId,mode)=>visualTransitionCueFromEvent({...event,mode,spellId,startAt:1100,
      layers:[{effectId:effectId+"--0",targetId:target.id,delay:170}]},50);
    const intro=cueOf(clip,"start"), outro=cueOf(back,"end");
    assert.deepEqual(intro.targetIds,[target.id]);
    assert.equal(intro.at,1270+offset*1000/30);
    assert.equal(intro.durationMs,duration*1000/30);
    assert.equal(outro.at,1270+reveal*1000/30);
    assert.equal(outro.mode,"end");
    const clean=asTarget({...row,active:false,castContext:{}});
    assert.equal(buildSceneTokenLooks([clean],{now:outro.expiresAt+1,cues:{other:outro}}).some(x=>x.kind==="absent"),false);
  }
});
