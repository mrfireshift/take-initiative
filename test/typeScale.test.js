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

// TE-14 (the VTT's docs/STUDIO_TEMA.md): the steps under 18 px are the roles' variables, so in the VTT they follow the
// GM's choices, or the fixed sizes (--obrt-fixed-*), which follow none; a px is left only as a var()'s fallback. Numbers,
// glyphs and titles from 18 px up stay free.
const handSizes = (text) => [...text.matchAll(/font(?:-size)?\s*:([^;{}]*)/g)]
  .flatMap((match) => [...match[1].replace(/var\([^()]*\)/g, "").matchAll(/([0-9.]+)px/g)]
    .filter((px) => Number(px[1]) < 18).map(() => match[0].trim().slice(0, 90)));

test("pages and stylesheets write the steps under 18 px as the roles' variables", async () => {
  const off = [];
  for (const file of files.filter((name) => name !== "public/ui-typography.css")) {
    for (const text of handSizes(await read(file))) off.push(`${file}: ${text}`);
  }
  assert.deepEqual(off, []);
});

// PU-3b: the sizes the code writes into its pages ("Npx" on a fontSize line). Scene items take numbers, in scene units.
const sources = async (dir) => (await readdir(new URL(dir, root), { recursive: true }))
  .filter((name) => /\.(js|ts)$/.test(name)).map((name) => `${dir}${name.replaceAll("\\", "/")}`);

test("the code writes only the scale's sizes into its pages", async () => {
  const off = [];
  for (const file of await sources("src/")) {
    for (const [index, line] of (await read(file)).split("\n").entries()) {
      // The value only, ternaries included: up to the next comma, semicolon or brace.
      for (const value of line.matchAll(/fontSize\s*[:=]\s*([^,;}]*)/g)) {
        for (const px of value[1].matchAll(/"[^"]*?([0-9.]+)px[^"]*"/g)) {
          if (!onScale(Number(px[1]))) off.push(`${file}:${index + 1}: ${value[0].trim()}`);
          // TE-14: under 18 px only as a role's variable, with the step as its fallback.
          else if (Number(px[1]) < 18 && !/^"var\(--obrt-(?:type|fixed)-[a-z-]+, [0-9.]+px\)"$/.test(px[0])) off.push(`${file}:${index + 1}: ${value[0].trim()}`);
        }
      }
    }
  }
  assert.deepEqual(off, []);
});

test("UR-21: picker values follow the field, and quick conditions match the token menu", async () => {
  assert.match(await read("public/ui-typography.css"), /select option \{ font: inherit; \}/);
  assert.match(await read("public/clocks.css"), /\.fields :is\(select,input\) \{[^}]*font-size: var\(--obrt-type-body,/);
  assert.match(await read("public/distance3d.css"), /\.origin-select-label strong \{[^}]*font-size: var\(--obrt-type-body,/);
  for (const page of ["initiative-card-context-menu.html", "ctx-conditions.html"]) {
    assert.match(await read(page), /\.name \{[^}]*font-size: var\(--obrt-type-secondary\)/, page);
  }
});

test("the fixed sizes are steps of the scale", async () => {
  const typography = await read("public/ui-typography.css");
  assert.deepEqual(["sm", "md"].map((name) => Number(typography.match(new RegExp(`--obrt-fixed-${name}:\\s*([0-9.]+)px`))?.[1])), [14, 16]);
});

test("a small text is the scale's smallest step, not the browser's «smaller»", async () => {
  assert.match(await read("public/ui-typography.css"), /\nsmall \{\n  font-size: var\(--obrt-type-caption\);\n\}/);
});
