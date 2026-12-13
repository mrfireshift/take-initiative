// F3-D10 of take-initiative-vtt: the History entry offered to the VTT host's Ctrl+Z, and the platform layer that hands
// it over (src/historyVttUndoCore.js, offerUndo in src/platform/*/index.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { isHostGestureEntry, vttUndoTarget } from "../src/historyVttUndoCore.js";
import * as obr from "../src/platform/obr/index.js";
import * as vtt from "../src/platform/vtt/index.js";

const entry = (id, kind, at, extra = {}) => ({ id, kind, at, label: `voce ${id}`, changes: [], ...extra });

test("the host's gestures in the History: moves and tokens added or removed, not the tracker's changes", () => {
  assert.equal(isHostGestureEntry(entry("a", "move", 1)), true);
  assert.equal(isHostGestureEntry(entry("a", "scene-add", 1)), true);
  assert.equal(isHostGestureEntry(entry("a", "scene-remove", 1)), true);
  assert.equal(isHostGestureEntry(entry("a", "scene", 1, { changes: [{ id: "t", sceneBefore: null, sceneAfter: {} }, { id: "u", sceneBefore: {}, sceneAfter: null }] })), true);
  // A token added and another put in the initiative: the second is Take Initiative's.
  assert.equal(isHostGestureEntry(entry("a", "scene", 1, { changes: [{ id: "t", sceneBefore: null, sceneAfter: {} }, { id: "u", before: {}, after: {} }] })), false);
  assert.equal(isHostGestureEntry(entry("a", "scene", 1)), false);
  assert.equal(isHostGestureEntry(entry("a", "initiative-add", 1)), false);
  assert.equal(isHostGestureEntry(entry("a", "effects", 1)), false);
  assert.equal(isHostGestureEntry(entry("a", "change", 1)), false);
  assert.equal(isHostGestureEntry(null), false);
});

test("FQ-2: a move that only changed the height is Take Initiative's, one that moved the token stays the host's", () => {
  const at = { x: 100, y: 200 };
  const up = { id: "t", beforePosition: at, afterPosition: { ...at }, movement: { cells: 0, beforeElevation: 0, afterElevation: 1.5 } };
  const across = { id: "u", beforePosition: at, afterPosition: { x: 250, y: 200 }, movement: { cells: 1, beforeElevation: 0, afterElevation: 1.5 } };
  const flat = { id: "v", beforePosition: at, afterPosition: { x: 250, y: 200 }, movement: { cells: 1 } };
  assert.equal(isHostGestureEntry(entry("a", "move", 1, { changes: [up] })), false);
  assert.equal(isHostGestureEntry(entry("a", "move", 1, { changes: [up, { ...up, id: "w" }] })), false);
  assert.equal(isHostGestureEntry(entry("a", "move", 1, { changes: [across] })), true);
  assert.equal(isHostGestureEntry(entry("a", "move", 1, { changes: [up, flat] })), true);
  assert.equal(isHostGestureEntry(entry("a", "move", 1, { changes: [{ ...up, movement: { cells: 0 } }] })), true);
  assert.deepEqual(vttUndoTarget([entry("a", "effects", 10), entry("b", "move", 20, { label: "Movimento: Drago", changes: [up] })]),
    { id: "b", at: 20, label: "Movimento: Drago", through: true });
});

test("the offered entry: the latest that is not a gesture, undone through when it is the last", () => {
  assert.equal(vttUndoTarget([]), null);
  assert.equal(vttUndoTarget(null), null);
  assert.deepEqual(vttUndoTarget([entry("a", "effects", 10), entry("b", "change", 20)]), { id: "b", at: 20, label: "voce b", through: true });
  // A move after it stays the host's: the action alone.
  assert.deepEqual(vttUndoTarget([entry("a", "effects", 10), entry("b", "move", 20)]), { id: "a", at: 10, label: "voce a", through: false });
  assert.equal(vttUndoTarget([entry("a", "move", 10), entry("b", "scene-add", 20)]), null);
  // Without a time it cannot be compared with the host's gestures: nothing is offered (Alt+Z still reaches it).
  assert.equal(vttUndoTarget([entry("a", "effects", undefined)]), null);
  assert.equal(vttUndoTarget([entry("a", "effects", 5, { label: "  " })]).label, "Take Initiative");
});

test("UR-6: canOfferUndo says whether the host takes the offers, without making one", () => {
  assert.equal(obr.canOfferUndo(), false);
  assert.equal(vtt.canOfferUndo(), false);
  const previous = globalThis.window;
  const offers = [];
  try {
    globalThis.window = { __tivttHost: { contractVersion: "1.2", sdk: {} } };
    assert.equal(vtt.canOfferUndo(), false);
    globalThis.window = { __tivttHost: { contractVersion: "1.3", sdk: {}, offerUndo: (offer) => offers.push(offer) } };
    assert.equal(vtt.canOfferUndo(), true);
    assert.deepEqual(offers, []);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("offerUndo: on Owlbear and outside the VTT's host nobody takes it; a host of contract 1.3 does", () => {
  assert.equal(obr.offerUndo({ at: 1, label: "x", undo() {} }), false);
  assert.equal(vtt.offerUndo(null), false);
  const previous = globalThis.window;
  const offers = [];
  try {
    globalThis.window = { __tivttHost: { contractVersion: "1.2", sdk: {} } };
    assert.equal(vtt.offerUndo(null), false);
    globalThis.window = { __tivttHost: { contractVersion: "1.3", sdk: {}, offerUndo: (offer) => offers.push(offer) } };
    const offer = { at: 5, label: "Danni", undo() {} };
    assert.equal(vtt.offerUndo(offer), true);
    assert.equal(vtt.offerUndo(undefined), true);
    assert.deepEqual(offers, [offer, null]);
    globalThis.window = { __tivttHost: { contractVersion: "1.3", sdk: {}, offerUndo: () => { throw new Error("no"); } } };
    assert.equal(vtt.offerUndo(null), false);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});
