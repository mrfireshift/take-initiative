import assert from "node:assert/strict";
import test, { mock } from "node:test";

// L6-3 of the VTT's docs/PIANO_FASE_5.md: the effects' pills as decorations, kept by token.
function builder() {
  const item = { id: "nuovo-id", type: "LABEL", text: {}, style: {}, metadata: {}, createdUserId: "", position: { x: 0, y: 0 } };
  const proxy = new Proxy({}, { get: (_target, key) => (key === "build" ? () => item : (value) => {
    if (key === "plainText") item.text.plainText = value;
    if (key === "position") item.position = value;
    if (key === "metadata") item.metadata = value;
    if (key === "attachedTo") item.attachedTo = value;
    if (key === "layer") item.layer = value;
    if (key === "backgroundColor") item.style.backgroundColor = value;
    return proxy;
  }) });
  return proxy;
}
const sdk = new Proxy({}, { get: () => new Proxy(() => {}, { get: () => () => () => {} }) });
mock.module("@owlbear-rodeo/sdk", { exports: { default: sdk, buildLabel: builder } });
const { effectsDecorationsByTarget, effectsWidgetDecoration } = await import("../src/effectsLayout.js");

const spec = (identity, targetId, x, y, text = "Prono") => ({
  identity, targetId, kind: "condition", key: text.toLowerCase(), text, x, y, width: 60, height: 27, zIndex: 100000,
  backgroundColor: "#334155", backgroundOpacity: 0.9, pointerDirection: "LEFT", maxViewScale: 1.35,
  fontFamily: "sans-serif", fontSize: 13, fontWeight: 700, lineHeight: 1, textFill: "#fff", textStroke: "#000", textStrokeWidth: 1,
});
const token = (id, x, y) => ({ id, position: { x, y } });

test("L6-3: a pill is the widget the layout builds, by its offset from its token, without the item's fields", () => {
  const pill = effectsWidgetDecoration(spec("condition|drago|prono", "drago", 560, 280), token("drago", 500, 300));
  assert.equal(pill.id, "condition|drago|prono");
  assert.equal(pill.attachedTo, "drago");
  assert.equal(pill.type, "LABEL");
  assert.equal(pill.layer, "TEXT");
  assert.equal(pill.text.plainText, "Prono");
  assert.deepEqual(pill.offset, { x: 60, y: -20 });
  for (const field of ["position", "metadata", "createdUserId"]) assert.equal(field in pill, false, field);
});

test("L6-3: a reconcile of some tokens replaces theirs only; a full one all; a pill without its token goes", () => {
  const items = [token("drago", 0, 0), token("nano", 100, 0)];
  const first = effectsDecorationsByTarget(new Map(), [spec("a", "drago", 10, 0), spec("b", "nano", 110, 0)], items, null);
  assert.deepEqual([...first.keys()], ["drago", "nano"]);
  const some = effectsDecorationsByTarget(first, [spec("c", "nano", 110, 30, "Avvelenato")], items, new Set(["nano"]));
  assert.deepEqual([...some].map(([id, list]) => [id, list.map((pill) => pill.id)]), [["drago", ["a"]], ["nano", ["c"]]]);
  const cleared = effectsDecorationsByTarget(some, [], items, new Set(["drago"]));
  assert.deepEqual([...cleared.keys()], ["nano"]);
  const full = effectsDecorationsByTarget(some, [spec("d", "drago", 5, 5), spec("e", "spettro", 0, 0)], items, null);
  assert.deepEqual([...full].map(([id, list]) => [id, list.map((pill) => pill.id)]), [["drago", ["d"]]]);
});
