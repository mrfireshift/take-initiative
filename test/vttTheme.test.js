// Lots PU-2 and UT of the VTT's docs/STUDIO_POPUP.md: the accent's shades, blue on Owlbear, the shell's purple in the
// VTT; the surfaces, Owlbear's slates as fallbacks, the shell's surfaces in the VTT.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const typography = await readFile(new URL("../public/ui-typography.css", import.meta.url), "utf8");
const vttTheme = await readFile(new URL("../src/platform/vtt/theme.css", import.meta.url), "utf8");
const viteConfig = await readFile(new URL("../vite.config.js", import.meta.url), "utf8");
const shades = (css) => Object.fromEntries([...css.matchAll(/(--obrt-accent[a-z-]*-rgb):\s*([\d, ]+);/g)].map((m) => [m[1], m[2].trim()]));

test("on Owlbear the shades are Take Initiative's blues, as before", () => {
  assert.deepEqual(shades(typography), {
    "--obrt-accent-rgb": "37, 99, 235",
    "--obrt-accent-strong-rgb": "29, 78, 216",
    "--obrt-accent-deep-rgb": "30, 64, 175",
    "--obrt-accent-mid-rgb": "59, 130, 246",
    "--obrt-accent-light-rgb": "96, 165, 250",
    "--obrt-accent-pale-rgb": "147, 197, 253",
    "--obrt-accent-text-rgb": "191, 219, 254",
  });
  assert.match(typography, /--obrt-accent: rgb\(var\(--obrt-accent-rgb\)\);/);
});

