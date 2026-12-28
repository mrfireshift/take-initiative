import test from "node:test";
import assert from "node:assert/strict";
import { buildSpellCausality } from "../src/combatLogCausalityCore.js";
import { committedStrike, thunderMiss } from "../src/partySecondary.js";
import { ID } from "../src/constants.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { spellDirections } from "../src/spellDirection.js";
import { encounterMotion } from "../src/platform/vtt/portraitEncounter.js";

const caster = { id: "cast", center: { x: 0, y: 0 }, diameter: 160 };
const foe = { id: "foe", center: { x: 160, y: 0 }, diameter: 160 };
const thunder = "phb2014-punizione-tonante";
const impact = "v-thunder-thunder-hit-A";

function attack({ outcome = "hit", save = "failed", victim = foe, spellId = thunder, phase = "resolve",
  mutation = {}, gridScale, fearSave } = {}) {
  const causality = buildSpellCausality({
    eventType: "resolution", spellId, instanceId: "test", phase, casterId: caster.id, targetIds: [victim.id],
    attackOutcome: outcome, outcomes: save ? { [victim.id]: save } : {},
    targets: [{ id: victim.id, requestedDamage: 12, appliedDamage: 12 }],
  });
  const start = committedStrike({ causality, fearSave }, [], mutation);
  if (!start) return;
  const event = buildMatchedVisualEvent({ ...start, caster, targets: [victim], sceneDpi: 160, gridScale });
  const actors = new Map([caster, victim].map(t => [t.id, t]));
  return { event, caster, actors, targets: [victim], layers: event.layers, cell: event.dpi };
}

function tracks(input) {
  const before = structuredClone(input);
  const all = input.layers.flatMap(layer => encounterMotion({ ...input, layer, clip: layer.effectId.split("--")[0],
    target: input.actors.get(layer.targetId) || input.targets[0] }));
  assert.deepEqual(input, before);
  for (const track of all) {
    assert.ok(input.actors.has(track.id));
    assert.ok(track.keys.length <= 180);
    let at = -1;
    for (const key of track.keys) {
      assert.ok(key.every(Number.isFinite));
      assert.ok(key[0] > at);
      at = key[0];
    }
    assert.deepEqual(track.keys[0].slice(1), [0, 0]);
    assert.deepEqual(track.keys.at(-1).slice(1), [0, 0]);
  }
  return all;
}

test("Tonante 008-r1 · mancato in mischia con la carica ancora disponibile", () => {
  const strike = { source: "weapon", range: "melee", outcome: "miss" };
  const action = { id: "sword", range: "melee" };
  const active = { spellId: thunder, instanceId: "ready", casterId: caster.id, castContext: { phase: "prepare" } };
  const card = (status = {}, concentration = {}) => ({ ...caster, metadata: { [ID + "/meta"]: {
    [ID + "/spells"]: [{ ...active, ...status }],
    [ID + "/concentration"]: { thunder: { ...active, targets: [caster.id], ...concentration } },
  } } });
  const actor = card(), before = structuredClone(actor);
  const launch = (source = actor, attack = {}, weapon = {}, targetId = foe.id) =>
    thunderMiss(source, targetId, { ...strike, ...attack }, "swing", { ...action, ...weapon });
  const cue = launch();
  assert.equal(cue.lifecycleId, "ready");
  assert.equal(cue.persistent, false);
  assert.deepEqual(cue.targetIds, [foe.id]);
  const event = buildMatchedVisualEvent({ ...cue, caster, targets: [foe], sceneDpi: 160 });
  assert.deepEqual(event.layers.map(l => l.effectId), ["v-thunder-evade-A"]);
  assert.equal(event.layers[0].oneShot, true);
  assert.deepEqual(tracks({ event, caster, actors: new Map([[caster.id,caster], [foe.id,foe]]),
    targets: [foe], layers: event.layers, cell: event.dpi }), []);
  assert.deepEqual(actor, before);
  for (const result of [{ source: "spell" }, { source: "cantrip" }, { range: "ranged" },
    { outcome: "hit" }, { outcome: "critical" }, { outcome: "failed" }]) assert(!launch(actor, result));
  for (const weapon of [{ spellAttack: true }, { monkWeapon: "unarmed" }, { source: { kind: "spell" } }])
    assert(!launch(actor, {}, weapon));
  for (const status of [{ active: false }, { casterId: foe.id }, { spellId: "branding-smite" },
    { castContext: { phase: "resolve" } }]) assert(!launch(card(status)));
  for (const concentration of [{ active: false }, { instanceId: "other" }, { targets: [foe.id] }])
    assert(!launch(card({}, concentration)));
  assert(!launch(caster));
  assert(!launch(actor, {}, {}, caster.id));
});

