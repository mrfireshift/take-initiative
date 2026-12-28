import test from "node:test";
import assert from "node:assert/strict";
import { elementsMotion } from "../src/platform/vtt/portraitElements.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { spellDirections } from "../src/spellDirection.js";
import { areaVisualFacts, areaVisualTargets } from "../src/partyResults.js";

const caster = { id:"caster", center:{ x:0, y:0 }, diameter:100 };
const a = { id:"a", center:{ x:300, y:0 }, diameter:100 };
const b = { id:"b", center:{ x:200, y:100 }, diameter:100 };
const c = { id:"c", center:{ x:200, y:-100 }, diameter:100 };
const actors = new Map([caster,a,b,c].map(t => [t.id,t]));
const wave = "thunderwave";
const lure = "tasha-lenza-elettrizzante";
const preview = { type:"rectangle", start:{ x:50, y:-150 }, end:{ x:350, y:150 } };

function cast(spellId, facts, chosen = [a], extra = {}) {
  return buildMatchedVisualEvent({ spellId, casterId:caster.id, caster, targets:chosen, eventId:"roll",
    targetIds:chosen.map(t => t.id), sceneDpi:100, preview:spellId === wave ? preview : null, facts, ...extra });
}
function actual(event, layers = event?.layers || [], geometry = actors) {
  const targets = (event?.targetIds || []).map(id => geometry.get(id)).filter(Boolean);
  return layers.flatMap(layer => elementsMotion({ event, layer, clip:layer.effectId.split("--")[0],
    layers, actors:geometry, caster:geometry.get(event.casterId), target:geometry.get(layer.targetId) || targets[0],
    targets, cell:event.dpi }));
}

function check(track, first, final, last, dx, dy, rate = 1) {
  const keys = track.keys;
  assert.ok(keys.length <= 180);
  assert.deepEqual(keys[0], [0,0,0]);
  assert.deepEqual(keys.at(-1), [last / rate,0,0]);
  for (let i=1;i<keys.length;i++) {
    assert.ok(keys[i].every(Number.isFinite));
    assert.ok(keys[i][0] > keys[i-1][0]);
  }
  for (let f=first;f<=final;f++) {
    const row = keys.find(k => k[0] === f / rate);
    const t = (f - first) / (final - first), s = t*t*(3 - 2*t);
    assert.ok(Math.abs(row[1] - dx*s)<1e-8 && Math.abs(row[2] - dy*s)<1e-8);
  }
  assert.ok(Math.abs(keys.at(-2)[1] - dx)<1e-8 && Math.abs(keys.at(-2)[2] - dy)<1e-8);
}

test("Onda tonante – il TS e non i danni distingue spinta e sola onda", () => {
  const byTarget = { a:"passed", b:"failed", c:"failed", outside:"failed", immune:"immune" };
  const selected = ["a","b","c","immune"];
  const ids = areaVisualTargets(wave,{ immuneIds:["immune"],passedIds:["a"] },selected);
  const facts = areaVisualFacts({ spell:{ id:wave },command:{ outcomes:{ byTarget } },
    entries:[{ item:a,change:{ mode:"damage",requested:7,changed:true } },
      { item:c,change:{ mode:"damage",requested:14,changed:true } }] });
  const ev = cast(wave,facts,ids.map(id=>actors.get(id)));
  assert.deepEqual(ev.layers[0].struck,["a","b","c"]);
  assert.deepEqual(ev.layers[0].shiftIds,["b","c"]);
  const before = JSON.stringify([ev,[...actors]]);
  const moves = actual(ev);
  assert.deepEqual(moves.map(m=>m.id),["b","c"]);
  for (const motion of moves) check(motion,11,24,41,200,0);
  assert.equal(JSON.stringify([ev,[...actors]]),before);
});

test("Onda tonante – asse del cubo ruotato, passo della scena e diametro dei ritratti indipendenti", () => {
  for (const [x,y] of [[0,1],[1,0],[-1,0],[0,-1]]) {
    const ev = cast(wave,{ outcomes:{ b:"failed" } },[b],{
      preview:{ ...preview,destination:{ x:100*x,y:100*y } },gridScale:{ unit:"m",multiplier:3 } });
    check(actual(ev)[0],11,24,41,x*100,y*100);
  }
});

test("Onda tonante – un successo, un esito ignoto o il lanciatore non sono spinte", () => {
  for (const facts of [{ outcomes:{ a:"passed" } },{ damaged:["a"] },{}, { outcomes:{ caster:"failed",a:"immune" } }]) {
    const ev = cast(wave,facts,[caster,a]);
    assert.ok(ev.layers.length);
    assert.deepEqual(actual(ev),[]);
  }
});

