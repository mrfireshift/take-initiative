import test from "node:test";
import assert from "node:assert/strict";
import { divineMotion } from "../src/platform/vtt/portraitDivine.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { featureDirections } from "../src/spellDirection.js";

const caster = { id:"actor",center:{ x:100,y:100 },diameter:100 };
const a = { id:"a",center:{ x:300,y:150 },diameter:100 };
const b = { id:"b",center:{ x:450,y:200 },diameter:100 };
const pet = { id:"pet",center:{ x:500,y:300 },diameter:100 };
const actorMap = new Map([caster,a,b,pet].map(t => [t.id,t]));
const preview = { type:"circle",start:caster.center,origin:caster.center,destination:pet.center };
const selected = (clip,targets=[a],extra={}) => {
  const score = featureDirections.find(f => f.phases.some(p => p.id === clip));
  assert.ok(score,clip);
  const event = buildMatchedVisualEvent({ spellId:score.id,casterId:caster.id,caster,targets,
    targetIds:targets.map(t=>t.id),sceneDpi:100,eventId:"action",lifecycleId:"activation",preview,...extra });
  assert.ok(event?.layers.some(l => l.effectId === clip),clip);
  return event;
};
function actual(event,layers=event.layers,actors=actorMap) {
  const before = structuredClone({ event,actors });
  const targets = event.targetIds.map(id=>actors.get(id)).filter(Boolean);
  const motion = layers.flatMap(layer => divineMotion({ event,layer,clip:layer.effectId,layers,actors,caster:actors.get(event.casterId),
    targets,target:actors.get(layer.targetId)||targets[0],cell:100 }));
  assert.deepEqual({ event,actors },before,"motion must not write map geometry or event layers");
  assert.equal(new Set(motion.map(t => t.id)).size,motion.length);
  for (const track of motion) {
    assert.ok(actors.has(track.id));
    assert.ok(track.keys.length > 1 && track.keys.length <= 180);
    let at = -1;
    for (const [f,x,y,alpha] of track.keys) {
      assert.ok(f>at && f>=0);
      assert.ok(alpha>=0 && alpha<=1);
      assert.ok(Number.isFinite(x) && Number.isFinite(y));
      if (!layers.some(l => l.effectId === "f-storm-push-A")) {
        assert.equal(x,0);
        assert.equal(y,0);
      }
      at=f;
    }
  }
  return motion;
}
const alpha = (track,f) => track.keys.find(k => k[0]===f)?.[3];
const marks = (track,id,frames) => {
  assert.equal(track.id,id);
  for (const [frame,value] of frames)
    assert.ok(Math.abs(alpha(track,frame)-value) < 1e-8,"alpha at "+frame+" for "+id);
};

test("Bard — only the selected object appears on F42. The console already owns physical pushes", () => {
  const [object] = actual(selected("f-create-B"));
  marks(object,"a",[[0,0],[41.999,0],[42,1]]);
  assert.deepEqual(actual(selected("f-thrust-B")),[]);
});

test("Tempest — confirmed push uses the real bearing over F9–25 and returns by the last frame", () => {
  const event = selected("f-storm-push-A");
  const [pose] = actual(event);
  assert.equal(pose.id,"a");
  const dx = 200, dy = 50;
  for (const [f,length] of [[0,0],[9,0],[13,31.25],[17,100],[25,200],[29,100],[33,0]]) {
    const [,x,y] = pose.keys.find(k=>k[0]===f);
    assert.ok(Math.abs(Math.hypot(x,y)-length)<1e-8);
    assert.ok(Math.abs(dx*y-dy*x)<1e-8);
    assert.ok(x>=0);
  }
  assert.deepEqual(actual(event,event.layers,new Map([["a",a]])),[]);
  assert.deepEqual(actual(event,event.layers.map(l => ({ ...l,slide:{ id:"a" } }))),[]);
});

test("Cleric — the destroyed layers dim their own targets. Ordinary turn does not", () => {
  const event = selected("f-destroyed-A",[a,b]);
  const tracks = actual(event);
  assert.equal(tracks.length,2);
  for (const id of ["a","b"]) marks(tracks.find(t=>t.id===id),id,[[0,1],[19,1],[22,.5],[25,0]]);
  assert.deepEqual(actual(selected("f-turn-A")),[]);
  const live = new Map(actorMap);
  live.delete("a");
  assert.deepEqual(actual(event,event.layers,live).map(t=>t.id),["b"]);
});

