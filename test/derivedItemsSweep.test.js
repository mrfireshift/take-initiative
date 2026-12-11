import assert from "node:assert/strict";
import test, { mock } from "node:test";

// L6-5 of the VTT's docs/PIANO_FASE_5.md (F5-D10 (a), F5-D30 (b)): the old derived items of a campaign imported from
// Owlbear go away in one step in the GM's window (no copy, no Ctrl+Z: F5-D30 (b′)).
const ID = "com.thebigpicture.initiative";
const scene = [
  { id: "drago", type: "IMAGE", metadata: { [`${ID}/meta`]: { hp: 5, hpMax: 20 }, [`${ID}/activeTurnLabel`]: true } },
  { id: "bg", type: "SHAPE", attachedTo: "drago", metadata: { [`${ID}/hpbar`]: { kind: "bg", targetId: "drago" } } },
  { id: "num", type: "TEXT", attachedTo: "drago", metadata: { [`${ID}/hptext`]: { targetId: "drago" } } },
  { id: "quota", type: "LABEL", attachedTo: "drago", metadata: { [`${ID}/elevationLabelOf`]: "drago" } },
  { id: "turno", type: "LABEL", metadata: { [`${ID}/activeTurnLabel`]: { id: "drago" } } },
  { id: "prono", type: "LABEL", attachedTo: "drago", metadata: { [`${ID}/condWidgetOf`]: "drago" } },
  { id: "punto", type: "SHAPE", attachedTo: "drago", metadata: { [`${ID}/concWidgetOf`]: "drago" } },
  { id: "muro", type: "CURVE", metadata: {} },
];
let items = scene.map((item) => structuredClone(item));
const calls = { deleted: [], added: [] };
mock.module("@owlbear-rodeo/sdk", { exports: { default: {
  player: { getRole: async () => "GM" },
  broadcast: { onMessage: () => () => {} },
  notification: { show: async () => {} },
  scene: { items: {
    getItems: async (filter) => (typeof filter === "function" ? items.filter(filter) : items.slice()),
    deleteItems: async (ids) => { calls.deleted.push(...ids); items = items.filter((item) => !ids.includes(item.id)); },
    addItems: async (list) => { calls.added.push(...list.map((item) => item.id)); items.push(...list); },
  } },
} } });
const { isDerivedItem } = await import("../src/derivedItemsSweep.js");
const { platformName } = await import("#platform");

test("L6-5: the derived items are the bars, numbers, labels and pills; never a token, never anything else", () => {
  assert.deepEqual(scene.filter(isDerivedItem).map((item) => item.id), ["bg", "num", "quota", "turno", "prono", "punto"]);
});

test("L6-5: one step takes them away in the GM's window, with no undo to offer", { skip: platformName === "vtt" ? false : "versione per Owlbear" }, async () => {
  globalThis.window = { __tivttHost: { contractVersion: "1.34", sdk: {}, capabilities: { tokenDecorations: true } } };
  try {
    const { sweepDerivedItems } = await import("../src/derivedItemsSweep.js");
    assert.equal(await sweepDerivedItems(), 6);
    assert.deepEqual(items.map((item) => item.id), ["drago", "muro"]);
    assert.deepEqual(calls.deleted.sort(), ["bg", "num", "prono", "punto", "quota", "turno"]);
    assert.equal(await sweepDerivedItems(), 0, "nothing left the second time");
  } finally {
    delete globalThis.window;
  }
});
