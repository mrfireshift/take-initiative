import assert from "node:assert/strict";
import test from "node:test";
import { decorationLook, onDecorationLookChange, setDecorationLook, withDecorationLook } from "../src/decorationLook.js";

// L6-6 of the VTT's docs/PIANO_FASE_5.md (F5-D29 (b)): the decorations with the look set in the Options.
test("L6-6: as today nothing changes", () => {
  const label = { id: "a", type: "LABEL", scale: { x: 1, y: 1 }, offset: { x: 10, y: -20 }, style: { backgroundOpacity: 0.86 } };
  assert.equal(withDecorationLook(label, { size: 1, opacity: 1 }), label);
});

test("L6-6: size scales the decoration (and the pills' offset); opacity multiplies its opacities", () => {
  const label = { id: "a", type: "LABEL", offset: { x: 10, y: -20 }, style: { backgroundOpacity: 0.86 }, text: { plainText: "x", style: { strokeOpacity: 0.5 } } };
  const big = withDecorationLook(label, { size: 1.5, opacity: 0.5 }, { scaleOffset: true });
  assert.deepEqual(big.scale, { x: 1.5, y: 1.5 });
  assert.deepEqual(big.offset, { x: 15, y: -30 });
  assert.deepEqual([big.style.backgroundOpacity, big.style.fillOpacity, big.text.style.fillOpacity, big.text.style.strokeOpacity], [0.43, 0.5, 0.5, 0.25]);
  assert.deepEqual(withDecorationLook(label, { size: 2, opacity: 1 }).offset, { x: 10, y: -20 }, "a label alone keeps its offset");
  const shape = withDecorationLook({ type: "SHAPE", style: { fillOpacity: 0.96 } }, { size: 1, opacity: 0.5 });
  assert.equal(shape.style.fillOpacity, 0.48);
  assert.equal("backgroundOpacity" in shape.style, false);
});

test("L6-6: the look set from the options, kept within bounds, tells who listens once per change", () => {
  let calls = 0;
  const stop = onDecorationLookChange(() => { calls++; });
  assert.equal(setDecorationLook({ hpBars: { size: 9, place: "above" } }), true);
  assert.deepEqual(decorationLook("hpBars"), { size: 2, opacity: 1, place: "above" });
  assert.equal(setDecorationLook({ hpBars: { size: 2, place: "above" } }), false);
  assert.equal(calls, 1);
  stop();
  setDecorationLook({});
  assert.deepEqual(decorationLook("hpBars"), { size: 1, opacity: 1, place: "below" });
});
