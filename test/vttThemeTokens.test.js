// UT-5 of the VTT's docs/STUDIO_POPUP.md (TE-4 of its docs/STUDIO_TEMA.md): the campaign's theme as Take Initiative's
// variables.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { THEME_VARIABLES, contrast, fontFaceRules, parseHex, themeVariables } from "../src/platform/vtt/themeTokensCore.js";

const themeCss = await readFile(new URL("../src/platform/vtt/theme.css", import.meta.url), "utf8");
const viteConfig = await readFile(new URL("../vite.config.js", import.meta.url), "utf8");

// The host's theme with nothing chosen: the shell's colours (TE-0 of the VTT).
const SHELL = Object.freeze({
  accent: { main: "#bb99ff", fill: "#7c5cd6", ink: "#1b1530" },
  surfaces: { background: "#14161f", paper: "#222639", raised: "#2b3049", field: "#181b29" },
  text: { primary: "#f4f1ff", secondary: "rgba(244, 241, 255, 0.66)" },
  titleFont: null,
  fontFaces: [],
  texture: null,
});

test("with nothing chosen the variables are theme.css's, so the page looks the same before and after the host answers", () => {
  const vars = themeVariables(SHELL);
  const css = Object.fromEntries([...themeCss.matchAll(/(--obrt-[a-z-]+-rgb):\s*([\d, ]+);/g)].map((m) => [m[1], m[2].trim()]));
  for (const [name, value] of Object.entries(vars)) {
    if (name.endsWith("-rgb")) assert.equal(css[name], value, name);
  }
  assert.equal(Object.keys(css).length, Object.keys(vars).filter((name) => name.endsWith("-rgb")).length);
  assert.equal(vars["--obrt-font-title"], "var(--obrt-font-ui)");
  assert.equal(vars["--obrt-panel-texture"], undefined);
  assert.ok(Object.keys(vars).every((name) => THEME_VARIABLES.includes(name)));
});

test("an unusable theme changes nothing", () => {
  assert.equal(themeVariables(null), null);
  assert.equal(themeVariables({ ...SHELL, accent: { main: "viola", fill: "#7c5cd6" } }), null);
});

test("the accent as text still reads on the lightest raised tone, whatever accent the host sends", () => {
  const raised = parseHex(SHELL.surfaces.raised);
  for (const main of ["#bb99ff", "#7aa2ff", "#5cc8ff", "#4fd1c5", "#6bd68b", "#f2c45a", "#ffa463", "#ff8a8a", "#ff8ad0", "#b8bcc8"]) {
    const accent = parseHex(main);
    if (contrast(accent, raised) < 4.5) continue; // the host never sends one that does not read on its surfaces
    const vars = themeVariables({ ...SHELL, accent: { ...SHELL.accent, main } });
    const max = vars["--obrt-raised-max-rgb"].split(", ").map(Number);
    assert.ok(contrast(accent, max) >= 4.5, main);
  }
});

test("the surfaces follow the host's tint, darkest to lightest", () => {
  const vars = themeVariables({ ...SHELL, surfaces: { background: "#101a14", paper: "#1c2b22", raised: "#26382d", field: "#15211a" } });
  const light = (name) => vars[name].split(", ").map(Number).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const order = ["--obrt-ground-rgb", "--obrt-surface-rgb", "--obrt-raised-rgb", "--obrt-raised-strong-rgb", "--obrt-raised-max-rgb", "--obrt-neutral-rgb"];
  assert.deepEqual(order.map(light), [...order.map(light)].sort((a, b) => a - b));
  assert.equal(vars["--obrt-surface-rgb"], "21, 33, 26");
});

test("the titles' font and its files come from the theme, with the interface's font behind", () => {
  const theme = {
    ...SHELL,
    titleFont: "Cinzel",
    fontFaces: [
      { weight: 700, style: "normal", range: "U+0000-00FF, U+0131", url: "/files/abc" },
      { weight: 400, style: "italic", range: "U+0100-024F", url: "javascript:alert(1)" },
    ],
  };
  assert.equal(themeVariables(theme)["--obrt-font-title"], '"Cinzel", var(--obrt-font-ui)');
  assert.equal(fontFaceRules(theme), '@font-face { font-family: "Cinzel"; font-style: normal; font-weight: 700; font-display: swap; unicode-range: U+0000-00FF, U+0131; src: url("/files/abc") format("woff2"); }');
  assert.equal(fontFaceRules(SHELL), "");
  assert.equal(themeVariables({ ...SHELL, titleFont: 'Bad"; } body { color: red' })["--obrt-font-title"], '"Bad; } body { color: red", var(--obrt-font-ui)');
});

test("the panels' texture lies under the paper's veil: tiled for the VTT's own images, covering for a picture", () => {
  const tiled = themeVariables({ ...SHELL, texture: { url: "data:image/png;base64,AAAA", tile: true, veil: 0.8 } });
  assert.equal(tiled["--obrt-panel-texture"], 'linear-gradient(rgba(34, 38, 57, 0.8), rgba(34, 38, 57, 0.8)), url("data:image/png;base64,AAAA")');
  assert.equal(tiled["--obrt-panel-texture-repeat"], "repeat, repeat");
  const picture = themeVariables({ ...SHELL, texture: { url: "/files/f00d", tile: false, veil: 2 } });
  assert.match(picture["--obrt-panel-texture"], /rgba\(34, 38, 57, 1\)/);
  assert.equal(picture["--obrt-panel-texture-size"], "auto, cover");
  assert.equal(themeVariables({ ...SHELL, texture: { url: "javascript:x", tile: true, veil: 0.5 } })["--obrt-panel-texture"], undefined);
  assert.match(themeCss, /\[data-glass-popover="1"\]:not\(\[data-tracker-layout="compact"\]\) \{\s*background-image: var\(--obrt-panel-texture, none\) !important;/);
});

test("only the VTT build adds the live theme to every page", () => {
  assert.match(viteConfig, /<script type="module" src="\/src\/platform\/vtt\/themeLive\.js"><\/script>/);
});
