import assert from "node:assert/strict";
import test, { mock } from "node:test";

// L6-4b of the VTT's docs/PIANO_FASE_5.md: with a host that draws decorations, no bar item is written (the background,
// the tracker, the quick fill); the GM's old bars go away once, and the window gives its bars to the host instead.
const META = "com.thebigpicture.initiative/meta";
const calls = { add: [], del: [], update: 0, offered: [] };
const items = [
  { id: "drago", type: "IMAGE", position: { x: 300, y: 450 }, scale: { x: 1, y: 1 }, visible: true, zIndex: 1,
    image: { width: 256, height: 256 }, grid: { dpi: 256, offset: { x: 128, y: 128 } },
    metadata: { [META]: { hp: 5, hpMax: 20, attitude: "pc" } } },
  { id: "vecchia", type: "SHAPE", attachedTo: "drago", metadata: { "com.thebigpicture.initiative/hpbar": { kind: "bg", targetId: "drago" } } },
  { id: "numero", type: "TEXT", attachedTo: "drago", metadata: { "com.thebigpicture.initiative/hptext": { targetId: "drago" } } },
];
const builder = () => { throw new Error("no item is built"); };
mock.module("@owlbear-rodeo/sdk", { exports: { default: {
  onReady: () => {},
  player: { getRole: async () => "GM" },
  scene: {
    getMetadata: async () => ({}),
    onReadyChange: () => () => {},
    items: {
      getItems: async (filter) => (typeof filter === "function" ? items.filter(filter) : items.slice()),
      getItemBounds: async () => ({ min: { x: 225, y: 375 }, max: { x: 375, y: 525 }, width: 150, height: 150 }),
      addItems: async (list) => { calls.add.push(...list); },
      deleteItems: async (ids) => { calls.del.push(...ids); },
      updateItems: async () => { calls.update++; },
    },
    grid: { getDpi: async () => 150, onChange: () => () => {} },
  },
}, buildShape: builder, buildText: builder } });
mock.module("../src/sceneItemEvents.js", { exports: { subscribeSceneItemChanges: () => () => {} } });
const { platformName } = await import("#platform");

test("L6-4b: no bar item when the host draws decorations; the old ones go away once", { skip: platformName === "vtt" ? false : "versione per Owlbear" }, async () => {
  globalThis.window = {
    __tivttHost: {
      contractVersion: "1.34", sdk: {}, capabilities: { tokenDecorations: true },
      offerDecorations: (source, list) => { calls.offered.push([source, list]); return true; },
    },
    addEventListener: () => {},
  };
  try {
    const bars = await import("../src/hpbar-items.js");
    assert.equal(await bars.mountHPBars({ deferInitialSync: true }), false);
    assert.deepEqual(calls.del.sort(), ["numero", "vecchia"]);
    bars.syncHPBarNow("drago", 3, 20);
    assert.equal(await bars.reconcileAllHPBars(), false);
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.deepEqual([calls.add.length, calls.update], [0, 0]);
  } finally {
    delete globalThis.window;
  }
});
