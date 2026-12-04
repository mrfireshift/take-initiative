// MP-3 of the VTT (docs/PIANO_MULTIPIANO.md): the distances in 3D use the absolute height, the base of the token's floor
// plus its elevation. On Owlbear, and in the VTT without floors, every base is 0 and the distances do not change.
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import * as platform from "#platform";
import { createFloorHeights, floorBaseOf } from "../src/floorHeightCore.js";

const META_KEY = "com.thebigpicture.initiative/meta";
// The castle of the VTT's plan: cells at −4, ground at 0, walls at +6.
const castle = {
  ground: "terra",
  floors: [{ id: "prigioni", name: "Prigioni", base: -4 }, { id: "terra", name: "Terra", base: 0 }, { id: "mura", name: "Mura", base: 6 }],
  items: { arciere: "mura", prigioniero: "prigioni", perso: "sparito" },
};

test("the base of an item's floor: its own, the ground's when it has none or it is unknown, 0 without floors", () => {
  assert.equal(floorBaseOf(castle, "arciere"), 6);
  assert.equal(floorBaseOf(castle, "prigioniero"), -4);
  assert.equal(floorBaseOf(castle, "guardia"), 0);
  assert.equal(floorBaseOf(castle, "perso"), 0);
  assert.equal(floorBaseOf({ ...castle, floors: [{ id: "terra", base: 2 }] }, "guardia"), 2);
  assert.equal(floorBaseOf({ ...castle, floors: [{ id: "terra", base: "alto" }] }, "guardia"), 0);
  assert.equal(floorBaseOf(null, "arciere"), 0);
  assert.equal(floorBaseOf({ floors: "rotto" }, "arciere"), 0);
});

test("the floors are read once the host answers, then follow its changes; before it each call asks again", () => {
  let answer = null;
  let reads = 0;
  const listeners = [];
  const heights = createFloorHeights({
    read: () => { reads += 1; return answer; },
    listen: (listener) => { listeners.push(listener); return () => {}; },
  });
  assert.equal(heights.baseOf("arciere"), 0);
  assert.equal(heights.baseOf("arciere"), 0);
  assert.equal(reads, 2);
  answer = castle;
  assert.equal(heights.baseOf("arciere"), 6);
  assert.equal(heights.baseOf("prigioniero"), -4);
  assert.equal(reads, 3);
  assert.equal(listeners.length, 1);
  listeners[0]({ ...castle, items: { arciere: "terra" } });
  assert.equal(heights.baseOf("arciere"), 0);
  listeners[0](null);
  assert.equal(heights.baseOf("prigioniero"), 0);
});

test("the floors through #platform: none outside a host; in the VTT from a host of contract 1.5", async () => {
  assert.equal(platform.floors(), null);
  assert.equal(typeof platform.onFloorsChange(() => {}), "function");
  const vtt = await import("../src/platform/vtt/index.js");
  const previous = globalThis.window;
  try {
    globalThis.window = { __tivttHost: { contractVersion: "1.4", sdk: {} } };
    assert.equal(vtt.floors(), null);
    assert.equal(typeof vtt.onFloorsChange(() => {}), "function");
    const heard = [];
    globalThis.window.__tivttHost = {
      contractVersion: "1.5", sdk: {},
      floors: () => castle,
      onFloorsChange: (listener) => { heard.push(listener); return () => heard.splice(heard.indexOf(listener), 1); },
    };
    assert.deepEqual(vtt.floors(), castle);
    const stop = vtt.onFloorsChange(() => {});
    assert.equal(heard.length, 1);
    stop();
    assert.equal(heard.length, 0);
    globalThis.window.__tivttHost.floors = () => { throw new Error("gone"); };
    globalThis.window.__tivttHost.onFloorsChange = () => { throw new Error("gone"); };
    assert.equal(vtt.floors(), null);
    assert.equal(typeof vtt.onFloorsChange(() => {}), "function");
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("the distance in 3D between tokens on different floors counts the floors' bases (in the VTT)", async () => {
  mock.module("@owlbear-rodeo/sdk", { exports: { default: {} } });
  const { measureItems, readAbsoluteElevation } = await import("../src/distance3d.js");
  const token = (id, x, elevation) => ({ id, position: { x, y: 0 }, metadata: { [META_KEY]: { elevation } } });
  const context = { dpi: 100, multiplier: 1.5 };
  const previous = globalThis.window;
  const vtt = platform.platformName === "vtt";
  try {
    if (vtt) globalThis.window = { __tivttHost: { contractVersion: "1.5", sdk: {}, floors: () => castle, onFloorsChange: () => () => {} } };
    // The archer 1.5 m above the walls, the guard on the ground 4 squares away (6 m).
    const archer = token("arciere", 0, 1.5);
    const guard = token("guardia", 400, 0);
    const measured = measureItems(archer, guard, context);
    assert.equal(measured.horizontal, 6);
    assert.equal(measured.vertical, vtt ? 7.5 : 1.5);
    assert.equal(readAbsoluteElevation(archer), vtt ? 7.5 : 1.5);
    assert.equal(readAbsoluteElevation(token("prigioniero", 0, 1)), vtt ? -3 : 1);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("MP-7: the base of the window's floor, from the snapshot's current (contract 1.10)", async () => {
  const { currentFloorBase } = await import("../src/floorHeightCore.js");
  const snapshot = { ground: "terra", floors: [{ id: "terra", base: 0 }, { id: "mura", base: 6 }], items: {} };
  assert.equal(currentFloorBase({ ...snapshot, current: "mura" }), 6);
  assert.equal(currentFloorBase(snapshot), 0);
  assert.equal(currentFloorBase({ ...snapshot, current: "sparito" }), 0);
  assert.equal(currentFloorBase(null), 0);
});
