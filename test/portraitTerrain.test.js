import test from "node:test";
import assert from "node:assert/strict";
import { terrainMotion } from "../src/platform/vtt/portraitTerrain.js";
import { terrain } from "../src/catalogueTerrain.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";

const caster = { id:"caster",center:{ x:400,y:400 },diameter:100 };
const a = { id:"a",center:{ x:100,y:0 },diameter:100 };
const scene = { id:"zone",center:{ x:0,y:0 } };
const cast = (id,extra={})=>buildMatchedVisualEvent({ spellId:id,casterId:caster.id,caster,
  targets:[a],targetIds:[a.id],zoneId:scene.id,sceneDpi:100,preview:{ type:"circle",start:scene.center },
  facts:{ outcomes:{ a:"failed" },...(id===terrain.devil ? { cue:"push" } : {}) },...extra });
const paths = (event,extra={}) => event.layers.flatMap(layer => terrainMotion({
  event,layer,clip:layer.effectId.split("--")[0],layers:event.layers,caster,target:a,targets:[a],cell:100,...extra }));
const check = (entry,dx,dy,start,end,last) => {
  const { id,keys } = entry;
  assert.equal(id,a.id);
  assert.deepEqual(keys[0],[0,0,0]);
  assert.deepEqual(keys.at(-1),[last,0,0]);
  assert.ok(keys.length<=180);
  for (let i=1;i<keys.length;i++) {
    assert.ok(keys[i][0]>keys[i-1][0]);
    assert.ok(keys[i].every(Number.isFinite));
  }
  for (let f=start;f<=end;f++) {
    const row=keys.find(k=>k[0]===f);
    const t=(f-start)/(end-start), ratio=t*t*(3-2*t);
    assert.ok(Math.abs(row[1]-dx*ratio)<1e-8 && Math.abs(row[2]-dy*ratio)<1e-8);
  }
};

test("Folata – la reazione parte a F20 del provino, sette fotogrammi dopo il soffio", () => {
  const event=cast(terrain.gust);
  const old=JSON.stringify([event,caster,a]);
  const moves=paths(event);
  assert.equal(moves.length,1);
  check(moves[0],-60,-80,7,18,26);
  assert.equal(JSON.stringify([event,caster,a]),old);
  const save=cast(terrain.gust,{ facts:{ outcomes:{ a:"passed" } } });
  assert.equal(save.layers.length,1);
  assert.deepEqual(paths(save),[]);
  assert.deepEqual(paths(event,{ target:{ ...a,center:{ x:30,y:-50 } } }),[]);
});

test("Diavoletto – allontanamento dal vortice e non dall’incantatore, solo sul segnale autonomo", () => {
  const pulse=cast(terrain.devil);
  assert.equal(pulse.layers.length,1);
  assert.equal(pulse.layers[0].portraitOnly,true);
  check(paths(pulse)[0],200,0,0,15,37);
  const scale=cast(terrain.devil,{ gridScale:{ multiplier:3,unit:"m" } });
  check(paths(scale)[0],100,0,0,15,37);
  assert.deepEqual(paths(pulse,{target:{ ...a,center:scene.center }}),[]);
  const loop=cast(terrain.devil,{ facts:{ active:true } });
  assert.equal(loop.layers[0].persistent,true);
  assert.deepEqual(paths(loop),[]);
  assert.deepEqual(paths(cast(terrain.radiance,{ facts:{ active:true } })),[]);
});

test("Nessuna spinta su ricarica, a personaggio nascosto, su soggetto diverso o con uno slide", () => {
  for(const id of [terrain.gust,terrain.devil]) {
    const event=cast(id);
    assert.deepEqual(paths(event,{ target:null }),[]);
    assert.deepEqual(paths(event,{ target:{ ...a,id:"other" } }),[]);
    assert.deepEqual(paths(event,{ target:{ ...a,visible:false } }),[]);
    assert.deepEqual(paths(event,{ layers:[...event.layers,{ slide:{ id:a.id } }] }),[]);
    assert.deepEqual(paths({ ...event,eventId:"rehydrate:scene" }),[]);
    assert.deepEqual(paths({ ...event,mode:"end" }),[]);
    assert.deepEqual(paths(event,{ layer:{ ...event.layers[0],restored:true } }),[]);
  }
});
