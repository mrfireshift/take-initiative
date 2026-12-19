// The item builders of the VTT's SDK facade (src/platform/vtt/sdk.js) lay the fields out as Owlbear's builders do
// (node_modules/@owlbear-rodeo/sdk/lib/builders): the plugin writes to the same places in both versions, for example
// item.style.backgroundColor on a label (conditions.js, effectsLayout.js). The file imports the facade directly, so
// `npm test` and `npm run test:vtt` check the same thing.
import { test } from "node:test";
import assert from "node:assert/strict";

const { buildLabel, buildText, buildShape, buildImage } = await import("../src/platform/vtt/sdk.js");

test("a label keeps the text's style in text.style and its own (background, corners, pointer, view limits) in style", () => {
  const label = buildLabel().plainText("Turno").fillColor("#ff0").fontSize(20).padding(6)
    .backgroundColor("#123456").backgroundOpacity(0.5).cornerRadius(4).pointerDirection("LEFT").pointerHeight(9).maxViewScale(2).build();
  assert.equal(label.type, "LABEL");
  assert.equal(label.layer, "TEXT");
  assert.equal(label.text.plainText, "Turno");
  assert.equal(label.text.style.fillColor, "#ff0");
  assert.equal(label.text.style.fontSize, 20);
  assert.equal(label.text.style.padding, 6);
  assert.deepEqual(label.style, { backgroundColor: "#123456", backgroundOpacity: 0.5, cornerRadius: 4, pointerDirection: "LEFT",
    pointerWidth: 4, pointerHeight: 9, maxViewScale: 2 });
  for (const key of ["backgroundColor", "cornerRadius", "pointerDirection", "maxViewScale"]) assert.equal(key in label.text.style, false, key);
});

test("without setters a label and a text have Owlbear's defaults", () => {
  const label = buildLabel().build();
  assert.deepEqual(label.style, { backgroundColor: "#3D4051", backgroundOpacity: 1, cornerRadius: 8, pointerDirection: "DOWN", pointerWidth: 4, pointerHeight: 4 });
  assert.equal(label.text.style.padding, 8);
  assert.equal(label.text.style.textAlign, "CENTER");
  assert.equal(label.text.style.lineHeight, 1.5);
  const text = buildText().plainText("8/10").fontWeight(700).build();
  assert.equal(text.type, "TEXT");
  assert.equal("style" in text, false);
  assert.equal(text.text.style.fontWeight, 700);
  assert.equal(text.text.style.padding, 0);
  assert.equal(text.text.style.textAlign, "LEFT");
});

test("shapes keep their style in style; images take no style setters", () => {
  const shape = buildShape().width(10).height(4).shapeType("RECTANGLE").fillColor("#f00").strokeWidth(0).build();
  assert.deepEqual(shape.style, { fillColor: "#f00", strokeWidth: 0 });
  assert.equal(shape.width, 10);
  const image = buildImage({ url: "a.png", width: 1, height: 1, mime: "image/png" }, { dpi: 1, offset: { x: 0, y: 0 } }).build();
  assert.equal(image.type, "IMAGE");
  assert.equal(image.layer, "PROP");
});

test("the name given to an image is its label's text, where the map and Owlbear read it", () => {
  const content = { url: "a.png", width: 1, height: 1, mime: "image/png" }, grid = { dpi: 1, offset: { x: 0, y: 0 } };
  const image = buildImage(content, grid).name("Goblin").plainText("Goblin").build();
  assert.deepEqual(image.text, { type: "PLAIN", plainText: "Goblin", style: {}, width: "AUTO", height: "AUTO" });
  assert.equal("plainText" in image, false);
  assert.equal("text" in buildImage(content, grid).name("Goblin").build(), false);
});