test("Lenza – F21–38 a 60 fps, scarica distinta sulla posizione del ritratto", () => {
  const ev = cast(lure,{ outcomes:{ a:"failed" },damaged:["a"] });
  assert.equal(ev.layers.length,2);
  const [lash,snap] = ev.layers;
  assert.deepEqual(lash.shiftIds,["a"]);
  assert.equal(snap.followPortrait,"a");
  assert.equal(snap.delay,38*1000/60);
  assert.equal(snap.shift,undefined);
  assert.deepEqual(snap.center,a.center);
  assert.deepEqual(actual(ev,[snap]),[]);
  const moves = actual(ev);
  assert.equal(moves.length,1);
  assert.equal(moves[0].id,"a");
  check(moves[0],21,38,55,-200,0,2);
});

test("Lenza – il TS fallito basta per tirare anche senza scarica, quello riuscito libera il cappio", () => {
  for(const damaged of [[],["other"],undefined]) {
    const ev = cast(lure,{ outcomes:{ a:"failed" },damaged });
    assert.equal(ev.layers.length,1);
    check(actual(ev)[0],21,38,55,-200,0,2);
  }
  const save = cast(lure,{ outcomes:{ a:"passed" },damaged:["a"] });
  assert.deepEqual(save.layers.map(l => l.effectId),["e-tasha-lenza-elettrizzante-2"]);
  assert.deepEqual(actual(save),[]);
  assert.equal(cast(lure,{ affected:["a"],damaged:["a"] }),null);
  assert.equal(cast(lure,{ outcomes:{ a:"immune" },damaged:["a"] }),null);
});

test("Lenza – trazione limitata alla distanza libera, verso il centro reale del lanciatore", () => {
  for (const [x,y,diameter,dx,dy] of [[120,-160,100,-60,80],[0,300,200,0,-150]]) {
    const subject = { ...a,center:{ x,y },diameter };
    const ev = cast(lure,{ outcomes:{ a:"failed" } },[subject]);
    check(actual(ev,ev.layers,new Map(actors).set(a.id,subject))[0],21,38,55,dx,dy,2);
  }
  const adjacent = { ...a,center:{ x:100,y:0 } };
  const ev = cast(lure,{ outcomes:{ a:"failed" } },[adjacent]);
  assert.deepEqual(actual(ev,ev.layers,new Map(actors).set(a.id,adjacent)),[]);
  const wide = cast(lure,{ outcomes:{ a:"failed" } },[a],{ gridScale:{ multiplier:10,unit:"ft" } });
  check(actual(wide)[0],21,38,55,-100,0,2);
});

test("Nessuna replica dopo il ripristino, durante uno slide o dopo la perdita di una geometria", () => {
  for(const id of [wave,lure]) {
    const ev = cast(id,{ outcomes:{ a:"failed" } });
    assert.deepEqual(actual({ ...ev,eventId:"action:rehydrate:scene" }),[]);
    assert.deepEqual(actual({ ...ev,mode:"end" }),[]);
    assert.deepEqual(actual(ev,[{ ...ev.layers[0],restored:true }]),[]);
    assert.deepEqual(actual(ev,[...ev.layers,{ effectId:"aux",slide:{ id:"a" } }]),[]);
    assert.equal(actual(ev,[...ev.layers,{ effectId:"aux",slide:{ id:"b" } }]).length,1);
    assert.deepEqual(actual(ev,ev.layers,new Map([[caster.id,caster]])),[]);
    assert.deepEqual(actual(ev,ev.layers,new Map(actors).set(a.id,{ ...a,visible:false })),[]);
  }
  const ev = cast(lure,{ outcomes:{ a:"failed" } });
  assert.deepEqual(actual(ev,ev.layers,new Map(actors).set(a.id,{ ...a,center:{ x:115,y:0 } })),[]);
  assert.deepEqual(actual(ev,ev.layers,new Map([[a.id,a]])),[]);
});

test("Le altre fasi del lotto non muovono pedine per presentazione, cammino o teletrasporto meccanico", () => {
  const scores = spellDirections.filter(s=>/^(e-|fire-)/.test(s.phases[0]?.clip));
  assert.equal(scores.length,56);
  for (const score of scores) {
    for(const phase of score.phases) {
      if(["e-thunderwave-0","e-tasha-lenza-elettrizzante-0"].includes(phase.id)) continue;
      const layer = { effectId:phase.id,targetId:"a",shiftIds:["a"] };
      const ev = { spellId:score.id,casterId:caster.id,targetIds:["a"],dpi:100,layers:[layer] };
      assert.deepEqual(actual(ev),[],phase.id);
    }
  }
});