test("the VTT gives every shade a purple, with the shell's own as the light one", () => {
  const vtt = shades(vttTheme);
  assert.deepEqual(Object.keys(vtt).sort(), Object.keys(shades(typography)).sort());
  assert.equal(vtt["--obrt-accent-light-rgb"], "187, 153, 255");
  assert.match(vttTheme, /^html:root \{/m);
});

test("only the VTT build links the VTT's theme, in every page's head", () => {
  assert.match(viteConfig, /href="\/src\/platform\/vtt\/theme\.css"/);
  assert.match(viteConfig, /\.\.\.\(vtt \? vtt\.plugins : \[\]\)/);
});

const tones = ["ground", "surface", "raised", "raised-strong", "raised-max", "neutral", "neutral-light", "neutral-pale"];
const toneDefinitions = (css) => Object.fromEntries([...css.matchAll(/--obrt-([a-z-]+)-rgb:\s*([\d, ]+);/g)]
  .filter((m) => tones.includes(m[1])).map((m) => [m[1], m[2].trim().split(/,\s*/).map(Number)]));

test("the surface tones are the VTT's alone: Owlbear reads its own slates as fallbacks", () => {
  assert.deepEqual(toneDefinitions(typography), {});
  const vtt = toneDefinitions(vttTheme);
  assert.deepEqual(Object.keys(vtt), tones);
  // Darkest to lightest, always dark surfaces under light lines and text (TE-D3).
  const light = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const steps = tones.map((tone) => light(vtt[tone]));
  assert.deepEqual([...steps].sort((a, b) => a - b), steps);
  assert.ok(light(vtt["raised-max"]) < 80 && light(vtt.neutral) > 150);
  assert.match(typography, /--obrt-surface: rgb\(var\(--obrt-surface-rgb, 15, 23, 42\)\);/);
  assert.match(typography, /--obrt-line: rgba\(var\(--obrt-neutral-rgb, 148, 163, 184\), \.20\);/);
  assert.match(typography, /--obrt-select-bg: rgb\(var\(--obrt-surface-rgb, 15, 23, 42\)\);/);
});

test("every panel uses the shades; the colours that say something stay blue", async () => {
  const literal = /#2563eb|#1d4ed8|#1e40af|#3b82f6|#60a5fa|#93c5fd|#bfdbfe|rgba?\(\s*(37,\s*99,\s*235|29,\s*78,\s*216|30,\s*64,\s*175|59,\s*130,\s*246|96,\s*165,\s*250|147,\s*197,\s*253|191,\s*219,\s*254)\b/i;
  // Where a literal blue is still allowed: the shades' own definitions, and colours that say something (factions and
  // the PC's colour, temporary HP, concentration, resistances, the movement and speed bars, spell areas and presets,
  // the card buttons' tones, the History's «Turno»).
  const allowed = new Set([
    "public/ui-typography.css", "quick-hp-modal.html", "compact-round-tab.html", "initiative-card-modal.html",
    "spell-board-token-card.html", "turn-notice.html", "src/initiativeList.js", "src/aoeTargetTool.js",
    "src/buffPresetCore.js", "src/cardIconButton.js", "src/combatLogPresentationCore.js", "src/combatSnapshotCore.js",
    "src/compactCompanionDrawer.js", "src/compactEffectsPopover.js", "src/compactRoundTab.js",
    "src/initiative-card-context-menu.js", "src/initiativeCardBossClassic.js", "src/initiativeCardCompact.js",
    "src/speciesCatalogRavnicaTheros.js", "src/spellAreaStyleCore.js", "src/spellBoardTokenTrackerCore.js",
    "src/trackerQuickActions.js",
  ]);
  const root = new URL("../", import.meta.url);
  const pages = (await readdir(root)).filter((name) => name.endsWith(".html"));
  const styles = (await readdir(new URL("public/", root))).filter((name) => name.endsWith(".css")).map((name) => `public/${name}`);
  const code = (await readdir(new URL("src/", root), { recursive: true }))
    .filter((name) => /\.(js|ts)$/.test(name)).map((name) => `src/${name.replaceAll("\\", "/")}`);
  const blue = [];
  for (const file of [...pages, ...styles, ...code]) {
    if (allowed.has(file)) continue;
    const text = await readFile(new URL(file, root), "utf8");
    if (text.split("\n").some((line) => literal.test(line))) blue.push(file);
  }
  assert.deepEqual(blue, []);
  const quickHp = await readFile(new URL("../quick-hp-modal.html", import.meta.url), "utf8");
  assert.deepEqual(quickHp.split("\n").filter((line) => literal.test(line)).map((line) => line.trim().split(" ")[0]),
    [".mode.active[data-mode=temp]", ".delta.temp", ".apply.temp"]);
  const tracker = await readFile(new URL("../src/initiativeList.js", import.meta.url), "utf8");
  assert.deepEqual(tracker.split("\n").filter((line) => literal.test(line)).map((line) => line.trim().slice(0, 40)),
    ['background: "#3b82f6",', "movementReadoutBar.style.background = sn"]);
});

test("every panel uses the surface tones; what goes to Owlbear or says something keeps its slate", async () => {
  const slates = ["2,6,23", "14,19,31", "8,11,16", "8,12,21", "7,12,19", "4,7,11", "4,8,13", "7,11,18", "5,9,14", "10,14,24",
    "5,9,15", "5,10,20", "10,11,14", "9,13,19", "15,23,42", "13,18,27", "17,24,39", "16,21,31", "18,24,34", "20,27,37",
    "30,41,59", "31,39,51", "42,47,64", "51,65,85", "55,65,81", "71,85,105", "148,163,184", "165,180,200", "203,213,225",
    "226,232,240"];
  const hex = (rgb) => "#" + rgb.split(",").map((n) => Number(n).toString(16).padStart(2, "0")).join("");
  const literal = new RegExp(slates.map((rgb) => String.raw`rgba?\(\s*${rgb.replaceAll(",", String.raw`\s*,\s*`)}\b|${hex(rgb)}(?![0-9a-f])`).join("|"), "i");
  // Files a slate may stay in, with how many lines: Owlbear's items (auras, areas, labels, bars, text strokes), the
  // exported snapshot, the species' looks, the knocked-out grey, the log's «Altro», the group stage's animated base.
  const allowed = new Map([
    ["src/activeTurnDecorations.js", 1], ["src/aoeTargetTool.js", 1], ["src/bossAuraCore.js", 2], ["src/combatLogPresentationCore.js", 1],
    ["src/combatSnapshot.js", 1], ["src/combatSnapshotCore.js", 9], ["src/conditions.js", 2],
    ["src/effectsLayoutCore.js", 2], ["src/elevationLabel.js", 3], ["src/hpBarDecorations.js", 1], ["src/hpbar-items.js", 4], ["src/main.js", 1],
    ["src/playerAssignmentCore.js", 1], ["src/speciesCatalogEberron.js", 2], ["src/speciesCatalogRavnicaTheros.js", 1],
    ["src/speciesCatalogSpelljammerDragonlance.js", 1], ["src/speciesCatalogVoloMordenkainen.js", 4],
    ["src/speciesCatalogWildemountRavenloft.js", 2], ["src/speciesTraitCore.js", 1], ["src/spellAreaStyleCore.js", 1],
    ["src/spellBoardToken.js", 1], ["src/spellStaticZone.js", 1], ["src/spells-tag.js", 2],
    ["src/initiativeCardClassicBuilder.js", 1], ["src/initiativeEditors.js", 1], ["src/initiativeCardCompact.js", 1],
    ["src/initiativeList.js", 4],
  ]);
  const root = new URL("../", import.meta.url);
  const pages = (await readdir(root)).filter((name) => name.endsWith(".html"));
  const styles = (await readdir(new URL("public/", root))).filter((name) => name.endsWith(".css")).map((name) => `public/${name}`);
  const code = (await readdir(new URL("src/", root), { recursive: true }))
    .filter((name) => /\.(js|ts)$/.test(name)).map((name) => `src/${name.replaceAll("\\", "/")}`)
    .filter((name) => !name.startsWith("src/platform/"));
  const found = {};
  for (const file of [...pages, ...styles, ...code]) {
    const text = await readFile(new URL(file, root), "utf8");
    const count = text.split("\n").filter((line) => literal.test(line)).length;
    if (count > (allowed.get(file) ?? 0)) found[file] = count;
  }
  assert.deepEqual(found, {});
});

test("in the VTT the titles and the notices' Vollkorn follow the titles' font; Owlbear keeps its fonts", () => {
  assert.match(vttTheme, /--obrt-font-title: var\(--obrt-font-ui\);/);
  assert.match(vttTheme, /--obrt-font-display: var\(--obrt-font-title\);/);
  assert.match(vttTheme, /:is\(h1, h2, \.title, \.obrt-modal-title[^)]*\) \{\s*font-family: var\(--obrt-font-title\);/);
  assert.doesNotMatch(typography, /--obrt-font-title/);
  assert.match(typography, /--obrt-font-display: "Vollkorn"/);
});


test("the purples that say nothing follow the VTT's theme: the tracker's group follows the accent, «Questo browser» turns neutral", async () => {
  assert.match(vttTheme, /--obrt-tint-rgb: var\(--obrt-accent-light-rgb\);/);
  assert.match(vttTheme, /--obrt-local-rgb: var\(--obrt-neutral-rgb\);/);
  assert.doesNotMatch(typography, /--obrt-(tint|local)/);
  const options = await readFile(new URL("../public/options-modal.css", import.meta.url), "utf8");
  assert.match(options, /\.scope-badge\.local \{ border-color: rgba\(var\(--obrt-local-rgb, 167, 139, 250\), \.34\);/);
  const tracker = await readFile(new URL("../src/initiativeList.js", import.meta.url), "utf8");
  assert.equal(tracker.match(/var\(--obrt-tint(-deep)?-rgb, /g)?.length, 3);
});
