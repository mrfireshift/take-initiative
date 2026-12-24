import assert from "node:assert/strict";
import test, { mock } from "node:test";

// L6-4a of the VTT's docs/PIANO_FASE_5.md: the HP bar and its number as decorations, the same as the items.
const recorder = (type) => () => {
  const item = { id: "nuovo-id", type, metadata: {}, createdUserId: "", position: { x: 0, y: 0 }, style: {}, text: {} };
  const proxy = new Proxy({}, { get: (_target, key) => (key === "build" ? () => item : (value) => { item[key] = value; return proxy; }) });
  return proxy;
};
const sdk = new Proxy({}, { get: () => new Proxy(() => {}, { get: () => () => () => {} }) });
mock.module("@owlbear-rodeo/sdk", { exports: { default: sdk, buildShape: recorder("SHAPE"), buildText: recorder("TEXT") } });
const { hpBarDecorationsOf, imageTokenBounds, hasCanonicalHp } = await import("../src/hpBarDecorations.js");
const { barLayoutFromBounds, BAR_INSET } = await import("../src/hpbar-items.js");

const META = "com.thebigpicture.initiative/meta";
const token = (meta, extra = {}) => ({
  id: "drago", type: "IMAGE", position: { x: 300, y: 450 }, scale: { x: 1, y: 1 }, rotation: 0, visible: true, zIndex: 5,
  image: { width: 256, height: 256 }, grid: { dpi: 256, offset: { x: 128, y: 128 } }, metadata: { [META]: meta }, ...extra,
});
const policy = { map: { pc: "exact", ally: "exact", neutral: "status", enemy: "hidden" } };
const byId = (list) => Object.fromEntries(list.map((entry) => [entry.id.split("|")[1], entry]));

test("L6-4a: an image token's bounds from the item: picture, anchor, scale, the scene's dpi", () => {
  assert.deepEqual(imageTokenBounds(token({}), 150), { min: { x: 225, y: 375 }, max: { x: 375, y: 525 }, width: 150, height: 150, center: { x: 300, y: 450 } });
  const big = imageTokenBounds(token({}, { scale: { x: 2, y: 2 }, grid: { dpi: 256, offset: { x: 0, y: 0 } } }), 150);
  assert.deepEqual([big.min, big.width], [{ x: 300, y: 450 }, 300]);
  assert.equal(imageTokenBounds({ type: "SHAPE" }, 150), null);
});

test("L6-4a: a character with exact HP: bar, fill by its HP and colour, the number; by their offset from the token", () => {
  const bounds = imageTokenBounds(token({}), 150);
  const parts = byId(hpBarDecorationsOf(token({ hp: 15, hpMax: 20, attitude: "pc" }), bounds, policy));
  const layout = barLayoutFromBounds(bounds, 5);
  assert.deepEqual(Object.keys(parts), ["bg", "fg", "text"]);
  assert.equal(parts.bg.width, layout.barW);
  assert.deepEqual(parts.bg.offset, { x: layout.leftX - 300, y: layout.topY - 450 });
  assert.equal(parts.fg.width, Math.floor((layout.barW - BAR_INSET * 2) * 0.75));
  assert.equal(parts.fg.fillColor, "#22c55e");
  assert.equal(parts.text.plainText, "15/20");
  assert.equal(parts.bg.visible && parts.fg.visible && parts.text.visible, true);
  assert.deepEqual(parts.bg.disableAttachmentBehavior, ["ROTATION", "VISIBLE", "COPY", "SCALE"]);
  for (const part of Object.values(parts)) {
    assert.equal(part.attachedTo, "drago");
    for (const field of ["position", "metadata", "createdUserId"]) assert.equal(field in part, false, field);
  }
});

