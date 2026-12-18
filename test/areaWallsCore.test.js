// FV-10b of the VTT: an area's creatures split by the walls the host knows.
import { test } from "node:test";
import assert from "node:assert/strict";
import { areaHitsBounds } from "../src/aoeGeometryCore.js";
import { areaWallBlock, splitByWalls } from "../src/areaWallsCore.js";

const cell = (column, row) => ({ column, row, x: column * 100, y: row * 100, width: 100, height: 100 });
const bounds = (x, y) => ({ min: { x: x + 10, y: y + 10 }, max: { x: x + 90, y: y + 90 } });

test("FV-10b: the creatures whose cells the walls cut off are named apart; without an answer nothing changes", () => {
  const area = { type: "circle", origin: { x: 50, y: 50 }, cells: [cell(0, 0), cell(1, 0), cell(2, 0)] };
  const candidates = [{ id: "a", bounds: bounds(100, 0) }, { id: "b", bounds: bounds(200, 0) }];
  assert.deepEqual(splitByWalls({ area, ids: ["a", "b"], candidates, kept: [0, 1], hits: areaHitsBounds }), { hit: ["a"], behindWall: ["b"] });
  assert.deepEqual(splitByWalls({ area, ids: ["a", "b"], candidates, kept: null, hits: areaHitsBounds }), { hit: ["a", "b"], behindWall: [] }, "Owlbear");
  assert.deepEqual(splitByWalls({ area, ids: ["a", "b"], candidates, kept: [0, 1, 2], hits: areaHitsBounds }), { hit: ["a", "b"], behindWall: [] });
  assert.equal(areaWallBlock("fireball"), "spread");
  assert.equal(areaWallBlock("cone-of-cold"), "movement");
});

test("FV-10b: every spreading spell is an area of the catalog", async () => {
  const { SPELL_AREA_RULES } = await import("../src/spellAreaRules.js");
  const { SPREADING_SPELLS } = await import("../src/areaWallsCore.js");
  const spells = new Set((Array.isArray(SPELL_AREA_RULES) ? SPELL_AREA_RULES : Object.values(SPELL_AREA_RULES)).map((rule) => rule.spellId));
  for (const spellId of SPREADING_SPELLS) assert.ok(spells.has(spellId), spellId);
});

test("contract 1.55: a zone cut by the walls holds the creatures with the centre of a square in what is left", async () => {
  const { zoneCandidates } = await import("../src/areaWallsCore.js");
  const creature = (id, x, y, size = 1) => ({ item: { id }, bounds: { min: { x, y }, max: { x: x + size * 100, y: y + size * 100 } } });
  // The walls leave x < 300; a creature of two squares across the wall has one column inside.
  const holds = (points) => points.map(({ x }) => x < 300);
  const list = [creature("dentro", 200, 0), creature("fuori", 300, 0), creature("a-cavallo", 200, 100, 2), creature("appena", 260, 0)];
  assert.deepEqual(zoneCandidates(list, 100, holds).map(({ item }) => item.id), ["dentro", "a-cavallo"]);
  assert.equal(zoneCandidates(list, 100, () => null), list, "no wall: every creature");
});
