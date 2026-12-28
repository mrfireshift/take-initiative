import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { areaVisualFacts, areaVisualTargets } from "../src/partyResults.js";
import { countercharm, frenzy, genieGift, genies, nightSteps, primal, reckless, vigilant } from "../src/classCatalogueScores.js";
import { appliedClassPill, changedEchoes, distractionExpired, flightFacts, frenzyJoined, rageClosing } from "../src/classCatalogueFacts.js";

const ray = "phb2014-raggio-di-infermita", flies = "warlock-suppliche-occulte-mantello-di-mosche";
const token = (id, x, diameter = 150) => ({ id, center: { x, y: 75 }, diameter });
const caster = token("source", 75), a = token("a", 975), b = token("b", -825);
const layers = (spellId, facts = {}, targets = [a], extra = {}) => buildMatchedVisualEvent({
  spellId, casterId: caster.id, caster, targets, targetIds: targets.map(t => t.id), eventId: "cast",
  lifecycleId: "cast", sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts, ...extra,
})?.layers || [];
const names = rows => rows.map(l => l.effect.asset.slice(5, -5));

test("R02 · one radiant accent on the chosen creature, no second hit or loop", () => {
  const id = "chierico-colpi-benedetti";
  const films = layers(id, { damaged: ["b"] }, [b]);
  assert.deepEqual(names(films), ["f-smite-radiant-A"]);
  assert.equal(films[0].targetId, "b");
  assert.equal(films[0].effect.feedback, false);
  assert.equal(films[0].persistent, false);
  assert.deepEqual(layers(id, {}, [b]), []);
  assert.deepEqual(layers(id, { damaged: ["a"] }, [b]), []);
});

test("Fiery Teleportation shows just the confirmed burns, without a second spirit or a second movement", () => {
  const spirit = "druido-circolo-della-fiamma-evocare-spirito-della-fiamma";
  const films = layers(spirit, {travel:true,damaged:["b"]}, [a,b]);
  assert.deepEqual(names(films),["f-wildfire-burns-A"]);
  assert.equal(films[0].targetId,"b");
  assert.deepEqual(layers(spirit,{travel:true}),[]);
});

test("the ending of Distraction requires the exact source's start and a real removal", () => {
  const tick = {type:"effects:tick-boundaries", targetIds:["a"], boundaries:[{actorId:"source",phase:"start"}]};
  const pill = {sourceId:"source",expiry:{mode:"turn-start",actorId:"source",remaining:1,anchor:"next-turn"}};
  assert.equal(distractionExpired([tick],pill,"a"),true);
  assert.equal(distractionExpired([tick],pill,"b"),false);
  assert.equal(distractionExpired([],pill,"a"),false);
  assert.equal(distractionExpired([{...tick,boundaries:[{actorId:"other",phase:"start"}]}],pill,"a"),false);
  const id = "tecnica-superiore-colpo-distraente";
  assert.deepEqual(names(layers(id,{},[a],{mode:"end"})),[]);
  assert.deepEqual(names(layers(id,{exit:"expired"},[a],{mode:"end"})),["f-distrae-fine-A"]);
  assert.deepEqual(names(layers(id,{exit:"spent"},[a],{mode:"end"})),["f-distrae-consumo-A"]);
});

test("Lance of Lethargy follows the ray's contact, only if the speed penalty took effect", () => {
  const id="warlock-suppliche-occulte-lancia-della-letargia";
  assert.deepEqual(layers(id,{}),[]);
  const hit=layers(id,{applied:["a"]},[a,b]);
  assert.deepEqual(hit.map(l=>[l.targetId,Math.round(l.delay*.03)]),[["a",8],["a",52]]);
  const pill={type:"class-feature",sourceId:"source",parentEffectId:"cast",effectId:id};
  assert.ok(!appliedClassPill({conditions:[pill]},id,"cast","source"));
  pill.mechanics={movement:{addMeters:-3}};
  assert.ok(appliedClassPill({conditions:[pill]},id,"cast","source"));
});

test("restoring a second bearer does not double the first one's loop", () => {
  const loop = { persistent:true, effectId:"held", attachedTo:"target", targetId:"a" };
  const second = { ...loop,targetId:"b" };
  assert.deepEqual(rehydrationLayers([loop,second],{ shown:[loop] }),[{ ...second,delay:0 }]);
});

test("Frenzy fits into one Rage opening and stays silent after the accent or without that parent", () => {
  const meta = { classFeatureState: { instances: [{ featureId: "barbaro-ira", instanceId: "rage" },
    { featureId: frenzy, instanceId: "cast", parentInstanceId: "rage" }] } };
  const joined = frenzyJoined(meta,"cast");
  assert.ok(joined);
  const start = layers(frenzy, { wait: 16, joined });
  assert.deepEqual(names(start), ["f-frenesia-accento-A"]);
  assert.equal(Math.round((start[0].effect.accentMs + start[0].delay) * .03), 28);
  assert.deepEqual(rehydrationLayers(start), []);
  assert.deepEqual(layers(frenzy, { joined }), []);
  assert.deepEqual(layers(frenzy, { wait: 16, joined: frenzyJoined(meta, "unrelated") }), []);
});

