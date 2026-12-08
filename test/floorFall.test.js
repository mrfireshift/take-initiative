// ME-7 of take-initiative-vtt (contract 1.20): Take Initiative's answer to a loss of support, the pill of the fall the host
// told, the end of a flight, and the platform layer (floorFallCore.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { answerFloorFall, fallHeightText, flightEnded, floorFallDice, floorFallOperation } from "../src/floorFallCore.js";
import { ZONE_FALL_EFFECT_ID } from "../src/zoneLandingCore.js";
import * as obr from "../src/platform/obr/index.js";
import * as vtt from "../src/platform/vtt/index.js";

const META = "com.thebigpicture.initiative/meta";
const query = (drop, extra = {}) => ({ rid: "r1", items: ["eroe"], from: { floor: "balconata" }, to: { floor: "terra" }, height: drop, drop, cause: "support", ...extra });

test("the dice from the absolute height: 1d6 for each full 3 m, at most 20; in feet the same squares", () => {
  assert.equal(fallHeightText(4.5, "m"), "4,5 m");
  assert.equal(floorFallDice(1.5, 1.5), 0);
  assert.equal(floorFallDice(4.5, 1.5), 1);
  assert.equal(floorFallDice(6, 1.5), 2);
  assert.equal(floorFallDice(13.5, 1.5), 4);
  assert.equal(floorFallDice(150, 1.5), 20);
  assert.equal(floorFallDice(30, 5), 3);
});

test("a creature that falls: «Caduta da 4,5 m · 1d6»; from its flight at 7,5 m its elevation back to 0; a flyer does not fall", () => {
  assert.deepEqual(answerFloorFall(query(4.5), { meta: { elevation: 0 }, metaKey: META }), { fall: true, label: "Caduta da 4,5 m · 1d6" });
  assert.deepEqual(answerFloorFall(query(1.5)), { fall: true, label: "Caduta da 1,5 m" });
  assert.deepEqual(answerFloorFall(query(7.5, { cause: "flight" }), { meta: { elevation: 3, hp: 9 }, metaKey: META }),
    { fall: true, label: "Caduta da 7,5 m · 2d6", patch: { eroe: { [META]: { elevation: 0, hp: 9 } } } });
  assert.deepEqual(answerFloorFall(query(20, { cause: "flight" }), { meta: { elevation: 20 }, metaKey: META, perSquare: 5, unit: "ft" }),
    { fall: true, label: "Caduta da 20 ft · 2d6", patch: { eroe: { [META]: { elevation: 0 } } } });
  assert.deepEqual(answerFloorFall(query(4.5), { flies: true }), { fall: false, reason: "Vola" });
  // Not a question: the host decides alone.
  assert.deepEqual(answerFloorFall({ items: [] }), { fall: true });
});

test("the pill of the fall the host told: the dice of its drop, asked at once, prone if it takes damage; none for a link or a short fall", () => {
  const operation = floorFallOperation({ rid: "r1", reason: "fall", items: ["eroe"], length: 4.5 });
  assert.equal(operation.type, "condition:add");
  assert.deepEqual(operation.targetIds, ["eroe"]);
  assert.equal(operation.conditionName, "Caduta da 4,5 m");
  assert.equal(operation.options.effectId, ZONE_FALL_EFFECT_ID);
  assert.equal(operation.options.effectDetail, "1d6 contundenti; Prona se subisce danni.");
  assert.deepEqual(operation.options.deferredEffect.resolution, { mode: "manual-damage", damage: { dice: "1d6", type: "contundenti" } });
  // The shaft over three floors: from 13,5 m, 4d6.
  assert.equal(floorFallOperation({ reason: "fall", items: ["eroe"], length: 13.5 }).options.effectDetail, "4d6 contundenti; Prona se subisce danni.");
  assert.equal(floorFallOperation({ reason: "link", items: ["eroe"], length: 4.5 }), null);
  assert.equal(floorFallOperation({ reason: "fall", items: ["eroe"], length: 1.5 }), null);
});

test("the end of a flight: only a token that flew and flies no more", () => {
  assert.equal(flightEnded(true, false), true);
  assert.equal(flightEnded(undefined, false), false, "first seen");
  assert.equal(flightEnded(false, false), false);
  assert.equal(flightEnded(true, true), false);
});

test("the platform layer: Owlbear has nothing below and proposes nothing; the VTT asks a host of 1.20", () => {
  assert.equal(obr.supportBelow("eroe"), null);
  assert.equal(obr.proposeFall("eroe"), false);
  const previous = globalThis.window;
  try {
    assert.equal(vtt.supportBelow("eroe"), null);
    globalThis.window = { __tivttHost: { contractVersion: "1.19", sdk: {} } };
    assert.equal(vtt.supportBelow("eroe"), null);
    assert.equal(vtt.proposeFall("eroe"), false);
    const asked = [];
    const proposed = [];
    globalThis.window = { __tivttHost: {
      contractVersion: "1.20", sdk: {},
      supportBelow: (id, at) => { asked.push([id, at]); return id === "eroe" ? { floor: "terra", base: 0, drop: 4.5 } : null; },
      proposeFall: (id) => proposed.push(id),
    } };
    assert.deepEqual(vtt.supportBelow("eroe"), { floor: "terra", base: 0, drop: 4.5 });
    assert.deepEqual(vtt.supportBelow("eroe", { height: 9 }), { floor: "terra", base: 0, drop: 4.5 });
    assert.equal(vtt.supportBelow("altro"), null);
    assert.deepEqual(asked, [["eroe", undefined], ["eroe", { height: 9 }], ["altro", undefined]]);
    assert.equal(vtt.proposeFall("eroe"), true);
    assert.equal(vtt.proposeFall(""), false);
    assert.deepEqual(proposed, ["eroe"]);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});
