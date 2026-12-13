// Lot IC-5 of the VTT's docs/STUDIO_ICONE.md: one icon for each meaning (docs/ICONE.md, «Un'icona per significato»).
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("in the card's menu the faction's icon is only the faction's", async () => {
  const menu = await read("src/initiative-card-context-menu.js");
  const uses = [...menu.matchAll(/^.*"mark\.svg".*$/gm)].map((line) => line[0].trim());
  assert.equal(uses.length, 2);
  assert.ok(uses.every((line) => /"Fazione", "mark\.svg"|icon: "mark\.svg",/.test(line)), uses.join("\n"));
  for (const [label, icon] of [
    ["\"Capacità di classe\"", "class-feature.svg"],
    ["\"Ricarica risorse di classe\"", "class-feature-recharge.svg"],
    ["\"Azione preparata\"", "readied-action.svg"],
    ["\"Innesca con un attacco\"", "attacks.svg"],
    ["\"Innesca azione preparata\"", "readied-trigger.svg"],
  ]) assert.ok(menu.split("\n").some((line) => line.includes(label) && line.includes(`"${icon}"`)), `${label} → ${icon}`);
});

test("the combat log, the history of changes and the undo tool have three icons", async () => {
  assert.match(await read("src/compactAdminMenu.js"), /\{ action: "history", label: "Registro", icon: "combat-log\.svg" \}/);
  assert.match(await read("src/initiativeList.js"), /paintIcon\(icon, "combat-log\.svg"\);/);
  assert.match(await read("src/initiative-card-context-menu.js"), /"Ultime modifiche…", "history\.svg"/);
  assert.match(await read("src/background.js"), /icon: "\/undo\.svg",\n\s+label: "Annulla \(Take Initiative\)"/);
});

test("a linked token without a picture shows the shared HP's icon, a summon the spells'", async () => {
  assert.match(await read("src/sharedHpTrackerCore.js"), /\|\| "\/shared-hp\.svg",/);
  for (const file of ["src/spellBoardTokenTrackerCore.js", "src/compactCompanionDrawer.js"]) {
    assert.match(await read(file), /companion\.iconUrl \|\| \(companion\.sharedHp \? "\/shared-hp\.svg" : "\/spells-panel\.svg"\)/);
  }
});

test("the new icons come from Lucide, with their notice", async () => {
  const notices = await read("THIRD_PARTY_NOTICES.md");
  for (const [file, icon] of [["combat-log", "scroll-text"], ["undo", "undo-2"], ["class-feature", "award"],
    ["class-feature-recharge", "battery-charging"], ["readied-action", "hourglass"], ["readied-trigger", "circle-play"]]) {
    assert.ok(notices.includes(`| \`${file}.svg\` | \`${icon}\` |`), file);
    const svg = await read(`public/${file}.svg`);
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"/);
    assert.ok(svg.length < 2048, file);
  }
});
