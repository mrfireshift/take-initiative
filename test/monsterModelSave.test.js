// DG-4c of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG4-D1/D2 (a)): a token's Salva asks «Solo questo token» or «Salva
// per tutti»; «tutti» writes the monster's model and the scene's tokens of the same monster; «Modificata» with
// «Rileggi dall'originale».
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { monsterModelSaveChoice, monsterModelTokenTargets } from "../src/monsterModelCore.js";

const META = "com.thebigpicture.initiative/meta";
const card = (ref) => ({ armorClass: 15, quickActions: [], monster: { source: "5etools", ref } });
const token = (id, name, ref, attitude = "enemy") => ({ id, name, metadata: { [META]: { attitude, ...(ref ? { initiativeCard: card(ref) } : {}) } } });

test("«Salva per tutti» reaches the scene's tokens of the same monster, by reference, never a character or itself", () => {
  const items = [token("a", "Goblin", "Goblin|MM"), token("b", "Goblin capo", "goblin|mm"), token("c", "Goblin", "Goblin Boss|MM"),
    token("d", "Goblin", null), token("e", "Goblin", "Goblin|MM", "pc")];
  assert.deepEqual(monsterModelTokenTargets(items, "a", card("Goblin|MM")).map((item) => item.id), ["b"]);
  assert.deepEqual(monsterModelTokenTargets(items, "a", { armorClass: 12 }), []);
  assert.equal(monsterModelSaveChoice({ source: "5etools", ref: "Goblin|MM" }), true);
  assert.equal(monsterModelSaveChoice({ source: "manual" }), false);
  assert.equal(monsterModelSaveChoice(undefined), false);
});

const source = readFileSync(new URL("../src/initiative-card-modal.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../initiative-card-modal.html", import.meta.url), "utf8");

test("the sheet's Salva: «Solo questo token» first (Enter), «Salva per tutti» the primary; a card without a reference keeps «Salva»", () => {
  assert.match(page, /<button id="cancel" type="button">Annulla<\/button>\s*<button id="saveOnly" type="submit" value="only" hidden>Solo questo token<\/button>\s*<button id="saveAll" class="primary" type="submit">Salva<\/button>/);
  assert.match(source, /const saveChoice = monsterModelSaveChoice\(draftMonsterProfile\) \? \(submit\?\.value === "all" \? "all" : "only"\) : "";/);
  const sync = source.slice(source.indexOf("function syncSaveChoice()"), source.indexOf("async function renderMonsterModelState()"));
  assert.match(sync, /const choice = !modelMode && monsterModelSaveChoice\(draftMonsterProfile\);/);
  assert.match(sync, /all\.textContent = choice \? "Salva per tutti" : "Salva";/);
});

test("«tutti» writes the model, then the tokens of the same monster; «solo» neither; a card without a reference keeps its namesakes", () => {
  const save = source.slice(source.indexOf(`$("form").addEventListener("submit"`));
  assert.match(save, /if \(saveChoice === "all"\) \{\n\s+modelStatus = await writeMonsterModelFromToken\(profile,/);
  assert.match(save, /const shareStatus = saveChoice === "only" \? "" : await shareMonsterStatblock\(item, profile, \{[\s\S]*?\.\.\.\(saveChoice === "all" \? \{ targetsOf: monsterModelTokenTargets \} : \{\}\) \}\);/);
  const share = source.slice(source.indexOf("async function shareMonsterStatblock("), source.indexOf("function setSheetImportStatus("));
  assert.match(share, /targetsOf = monsterStatblockTargets/);
  // The model's write never touches the scene.
  const write = source.slice(source.indexOf("async function writeMonsterModelFromToken("), source.indexOf("function syncSaveChoice()"));
  assert.doesNotMatch(write, /OBR\.scene|saveInitiativeCard\(|updateItems/);
  assert.match(write, /importApplied, changed: changed && differs/);
});

test("«Modificata» and «Rileggi dall'originale»: shown for a model corrected by hand, the original read into the import", () => {
  assert.match(page, /<div id="monsterModelState" class="monster-model-state" hidden><span class="monster-model-badge">Modificata<\/span><button id="statblockReread"/);
  const state = source.slice(source.indexOf("async function renderMonsterModelState()"), source.indexOf("async function rereadMonsterOriginal()"));
  assert.match(state, /box\.hidden = model\?\.edited !== true;/);
  const reread = source.slice(source.indexOf("async function rereadMonsterOriginal()"), source.indexOf(`$("statblockReread")`));
  assert.match(reread, /await readFiveToolsMonster\(original\);/);
  assert.match(reread, /source: "manual"/);
  assert.doesNotMatch(reread, /saveInitiativeCard\(|updateItems/);
});
