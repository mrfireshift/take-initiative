import assert from "node:assert/strict";
import test, { mock } from "node:test";

// L6-2 of the VTT's docs/PIANO_FASE_5.md: the turn label as a decoration, in a host that draws them.
function builder() {
  const item = { id: "nuovo-id", type: "LABEL", text: {}, style: {}, metadata: {}, createdUserId: "", position: { x: 0, y: 0 } };
  const proxy = new Proxy({}, { get: (_target, key) => (key === "build" ? () => item : (value) => {
    if (key === "plainText") item.text.plainText = value;
    if (key === "width") item.text.width = value;
    if (key === "layer") item.layer = value;
    if (key === "style") item.style = value;
    return proxy;
  }) });
  return proxy;
}
mock.module("@owlbear-rodeo/sdk", { exports: { default: {}, buildLabel: builder, buildShape: builder, buildText: builder } });
mock.module("../src/sceneItemEvents.js", { exports: { subscribeSceneItemChanges: () => () => {} } });
const { activeTurnAnchorId, activeTurnDecoration, activeTurnEntryId, mountActiveTurnDecorations } = await import("../src/activeTurnDecorations.js");

test("L6-2: the entry in turn, and the token its label sits on (none for the lair, the boss for an epic action, the Paragon's token)", () => {
  assert.equal(activeTurnEntryId({ order: ["mira", "boss::p1"], current: 1 }), "boss::p1");
  assert.equal(activeTurnEntryId({ order: ["mira"], current: 7 }), "mira");
  assert.equal(activeTurnEntryId({ order: [] }), null);
  assert.equal(activeTurnEntryId(undefined), null);
  assert.equal(activeTurnAnchorId("mira"), "mira");
  assert.equal(activeTurnAnchorId("boss::p1"), "boss");
  assert.equal(activeTurnAnchorId("__LAIR__"), null);
  assert.equal(activeTurnAnchorId("__EPIC__::boss::after::mira"), "boss");
  assert.equal(activeTurnAnchorId(null), null);
});

test("L6-2: «Turno di …» above the token's bounds, by its offset; the name's index left out; no item fields", () => {
  const anchor = { id: "goblin", name: "(2) Goblin", position: { x: 500, y: 300 } };
  const label = activeTurnDecoration(anchor, { min: { x: 450, y: 250 }, max: { x: 560, y: 350 } }, 100);
  assert.equal(label.text.plainText, "Turno di Goblin");
  assert.equal(label.attachedTo, "goblin");
  assert.equal(label.type, "LABEL");
  assert.equal(label.layer, "TEXT");
  assert.equal(label.style.backgroundColor, "#b91c1c");
  assert.equal(label.style.pointerDirection, "DOWN");
  assert.deepEqual(label.offset, { x: 5, y: -59 });
  for (const field of ["position", "metadata", "createdUserId"]) assert.equal(field in label, false, field);
  // Without bounds: half a square above its centre.
  assert.deepEqual(activeTurnDecoration(anchor, null, 100).offset, { x: 0, y: -59 });
  assert.equal(activeTurnDecoration(null, null, 100), null);
});

test("L6-2: nothing mounts without the host's capability (Owlbear, or no host)", async () => {
  assert.equal(await mountActiveTurnDecorations(), false);
});

test("L6-6: with the HP bar above the token, the turn's label goes over it", () => {
  const anchor = { id: "a", name: "Mira", position: { x: 500, y: 300 } };
  const bounds = { min: { x: 450, y: 250 }, max: { x: 560, y: 350 } };
  assert.equal(activeTurnDecoration(anchor, bounds, 100, 220).offset.y, activeTurnDecoration(anchor, bounds, 100).offset.y - 30);
  assert.deepEqual(activeTurnDecoration(anchor, bounds, 100, 280).offset, activeTurnDecoration(anchor, bounds, 100).offset, "never lower than the token");
});
