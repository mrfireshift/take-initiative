// Lot PU-3 of the VTT's docs/STUDIO_POPUP.md (PU-D5 and PU-D6, 04/12): the text sizes are six steps, 10, 11, 12, 14,
// 16 and 20 px, and nothing goes under 10. Numbers, glyphs and titles from 18 px up stay free.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const STEPS = new Set([10, 11, 12, 14, 16, 20]);
const onScale = (px) => STEPS.has(px) || px >= 18;

const read = (path) => readFile(new URL(path, root), "utf8");
const pages = (await readdir(root)).filter((name) => name.endsWith(".html"));
const sheets = (await readdir(new URL("public/", root))).filter((name) => name.endsWith(".css")).map((name) => `public/${name}`);
const files = [...pages, ...sheets, "src/platform/vtt/theme.css"];

// Every px inside a font-size or a font shorthand, fallbacks of var() included.
const writtenSizes = (css) => [...css.matchAll(/font(?:-size)?\s*:([^;{}]*)/g)]
  .flatMap((match) => [...match[1].matchAll(/([0-9.]+)px/g)].map((px) => ({ px: Number(px[1]), text: match[0].trim().slice(0, 90) })));

test("the scale's variables are the six steps", async () => {
  const typography = await read("public/ui-typography.css");
  const value = (name) => Number(typography.match(new RegExp(`--obrt-type-${name}:\\s*([0-9.]+)px`))?.[1]);
  assert.deepEqual(
    ["display", "panel-title", "card-title", "body", "secondary", "caption", "micro", "tracker-name", "tracker-meta"].map(value),
    [20, 16, 14, 12, 11, 10, 10, 11, 10],
  );
});

test("pages and stylesheets write only the scale's sizes", async () => {
  const off = [];
  for (const file of files) {
    for (const size of writtenSizes(await read(file))) if (!onScale(size.px)) off.push(`${file}: ${size.text}`);
  }
  assert.deepEqual(off, []);
});

test("a small text is the scale's smallest step, not the browser's «smaller»", async () => {
  assert.match(await read("public/ui-typography.css"), /\nsmall \{\n  font-size: var\(--obrt-type-caption\);\n\}/);
});
