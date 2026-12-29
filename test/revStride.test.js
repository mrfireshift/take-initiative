import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { mountStride, strideActors, strideDirection } from "../src/revStride.js";
import { strideHistory } from "../src/revStrideInk.js";

const caster = { type: "IMAGE", id:"mage", layer: "CHARACTER" };
const runner = (name = "fox", instance = "cast") => ({
  ...caster, id:name, image:{url:"token.png",width:150,height:150}, grid:{dpi:150}, position:{x:1,y:2},
  metadata:{[ID + "/meta"]:{[ID + "/spells"]:[{spellId:"longstrider",instanceId:instance,casterId:"mage"}]}},
});
const settle = () => new Promise(resolve => setImmediate(resolve));

test("Passo veloce R follows actual beneficiaries, excluding hidden casters and ended casts", () => {
  const cat = runner("cat"), fox = runner();
  assert.equal(strideDirection.dynamic,true);
  assert.deepEqual(strideDirection.phases,[]);
  assert.deepEqual([...strideActors([caster,cat,fox]).keys()],["cat","fox"]);
  assert.equal(strideActors([fox,{...caster,visible:false}]).size,0);
  assert.equal(strideActors([caster,{...fox,visible:false}]).size,0);
  cat.metadata[ID+"/meta"][ID+"/spells"][0].active = false;
  assert.equal(strideActors([caster,cat]).size,0);
});

test("exposure uses 42 causal samples per portrait, resets on stop, reverses and skips jumps", () => {
  const at = strideHistory(), p = (t,x,y=0) => at(t,{x,y},75);
  assert.deepEqual(p(0,0),[]);
  const low = p(30,2), high = p(60,22);
  assert.equal(low.length,42);
  assert.ok(high.every(({x,y})=>x<0 && y===0));
  assert.ok(low[0].alpha < high[0].alpha);
  assert.equal(p(100,22).length,0);
  assert.ok(p(300,22).length===0 && p(333,16,6).every(({x,y})=>x>0 && y<0));
  assert.deepEqual(p(350,550),[]);
  assert.deepEqual(p(560,560),[]);
});

function mock({native=true, delayed=false}={}) {
  const calls = [], local = new Map(), actors = [caster,runner()];
  let nonce = 0, release, epoch = 0;
  const gate = delayed && new Promise(resolve => release = resolve);
  const api = {scene:{
    items:{getItems: async () => actors},
    grid:{getDpi: async () => 150},
    local:{
      async addItems(items) { if (gate) await gate; for (const i of items) local.set(i.id,i); },
      async deleteItems(ids) { for (const id of ids) local.delete(id); },
    },
  }};
  function buildImage() {
    const item = {id:"local-" + nonce++}, builder = {build:() => item};
    for (const key of ["position","layer","attachedTo","disableHit","locked","disableAutoZIndex","metadata"])
      builder[key] = v => {item[key] = v;return builder;};
    return builder;
  }
  const obs = mountStride(api, {buildImage,native,epoch:()=>epoch,enabled:async()=>true,
    ink:(_l,_b,t,dpi) => {
      calls.push(["start",t.id,dpi]);
      return {move(a){calls.push(["move",a.position.x]);},stop(){calls.push(["stop"]);}};
    }});
  return {obs,actors,calls,local,release,next:()=>epoch++};
}

test("VTT marker is local, invisible, single per portrait and recreated after undo or a scene change", async () => {
  const {obs,actors,local,next} = mock();
  const original = structuredClone(actors);
  await settle();
  const marker = [...local.values()][0];
  assert.equal(marker.attachedTo,"fox");
  assert.equal(marker.metadata["take-initiative-vtt/portraitTrail"],1);
  assert.equal(marker.opacity,0);
  assert.equal(marker.disableHit,true);
  obs.observe(actors);await settle();
  assert.equal(local.size,1);
  assert.ok(local.has(marker.id));
  obs.observe(actors,{origin:"undo"});await settle();
  assert.equal(local.size,1);
  assert.ok(!local.has(marker.id));
  next();obs.observe(actors);await settle();
  assert.equal(local.size,1);
  obs.observe([caster]);await settle();
  assert.equal(local.size,0);
  obs.stop();
  assert.deepEqual(actors,original);
});

test("a late add cannot resurrect a trail after dismissal", async () => {
  const {obs,release,local} = mock({delayed:true});
  await settle();
  obs.observe([caster]); release(); await settle();
  assert.equal(local.size,0);
  obs.stop();
});

test("Owlbear only samples supplied positions and closes ink on concealment", async () => {
  const {obs,actors,calls,local} = mock({native:false});
  await settle();
  obs.observe([caster,{...actors[1],position:{x:18,y:0}}]);
  obs.observe([caster,{...actors[1],visible:false}]);
  assert.deepEqual(calls,[["start","fox",150],["move",18],["stop"]]);
  assert.equal(local.size,0);
  obs.stop();
});
