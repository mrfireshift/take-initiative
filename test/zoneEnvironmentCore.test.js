// L10-2 of the VTT's docs/PIANO_FASE_5.md: the physical effects of the spells' zones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SPELL_AREA_RULES } from "../src/spellAreaRules.js";
import { SPELL_STATIC_ZONE_META_KEY } from "../src/spellStaticZoneCore.js";
import { ZONE_EFFECTS_BY_SPELL, sceneZoneEffects, zoneEffectsOf } from "../src/zoneEnvironmentCore.js";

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

test("L10-2: every spell of the table is a zone of the catalog", () => {
  const rules = Array.isArray(SPELL_AREA_RULES) ? SPELL_AREA_RULES : Object.values(SPELL_AREA_RULES);
  const spells = new Set(rules.map((rule) => rule.spellId));
  for (const spellId of Object.keys(ZONE_EFFECTS_BY_SPELL)) assert.ok(spells.has(spellId), spellId);
});
