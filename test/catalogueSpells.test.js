import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ID } from "../src/constants.js";
import { directionFor } from "../src/spellDirection.js";
import { catalogueScores, replacementScores } from "../src/catalogueScores.js";
import { incomingMedia } from "../src/catalogueIncoming.js";
import { catalogueMedia } from "../src/catalogueMedia.js";
import { catalogueFacts, committedStep, stepPace, stepStart, touchFacts, visualHpWrite } from "../src/catalogueFacts.js";
import { buildMatchedVisualEvent, getMatchedSpellVisualDefinition, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { visualAudience } from "../src/visualAudience.js";
import { areaVisualFacts, areaVisualTargets } from "../src/partyResults.js";

const ids = ["c", "a", "b"];
const actors = ids.map((id,i) => ({ id, center: { x: 100 + 300*i, y: 200 }, diameter: i === 1 ? 200 : 100 }));
const preview = { start: actors[1].center, end: actors[2].center, origin: actors[0].center,
  destination: actors[1].center, dpi: 100, type: "circle" };
const event = (spellId, facts, more = {}) => buildMatchedVisualEvent({
  spellId, facts, eventId: "start", lifecycleId: "effect", casterId: "c", caster: actors[0],
  targetIds: ["a"], targets: actors, sceneDpi: 100, preview, ...more,
});
const clips = (...args) => (event(...args)?.layers || []).map(l => l.effect.asset.slice(7, -5));
const changes = (...changes) => ({ status: "applied", changes });
const slot = value => ({ present: true, value });
const hp = (id, from, to) => ({ id, beforeMetadata: { hp: slot(from) }, afterMetadata: { hp: slot(to) } });
const applied = (spellId, id = "a") => ({ id, after: { spells: [{ spellId, casterId: "c", instanceId: "effect" }] } });
function resolve(spellId, mutation, outcomes = {a:"failed"}, targetIds = ["a"]) {
  return areaVisualFacts({ spell: { id: spellId }, caster: actors[0], spellInstanceId: "effect",
    visualOutcomes: outcomes, matchedVisualContext: { targetIds } }, mutation);
}

test("all approved catalogue films are present and wired to one of the selected phases", () => {
  const used = new Set();
  for (const score of catalogueScores) {
    const definition = getMatchedSpellVisualDefinition(score.id);
    assert.ok(definition, score.id);
    for (const p of score.phases) {
      assert.ok([...definition.visuals, ...definition.endVisuals].some(v => v.effectId === p.id), p.clip);
      if (used.has(p.clip)) continue;
      const data = readFileSync(new URL("../public/vfx/" + p.clip + ".webm", import.meta.url));
      assert.ok(data.includes(Buffer.from("V_VP9")), p.clip);
      assert.ok(p.dpi > 0 && p.frames > 0 && p.at >= 0);
      used.add(p.clip);
    }
  }
  const ambient = ["whisper-B", "veil-A", "secret-A", "focus-A", "canopy-A", "lining-A",
    "prayer-A", "mercy-A", "tame-entry-A", "tame-A"].map(name => "s-ambient-" + name);
  assert.deepEqual(used, new Set([...Object.keys({...catalogueMedia,...incomingMedia}), ...ambient, "p-recover-H"]));
  assert.equal(replacementScores.length, 9);
});

test("disintegration needs damage and zero after the commit, never a request, a prior zero, a save or a retry", () => {
  const spell = "disintegrate";
  const run = (from, to, result, duplicate) => clips(spell, resolve(spell, { ...changes(hp("a", from, to)), duplicate }, { a: result }));
  assert.deepEqual(run(30, 0, "failed"), ["force-thread-A", "force-ash-A"]);
  assert.deepEqual(run(30, 1, "failed"), ["force-thread-A", "force-rent-A"]);
  for (const row of [[0,0,"failed"], [30,30,"failed"], [30,30,"passed"]]) assert.deepEqual(run(...row), ["force-thread-A"]);
  assert.deepEqual(run(30,0,"immune"), []);
  assert.deepEqual(run(30,0,"failed",true), []);
  assert.deepEqual(clips(spell, resolve(spell, {status:"rejected"})), []);
  assert.equal(event(spell, resolve(spell, changes(hp("a",30,0)))).layers[1].delay, 7000/30);
});

test("a confirmed area save and the direct HP write can be the whole resolution", () => {
  const spell = "disintegrate";
  const plan = { spell: { id: spell }, spellInstanceId: "effect", caster: actors[0], matchedVisualContext: { targetIds: ["a"] } };
  const saved = { ...plan, visualOutcomes:{a:"passed"} };
  const failed = { ...plan, visualOutcomes:{a:"failed"} };
  const direct = [visualHpWrite("a", {hp:5}, {hp:0})];
  assert.deepEqual(clips(spell,areaVisualFacts(saved, null, [])), ["force-thread-A"]);
  assert.deepEqual(clips(spell,areaVisualFacts(failed, null, direct)), ["force-thread-A","force-ash-A"]);
  assert.deepEqual(clips(spell,areaVisualFacts(failed, changes(), direct)), ["force-thread-A","force-ash-A"]);
  assert.deepEqual(clips(spell,areaVisualFacts(failed, {status:"rejected"}, direct)), []);
  assert.deepEqual(clips(spell,areaVisualFacts(failed, null)), []);
});

test("the eye follows only its marked victim and travels only to the caster's player", () => {
  const spell = "xanathar-aculeo-mentale";
  const a = applied(spell);
  const facts = resolve(spell, changes(a, applied("other", "b")), { a:"failed", b:"passed" }, ["a","b"]);
  const cast = event(spell, facts, {targetIds:["a","b"]});
  const tokens = ids.map(id => ({ id, metadata:{ [ID+"/meta"]:{ assignedPlayer:{ id: "player-"+id } } } }));
  const view = visualAudience(directionFor(spell), cast, tokens);
  assert.deepEqual(view.players, ["player-c"]);
  assert.deepEqual(view.personal.layers.map(l => l.targetId), ["a"]);
  assert.deepEqual(view.remote.layers.map(l => l.targetId), ["a","b"]);
  assert.ok(view.remote.layers.every(l => !l.persistent));
  assert.deepEqual(clips(spell,resolve(spell,changes())), ["psychic-probe-A"]);
  assert.deepEqual(clips(spell,resolve(spell,changes(a), {a:"passed"})), ["psychic-probe-A"]);
});

test("a stale concentration target cannot restore an ended mark or replay the opening", () => {
  for (const spellId of ["phb2014-sortilegio", "xanathar-aculeo-mentale","tasha-scheggia-della-mente"]) {
    const entry = { spellId, casterId: "c", instanceId:"effect" };
    const tokens = [
      { id:"c", metadata:{ [ID+"/meta"]:{ [ID+"/concentration"]:{ track:{...entry, targets:["a","b"]} } } } },
      { id:"a", metadata:{ [ID+"/meta"]:{ [ID+"/spells"]:[entry] } } },
    ];
    for (const items of [tokens,tokens.toReversed()]) {
      const [live] = activeMatchedVisualLifecycles(items, {isSpellVisual: id => id === spellId});
      const restored = event(spellId, live.facts, {targetIds: live.targetIds});
      const loops = rehydrationLayers(restored.layers);
      assert.deepEqual(loops.map(l => [l.targetId,l.delay]), [["a",0]], spellId);
    }
  }
  const sliver = "tasha-scheggia-della-mente";
  assert.deepEqual(clips(sliver, resolve(sliver, changes(), {a:"passed"})), []);
  assert.deepEqual(clips(sliver, resolve(sliver, changes())), ["psychic-splinter-B"]);
  assert.deepEqual(clips("phb2014-sortilegio", { cue:"hit",outcomes:{a:"miss"} }), []);
  assert.deepEqual(clips("phb2014-sortilegio", { cue:"hit",outcomes:{a:"critical"} }), ["necrotic-sting-A"]);
});

test("a jump never toggles visibility, an uncommitted move has no mist, a second jump adds no loop", () => {
  const effect = { id:"c", type:"token:teleport", beforePosition:preview.origin, afterPosition:preview.destination };
  const mutation = { ...changes(), sideEffectChanges:[effect] };
  assert.ok(committedStep(mutation,"c"));
  const timed = {...mutation,commitResult:{visualMoves:[{id:"b",at:300},{id:"c",at:1250}]}};
  assert.deepEqual(stepStart(timed,"c",27),{stepStartAt:350});
  assert.deepEqual(stepStart(timed,"c",16.5),{stepStartAt:700});
  assert.deepEqual(stepStart(mutation,"c",27),{});
  assert.deepEqual(stepStart(timed,"b",27),{});
  assert.deepEqual(stepStart({...timed,duplicate:true},"c",27),{});
  assert.equal(committedStep(mutation,"b"),false);
  assert.equal(committedStep({...mutation,duplicate:true},"c"),false);
  const far = "xanathar-passo-remoto";
  for (const [id,ms] of [[far,550],["misty-step",650]]) {
    const frame = directionFor(id).teleport;
    assert.deepEqual(stepPace(frame,false),{move:ms});
    assert.deepEqual(stepPace(frame,true),{move:ms+350});
    assert.equal(event(id,{moved:false}),null);
    const step = event(id,resolve(id, mutation));
    assert.deepEqual(step.layers.map(l => [l.center, l.persistent]), [[preview.origin,false],[preview.destination,false]]);
  }
  const initial = event(far, {active:true,moved:true});
  assert.deepEqual(rehydrationLayers(initial.layers).map(l => l.effect.asset),["/vfx/s-spatial-trace-B.webm"]);
  assert.equal(event(far,{active:true}).layers[0].attachedTo,"caster");
});

test("the current root anchors the area even with no occupants, no name or owner leaks through the target list", () => {
  for (const spellId of ["wall-of-force","xanathar-turbine"]) {
    assert.deepEqual(areaVisualTargets(spellId,{spellTargetIds:["a"]}, ["a"]), []);
    assert.equal(event(spellId, {}, {targetIds:[]}),null);
    const cast = event(spellId, {}, {zoneId:"root", targetIds:[], targets:[]});
    assert.equal(cast.layers.length,1);
    assert.equal(cast.layers[0].attachedTo,"zone");
    assert.equal(cast.layers[0].persistent,true);
    assert.equal(rehydrationLayers(cast.layers).length,0);
    assert.equal(rehydrationLayers(cast.layers,{hasPreview:true}).length,1);
  }
  const line = event("wall-of-force", {}, {zoneId:"root", preview:{...preview,type:"line"}});
  const view = visualAudience(directionFor("wall-of-force"), line, actors);
  assert.deepEqual(view.remote.layers, line.layers);
  assert.equal(view.personal, null);
  const plan = matchedVisualLayerPlan(line.layers[0],100);
  assert.equal(plan.scaleX,3/20);
  assert.equal(plan.scaleY,1);
  assert.equal(plan.url,"/vfx/s-force-wall-C.webm");
  const sand = event("xanathar-muro-di-sabbia", {}, {zoneId:"root", preview:{...preview,type:"line"}});
  const strip = matchedVisualLayerPlan(sand.layers[0],100);
  assert.equal(strip.scaleX,.5);
  assert.equal(strip.scaleY,1);
  assert.equal(strip.url,"/vfx/s-wind-sand-A.webm");
  assert.equal(sand.layers[0].layer,"DRAWING");
});

test("healing results are recipient-specific and distinguish an ordinary release from stone", () => {
  assert.deepEqual(areaVisualTargets("greater-restoration",{},["a"],{subjectIds:[]}),[]);
  assert.deepEqual(areaVisualTargets("greater-restoration",{},["b","a"],{subjectIds:["a"]}),["a"]);
  const lifted = { id:"b", before:{conditions:[{id:"p",name:"Pietrificato"}]},after:{conditions:[]} };
  const result = changes(hp("a",20,30),lifted);
  const spell = "mass-heal";
  const facts = resolve(spell,result, {}, ["a","b"]);
  assert.deepEqual(facts.healed,["a"]);
  assert.deepEqual(facts.cleared,["b"]);
  assert.deepEqual(event(spell,facts,{targetIds:["a","b"]}).layers.map(l=>l.targetId),[undefined,"a","b"]);
  assert.deepEqual(clips("greater-restoration",facts,{targetIds:["a","b"]}),["healing-mineral-A"]);
  assert.deepEqual(clips("heal",resolve("heal",changes(hp("a",30,30)))),[]);
  assert.deepEqual(clips("heal", {healed:["c"]},{targetIds:["c"]}),["healing-breath-A"]);
  assert.deepEqual(clips("heal", {healed:["a"]}),["healing-spring-A","healing-breath-A"]);
});

test("negative energy has a separate gift to undead, and a death does not predict an animation next turn", () => {
  const spell = "xanathar-flusso-di-energia-negativa";
  const result = changes({id:"a",beforeMetadata:{tempHp:slot(2)},afterMetadata:{tempHp:slot(11)}});
  assert.deepEqual(clips(spell,resolve(spell,result,{})),["necrotic-flood-B","necrotic-shroud-B"]);
  assert.deepEqual(clips(spell,resolve(spell,changes(hp("a",20,0)))),["necrotic-flood-B","necrotic-bind-B"]);
  assert.deepEqual(clips("finger-of-death", resolve("finger-of-death",changes(hp("a",20,0)))),["necrotic-finger-A","necrotic-spasm-A"]);
  assert.deepEqual(clips("blight", resolve("blight",changes(hp("a",20,20)))),[]);
});

test("the vampiric veil has a lifetime of its own, each touch depends on the HP actually lost and regained", () => {
  const id = "vampiric-touch";
  const touch = (outcome, hit, gain) => clips(id,touchFacts(changes(hp("a",20,20-hit),hp("c",20,20+gain)),"c","a",outcome));
  const arm = catalogueFacts({spellId:id,instanceId:"effect",casterId:"c",targetIds:[]},changes(applied(id,"c")));
  assert.deepEqual(clips(id,arm),["nature-veil-C"]);
  assert.deepEqual(touch("miss",0,0),["nature-dust-C"]);
  assert.deepEqual(touch("hit",10,0),["nature-dust-C","nature-sip-C"]);
  assert.deepEqual(touch("hit",10,5),["nature-dust-C","nature-sip-C","nature-mend-A"]);
});
