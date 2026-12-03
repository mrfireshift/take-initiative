// Take Initiative's icons (lot IC-3 of the VTT's docs/STUDIO_ICONE.md; docs/ICONE.md): one way to draw them in the
// pages, the mask of the text's colour; files that follow the guide; the guide the same as the VTT's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildIconGlyph, ownIconName, paintIcon, setPicture } from "../src/iconGlyph.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const ICONS = readdirSync(publicDir).filter((file) => file.endsWith(".svg") && !file.startsWith("spell-token-"));
// The mark is filled, in its own colours (white, amber for the development build): docs/ICONE.md, «L'eccezione».
const MARKS = new Set(["icon.svg", "plugin-icon.svg", "icon-dev.svg", "plugin-icon-dev.svg"]);
// Glyphs drawn below 16 pixels on the cards may be filled (IC-D8).
const SMALL = new Set(["spells.svg", "reaction.svg", "hidden-token.svg"]);
// The panels of the tracker's bar keep Take Initiative's own filled drawings (docs/ICONE.md, «I disegni di Take Initiative»).
const OWN_FILLED = new Set(["conditions-panel.svg", "spells-panel.svg", "quick-damage.svg", "speed-panel.svg"]);

function fakeElement(tagName) {
  const attributes = new Map();
  return {
    tagName, style: {}, dataset: {}, src: "", alt: "",
    setAttribute(name, value) { attributes.set(name, String(value)); },
    getAttribute(name) { return attributes.get(name) ?? null; },
  };
}
const fakeDocument = { createElement: (tag) => fakeElement(tag.toUpperCase()) };

test("icons: an address of public/ is one of these icons, any other picture is not", () => {
  assert.equal(ownIconName("/boss.svg"), "boss.svg");
  assert.equal(ownIconName("boss.svg"), "boss.svg");
  assert.equal(ownIconName("/plugin/boss.svg", "/plugin/"), "boss.svg");
  for (const other of ["https://example.test/token.svg", "/spell-token-animated-medium.webp", "data:image/svg+xml,x", "/a/b.svg", "", null]) {
    assert.equal(ownIconName(other), null, String(other));
  }
});

test("icons: drawn as a mask of the text's colour, on a new element or an <img> that exists", () => {
  const glyph = buildIconGlyph("history.svg", 14, fakeDocument);
  assert.equal(glyph.tagName, "SPAN");
  assert.equal(glyph.style.width, "14px");
  assert.equal(glyph.style.backgroundColor, "currentColor");
  assert.match(glyph.style.mask, /^url\("\/history\.svg"\) center \/ contain no-repeat$/);
  assert.equal(glyph.dataset.icon, "history.svg");
  const image = paintIcon(fakeElement("IMG"), "/options.svg", "/plugin/");
  assert.match(image.src, /^data:image\/gif;base64,/);
  assert.match(image.style.mask, /url\("\/plugin\/options\.svg"\)/);
});

test("icons: a portrait shows a picture as it is and one of these icons as a mask, and changes back", () => {
  const portrait = fakeElement("IMG");
  setPicture(portrait, "/lair-actions.svg");
  assert.equal(portrait.dataset.icon, "lair-actions.svg");
  setPicture(portrait, "https://example.test/goblin.webp");
  assert.equal(portrait.src, "https://example.test/goblin.webp");
  assert.equal(portrait.dataset.icon, undefined);
  assert.equal(portrait.style.mask, "");
});

// Every source of the pages: no <img> shows a file of public/ with its colours, no invert filter recolours one.
function sources(dir, found = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) sources(file, found);
    else if (/\.(js|ts)$/.test(entry.name)) found.push(file);
  }
  return found;
}

