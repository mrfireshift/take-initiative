import test from "node:test";
import assert from "node:assert/strict";
import { followLocalGesture, prepareLocalGesture } from "../src/catalogueGesturesPlayback.js";

function localOverlay(id,x=0) {
  return { id, type:"IMAGE", position:{ x,y:0 }, image:{ url:"/vfx/s-earth-bind-A.webm",mime:"video/webm" },opacity:1 };
}

function fakeScene(items) {
  return { calls:[], async updateItems(ids,edit) {
    this.calls.push([...ids]);
    edit(items.filter(item => ids.includes(item.id)));
  } };
}

test("Owlbear — one local update for two stars. Keep native motion, stop at removal", async t => {
  t.mock.timers.enable({ apis:["Date","setTimeout"],now:1000 });
  const a = localOverlay("star-1"), b = localOverlay("star-2"), token = localOverlay("token",500);
  const local = fakeScene([a,b,token]);
  const base = degrees => ({ orbit:{ radius:100,degrees,speed:90 },offsetMs:300 });
  const stops = [a,b].map((item,i) => {
    const layer = base(180*i);
    prepareLocalGesture(item,layer);
    return followLocalGesture(local,item.id,layer,2400,1000,()=>true);
  });
  assert.equal(a.position.x,100);
  assert.equal(b.position.x,-100);
  assert.ok(a.image.url.endsWith("#t=0.3"));
  a.position.x += 50; b.position.x += 50;
  t.mock.timers.tick(1000);
  await Promise.resolve();
  assert.deepEqual(local.calls,[["star-1","star-2"]]);
  assert.ok(Math.abs(a.position.x-50) < 1e-6 && Math.abs(a.position.y-100) < 1e-6);
  assert.ok(Math.abs(b.position.x-50) < 1e-6 && Math.abs(b.position.y+100) < 1e-6);
  assert.deepEqual(token,localOverlay("token",500));
  for (const stop of stops) stop();
  t.mock.timers.tick(200);
  assert.equal(local.calls.length,1);
});

function documentFixture(t) {
  const prior = globalThis.document;
  const video = { videoWidth:416,videoHeight:416,
    removeAttribute(key) { delete this[key]; },load() { this.closed=true; } };
  globalThis.document = {
    createElement(tag) {
      if (tag === "video") return video;
      return { getContext:()=>({ clearRect(){},drawImage(){} }),toDataURL:()=> "frame:"+video.currentTime };
    },
  };
  t.after(() => { if (prior === undefined) delete globalThis.document; else globalThis.document = prior; });
  return video;
}

test("Owlbear — held frame and restored poster come from the original clip, release decoder on completion", async t => {
  t.mock.timers.enable({ apis:["Date","setTimeout"],now:1000 });
  const video = documentFixture(t), item = localOverlay("item"), local = fakeScene([item]);
  for (const restored of [false,true]) {
    const layer = { hold:true,restored,effect:{ asset:"/vfx/s-earth-bind-A.webm" } };
    video.closed = false;
    prepareLocalGesture(item,layer);
    assert.equal(item.opacity,restored ? 0 : 1);
    const stop = followLocalGesture(local,item.id,layer,41000/30,Date.now(),()=>true);
    video.onloadedmetadata();
    assert.ok(Math.abs(video.currentTime-1.35)<1e-6);
    video.onseeked();
    if (!restored) {
      assert.equal(local.calls.length,0);
      t.mock.timers.tick(1340);
    }
    await Promise.resolve();
    assert.equal(item.image.mime,"image/png");
    assert.equal(item.opacity,1);
    assert.ok(video.closed);
    stop();
  }
  assert.equal(local.calls.length,2);
});

test("Owlbear — reverse skips late frames, becomes visible after loading, cancellation ends writes", async t => {
  t.mock.timers.enable({ apis:["Date","setTimeout"],now:1000 });
  const video = documentFixture(t), item = localOverlay("item"), local = fakeScene([item]);
  const layer = { reverse:true,effect:{ asset:item.image.url } };
  prepareLocalGesture(item,layer);
  assert.equal(item.opacity,0);
  const stop = followLocalGesture(local,item.id,layer,41000/30,1000,()=>true);
  t.mock.timers.tick(75);
  video.onloadedmetadata();
  const first = video.currentTime;
  video.onseeked();
  await Promise.resolve();
  assert.equal(item.opacity,1);
  t.mock.timers.tick(120);
  assert.ok(video.currentTime < first);
  video.onseeked();
  await Promise.resolve();
  assert.equal(local.calls.length,2);
  stop();
  t.mock.timers.tick(1500);
  assert.equal(local.calls.length,2);
  assert.ok(video.closed);
});
