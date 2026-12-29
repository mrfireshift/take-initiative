import test from "node:test";
import assert from "node:assert/strict";

await import("../test-support/spellSweepHarness.js");
const { buildSpellUnifiedPanelContract, createSpellPanelSession } = await import("../src/spellUnifiedPanelCore.js");
const { buildUnifiedPanelViewModel } = await import("../src/spellUnifiedPanelViewCore.js");
const { buildSpellUnifiedAreaCommand } = await import("../src/spellUnifiedAreaAdapter.js");
const { buildSpellAreaResolutionExecutionPlan } = await import("../src/spellAreaResolutionExecutor.js");
const { planCounterspellContext } = await import("../src/counterspellCore.js");
const { buildMatchedVisualEvent, matchedVisualLayerPlan } = await import("../src/embersMatchedVisualCore.js");
const { activeMatchedVisualLifecycles, rehydrationLayers } = await import("../src/embersVisualRehydrationCore.js");
const { enervation, destructiveWave, wilting, counterspellFacts } = await import("../src/revHitsRules.js");
const { areaVisualFacts } = await import("../src/partyResults.js");
const { visualHpWrite } = await import("../src/catalogueFacts.js");
const { visibleFlashes } = await import("../src/revHitsAudience.js");

const META = "com.thebigpicture.initiative/meta";
const SPELLS = "com.thebigpicture.initiative/spells";
const caster = { id: "c", center: { x: 0, y: 0 }, diameter: 100 };
const targets = [["a", -200, 100], ["b", 300, -200], ["d", 500, 100], ["e", 100, -100]]
  .map(([id, x, y]) => ({ id, center: { x, y }, diameter: 100 }));
const show = (spellId, facts, more = {}) => buildMatchedVisualEvent({ spellId, casterId: caster.id, caster,
  sceneDpi: 100, targets, targetIds: ["a"], facts, ...more })?.layers || [];
const frames = l => Math.round(l.delay * .03);
const films = layers => layers.map(l => l.effect.asset.slice("/vfx/s-rev-".length, -5));

test("Counterspell uses the resolved check or automatic result on the named enemy only", () => {
  for (const [level, total, success] of [[3, null, true], [5, 15, true], [5, 14, false]]) {
    const { context } = planCounterspellContext({ slotLevel: 3, spellLevel: level,
      spellName: "Magia", target: { id: "a" }, checkTotal: total });
    const result = show("counterspell", counterspellFacts(context, ["a"]));
    assert.deepEqual(films(result), success ? ["001-deny-A", "unweave-R"] : ["001-deny-A"]);
    assert.equal(result[0].attachedTo, "caster");
    assert.ok(result[0].rotation > 90);
    if (success) {
      assert.equal(result[1].targetId, "a");
      assert.equal(frames(result[1]), 7);
    }
    assert.deepEqual(show("counterspell", counterspellFacts(context, ["b"])), []);
  }
});

test("Circle of Death is one field, at the confirmed centre, even without any occupants", () => {
  const preview = { start: { x: 300, y: 200 }, end: { x: 1500, y: 200 }, type: "circle" };
  const layers = show("circle-of-death", {}, { preview, targets: [], targetIds: [] });
  assert.deepEqual(films(layers), ["circle-C"]);
  assert.deepEqual(layers[0].center, preview.start);
  assert.equal(layers[0].layer, "DRAWING");
  assert.equal(layers[0].persistent, false);
  const film = matchedVisualLayerPlan(layers[0], 100);
  assert.equal(film.width * film.scale / layers[0].effect.dpi, 28);
  assert.deepEqual(show("circle-of-death", {}), []);
});

test("A concealed participant leaves the field visible without disclosing its own impact or identity", () => {
  const hidden = { id: "b", visible: false };
  for (const spellId of [destructiveWave, wilting]) {
    const event = buildMatchedVisualEvent({ spellId, casterId: caster.id, caster, sceneDpi: 100,
      targets, targetIds: ["a", "b"], facts: { outcomes: { a: "passed", b: "failed" } },
      preview: { start: { x: 0, y: 0 }, end: { x: 600, y: 600 }, type: "square" } });
    const seen = visibleFlashes(event, [caster, targets[0], hidden]);
    assert.deepEqual(seen.targetIds, ["a"]);
    assert.deepEqual(seen.layers.map(l => l.targetId).filter(Boolean), ["a"]);
    assert.equal(event.layers.length, seen.layers.length + 1);
    const ground = visibleFlashes(event, [caster]);
    assert.deepEqual(ground.targetIds, []);
    assert.ok(ground.layers.every(l => l.layer === "DRAWING"));
    assert.equal(visibleFlashes(event, [targets[0], hidden]), null);
  }
});

test("Enervation links on the failed save, returns only actual damage and heals on a real gain", () => {
  const common = { damaged: ["a"], healed: ["c"], applied: ["a"] };
  const failed = show(enervation, { ...common, outcomes: { a: "failed" } });
  assert.deepEqual(films(failed), ["probe-A", "leech-A", "draw-A", "mend-A"]);
  assert.deepEqual(failed.map(frames), [0, 10, 10, 29]);
  assert.deepEqual(failed.filter(l => l.persistent).map(l => l.tether && l.forward), [true]);
  assert.deepEqual(failed[2].source, caster.center);
  assert.deepEqual(failed[2].destination, targets[0].center);
  assert.equal(failed[3].attachedTo, "caster");
  assert.deepEqual(films(show(enervation, { ...common, outcomes: { a: "passed" } })),
    ["probe-A", "draw-A", "mend-A"]);
  assert.deepEqual(films(show(enervation, { outcomes: { a: "passed" } })), ["probe-A"]);
  const repeat = show(enervation, { ...common, cue: "drain" });
  assert.deepEqual(films(repeat), ["draw-A", "mend-A"]);
  assert.deepEqual(repeat.map(frames), [0, 19]);
  assert.deepEqual(films(show(enervation, { ...common, cue: "drain", healed: [] })), ["draw-A"]);
  assert.deepEqual(show(enervation, { cue: "drain", damaged: [] }), []);
});

