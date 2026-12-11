import assert from "node:assert/strict";
import test, { mock } from "node:test";

// L6-1 of the VTT's docs/PIANO_FASE_5.md: with a host that draws decorations, the GM's tracker writes no elevation
// label and takes away those it wrote before (the VTT build only: on Owlbear the items stay).
const META = "com.thebigpicture.initiative/meta";
const LABEL_OWNER = "com.thebigpicture.initiative/elevationLabelOf";
const calls = { add: [], del: [], subscribed: 0 };
const items = [
  { id: "drago", type: "IMAGE", layer: "CHARACTER", position: { x: 0, y: 0 }, metadata: { [META]: { elevation: 3 } } },
  { id: "vecchia", type: "LABEL", attachedTo: "drago", metadata: { [LABEL_OWNER]: "drago" } },
];
mock.module("@owlbear-rodeo/sdk", { exports: { default: {
  player: { getRole: async () => "GM" },
  scene: {
    items: {
      getItems: async (filter) => (typeof filter === "function" ? items.filter(filter) : items.slice()),
      addItems: async (list) => { calls.add.push(...list); },
      deleteItems: async (ids) => { calls.del.push(...ids); },
      updateItems: async () => {},
    },
    grid: { getScale: async () => ({ parsed: { unit: "m" } }), onChange: () => () => {} },
  },
}, buildLabel: () => { throw new Error("no label is built"); } } });
mock.module("../src/sceneItemEvents.js", { exports: { subscribeSceneItemChanges: () => { calls.subscribed++; return () => {}; } } });
const { platformName } = await import("#platform");

test("L6-1: the GM's tracker writes no label and removes its old ones when the host draws decorations", { skip: platformName === "vtt" ? false : "versione per Owlbear" }, async () => {
  globalThis.window = { __tivttHost: { contractVersion: "1.34", sdk: {}, capabilities: { tokenDecorations: true } } };
  try {
    const { mountElevationLabelWatcher, reconcileAllElevationLabels } = await import("../src/elevationLabel.js");
    assert.equal(await mountElevationLabelWatcher(), false);
    assert.equal(await reconcileAllElevationLabels(), false);
    assert.deepEqual(calls.del, ["vecchia"]);
    assert.deepEqual(calls.add, []);
    assert.equal(calls.subscribed, 0);
  } finally {
    delete globalThis.window;
  }
});
