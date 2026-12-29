// UT-5 of the VTT's docs/STUDIO_POPUP.md (TE-4 of its docs/STUDIO_TEMA.md): the campaign's theme as Take Initiative's
// variables.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ROLE_SELECTORS, THEME_VARIABLES, TEXT_ROLES, contrast, fontFaceRules, parseHex, roleRules, textRoleChoices, themeVariables } from "../src/platform/vtt/themeTokensCore.js";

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

// TE-14 (contract 1.15): the text's family and the six roles.
test("with no text family and no roles chosen nothing of the texts changes (a 1.14 host sends neither)", () => {
  const vars = themeVariables(SHELL);
  assert.equal(vars["--obrt-font-ui"], undefined);
  assert.ok(!Object.keys(vars).some((name) => name.startsWith("--obrt-type-") || name.includes("weight")));
  assert.equal(roleRules(SHELL), "");
  assert.equal(roleRules({ ...SHELL, textRoles: {} }), "");
});

test("the text's family goes before the interface's, and the titles without a family follow it", () => {
  const theme = { ...SHELL, textFont: "Inter", textFontFaces: [{ weight: 400, style: "normal", range: "U+0000-00FF", url: "/files/t" }] };
  const vars = themeVariables(theme);
  assert.equal(vars["--obrt-font-ui"], '"Inter", "Figtree", "Helvetica Neue", Helvetica, Arial, sans-serif');
  assert.equal(vars["--obrt-font-title"], "var(--obrt-font-ui)");
  assert.equal(fontFaceRules(theme), '@font-face { font-family: "Inter"; font-style: normal; font-weight: 400; font-display: swap; unicode-range: U+0000-00FF; src: url("/files/t") format("woff2"); }');
  const both = { ...theme, titleFont: "Cinzel", fontFaces: [{ weight: 700, style: "normal", range: "", url: "/files/c" }] };
  assert.equal(themeVariables(both)["--obrt-font-title"], '"Cinzel", var(--obrt-font-ui)');
  assert.equal(fontFaceRules(both).split("\n").length, 2);
});

test("a role's size is its step of PU-3 and the tracker's, never the smallest step of the fixed slots", () => {
  const vars = themeVariables({ ...SHELL, textRoles: { display: { size: 24 }, title: { size: 18.5, weight: 800 }, heading: { size: 15 },
    body: { size: 13, weight: 500 }, label: { size: 12 }, caption: { size: 11 } } });
  assert.deepEqual(Object.fromEntries(Object.entries(vars).filter(([name]) => /type|weight/.test(name))), {
    "--obrt-type-display": "24px", "--obrt-type-panel-title": "18.5px", "--obrt-title-weight": "800", "--obrt-type-card-title": "15px",
    "--obrt-type-body": "13px", "--obrt-weight-regular": "500", "--obrt-type-secondary": "12px", "--obrt-type-tracker-name": "12px",
    "--obrt-type-caption": "11px", "--obrt-type-tracker-meta": "11px",
  });
  assert.ok(Object.keys(vars).every((name) => THEME_VARIABLES.includes(name)));
  // The glyphs in fixed boxes and the smallest step of the fixed slots follow no role.
  assert.ok(!THEME_VARIABLES.some((name) => name.startsWith("--obrt-fixed-") || name === "--obrt-type-micro"));
});

test("a role's family, weight, case and spacing go to its texts, only the fields chosen", () => {
  const rules = roleRules({ ...SHELL, textRoles: { title: { family: "text", tracking: 0.02 }, caption: { letterCase: "small-caps", weight: 600 }, body: { size: 13 } } });
  assert.equal(rules, [
    `html:root :is(${ROLE_SELECTORS.title}) { font-family: var(--obrt-font-ui); letter-spacing: 0.02em; }`,
    `html:root :is(${ROLE_SELECTORS.caption}) { font-weight: 600; text-transform: none; font-variant-caps: all-small-caps; }`,
  ].join("\n"));
  assert.match(roleRules({ ...SHELL, textRoles: { heading: { letterCase: "upper", family: "title" } } }),
    /\{ font-family: var\(--obrt-font-title\); text-transform: uppercase; font-variant-caps: normal; \}$/);
  assert.deepEqual(Object.keys(ROLE_SELECTORS), [...TEXT_ROLES]);
});

test("the roles' wrong fields are left out", () => {
  assert.deepEqual(textRoleChoices({ title: { size: "20", weight: 1200, family: "serif", letterCase: "lower", tracking: 3 }, huge: { size: 30 },
    body: { size: 12.3, weight: 450.4, tracking: -0.0104 } }), { body: { size: 12.5, weight: 450, tracking: -0.01 } });
  assert.deepEqual(textRoleChoices(null), {});
  assert.deepEqual(textRoleChoices("x"), {});
});

test("only the VTT build adds the live theme to every page", () => {
  assert.match(viteConfig, /<script type="module" src="\/src\/platform\/vtt\/themeLive\.js"><\/script>/);
});

test("glassOpacity drives --obrt-popover-glass-alpha within range and stays unset at default", () => {
  assert.equal(themeVariables(SHELL)["--obrt-popover-glass-alpha"], undefined);
  assert.equal(themeVariables({ ...SHELL, glassOpacity: 0.5 })["--obrt-popover-glass-alpha"], "0.5");
  assert.equal(themeVariables({ ...SHELL, glassOpacity: 0.1 })["--obrt-popover-glass-alpha"], undefined);
  assert.ok(THEME_VARIABLES.includes("--obrt-popover-glass-alpha"));
});