test("Tonante 008-r1 · sul solo TS fallito F27–39 del provino, quindi ritorno alla casella", () => {
  for (const outcome of ["hit", "critical"]) {
    const input = attack({ outcome });
    const [swing, contact] = input.layers;
    assert.equal(swing.manualPush, undefined);
    assert.equal(contact.effectId, impact);
    assert.equal(contact.targetId, foe.id);
    assert.equal(contact.manualPush, true);
    assert.equal(contact.delay * .03, 7);
    const all = tracks(input);
    assert.equal(all.length, 1);
    const [track] = all;
    assert.equal(track.id, foe.id);
    // F27–39 in martial-family/008-r1. Expressed in 160 px cells.
    const expected = [0, 6.2962962963, 23.7037037037, 50, 82.962962963, 120.3703703704, 160,
      199.6296296296, 237.037037037, 270, 296.2962962963, 313.7037037037, 320];
    for (const [j, value] of expected.entries()) {
      const [, x, y] = track.keys.find(k => k[0] === 6 + j);
      assert.ok(Math.abs(value - x) < 1e-8);
      assert.equal(y, 0);
    }
    assert.deepEqual(track.keys.slice(-2), [[25, 320, 0], [26, 0, 0]]);
    assert.deepEqual(tracks({ ...input, layers: [...input.layers, { ...contact }] }), all);
  }
});

test("Il colpo può esserci senza spinta. L’esito del TS resta separato dall’attacco e dalla paura", () => {
  assert.equal(attack({ outcome: "miss" }), undefined);
  assert.equal(attack({ phase: "prepare" }), undefined);
  for (const save of ["passed", "immune", "", "hit"]) {
    const input = attack({ save, fearSave: "failed" });
    assert.ok(input.layers.some(l => l.effectId === impact));
    assert.deepEqual(tracks(input), []);
  }
  for (const spellId of ["phb2014-punizione-collerica", "branding-smite", "phb2014-punizione-incandescente"]) {
    assert.deepEqual(tracks(attack({ spellId, fearSave: "failed" })), []);
  }
});

test("Nessuna sovrapposizione con movimento effettivo, pendente o già visibile", () => {
  const position = { type: "token-position", id: foe.id };
  const transfer = { type: "token:teleport", targetId: foe.id };
  for (const mutation of [
    { commitResult: { sideEffectChanges: [position] } },
    { sideEffectsPending: [transfer] }, { sideEffects: [transfer] },
  ]) assert.deepEqual(tracks(attack({ mutation })), []);
  const input = attack({ mutation: { sideEffects: [{ ...transfer, targetId: "someone-else" }] } });
  assert.equal(tracks(input).length, 1);
  assert.deepEqual(tracks({ ...input, layers: [...input.layers, { effectId: "travel", slide: { id: foe.id } }] }), []);
});

test("La direzione segue le due creature e la distanza tiene conto della scala della griglia", () => {
  const victim = { ...foe, center: { x: -120, y: 160 } };
  for (const [unit, multiplier, pixels] of [["m", 1.5, 320], ["ft", 10, 160], ["m", 3, 160]]) {
    const input = attack({ victim, gridScale: { unit, multiplier } });
    const [pose] = tracks(input);
    const [, x, y] = pose.keys.find(k => k[0] === 18);
    assert.ok(Math.abs(x + .6 * pixels) < 1e-8 && Math.abs(y - .8 * pixels) < 1e-8);
  }
});

test("Il ripristino o un soggetto assente non spingono un altro token", () => {
  const input = attack();
  assert.deepEqual(tracks({ ...input, actors: new Map([[caster.id, caster]]) }), []);
  assert.deepEqual(tracks({ ...input, actors: new Map([[foe.id, foe]]) }), []);
  assert.deepEqual(tracks({ ...input, event: { ...input.event, eventId: "rehydrate:scene" } }), []);
  assert.deepEqual(tracks({ ...input, layers: input.layers.map(layer => ({ ...layer, restored: true })) }), []);
  assert.deepEqual(tracks(attack({ victim: { ...foe, center: caster.center } })), []);
  assert.deepEqual(tracks(attack({ victim: { ...foe, visible: false } })), []);
  assert.deepEqual(encounterMotion(), []);
});

test("Le 48 regie · nessuna posa implicita su dimostrazioni, movimenti di gioco o accessori", () => {
  const pattern = /^(?:[vbu]-|(?:radiant|choir|faith|bolster|ward|iris|steady|synapse)(?:-|$))/;
  const scores = spellDirections.filter(s => pattern.test(s.phases[0].clip));
  assert.ok(scores.length >= 48);
  const input = attack();
  const layers = scores.flatMap(s => s.phases.map(p => ({ effectId: p.id, targetId: foe.id })));
  assert.ok(layers.length >= 116);
  assert.deepEqual(tracks({ ...input, layers }), []);
});
