import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { DANCING, LIGHTS, dancingState, lightsSignature } from "../src/catalogueLights.js";
import { activeMatchedVisualLifecycles } from "../src/embersVisualRehydrationCore.js";
import { buildMatchedVisualEvent, matchedVisualAssetUrls } from "../src/embersMatchedVisualCore.js";

const life = "lights";
const ids = ["red","blue","green","gold"];
const caster = () => ({ id:"c",metadata:{
  [ID+"/meta"]:{[ID+"/spells"]:[{spellId:DANCING,casterId:"c",instanceId:life}]},
  [LIGHTS]:{instanceId:life,shape:"wisp",ids},
}});
const items = ()=>[caster(),...ids.map(id=>({id,type:"IMAGE",layer:"PROP"}))];
const actors = ids.map((id,i)=>({id,diameter:220,center:{x:100+i*300,y:150}}));
const scene = { spellId:DANCING, casterId:"c", eventId:"light-up", lifecycleId:life, caster:{id:"c",diameter:100,center:{x:12,y:14}},
  targetIds:ids, targets:actors, sceneDpi:100 };
const visible = data=>activeMatchedVisualLifecycles(data,{isSpellVisual:id=>id===DANCING}).find(entry=>entry.spellId===DANCING);

test("only confirmed lights, up to four, 13 frames apart and attached to the right objects",()=>{
  assert.equal(buildMatchedVisualEvent(scene)?.layers?.length||0,0);
  const data=items();
  const here=visible(data);
  assert.deepEqual(here.targetIds,ids);
  const layers=buildMatchedVisualEvent({...scene,...here}).layers;
  assert.deepEqual(layers.map(l=>l.targetId),ids);
  assert.deepEqual(layers.map(l=>Math.round((l.offsetMs||0)*.03)),[0,13,26,39]);
  for(const l of layers){
    assert.equal(l.attachedTo,"target");assert.equal(l.radius,50);
    assert.equal(l.effect.asset,"/vfx/s-party-wisp-B.webm");assert.equal(l.persistent,true);
  }
  assert.ok(!matchedVisualAssetUrls().some(url=>url.includes("Dancing_Lights")));
  const signature=lightsSignature(data);
  data[2].visible=false;
  assert.notEqual(lightsSignature(data),signature);
  assert.deepEqual(visible(data).facts.lights.slots.map(({i})=>i),[0,2,3]);
  data[0].metadata[LIGHTS].instanceId="other";
  assert.equal(visible(data),undefined);
});

test("the humanoid has one support and a stale link cannot survive a concentration change",()=>{
  const data=items();
  const link=data[0].metadata[LIGHTS];link.shape="figure";
  assert.equal(visible(data),undefined);
  link.ids=[ids[0]];
  const here=visible(data);
  assert.deepEqual(buildMatchedVisualEvent({...scene,...here}).layers.map(l=>l.effect.asset),["/vfx/s-party-figure-B.webm"]);
  link.shape="wisp";
  for(const bad of [[],[ids[0],ids[0]],ids.concat("another"),[null]]){
    link.ids=bad;assert.equal(dancingState(data,"c",life),null);
  }
  link.ids=ids;data[0].metadata[ID+"/meta"][ID+"/spells"]=[];
  assert.equal(lightsSignature(data),"");
});
