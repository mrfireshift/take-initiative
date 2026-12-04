// Lot PU-2 of the VTT's docs/STUDIO_POPUP.md: the accent's shades, blue on Owlbear, the shell's purple in the VTT.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const typography = await readFile(new URL("../public/ui-typography.css", import.meta.url), "utf8");
const vttAccent = await readFile(new URL("../src/platform/vtt/accent.css", import.meta.url), "utf8");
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
  const vtt = shades(vttAccent);
  assert.deepEqual(Object.keys(vtt).sort(), Object.keys(shades(typography)).sort());
  assert.equal(vtt["--obrt-accent-light-rgb"], "187, 153, 255");
  assert.match(vttAccent, /^html:root \{/m);
});

test("only the VTT build links the VTT's accent, in every page's head", () => {
  assert.match(viteConfig, /href="\/src\/platform\/vtt\/accent\.css"/);
  assert.match(viteConfig, /\.\.\.\(vtt \? vtt\.plugins : \[\]\)/);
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