test("icons: the pages draw them with the mask, never as pictures or with an invert filter", () => {
  const names = ICONS.map((file) => file.slice(0, -4)).join("|");
  const picture = new RegExp(`(\\.src\\s*=|\\bsrc:|\\bsrc=)\\s*[^;\\n]*["'\`/](${names})\\.svg`);
  const pages = readdirSync(root).filter((file) => file.endsWith(".html")).map((file) => path.join(root, file));
  const problems = [];
  for (const file of [...sources(path.join(root, "src")), ...pages]) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, index) => {
      const where = `${path.relative(root, file)}:${index + 1}`;
      if (picture.test(line) && !/rel="icon"/.test(line)) problems.push(`${where} draws an icon as a picture`);
      if (/invert\(1\)/.test(line)) problems.push(`${where} recolours with an invert filter`);
    });
  }
  assert.deepEqual(problems, []);
});

// Lot IC-4: a control shows an icon of public/ (setIconContent, or .ti-icon in the HTML), never a symbol or an emoji
// standing for one. Signed numbers ("−" + damage), «…» while a value loads and the markers of a list's rows stay text.
test("icons: no control shows a symbol or an emoji in place of an icon", () => {
  const SYMBOLS = ["×", "✕", "−", "+", "↺", "▾", "▸", "◂", "▴", "‹", "›", "◀", "▶", "▲", "▼", "⚙", "✎", "±", "⚔️", "⚡", "☷", "⋯", "🪄", "🗡️", "👁", "🎲"];
  const alternatives = SYMBOLS.map((symbol) => symbol.replace(/[+]/g, "\\$&")).join("|");
  const inCode = new RegExp(`(\\.textContent\\s*=|\\blabel:|\\bicon:|\\bbutton\\(|\\bmkBtn\\(|\\bmakeButton\\(|node\\("button",)[^;\\n"]{0,60}?"(${alternatives})"\\s*(;|:|\\)|,|$)`);
  const inMarkup = new RegExp(`<button[^>]*>\\s*(${alternatives})\\s*</button>`);
  const pages = readdirSync(root).filter((file) => file.endsWith(".html")).map((file) => path.join(root, file));
  const problems = [];
  for (const file of [...sources(path.join(root, "src")), ...pages]) {
    readFileSync(file, "utf8").split("\n").forEach((line, index) => {
      if (/^\s*(\/\/|\*)/.test(line)) return;
      if (inCode.test(line) || inMarkup.test(line)) problems.push(`${path.relative(root, file)}:${index + 1} ${line.trim().slice(0, 90)}`);
    });
  }
  assert.deepEqual(problems, []);
});

test("icons: the files follow the guide (grid 24, currentColor, nothing an editor leaves)", () => {
  const problems = [];
  for (const file of ICONS) {
    const text = readFileSync(path.join(publicDir, file), "utf8");
    const say = (what) => problems.push(`${file}: ${what}`);
    if (!/viewBox="0 0 24 24"/.test(text)) say("not on the grid 24");
    if (/<\?xml|<style|\sclass=|\sdata-name=|<!--|<text|<image/.test(text)) say("leftovers of an editor, text or images");
    if (Buffer.byteLength(text) > 2048) say("heavier than 2 KB");
    if (MARKS.has(file)) continue;
    const colours = (text.match(/(fill|stroke)="(#[0-9a-f]{3,6}|white|black)"/gi) ?? [])
      // A mask's own black and white (a small filled glyph cut by its mask) are not colours on the screen.
      .filter(() => !(SMALL.has(file) && /<mask/.test(text)));
    if (colours.length) say(`fixed colours ${colours.join(", ")}`);
    if (!/currentColor/.test(text)) say("no currentColor");
    if (!SMALL.has(file) && !OWN_FILLED.has(file) && !/stroke-width="2"/.test(text)) say("not a stroke of 2");
  }
  assert.deepEqual(problems, []);
});

test("icons: the guide is the same here and in the VTT", (t) => {
  const vtt = path.resolve(root, "..", "take-initiative-vtt", "docs", "ICONE.md");
  if (!existsSync(vtt)) { t.skip("the VTT's repository is not beside this one"); return; }
  assert.equal(readFileSync(path.join(root, "docs", "ICONE.md"), "utf8").replace(/\r\n/g, "\n"), readFileSync(vtt, "utf8").replace(/\r\n/g, "\n"));
});