test("Enervation rehydrates the moving tether, never the opening or drain", () => {
  const entry = { spellId: enervation, casterId: "c", instanceId: "bond", active: true };
  const restore = active => activeMatchedVisualLifecycles([
    { id: "c", metadata: { [META]: {} } },
    { id: "a", metadata: { [META]: { [SPELLS]: [{ ...entry, active }] } } },
  ], { isSpellVisual: id => id === enervation });
  const [active] = restore(true);
  const layers = rehydrationLayers(show(enervation, active.facts, active));
  assert.deepEqual(films(layers), ["leech-A"]);
  assert.equal(layers[0].delay, 0);
  assert.deepEqual(restore(false), []);
  assert.deepEqual(show(enervation, {}, { mode: "end", lifecycleId: "bond" }), []);
});

async function area(spellId, variant = "") {
  const wilt = spellId === wilting;
  const slotLevel = wilt ? 8 : 5;
  const contract = buildSpellUnifiedPanelContract({ spellId, phase: "cast", choiceValue: variant, castContext: { slotLevel } });
  const outcomes = wilt ? { a: "failed", b: "passed", d: "failed", e: "failed" } : { a: "failed", b: "passed", d: "failed" };
  const targetIds = Object.keys(outcomes);
  const session = createSpellPanelSession({ contract, casterId: "c", slotLevel, variant, targetIds, outcomes,
    hpValues: wilt ? { damage: 23 } : { damage: 17, secondDamage: 19 },
    placement: { status: "confirmed", confirmed: true, spellId, casterId: "c", ruleId: contract.presentation.placement.ruleId,
      targetLocked: true, targetIds, preview: { type: wilt ? "square" : "circle", start: { x: 0, y: 0 }, end: { x: 600, y: 600 },
        radius: 600, gridOrigin: { x: 0, y: 0 }, dpi: 100, targetIds, targetLocked: true } } });
  const candidates = targets.map((t, i) => ({ key: t.id, label: t.id, hp: 100, hpMax: 100,
    uaType: ["plant", "humanoid", "construct", "undead"][i] }));
  const items = [...candidates, { key: "c" }].map(c => ({ id: c.key, name: c.key, type: "IMAGE", layer: "CHARACTER",
    position: { x: 0, y: 0 }, metadata: { [META]: { hp: 100, hpMax: 100, inInitiative: true, creatureType: c.uaType } } }));
  const command = buildSpellUnifiedAreaCommand({ contract, session, source: { kind: "cast", sceneEpoch: 3 }, sceneEpoch: 3, currentSceneEpoch: 3 });
  assert.equal(command.valid, true, JSON.stringify(command.errors));
  const plan = await buildSpellAreaResolutionExecutionPlan(command, {
    sceneEpoch: 3, isCurrent: () => true, readItems: async ids => items.filter(item => ids.includes(item.id)),
    readAllItems: async () => items, readSceneMetadata: async () => ({}), getInitiativeActorId: async () => null,
    createSpellInstanceId: async () => "instance", getStaticZoneItems: async () => [], buildStaticZoneItems: () => [],
  });
  assert.notEqual(plan.valid, false, JSON.stringify(plan.errors));
  const writes = plan.entries.map(({ item, change }) => visualHpWrite(item.id, item.metadata[META], { hp: change.afterHP }));
  const layers = show(spellId, areaVisualFacts(plan, null, writes), plan.matchedVisualContext);
  const view = buildUnifiedPanelViewModel({ contract, session, targetCandidates: candidates });
  return { layers, view, changes: plan.entries.map(e => [e.item.id, e.change.afterHP]) };
}

test("Horrid Wilting protects constructs and undead in the panel, HP draft and animation", async () => {
  const { layers, changes, view } = await area(wilting);
  assert.deepEqual(changes, [["a", 77], ["b", 89]]);
  assert.deepEqual(films(layers), ["wilt-C", "waterloss-C", "waterloss-C"]);
  assert.deepEqual(layers[0].center, { x: 300, y: 300 });
  assert.deepEqual(layers.slice(1).map(l => l.targetId), ["a", "b"]);
  const byId = id => view.targets.candidates.find(c => c.key === id);
  assert.match(byId("a").saveNote, /svantaggio/);
  assert.equal(byId("d").hpPreview.afterHP, 100);
  assert.equal(byId("e").hpPreview.afterHP, 100);
});

test("Wave places both ground layers under the caster and uses the selected second box on the chosen subset", async () => {
  for (const [variant, film] of [["radiant", "dawn-A"], ["necrotic", "dusk-A"]]) {
    const { layers, changes } = await area(destructiveWave, variant);
    assert.deepEqual(changes, [["a", 64], ["b", 83], ["d", 64]]);
    assert.deepEqual(films(layers), ["heave-A", "quake-A", film, film, film]);
    assert.deepEqual(layers.map(frames), [5, 5, 8, 10, 12]);
    assert.ok(layers.slice(0, 2).every(l => l.layer === "DRAWING" && l.center.x === 0 && l.center.y === 0));
    assert.deepEqual(layers.slice(2).map(l => l.targetId), ["a", "b", "d"]);
  }
});
