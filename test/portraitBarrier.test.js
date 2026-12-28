import test from "node:test";
import assert from "node:assert/strict";
import { barrierMotion } from "../src/platform/vtt/portraitBarrier.js";
import { portraitMotion } from "../src/platform/vtt/portraitMotion.js";
import { GATE,GLOBE,SPHERE,WALL } from "../src/catalogueBarrier.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { barrierExample,barrierOptions } from "../src/catalogueBarrierStudio.js";

const caster = {id:"c",center:{x:0,y:0},diameter:100};
const subject = {id:"t",center:{x:800,y:0},diameter:100};
const geometry=[caster,subject];
const prepare=(id=GATE,cue="transit")=>buildMatchedVisualEvent(barrierExample(id,caster,subject,100,"start",cue));

test("Una traccia per il viaggiatore. Uscita F62–66 e ritorno F68–72 senza traslare il lanciatore", () => {
  const event=prepare();
  const before=structuredClone(geometry);
  const tracks=portraitMotion(event,event.layers,geometry);
  assert.equal(tracks.size,1);
  const [first,second]=event.layers;
  assert.equal(tracks.has(second),false);
  const [track]=tracks.get(first);
  assert.equal(track.id,subject.id);
  assert.equal(track.keys.length,16);
  assert.deepEqual(track.keys[5],[5,-800,0,1]);
  assert.deepEqual(track.keys[6],[6,-800,0,.84375]);
  assert.deepEqual(track.keys[9],[9,-800,0,0]);
  assert.deepEqual(track.keys[10],[10,0,0,0]);
  assert.deepEqual(track.keys[11],[11,0,0,0]);
  assert.deepEqual(track.keys[12],[12,0,0,.15625]);
  assert.deepEqual(track.keys[15],[15,0,0,1]);
  assert.deepEqual(geometry,before);
});

test("Nessuna traccia su ripresa, transito parziale, soggetto assente, già animato o successivamente spostato", () => {
  const event=prepare(),[layer,other]=event.layers;
  assert.equal(portraitMotion({...event,eventId:"rehydrate:lost"},event.layers,geometry).size,0);
  assert.equal(portraitMotion(event,[layer],geometry).size,0);
  assert.equal(portraitMotion(event,[other],geometry).size,0);
  assert.equal(portraitMotion(event,event.layers,[caster]).size,0);
  assert.equal(portraitMotion(event,event.layers,[caster,{...subject,center:{x:841,y:5}}]).size,0);
  assert.equal(portraitMotion(event,[layer,other,{slide:{id:subject.id}}],geometry).size,0);
  const actors=new Map(geometry.map(a=>[a.id,a]));
  assert.deepEqual(barrierMotion({clip:"s-spatial-transit-C",layer,actors,layers:[layer,{...other,delay:0}]}),[]);
});

test("Omissione dei cammini di prova, del rotolamento e di qualsiasi rinculo sul soggetto protetto", () => {
  for(const id of [GLOBE,SPHERE,GATE,WALL]) for(const {value} of barrierOptions(id)) {
    if (value === "transit" || value === "saved") continue;
    const event=prepare(id,value);
    assert.equal(portraitMotion(event,event.layers,geometry).size,0,id+" "+value);
  }
});
