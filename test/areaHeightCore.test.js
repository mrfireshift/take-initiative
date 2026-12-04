import test from "node:test";
import assert from "node:assert/strict";

import {
  areaAtHeight,
  areaCentreHeight,
  areaSolid,
  riseInSquares,
  splitByHeight,
} from "../src/areaHeightCore.js";
import { areaHitsBounds, buildCircleArea, buildSquareArea } from "../src/aoeGeometryCore.js";
import { getSpellAreaRuleById } from "../src/spellAreaRules.js";

const DPI = 100;
// A creature one square large, `across` squares east of the point (the cells' corner) and `down` squares south.
const bounds = (across, down = 0) => ({
  min: { x: across * DPI + 10, y: down * DPI + 10 },
  max: { x: (across + 1) * DPI - 10, y: (down + 1) * DPI - 10 },
});

test("MP-7a: the solid of a spell's area, from its rule", () => {
  assert.deepEqual(areaSolid({ rule: getSpellAreaRuleById("fireball:cast") }), { kind: "sphere" });
  assert.deepEqual(areaSolid({ rule: getSpellAreaRuleById("ice-storm:cast") }), { kind: "column", squares: 8 });
  assert.deepEqual(areaSolid({ rule: getSpellAreaRuleById("moonbeam:cast") }), { kind: "column", squares: 8 });
  assert.deepEqual(areaSolid({ rule: getSpellAreaRuleById("web:cast") }), { kind: "column", squares: null });
  assert.deepEqual(areaSolid({ rule: getSpellAreaRuleById("thunderwave:cast") }), { kind: "column", squares: 3 });
  assert.equal(areaSolid({ rule: getSpellAreaRuleById("cone-of-cold:cast") }), null);
  assert.equal(areaSolid({ rule: { spellId: "spike-growth", geometry: { shape: "circle" } } }), null);
});

test("MP-7a: the area tool's shapes, without a rule", () => {
  assert.deepEqual(areaSolid({ type: "circle" }), { kind: "sphere" });
  assert.deepEqual(areaSolid({ type: "square" }), { kind: "column", squares: null });
  assert.equal(areaSolid({ type: "cone" }), null);
  assert.equal(areaSolid({ type: "line" }), null);
});

test("MP-7a: the card's criterion, a Fireball on the battlements", () => {
  // The battlements' floor at 6 m, the Fireball laid on it; squares of 1,5 m.
  const area = buildCircleArea({ x: 0, y: 0 }, { x: 4 * DPI, y: 0 }, DPI);
  const solid = areaSolid({ rule: getSpellAreaRuleById("fireball:cast") });
  const centreHeight = areaCentreHeight({ floorBase: 6 });
  const result = splitByHeight({
    area,
    solid,
    centreHeight,
    multiplier: 1.5,
    hits: areaHitsBounds,
    candidates: [
      { id: "archer", bounds: bounds(0), height: 6 },
      // 4 m below and 3 m aside: taken.
      { id: "orc-near", bounds: bounds(2), height: 2 },
      // 9 m below: not taken.
      { id: "orc-far", bounds: bounds(0, 1), height: -3 },
      // Off the area on the map: neither.
      { id: "outside", bounds: bounds(9), height: 6 },
    ],
  });
  assert.deepEqual(result, { hit: ["archer", "orc-near"], outOfHeight: ["orc-far"] });
});

test("MP-7a: a sphere narrows with the height, as a ball does", () => {
  const area = buildCircleArea({ x: 0, y: 0 }, { x: 4 * DPI, y: 0 }, DPI);
  const solid = { kind: "sphere" };
  const flat = areaAtHeight(area, solid, 0);
  const high = areaAtHeight(area, solid, 3);
  assert.equal(flat.cells.length, area.cells.length);
  assert.ok(high.cells.length > 0 && high.cells.length < area.cells.length);
  assert.ok(areaHitsBounds(high, bounds(0)));
  assert.ok(!areaHitsBounds(high, bounds(3)));
  assert.equal(areaAtHeight(area, solid, -4.5).cells.length, 0);
});

test("MP-7a: a column takes from its base to its top, nothing below", () => {
  const area = buildSquareArea({ x: 0, y: 0 }, { x: 4 * DPI, y: 4 * DPI }, DPI);
  const cube = { kind: "column", squares: null };
  assert.equal(areaAtHeight(area, cube, 0).cells.length, area.cells.length);
  assert.equal(areaAtHeight(area, cube, 4).cells.length, area.cells.length);
  assert.equal(areaAtHeight(area, cube, 4.5).cells.length, 0);
  assert.equal(areaAtHeight(area, cube, -0.5).cells.length, 0);
  const cylinder = { kind: "column", squares: 8 };
  assert.equal(areaAtHeight(area, cylinder, 7.9).cells.length, area.cells.length);
});

test("MP-7a: without a solid, every height as before", () => {
  const area = buildCircleArea({ x: 0, y: 0 }, { x: 2 * DPI, y: 0 }, DPI);
  assert.equal(areaAtHeight(area, null, 40), area);
  const result = splitByHeight({
    area, solid: null, centreHeight: 0, multiplier: 1.5, hits: areaHitsBounds,
    candidates: [{ id: "bird", bounds: bounds(0), height: 60 }],
  });
  assert.deepEqual(result, { hit: ["bird"], outOfHeight: [] });
});

test("MP-7a: heights in squares, in meters or in feet alike", () => {
  assert.equal(riseInSquares(6, 0, 1.5), 4);
  assert.equal(riseInSquares(20, 0, 5), 4);
  assert.equal(riseInSquares(0, 6, 1.5), -4);
  assert.equal(riseInSquares(3, 0, 0), 3);
});

test("MP-7a: the centre's height, from the caster or from the floor", () => {
  assert.equal(areaCentreHeight({ fromCaster: true, casterHeight: 7.5, floorBase: 6, elevation: 3 }), 7.5);
  assert.equal(areaCentreHeight({ floorBase: 6, elevation: 3 }), 9);
  assert.equal(areaCentreHeight(), 0);
});
