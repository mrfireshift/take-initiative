import test from "node:test";
import assert from "node:assert/strict";
import { martialMotion } from "../src/platform/vtt/portraitMartial.js";
import { featureDirections } from "../src/spellDirection.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";

const caster = { id: "c", center: { x: 100, y: 120 }, diameter: 150 };
const target = { id: "t", center: { x: 500, y: 420 }, diameter: 150 };
const event = { eventId: "use", mode: "start", casterId: caster.id, targetIds: [target.id] };
const actors = new Map([[caster.id, caster], [target.id, target]]);
const input = { event, caster, actors, target, targets: [target], cell: 150 };
const motion = (clip, more = {}) => martialMotion({ ...input, layer: { effectId: clip }, clip, ...more });
const sample = (track, frame) => track.keys.find(k => k[0] === frame);
const alpha = (track, frame) => sample(track, frame)[3];
const group = featureDirections.filter(s => /^(guerriero-|barbaro-|ranger-|talento-adepto-marziale-|tecnica-superiore-)/.test(s.id));

function attack(spellId, outcome) {
  return buildMatchedVisualEvent({
    spellId, ...event, caster, targets: [target], sceneDpi: 150,
    facts: { outcomes: outcome ? { t: outcome } : {} },
  });
}

test("Passo Etereo · ingresso, stato ricaricato, uscita e Difesa Spettrale appartengono al ranger", () => {
  const [start] = motion("f-ethereal-A");
  assert.equal(start.id, "c");
  assert.deepEqual([0, 10, 16, 22, 36].map(f => alpha(start, f)), [1, 1, .79, .58, .58]);
  const restored = { event: { ...event, eventId: "rehydrate:scene" } };
  assert.deepEqual(motion("f-ethereal-A", restored), []);
  assert.deepEqual(motion("f-ethereal-held-A", restored), [{
    id: "c", keys: [[0, 0, 0, .58], [1, 0, 0, .58]], sustain: true,
  }]);
  const [end] = motion("f-ethereal-ends-A");
  assert.deepEqual([0, 6, 11, 16].map(f => alpha(end, f)), [.58, .58, .79, 1]);
  const [guard] = motion("f-spectral-guard-A");
  assert.equal(guard.id, "c");
  assert.deepEqual([0, 3, 8, 18, 22, 26].map(f => alpha(guard, f)), [1, 1, .58, .58, .79, 1]);
});

test("Freccia Esiliante · nessuna scomparsa su tiro riuscito o ignoto, ritorno sul bersaglio giusto", () => {
  const id = "guerriero-arciere-arcano-tiro-arcano-freccia-esiliante";
  for (const result of ["passed", undefined]) {
    const layers = attack(id, result).layers;
    assert.deepEqual(layers.flatMap(layer => motion(layer.effectId, { layer })), []);
  }
  const shot = attack(id, "failed");
  const [away] = shot.layers.flatMap(layer => motion(layer.effectId, { event: shot, layer }));
  assert.equal(away.id, "t");
  assert.deepEqual([0, 22, 25, 49].map(f => alpha(away, f)), [1, 1, 0, 0]);
  assert.ok(Math.abs(alpha(away, 23) - 20 / 27) < 1e-12);
  const [back] = motion("f-arrow-banish-back-A");
  assert.deepEqual([0, 10, 12, 14].map(f => alpha(back, f)), [0, 0, .5, 1]);
  assert.deepEqual(motion("f-arrow-banish-A", { layer: { targetId: "missing" } }), []);
  assert.deepEqual(motion("f-arrow-banish-A", { actors: new Map() }), []);
});