test("L6-4a: the temporary hit points with exact HP: their part after the fill and «+N»", () => {
  const parts = byId(hpBarDecorationsOf(token({ hp: 10, hpMax: 20, tempHp: 5, attitude: "pc" }), imageTokenBounds(token({}), 150), policy));
  assert.ok(parts.temp && parts.temp.width > 0);
  assert.equal(parts.temp.offset.x, parts.fg.offset.x + parts.fg.width);
  assert.equal(parts.text.plainText, "10/20 +5");
});

test("L6-4a: what the players may not see is visible: false (the GM sees it faded): hidden enemy, status, hidden token", () => {
  const bounds = imageTokenBounds(token({}), 150);
  const enemy = byId(hpBarDecorationsOf(token({ hp: 5, hpMax: 20, attitude: "enemy" }), bounds, policy));
  assert.deepEqual([enemy.bg.visible, enemy.fg.visible, enemy.text.visible], [false, false, false]);
  assert.equal(enemy.fg.fillColor, "#ef4444");
  const neutral = byId(hpBarDecorationsOf(token({ hp: 5, hpMax: 20, tempHp: 3, attitude: "neutral" }), bounds, policy));
  assert.deepEqual([neutral.bg.visible, neutral.text.visible, "temp" in neutral], [true, false, false]);
  const hidden = byId(hpBarDecorationsOf(token({ hp: 15, hpMax: 20, attitude: "pc" }, { visible: false }), bounds, policy));
  assert.deepEqual([hidden.bg.visible, hidden.text.visible], [false, false]);
});

test("L6-4a: no hit points, no bar", () => {
  assert.equal(hasCanonicalHp(token({ attitude: "pc" })), false);
  assert.deepEqual(hpBarDecorationsOf(token({ attitude: "pc" }), imageTokenBounds(token({}), 150), policy), []);
  assert.deepEqual(hpBarDecorationsOf(token({ hp: 1, hpMax: 1 }), null, policy), []);
});

test("L6-4c: the fluidity check reads the decorations as the bar items they replace", async () => {
  const { evaluateHpWidgets } = await import("../src/fluidityRoomCheck.js");
  const { hpBarDecorationsAsItems } = await import("../src/hpBarDecorations.js");
  assert.deepEqual(hpBarDecorationsAsItems(), []); // nothing mounted here
  const as = hpBarDecorationsOf(token({ hp: 15, hpMax: 20, attitude: "pc" }), imageTokenBounds(token({}), 150), policy).map((entry) => {
    const kind = entry.id.split("|")[1];
    return { ...entry, text: { plainText: entry.plainText }, metadata: kind === "text" ? { "com.thebigpicture.initiative/hptext": { targetId: "drago" } } : { "com.thebigpicture.initiative/hpbar": { kind, targetId: "drago" } } };
  });
  assert.deepEqual(evaluateHpWidgets(as, "drago", 15, 20).problems, []);
});

test("L6-6: the bar's look: its height and number times size, its opacities, above the token", () => {
  const bounds = imageTokenBounds(token({}), 150);
  const plain = byId(hpBarDecorationsOf(token({ hp: 15, hpMax: 20, attitude: "pc" }), bounds, policy));
  const big = byId(hpBarDecorationsOf(token({ hp: 15, hpMax: 20, attitude: "pc" }), bounds, policy, { size: 1.5, opacity: 0.5, place: "above" }));
  assert.equal(big.bg.width, plain.bg.width, "as wide as the token, as before");
  assert.equal(big.bg.height, Math.round(plain.bg.height * 1.5));
  assert.equal(big.text.fontSize, Math.round(plain.text.fontSize * 1.5));
  assert.ok(big.bg.offset.y + big.bg.height < 0, "above the token's centre");
  // The recorder keeps the builders' values on top: the look's opacity lands in style (1 × 0.5).
  assert.equal(big.bg.style.fillOpacity, 0.5);
  assert.equal(big.text.text.style.fillOpacity, 0.5);
  assert.equal(plain.bg.style.fillOpacity, undefined, "as today, untouched");
});
