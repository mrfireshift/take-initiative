import test from "node:test";
import assert from "node:assert/strict";
import { getSpellAreaRules, spellZoneChoiceIsInstant } from "../src/spellAreaRules.js";
import { staticSpellZoneMetadata, SPELL_STATIC_ZONE_META_KEY as zoneKey } from "../src/spellStaticZoneCore.js";
import { mergeStaticSpellZoneReminderMetadata, planStaticSpellZoneReminder } from "../src/spellStaticZoneReminderCore.js";
import { buildSpellCausality } from "../src/combatLogCausalityCore.js";
import { buildSpellActiveActionPlan } from "../src/spellActiveActionCore.js";
import { getSpellDefinition } from "../src/spells-srd.js";
import { buildMatchedVisualEvent, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles, zoneRootVisual, zoneVisualMetadata, EMBERS_ZONE_VISUAL_KEY, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { groundPatch, groundRemains, groundMask, eraseGround, GROUND } from "../src/catalogueGround.js";
import { areaVisualTargets } from "../src/partyResults.js";
import { ID } from "../src/constants.js";
import { visualAudience } from "../src/visualAudience.js";
import { floodAction, floodTurns, floodRoots, waveQueue } from "../src/cataloguePartialEvents.js";
import { partialScores } from "../src/cataloguePartial.js";

const stone = "xanathar-trasmutare-roccia", water = "control-water";
const casterId = "caster", instanceId = "impact";
const caster = { id: casterId, center: { x: 123, y: 65 }, diameter: 220 };
const preview = { type: "square", start: { x: -640, y: -540 }, end: { x: 640, y: 740 }, dpi: 160 };
const rules = spellId => getSpellAreaRules(spellId, { triggerType: "cast" })[0];
function cast(spellId, placementChoice, options = {}) {
  const zoneId = spellZoneChoiceIsInstant(rules(spellId), placementChoice) ? "" : "fixed";
  return buildMatchedVisualEvent({
    spellId, casterId, caster, sceneDpi: 160, gridScale: { unit: "m", multiplier: 1.5 },
    eventId: "cast", lifecycleId: instanceId, placementChoice, preview, zoneId, targets: [], targetIds: [], ...options,
  });
}
function zone(spellId, ruleChoice) {
  return staticSpellZoneMetadata({
    instanceId, casterId, spellId, role: "root", ruleId: rules(spellId).id, ruleChoice,
  });
}
function root(meta, placementChoice = meta.ruleChoice) {
  return { id: "fixed", position: { x: 200, y: 90 }, metadata: {
    [zoneKey]: meta,
    [EMBERS_ZONE_VISUAL_KEY]: zoneVisualMetadata({ preview, placementChoice, zonePosition: { x: 0, y: 0 } }),
  } };
}
const zoneMetadata = zone(water, "flood");
const group = { casterId, instanceId, spellId: water, name: "Acqua", zoneItemId: "fixed", holders: [], targets: [], castContext: {} };
const plan = buildSpellActiveActionPlan({ spell: getSpellDefinition(water), actionId: "control-water-flood", group });
const history = { causality: buildSpellCausality({
  eventType: "active-action", spellId: water, instanceId, casterId, action: plan.action,
}) };
const mutation = { status: "applied", commandId: "command", commitResult: { sideEffectChanges: [
  { type: "metadata", id: "fixed", metadataKey: zoneKey, after: { present: true, value: zoneMetadata } },
] } };

test("only selected Earth 011 A and Water 012 A branches use their own square, timing and margins", () => {
  assert.equal(partialScores.length, 2);
  assert.ok(partialScores.every(s => s.partial && s.pointOnly));
  for (const [spell, choice, clip, cells, margin, frames, accent] of [
    [stone, "rock-to-mud", "s-earth-slurry-A", 8, 2, 53, 18],
    [stone, "mud-to-rock", "s-earth-crust-A", 8, 2, 53, 22],
    [water, "flood", "s-water-swell-A", 20, 4, 57, 26],
  ]) {
    assert.equal(rules(spell).geometry.size.value, 1.5 * cells);
    const targetIds = areaVisualTargets(spell, { spellTargetIds: ["bystander"] }, ["bystander"]);
    assert.deepEqual(targetIds, []);
    const event = cast(spell, choice, { targetIds, preview: { ...preview, targetIds: ["bystander"] } });
    assert.deepEqual(event.targetIds, []);
    assert.equal(event.layers.length, 1);
    const [layer] = event.layers;
    const plan = matchedVisualLayerPlan(layer, event.dpi);
    assert.equal(plan.url, "/vfx/" + clip + ".webm");
    assert.equal(plan.width / layer.effect.dpi * plan.scale, cells + margin);
    assert.equal(plan.height, plan.width);
    assert.deepEqual(plan.position, { x: 0, y: 100 });
    assert.equal(layer.layer, "DRAWING");
    assert.equal(layer.anchor, "area");
    assert.equal(layer.radius, 80);
    assert.equal(layer.delay, 1000 / 30);
    assert.equal(layer.effect.accentMs, accent * 1000 / 30);
    assert.equal(plan.duration, frames * 1000 / 30);
    const [half] = cast(spell, choice, { gridScale: { unit: "ft", multiplier: 10 } }).layers;
    assert.equal(half.radius, 40);
    assert.equal(matchedVisualLayerPlan(half, 160).scale, 0.5);
  }
});

test("the public square never discloses a hidden occupant and keeps the ordinary caster visibility check", () => {
  for (const [id, choice] of [[stone, "mud-to-rock"], [stone, "rock-to-mud"], [water, "flood"]]) {
    const hidden = { id: "unseen", visible: false };
    const score = partialScores.find(s => s.id === id);
    const targetIds = areaVisualTargets(id, { spellTargetIds: [hidden.id] }, [hidden.id]);
    const event = cast(id, choice, { targetIds, preview: { ...preview, targetIds: [hidden.id] } });
    const audience = visualAudience(score, event, [caster, hidden]);
    assert.deepEqual(audience.remote.layers, event.layers);
    assert.equal(audience.personal, null);
    assert.equal(JSON.stringify(audience.remote).includes(hidden.id), false);
    assert.equal(visualAudience(score, event, [{ ...caster, visible: false }]).remote, null);
  }
});

test("no substitute for falling mud, other water choices, unknown choice, missing geometry or missing roots", () => {
  for (const [id, choice] of [
    [stone, "falling-mud"], [water, "whirlpool"], [water, "redirect"], [water, "part"],
    [water, "mud-to-rock"], [stone, "flood"], [stone, ""], [water, ""],
  ]) assert.deepEqual(cast(id, choice)?.layers ?? [], []);
  for (const [id, choice] of [[stone, "mud-to-rock"], [stone, "rock-to-mud"], [water, "flood"]]) {
    for (const options of [{ mode: "end" }, { casterId: "" }, { facts: { cue: "blast" } },
      { preview: null }, { preview: { ...preview, type: "circle" } }]) {
      assert.deepEqual(cast(id, choice, options)?.layers ?? [], []);
    }
    if (choice !== "mud-to-rock") assert.deepEqual(cast(id, choice, { zoneId: "" })?.layers ?? [], []);
  }
});

test("rock to mud holds under the actual zone and resumes at its translated position without the opening", () => {
  assert.equal(spellZoneChoiceIsInstant(rules(stone), "rock-to-mud"), false);
  const [layer] = cast(stone, "rock-to-mud").layers;
  assert.equal(layer.attachedTo, "zone");
  assert.ok(layer.hold && layer.persistent && !layer.deposit && !layer.fixedPoint);
  assert.deepEqual(rehydrationLayers([layer]), []);
  const item = root(zone(stone, "rock-to-mud"));
  const state = items => activeMatchedVisualLifecycles(items, {
    zoneMetaKey: zoneKey, isSpellVisual: id => id === stone, isFeatureVisual: () => false,
  });
  const [context] = state([item]);
  assert.equal(context.zoneId, item.id);
  assert.equal(context.placementChoice, "rock-to-mud");
  const { layers } = cast(stone, context.placementChoice, context);
  const [held] = rehydrationLayers(layers, { hasPreview: true });
  assert.equal(held.delay, 0);
  assert.equal(held.restored, true);
  assert.deepEqual(held.center, { x: 200, y: 190 });
  assert.deepEqual(rehydrationLayers(layers, { hasPreview: true, shown: [held] }), []);
  assert.deepEqual(state([]), []);
});

test("instant mud to rock restores the last frame independently of the caster, including cleared cells", () => {
  const choice = "mud-to-rock";
  assert.ok(spellZoneChoiceIsInstant(rules(stone), choice));
  assert.ok(spellZoneChoiceIsInstant(rules(stone), "falling-mud"));
  const context = { spellId: stone, casterId, lifecycleId: instanceId, preview };
  const layer = cast(stone, choice).layers[0];
  assert.ok(layer.persistent && layer.hold && layer.fixedPoint && layer.deposit && !layer.restored);
  assert.equal(layer.attachedTo, "");
  const patch = groundPatch(caster, context, choice);
  const owner = rows => ({ ...caster, center: { x: 900, y: 800 }, metadata: { [ID + "/meta"]: { [GROUND]: rows } } });
  const after = owner(patch.fields[GROUND].value);
  assert.equal(groundPatch(after, context, choice), undefined);
  for (const other of ["rock-to-mud", "falling-mud", ""]) assert.equal(groundPatch(caster, context, other), undefined);
  assert.equal(groundPatch(caster, { ...context, zoneId: "fixed" }, choice), undefined);
  const [fixedZone] = cast(stone, choice, { zoneId: "fixed" }).layers;
  assert.ok(fixedZone.hold && !fixedZone.deposit && fixedZone.attachedTo === "zone");
  const erased = owner(eraseGround(after, instanceId, 63).fields[GROUND].value);
  const [saved] = groundRemains(erased);
  assert.deepEqual(groundMask(stone, saved.facts.clearedCells), { side: 8, span: 10, holes: [63] });
  const [restored] = cast(stone, saved.placementChoice, { ...saved, caster: erased }).layers;
  assert.ok(restored.hold && restored.restored && restored.fixedPoint && restored.deposit);
  assert.equal(restored.delay, 0);
  assert.deepEqual(restored.center, layer.center);
  assert.equal(eraseGround(erased, instanceId).fields[GROUND].mode, "delete");
  assert.deepEqual(groundRemains(caster), []);
});

test("the first wave never loops or replays because of a reload, a recipient or concentration", () => {
  const { layers } = cast(water, "flood");
  assert.equal(layers.length, 1);
  assert.ok(layers[0].oneShot && !layers[0].persistent && !layers[0].hold);
  assert.equal(layers[0].attachedTo, "");
  assert.deepEqual(rehydrationLayers(layers, { hasPreview: true }), []);
  assert.deepEqual(cast(water, "flood", { facts: { restoring: true } })?.layers ?? [], []);
  assert.deepEqual(cast(water, "flood", { facts: { restoring: true, cue: "flood" } })?.layers ?? [], []);
});

test("only the applied switch to Flood plays the wave on the current root and position", () => {
  assert.ok(plan.valid);
  assert.equal(plan.zoneRuleChoice, "flood");
  const event = floodAction(mutation, history, zoneKey);
  assert.equal(event.lifecycleId, instanceId);
  assert.equal(event.eventId, instanceId + ":flood:action:command");
  assert.equal(event.facts.cue, "flood");
  assert.deepEqual(event.targetIds, []);
  assert.equal(event.persistent, false);
  // The initial choice saved on the visual may differ from the live root.
  const current = root(zoneMetadata, "whirlpool");
  const stale = [
    root(zone(water, "part")), root({ ...zoneMetadata, role: "subzone" }),
    root({ ...zoneMetadata, casterId: "other" }), root(zone(stone, "rock-to-mud")),
  ];
  const roots = floodRoots([...stale, current], casterId, zoneKey);
  assert.deepEqual(roots, [current]);
  const place = zoneRootVisual(roots, event.facts.zoneOf, zoneKey);
  const [wave] = cast(water, event.placementChoice, { ...event, zoneId: place.id, preview: place.preview }).layers;
  assert.deepEqual(wave.center, { x: 200, y: 190 });
  assert.equal(wave.delay, 0);
  assert.equal(wave.effect.asset, "/vfx/s-water-swell-A.webm");
  assert.equal(zoneRootVisual(floodRoots(stale, casterId, zoneKey), event.facts.zoneOf, zoneKey), null);
  assert.equal(zoneRootVisual(roots, "other-instance", zoneKey), null);
});

test("pending, duplicate and cancelled actions, stale metadata and other choices cannot produce waves", () => {
  for (const delta of [{ status: "pending" }, { status: "rejected" }, { duplicate: true },
    { commandId: "" }, { commitResult: null }, { commitResult: { sideEffectChanges: [] } }]) {
    assert.equal(floodAction({ ...mutation, ...delta }, history, zoneKey), undefined);
  }
  for (const delta of [{ eventType: "cast" }, { actor: { id: "other" } }, { action: { id: "control-water-redirect" } },
    { cause: { instanceId: "other", spellId: water } }, { cause: { instanceId, spellId: stone } }]) {
    assert.equal(floodAction(mutation, { causality: { ...history.causality, ...delta } }, zoneKey), undefined);
  }
  const [change] = mutation.commitResult.sideEffectChanges;
  for (const delta of [{ type: "remove" }, { metadataKey: "other" }, { id: "" }, { after: { present: false, value: zoneMetadata } },
    ...[{ role: "subzone" }, { instanceId: "other" }, { ruleChoice: "part" }, { casterId: "other" }]
      .map(value => ({ after: { present: true, value: { ...zoneMetadata, ...value } } }))]) {
    const update = { ...mutation, commitResult: { sideEffectChanges: [{ ...change, ...delta }] } };
    assert.equal(floodAction(update, history, zoneKey), undefined);
  }
});

test("fresh source turns alone repeat the wave, deduplicated and independent of pending saving throws", () => {
  let metadata = zoneMetadata;
  const played = [];
  for (const [current, round] of [[0, 1], [1, 1], [0, 2], [0, 2], [1, 2], [0, 3], [1, 3], [0, 4]]) {
    if (round === 4) metadata = { ...metadata, ruleChoice: "redirect" };
    const update = planStaticSpellZoneReminder({
      rule: rules(water), zoneItem: root(metadata),
      initiativeState: { order: [casterId, "other"], current, round }, now: 1,
    });
    metadata = mergeStaticSpellZoneReminderMetadata(metadata, update);
    assert.deepEqual(metadata.triggerRuntime.pending, []);
    const cues = floodTurns([...update.newActivations, ...update.newActivations]);
    const queue = waveQueue();
    assert.deepEqual(queue(update.newActivations,1),cues);
    assert.deepEqual(queue(update.newActivations,1),[]);
    assert.deepEqual(queue(update.newActivations,2),cues);
    assert.equal(queue(update.newActivations.map(a=>({...a,turnKey:a.turnKey+":next"})),2).length,cues.length);
    played.push(...cues.map(e => e.eventId));
    for (const cue of cues) {
      assert.equal(cue.facts.zoneOf, instanceId);
      assert.equal(cue.placementChoice, "flood");
      assert.deepEqual(cue.targetIds, []);
      assert.equal(cast(water, cue.placementChoice, cue).layers[0].delay, 0);
      for (const delta of [{ ruleChoice: "whirlpool" }, { targetIds: ["other"] }, { targetIds: casterId },
        { turnKey: "" }, { event: "turn-end" }, { triggerId: "other" }, { spellId: stone }, { id: "" }]) {
        assert.deepEqual(floodTurns([{ ...update.newActivations[0], ...delta }]), []);
      }
    }
  }
  assert.deepEqual(played, ["impact:flood:turn:2:0:caster", "impact:flood:turn:3:0:caster"]);
});