test("Teletrasporti · una traccia per viaggiatore, nessun percorso inventato", () => {
  for (const [family, frames] of [
    ["leap", [6, 10, 21, 25]], ["charge", [6, 9, 17, 21]],
    ["distant", [4, 7, 9, 13]], ["misty", [9, 12, 22, 26]],
  ]) {
    const [curve] = motion("f-" + family + "-leaves-A");
    assert.deepEqual(frames.map(f => alpha(curve, f)), [1, 0, 0, 1]);
    assert.deepEqual(motion("f-" + family + "-lands-A"), []);
    assert.ok(curve.keys.every(([, x, y]) => x === 0 && y === 0));
  }
  const both = group.find(s => s.id.endsWith("viandante-velato"));
  const pair = both.phases.filter(p => p.who === "from" || p.passing).flatMap(p => motion(p.id));
  assert.deepEqual(pair.map(track => track.id), ["c", "t"]);
  assert.deepEqual(pair[0].keys, pair[1].keys);
  const [out] = motion("f-disperse-leaves-A"), [arrive] = motion("f-disperse-lands-A");
  assert.deepEqual([9, 12, 24].map(f => alpha(out, f)), [1, 0, 0]);
  assert.deepEqual([0, 16, 20].map(f => alpha(arrive, f)), [0, 0, 1]);
});

test("Attacco con Spinta · maestro, talento e tecnica usano solo l'esito manuale confermato", () => {
  const pushes = group.filter(s => s.id.endsWith("-attacco-con-spinta"));
  assert.equal(pushes.length, 3);
  for (const score of pushes) {
    const impact = score.phases.find(p => p.clip === "f-pushing-A").id;
    for (const outcome of [undefined, "passed"])
      assert.ok(!attack(score.id, outcome).layers.some(l => l.effectId === impact));
    const layer = attack(score.id, "failed").layers.find(l => l.effectId === impact);
    assert.ok(layer);
    assert.deepEqual(motion(impact, { layer }), []);
    const manual = { ...layer, manualPush: true };
    const [track] = motion(impact, { layer: manual });
    assert.equal(track.id, "t");
    assert.deepEqual(sample(track, 8), [8, 0, 0]);
    assert.deepEqual(sample(track, 20), [20, 180, 135]);
    assert.deepEqual(sample(track, 32), [32, 360, 270]);
    assert.deepEqual(track.keys.at(-1), [33, 0, 0]);
    assert.deepEqual(motion(impact, { layer: { ...manual, slide: { id: "t" } } }), []);
    assert.deepEqual(motion(impact, { layer: manual, caster: { ...caster, center: target.center } }), []);
  }
});

test("Compagno Primordiale · nessuna comparsa sul ranger se il compagno è già assente", () => {
  const [inbound] = motion("f-acero-entra-A");
  assert.equal(inbound.id, "t");
  assert.deepEqual(inbound.keys.at(-1), [10, 0, 0, 1]);
  assert.equal(inbound.keys.at(-2)[3], 0);
  assert.deepEqual(motion("f-acero-fine-A", { event: { ...event, targetIds: [] } }), []);
  assert.deepEqual(motion("f-acero-fine-A", { actors: new Map([["t", { ...target, visible: false }]]) }), []);
});

test("Il catalogo usa solo curve finite, brevi e monotone nel tempo e rispetta slide e cambi di taglia", () => {
  for (const score of group) {
    for (const phase of score.phases) {
      const layer = { effectId: phase.id, slide: phase.slide, manualPush: true };
      const traces = motion(phase.id, { layer });
      if (phase.slide || score.grows) assert.deepEqual(traces, []);
      assert.deepEqual(martialMotion({ clip: phase.id, event, layer }), []);
      for (const { id, keys } of traces) {
        assert.ok(actors.has(id));
        assert.ok(keys.length >= 2 && keys.length <= 180);
        assert.equal(keys[0][0], 0);
        for (const [i, key] of keys.entries()) {
          assert.ok(key.every(Number.isFinite));
          assert.ok(!i || key[0] > keys[i - 1][0]);
          if (key.length >= 4) assert.ok(key[3] >= 0 && key[3] <= 1);
        }
      }
    }
  }
});
