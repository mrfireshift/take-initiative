import assert from "node:assert/strict";
import test, { mock } from "node:test";

// L6-1 of the VTT's docs/PIANO_FASE_5.md: the elevation labels as decorations, in a host that draws them.
const META = "com.thebigpicture.initiative/meta";
const HP_BAR = "com.thebigpicture.initiative/hpbar";
function builder() {
  const item = { id: "nuovo-id", type: "LABEL", position: null, metadata: {}, text: {}, style: {}, createdUserId: "" };
  const proxy = new Proxy({}, { get: (_target, key) => (key === "build" ? () => item : (value) => {
    if (key === "position") item.position = value;
    if (key === "plainText") item.text.plainText = value;
    if (key === "metadata") item.metadata = value;
    if (key === "attachedTo") item.attachedTo = value;
    if (key === "visible") item.visible = value;
    if (key === "layer") item.layer = value;
    return proxy;
  }) });
  return proxy;
}
// The bars' module (L6-4c) comes along: its builders and the SDK's other calls are inert here.
const inert = new Proxy(() => {}, { get: () => inert, apply: () => inert });
const sdk = new Proxy({ player: { getRole: async () => "GM" } }, { get: (target, key) => target[key] ?? inert });
mock.module("@owlbear-rodeo/sdk", { exports: { default: sdk, buildLabel: builder, buildShape: builder, buildText: builder } });
mock.module("../src/sceneItemEvents.js", { exports: { subscribeSceneItemChanges: () => () => {} } });
const { elevationDecorationsOf, mountElevationDecorations } = await import("../src/elevationDecorations.js");

const token = (id, x, y, elevation, extra = {}) => ({ id, name: id, type: "IMAGE", layer: "CHARACTER", position: { x, y }, width: 100, height: 100, scale: { x: 1, y: 1 }, visible: true, metadata: { [META]: { elevation } }, ...extra });

test("L6-1: one label for each raised or lowered token, by its offset, the same label as the item, never hidden by itself", () => {
  const list = elevationDecorationsOf([token("drago", 500, 300, 3), token("nano", 0, 0, 0), token("orco", 100, 100, -1.5, { visible: false })], "m");
  assert.deepEqual(list.map((entry) => entry.id), ["drago", "orco"]);
  const [drago, orco] = list;
  assert.equal(drago.type, "LABEL");
  assert.equal(drago.attachedTo, "drago");
  assert.equal(drago.layer, "TEXT");
  assert.match(drago.text.plainText, /^▲ 3 m$/);
  assert.match(orco.text.plainText, /^▼ 1,5 m$|^▼ 1.5 m$/);
  assert.equal(orco.visible, true, "the host hides it with its token");
  assert.equal("position" in drago, false);
  assert.equal("createdUserId" in drago, false);
  assert.equal(Number.isFinite(drago.offset.x) && Number.isFinite(drago.offset.y), true);
});

test("L6-1: above the HP bar when there is one, as the item", () => {
  const bar = { id: "bg", type: "SHAPE", position: { x: 450, y: 360 }, metadata: { [HP_BAR]: { kind: "bg", targetId: "drago" } } };
  const [label] = elevationDecorationsOf([token("drago", 500, 300, 3), bar], "m");
  assert.deepEqual(label.offset, { x: -50, y: 360 - 21 - 3 - 300 });
});

test("L6-1: nothing mounts without the host's capability (Owlbear, or no host)", async () => {
  assert.equal(await mountElevationDecorations(), false);
});

test("L6-4c: with the bars as decorations, above the bar drawn here, not above an old bar item", () => {
  const bar = { id: "barra", metadata: { [HP_BAR]: { kind: "bg", targetId: "drago" } }, position: { x: 1, y: 1 } };
  const [above] = elevationDecorationsOf([token("drago", 500, 300, 3), bar], "m", (item) => (item.id === "drago" ? { x: 450, y: 340 } : null));
  const [byItem] = elevationDecorationsOf([token("drago", 500, 300, 3), { ...bar, position: { x: 450, y: 340 } }], "m");
  assert.deepEqual(above.offset, byItem.offset);
  const [none] = elevationDecorationsOf([token("drago", 500, 300, 3), bar], "m", () => null);
  const [noBar] = elevationDecorationsOf([token("drago", 500, 300, 3)], "m");
  assert.deepEqual(none.offset, noBar.offset);
});