test("the complete Rage exit is authorized only at F15 of the running image", () => {
  for (const seconds of [null, NaN, -1, Infinity]) assert.equal(rageClosing(seconds,5000,3500),null);
  assert.equal(rageClosing(0,100,150),null);
  for (const frame of [0,14,15,16,119,135]) {
    const exit = rageClosing((frame+.1)/30,5000,3500);
    if (frame % 120 === 15) assert.deepEqual(exit,{clip:"f-ira-fine-A"});
    else {
      assert.equal(exit.clip,"f-ira-fine-braci-A");
      assert.deepEqual([exit.timing.wipe.at,exit.timing.stopMs,exit.timing.fadeOutMs],[5000,2200,700]);
    }
  }
});

test("Reckless Attack stays on its source and requires its actual condition", () => {
  const meta = { conditions: [{ type:"class-feature",effectId:reckless,parentEffectId:"cast",sourceId:caster.id }] };
  assert.ok(appliedClassPill(meta,reckless,"cast",caster.id));
  assert.ok(!appliedClassPill(meta,reckless,"old",caster.id));
  assert.deepEqual(layers(reckless),[]);
  const shown = layers(reckless,{ applied:[caster.id] });
  assert.deepEqual(names(shown),["f-rischio-entra-A","f-rischio-ciclo-A"]);
  assert.ok(shown.every(l => l.attachedTo === "caster" && l.mirror));
});

test("Vigilant Blessing draws only a verified one-cell horizontal transfer, then follows the bearer", () => {
  const x = caster.center.x;
  for (const [t,gesture] of [[caster,"entra"],[token("a",x+150),"dono"],[token("a",x-150),"destra"],[token("a",x+300),""],
    [{...a,center:{x:x+150,y:caster.center.y+1}},""]]) {
    const shown = layers(vigilant,{applied:[t.id]},[t]);
    assert.deepEqual(names(shown),[...(gesture ? ["f-vigile-"+gesture+"-A"] : []),"f-vigile-ciclo-A"]);
    assert.equal(shown.at(-1).targetId,t.id);
    assert.equal(Math.round(shown.at(-1).delay * .03),gesture ? 44 : 0);
    assert.equal(rehydrationLayers(shown).length,1);
  }
  assert.deepEqual(layers(vigilant, {applied:["b"]}, [a]),[]);
});

test("Primal Companion uses the confirmed spot only and never restores a loop", () => {
  assert.deepEqual(layers(primal),[]);
  const preview = { type:"circle", start:a.center, destination:a.center };
  const entry = layers(primal,{},[],{preview});
  assert.deepEqual(names(entry),["f-acero-entra-A"]);
  assert.deepEqual(entry[0].center,a.center);
  assert.equal(entry[0].layer,"DRAWING");
  assert.deepEqual(rehydrationLayers(entry),[]);
  assert.deepEqual(names(layers(primal,{},[],{preview,mode:"end"})),["f-acero-fine-A"]);
});

test("Countercharm: one singer, independent eligible listeners, re-entry and no extra voice on restoration", () => {
  const song = layers(countercharm, {}, [a,b]);
  assert.deepEqual(names(song), ["f-voice-B","f-canto-entra-A","f-canto-ciclo-A"]);
  assert.deepEqual(song.map(l => Math.round(l.delay * .03)), [0,9,53]);
  const pill = { type: "class-feature-area", effectId: countercharm + ":area", sourceId: "source", parentEffectId: "cast", active: true };
  const good = { conditions: [pill] };
  for (const id of ["a","b"]) {
    const [echo] = changedEchoes({ id, before: {}, after: good });
    assert.equal(echo.lifecycleId, "cast:eco:"+id);
    const result = layers(countercharm, echo.facts, [id === "a" ? a : b]);
    assert.deepEqual(names(result), ["f-eco-entra-A","f-eco-ciclo-A"]);
    assert.ok(result.every(l => l.targetId === id));
    assert.deepEqual(changedEchoes({ id, before: good, after: good }), []);
    assert.deepEqual(changedEchoes({ id, before: good, after: {} }), [{ ...echo, mode: "end" }]);
    for (const condition of ["Assordato","Silenziato"]) {
      assert.deepEqual(changedEchoes({ id, before: {}, after: { conditions: [pill,{ condition,active:true }] } }), []);
    }
    const entries = activeMatchedVisualLifecycles([{ id: "source" },{ id, metadata: { [ID+"/meta"]: { conditions: { instances: [pill] } } } }],
      { isFeatureVisual: key => key === countercharm });
    assert.equal(entries[0].lifecycleId, echo.lifecycleId);
    assert.deepEqual(names(rehydrationLayers(layers(countercharm, entries[0].facts))), ["f-eco-ciclo-A"]);
  }
  assert.deepEqual(changedEchoes({ id: "source", before: {}, after: good }), []);
});

