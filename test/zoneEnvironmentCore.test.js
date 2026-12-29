// L10-2 of the VTT's docs/PIANO_FASE_5.md: the physical effects of the spells' zones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SPELL_AREA_RULES } from "../src/spellAreaRules.js";
import { SPELL_STATIC_ZONE_META_KEY } from "../src/spellStaticZoneCore.js";
import { ZONE_EFFECTS_BY_SPELL, sceneZoneEffects, shownByAnimation, zoneEffectsOf } from "../src/zoneEnvironmentCore.js";

const zone = (id, spellId, role = "root") => ({ id, type: "PATH", metadata: { [SPELL_STATIC_ZONE_META_KEY]: { version: 1, instanceId: `i-${id}`, spellId, role } } });

test("L10-2: a zone's root gets its spell's effects; its geometry, a subzone, a token get none", () => {
  assert.deepEqual(zoneEffectsOf(zone("z", "darkness")), [{ kind: "darkness", magical: true, level: 2 }]);
  assert.deepEqual(zoneEffectsOf(zone("g", "darkness", "geometry")), []);
  assert.deepEqual(zoneEffectsOf(zone("s", "fog-cloud", "subzone")), []);
  assert.deepEqual(zoneEffectsOf(zone("m", "magic-missile")), []);
  assert.deepEqual(zoneEffectsOf({ id: "t", type: "IMAGE" }), []);
  assert.deepEqual(sceneZoneEffects([zone("a", "fog-cloud"), zone("b", "daylight"), zone("c", "alarm")]).map((entry) => [entry.id, entry.effects.map((effect) => effect.kind)]),
    [["a", ["obscure"]], ["b", ["light"]]]);
});

test("contract 1.55: the darkness and the clouds that spread say from where, in the zone's own space; the others do not", async () => {
  const { AOE_AREA_META_KEY } = await import("../src/aoeStyle.js");
  const at = (spellId, position) => {
    const item = zone("z", spellId);
    item.position = position;
    item.metadata[AOE_AREA_META_KEY] = { type: "circle", start: { x: 400, y: 300 }, end: { x: 700, y: 300 }, dpi: 100, basePosition: { x: 100, y: 0 } };
    return zoneEffectsOf(item);
  };
  assert.deepEqual(at("darkness", { x: 100, y: 0 }), [{ kind: "darkness", magical: true, level: 2, spread: [300, 300] }]);
  assert.deepEqual(at("fog-cloud", { x: 900, y: 50 }), [{ kind: "obscure", grade: "heavy", spread: [300, 300] }]);
  assert.deepEqual(at("sleet-storm", { x: 0, y: 0 })[0], { kind: "obscure", grade: "heavy" });
  // Contract 1.56: Incendiary Cloud does as Darkness: its walls, and its animation in place of the black.
  assert.deepEqual(at("incendiary-cloud", { x: 100, y: 0 }), [{ kind: "obscure", grade: "heavy", animated: true, spread: [300, 300] }]);
  assert.deepEqual(at("stinking-cloud", { x: 100, y: 0 }), [{ kind: "obscure", grade: "heavy", animated: true, spread: [300, 300] }]);
});

test("contract 1.56: incendiary cloud and the sand wall retain obscuration under their animation", () => {
  assert.deepEqual(zoneEffectsOf(zone("sand", "xanathar-muro-di-sabbia")), [{ kind: "obscure", grade: "heavy", animated: true }]);
  assert.deepEqual(Object.keys(ZONE_EFFECTS_BY_SPELL).filter((spellId) => ZONE_EFFECTS_BY_SPELL[spellId].some((effect) => effect.animated)), ["stinking-cloud","incendiary-cloud","xanathar-muro-di-sabbia"]);
  assert.deepEqual(["incendiary-cloud", "fog-cloud", "darkness", "nope"].map(shownByAnimation), [true, false, false, false]);
});

test("L10-2: every spell of the table is a zone of the catalog", () => {
  const rules = Array.isArray(SPELL_AREA_RULES) ? SPELL_AREA_RULES : Object.values(SPELL_AREA_RULES);
  const spells = new Set(rules.map((rule) => rule.spellId));
  for (const spellId of Object.keys(ZONE_EFFECTS_BY_SPELL)) assert.ok(spells.has(spellId), spellId);
});

test("FV-11 of the VTT: each panel of Wall of Stone and Wall of Ice blocks along its line; Wall of Force along its edge or around its dome", async () => {
  const { AOE_AREA_META_KEY } = await import("../src/aoeStyle.js");
  const panel = (id, spellId, childKind = "panel") => ({ id, type: "PATH", position: { x: 0, y: 0 }, metadata: { [SPELL_STATIC_ZONE_META_KEY]: {
    version: 1, role: "subzone", instanceId: "i", spellId, childKind, childIndex: 0, geometry: { type: "line", start: { x: 400, y: 50 }, end: { x: 600, y: 50 }, dpi: 100 } } } });
  assert.deepEqual(zoneEffectsOf(panel("p", "wall-of-stone")), [{ kind: "block", movement: true, sight: true, effects: true, line: [400, 50, 600, 50] }]);
  assert.deepEqual(zoneEffectsOf(panel("p", "wall-of-ice")), [{ kind: "block", movement: true, sight: true, effects: true, line: [400, 50, 600, 50] }]);
  assert.deepEqual(zoneEffectsOf(panel("b", "wall-of-stone", "bar")), [], "a panel's bar");
  assert.deepEqual(zoneEffectsOf(panel("f", "wall-of-ice", "frigid-air")), [], "the frigid air a panel leaves");
  assert.deepEqual(zoneEffectsOf(zone("r", "wall-of-stone")), [], "the root covers the whole wall: no block");
  const force = (area) => ({ ...zone("w", "wall-of-force"), metadata: { ...zone("w", "wall-of-force").metadata, [AOE_AREA_META_KEY]: area } });
  assert.deepEqual(zoneEffectsOf(force({ type: "line", start: { x: 100, y: 100 }, end: { x: 100, y: 1040 }, dpi: 100 })),
    [{ kind: "block", movement: true, effects: true, line: [100, 100, 100, 1000] }], "as long as the squares it covers");
  assert.deepEqual(zoneEffectsOf(force({ type: "circle", start: { x: 100, y: 100 }, end: { x: 300, y: 100 }, dpi: 100 })), [{ kind: "block", movement: true, effects: true }]);
  assert.deepEqual(sceneZoneEffects([panel("p", "wall-of-stone"), panel("b", "wall-of-stone", "bar")]).map((entry) => entry.id), ["p"]);
});