test("Trickery — only copies appear and disappear. The caster alone enters and exits the shroud", () => {
  const [copy] = actual(selected("f-double-A-copy"));
  marks(copy,"a",[[8,0],[12,.5],[16,1]]);
  const many = actual(selected("f-double-A-copy",[a,b]));
  for (const id of ["a","b"]) marks(many.find(t=>t.id===id),id,[[10,0],[14,.5],[18,1]]);
  const end = actual(selected("f-undouble-A",[a,b],{ mode:"end" }));
  for (const id of ["a","b"]) marks(end.find(t=>t.id===id),id,[[7,1],[12,0]]);
  marks(actual(selected("f-shroud-A"))[0],"actor",[[23,1],[26,.5],[29,0]]);
  marks(actual(selected("f-unshroud-A",[],{ mode:"end" }))[0],"actor",[[6,0],[11,1]]);
});

test("Peace — reentry uses the shield's own lead. Neither actor is moved", () => {
  const event = selected("f-step-A");
  const [track] = actual(event);
  marks(track,"actor",[[10,1],[12,.5],[14,0],[20,0],[23,.5],[26,1]]);
  assert.deepEqual(actual(event,event.layers.filter(l=>l.effectId!=="f-shield-A")),[]);
  const delayed = event.layers.map(l => l.effectId==="f-shield-A" ? { ...l,delay:l.delay+100 } : l);
  marks(actual(event,delayed)[0],"actor",[[23,0],[29,1]]);
});

test("Grave — read the fallen layer, not the first creature or the one being healed", () => {
  const event = selected("f-soul-A",[a,b],{ facts:{ fallen:"b" } });
  marks(actual(event)[0],"b",[[12,1],[24,.69],[36,.38]]);
});

test("Dreams — either the caster or the selected ally fades out and back once over the two clips", () => {
  for (const other of [false,true]) {
    const event = selected("f-hidden-path-leaves-A"+(other?"-ally":""),other?[a]:[]);
    const [track] = actual(event);
    marks(track,other?"a":"actor",[[10,1],[11,.84375],[12,.5],[14,0],[24,0],[26,.5],[28,1]]);
    assert.deepEqual(actual(event,[event.layers[0]]),[]);
    assert.deepEqual(actual({ ...event,eventId:"rehydrate:scene" }),[]);
  }
});

test("Wildfire — a placement alone never moves enemies. Sacrifice affects only the actual spirit", () => {
  const rise = selected("f-wildfire-rises-A",[a,b]);
  assert.deepEqual(actual(rise),[]);
  const explicit = rise.layers.map(l=>l.effectId==="f-wildfire-rises-A" ? { ...l,targetId:"pet" } : l);
  marks(actual(rise,explicit)[0],"pet",[[0,0],[18,0],[20,.5],[22,1]]);
  const sacrifice = selected("f-wildfire-yields-A",[pet]);
  marks(actual(sacrifice)[0],"pet",[[8,1],[13,.5],[18,0]]);
  const gone = new Map(actorMap);
  gone.delete("pet");
  assert.deepEqual(actual(sacrifice,sacrifice.layers,gone),[]);
  const embers = selected("f-ember-rises-A");
  assert.deepEqual(actual(embers),[]);
  marks(actual(embers,embers.layers.map(l=>({ ...l,targetId:"a" })))[0],"a",[[5,.5],[12,0]]);
});

test("Spores — a hit does not establish a death. Revival starts from the corpse pose", () => {
  assert.deepEqual(actual(selected("f-spores-hit-A")),[]);
  marks(actual(selected("f-infestation-A"))[0],"a",[[0,.38],[28,.38],[32,.69],[36,1]]);
});

test("No duplicate after reload, slide, hidden owner, unidentified creature or unrelated event", () => {
  assert.deepEqual(divineMotion(),[]);
  const event = selected("f-destroyed-A");
  const layer = event.layers.find(l=>l.effectId==="f-destroyed-A");
  assert.equal(actual(event,[layer,{ ...layer }]).length,1);
  for (const extra of [{ restored:true },{ persistent:true },{ targetId:"missing" },{ slide:{ id:"a" } }])
    assert.deepEqual(actual(event,[{ ...layer,...extra }]),[]);
  assert.deepEqual(actual(event,[layer,{ effectId:"other",slide:{ id:"a" } }]),[]);
  assert.deepEqual(actual(event,[layer],new Map([["a",{ ...a,visible:false }]])),[]);
  assert.deepEqual(actual(selected("f-shroud-A"),undefined,new Map([["a",a]])),[]);
  assert.deepEqual(actual(selected("f-nimbus-A",[])),[]);
});