test("flight requires the active movement pill of this use, Genie also requires a single known patron", () => {
  for (const [id, fly] of [[nightSteps,{ copyFrom: "walk" }],[genieGift,{ grantMeters: 9 }]]) {
    const pill = { type: "class-feature", effectId: id, parentEffectId: "cast", sourceId: "source", mechanics: { movement: { modes: { fly } } } };
    const applied = (pill, ...names) => flightFacts(id, "cast", "source", { conditions: { instances: [pill] },
      initiativeCard: { enabledClassFeatureIds: names.map(g => "warlock-il-genio-lista-degli-incantesimi-espansa-"+g) } });
    assert.deepEqual(layers(id), []);
    assert.equal(applied({ ...pill, active: false }, "dao"), null);
    assert.equal(applied({ ...pill, parentEffectId: "other" }, "dao"), null);
    assert.equal(applied({ ...pill, mechanics: {} }, "dao"), null);
    if (id === genieGift) {
      assert.equal(applied(pill), null);
      assert.equal(applied(pill, "dao", "marid"), null);
    }
    for (const name of id === genieGift ? genies : ["notte"]) {
      const active = applied(pill,name);
      const result = layers(id,active);
      assert.deepEqual(names(result), ["f-"+name+"-entra-A","f-"+name+"-ciclo-A"]);
      assert.deepEqual(names(layers(id,active,[],{mode:"end"})), ["f-"+name+"-fine-A"]);
      assert.ok(result.every(l => l.attachedTo === "caster"));
    }
  }
});

test("Mantello di Mosche follows one source, at 1.5 m even on a large token", () => {
  const start = layers(flies, {}, [a,b], { caster: token("source", 75, 300) });
  assert.deepEqual(names(start), ["f-mosche-entra-A","f-mosche-ciclo-A"]);
  assert.ok(start.every(l => l.attachedTo === "caster" && l.radius === 75 && l.ownScale));
  assert.equal(Math.round(start[1].delay * .03), 44);
  assert.deepEqual(names(rehydrationLayers(start)), ["f-mosche-ciclo-A"]);
  assert.deepEqual(names(layers(flies, {}, [], { mode: "end" })), ["f-mosche-fine-A"]);
  assert.deepEqual(layers(flies, {}, [], { caster: null }), []);
  assert.equal(layers(flies, {}, [], { gridScale: { multiplier: 10, unit: "ft" } })[0].radius, 37.5);
});

test("Raggio di Infermità separates a panel miss, a saved hit and an applied poison, including Twinned Spell", () => {
  const selected = areaVisualTargets(ray, { immuneIds: ["b"], spellTargetIds: ["a"] }, ["a","b"]);
  assert.deepEqual(selected, ["a","b"]);
  const facts = areaVisualFacts({ spell: { id: ray }, spellInstanceId: "cast", visualOutcomes: { a: "failed", b: "immune" } },
    { changes: [{ id: "a", after: { spells: [{ spellId: ray, instanceId: "cast" }], conditions: [{ condition: "Avvelenato", parentEffectId: "cast" }] } }] });
  const result = layers(ray, facts, [a,b]);
  assert.deepEqual(names(result), ["e-acid-sick-A","e-acid-sick-A","e-acid-sepsis-A","e-acid-fever-A"]);
  assert.deepEqual(result.map(l => l.targetId), ["a","b","a","a"]);
  assert.deepEqual(result.map(l => Math.round(l.delay * .03)), [0,0,8,19]);
  assert.deepEqual(result[0].destination, a.center);
  assert.notEqual(result[1].destination.y, b.center.y);
  assert.deepEqual(result[1].struck, []);
  for (const outcome of ["passed","failed"]) {
    assert.deepEqual(names(layers(ray, { outcomes: { a: outcome }, affected: ["a"], damaged: ["a"] })),
      ["e-acid-sick-A","e-acid-sepsis-A"], "no persistent sign on damage alone");
  }
  assert.deepEqual(layers(ray), []);
  assert.deepEqual(names(layers(ray, { outcomes: { a: "immune" } })), ["e-acid-sick-A"]);
  assert.deepEqual(layers(ray, facts, [a], { caster: null }), []);
});

test("a restored Ray shows only the loop of its own spell entry", () => {
  const items = [a,b].map(t => ({ id: t.id, metadata: { [ID+"/meta"]: {
    [ID+"/spells"]: [{ spellId: ray, casterId: "source", instanceId: "cast" }],
    conditions: [{ condition: "Avvelenato", parentEffectId: "cast" }],
  } } }));
  const [entry] = activeMatchedVisualLifecycles(items, { isSpellVisual: id => id === ray });
  const loops = rehydrationLayers(layers(ray, entry.facts, [a,b]));
  assert.deepEqual(loops.map(l => [l.targetId, l.delay]), [["a",0],["b",0]]);
  assert.ok(loops.every(l => l.effect.asset.endsWith("fever-A.webm")));
});
