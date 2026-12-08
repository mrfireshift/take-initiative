// ME-8 of take-initiative-vtt (contract 1.21): the flight between floors (floorFlightCore.js) and the platform layer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FLOOR_REBASE_FIELD, flightCandidate, flightTransferRequest, floorRebased } from "../src/floorFlightCore.js";
import * as obr from "../src/platform/obr/index.js";
import * as vtt from "../src/platform/vtt/index.js";

const META = "com.thebigpicture.initiative/meta";
const token = (elevation, extra = {}, meta = {}) => ({
  id: "eroe", layer: "CHARACTER", position: { x: 500, y: 500 }, metadata: { [META]: { elevation, ...meta } }, ...extra,
});

test("the host's rewriting is told by floorRebase: a new value, or one taken away (its undo); a write of Take Initiative keeps it", () => {
  assert.equal(FLOOR_REBASE_FIELD, "floorRebase");
  assert.equal(floorRebased(token(7), token(1, {}, { floorRebase: "a" }), META), true);
  assert.equal(floorRebased(token(1, {}, { floorRebase: "a" }), token(7), META), true, "the host's undo");
  assert.equal(floorRebased(token(1, {}, { floorRebase: "a" }), token(0, {}, { floorRebase: "b" }), META), true);
  assert.equal(floorRebased(token(1, {}, { floorRebase: "a" }), token(2, {}, { floorRebase: "a" }), META), false);
  assert.equal(floorRebased(token(1), token(2), META), false);
  assert.equal(floorRebased(null, token(2), META), false);
});

test("a change asks floorAt: a token's height, or its move at a height; not on the ground, not the rewriting, not an attachment or a prop", () => {
  assert.equal(flightCandidate(token(5), token(7), META), true);
  assert.equal(flightCandidate(token(7), token(7, { position: { x: 900, y: 500 } }), META), true);
  assert.equal(flightCandidate(token(0), token(0, { position: { x: 900, y: 500 } }), META), false, "a walk on its floor");
  assert.equal(flightCandidate(token(7), token(7), META), false);
  assert.equal(flightCandidate(token(7), token(1, {}, { floorRebase: "a" }), META), false);
  assert.equal(flightCandidate(token(5, { layer: "MOUNT" }), token(7, { layer: "MOUNT" }), META), true);
  assert.equal(flightCandidate(token(5, { layer: "PROP" }), token(7, { layer: "PROP" }), META), false);
  assert.equal(flightCandidate(token(5, { attachedTo: "cavallo" }), token(7, { attachedTo: "cavallo" }), META), false);
  assert.equal(flightCandidate(null, token(7), META), false, "a token that just appeared");
});

test("the request: the same absolute height on the new floor, marked, the rest of the meta kept; from the height before; nothing when the floor stays", () => {
  const meta = { elevation: 7, hp: 20, initiativeCard: { speed: 9 } };
  // In the courtyard from 5,5 to 7 m: the walls at 6, the hero at 1 m on them.
  assert.deepEqual(
    flightTransferRequest({ id: "eroe", target: { floor: "mura", base: 6, current: "terra", height: 7 }, before: 5.5, after: 7, meta, metaKey: META, rid: "r1" }),
    { items: ["eroe"], to: "mura", reason: "flight", from: 5.5, patch: { eroe: { [META]: { elevation: 1, hp: 20, initiativeCard: { speed: 9 }, floorRebase: "r1" } } } },
  );
  // Coming down from the walls into the courtyard: from 0,5 to 0 on the walls, at 6 m on the ground.
  assert.deepEqual(
    flightTransferRequest({ id: "eroe", target: { floor: "terra", base: 0, current: "mura", height: 6 }, before: 0.5, after: 0, meta: { elevation: 0, floorRebase: "r1" }, metaKey: META, rid: "r2" }),
    { items: ["eroe"], to: "terra", reason: "flight", from: 6.5, patch: { eroe: { [META]: { elevation: 6, floorRebase: "r2" } } } },
  );
  assert.equal(flightTransferRequest({ id: "eroe", target: { floor: "terra", base: 0, current: "terra", height: 7 }, before: 5, after: 7, meta, metaKey: META, rid: "r3" }), null);
  assert.equal(flightTransferRequest({ id: "eroe", target: null, before: 5, after: 7, meta, metaKey: META, rid: "r4" }), null);
  assert.equal(flightTransferRequest({ id: "eroe", target: { floor: "mura", base: 6, current: "terra", height: 7 }, before: 5, after: 7, meta, metaKey: META, rid: "" }), null);
  assert.equal(flightTransferRequest({ id: "eroe", target: { floor: "mura", base: 6, current: "terra", height: 7 }, before: 5, after: 7, meta: null, metaKey: META, rid: "r5" }), null, "no meta: no patch that would take it away");
});

test("the platform layer: Owlbear has no floor of reference and moves nobody; the VTT asks a host of 1.21", () => {
  assert.equal(obr.floorAt("eroe"), null);
  assert.equal(obr.requestTransfer({ items: ["eroe"], to: "mura", reason: "flight" }), false);
  const previous = globalThis.window;
  try {
    assert.equal(vtt.floorAt("eroe"), null);
    globalThis.window = { __tivttHost: { contractVersion: "1.20", sdk: {} } };
    assert.equal(vtt.floorAt("eroe"), null);
    assert.equal(vtt.requestTransfer({ items: ["eroe"], to: "mura", reason: "flight" }), false);
    const asked = [];
    const requested = [];
    globalThis.window = { __tivttHost: {
      contractVersion: "1.21", sdk: {},
      floorAt: (id, at) => { asked.push([id, at]); return id === "eroe" ? { floor: "mura", base: 6, current: "terra", height: 7, crosses: [] } : null; },
      requestTransfer: (request) => { requested.push(request); return request.to === "mura"; },
    } };
    assert.deepEqual(vtt.floorAt("eroe"), { floor: "mura", base: 6, current: "terra", height: 7, crosses: [] });
    assert.deepEqual(vtt.floorAt("eroe", { height: 9, from: 5 }), { floor: "mura", base: 6, current: "terra", height: 7, crosses: [] });
    assert.equal(vtt.floorAt("altro"), null);
    assert.equal(vtt.floorAt(""), null);
    assert.deepEqual(asked, [["eroe", undefined], ["eroe", { height: 9, from: 5 }], ["altro", undefined]]);
    assert.equal(vtt.requestTransfer({ items: ["eroe"], to: "mura", reason: "flight" }), true);
    assert.equal(vtt.requestTransfer({ items: ["eroe"], to: "torre", reason: "flight" }), false);
    assert.equal(vtt.requestTransfer(null), false);
    assert.equal(requested.length, 2);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});
