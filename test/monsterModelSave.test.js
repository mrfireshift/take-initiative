// DG-4c of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG4-D1/D2 (a)): a token's Salva asks «Solo questo token» or «Salva
// per tutti»; «tutti» writes the monster's model and the scene's tokens of the same monster; «Modificata» with
// «Rileggi dall'originale».
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { monsterModelSaveChoice, monsterModelTokenHasCard, monsterModelTokenTargets } from "../src/monsterModelCore.js";

const META = "com.thebigpicture.initiative/meta";
const card = (ref) => ({ armorClass: 15, quickActions: [], monster: { source: "5etools", ref } });
const token = (id, name, ref, attitude = "enemy") => ({ id, name, metadata: { [META]: { attitude, ...(ref ? { initiativeCard: card(ref) } : {}) } } });

test("«Salva per tutti» reaches the scene's tokens of the same monster, by reference, never a character or itself", () => {
  const items = [token("a", "Goblin", "Goblin|MM"), token("b", "Goblin capo", "goblin|mm"), token("c", "Goblin", "Goblin Boss|MM"),
    token("e", "Goblin", "Goblin|MM", "pc")];
  assert.deepEqual(monsterModelTokenTargets(items, "a", card("Goblin|MM")).map((item) => item.id), ["b"]);
  assert.deepEqual(monsterModelTokenTargets(items, "a", { armorClass: 12 }), []);
  assert.equal(monsterModelSaveChoice({ source: "5etools", ref: "Goblin|MM" }), true);
  assert.equal(monsterModelSaveChoice({ source: "manual" }), false);
  assert.equal(monsterModelSaveChoice(undefined), false);
});

// 19/12, Lost Mine of Phandelver: six «(n) Goblin» without a card, the stat block saved on one reached none of the others.
test("«Salva per tutti» fills the namesakes without a card, whatever the number before their name", () => {
  const onMap = (id, name, ref, extra = {}) => ({ ...token(id, name, ref, extra.attitude), layer: "CHARACTER", ...extra });
  const items = [onMap("a", "(1) Goblin", "Goblin|MM"), onMap("b", "(2) Goblin", null), onMap("c", "Goblin", null), onMap("d", "(12) goblin", null),
    onMap("other", "(3) Goblin", "Goblin Boss|MM"), onMap("wolf", "(1) Wolf", null), onMap("pc", "(4) Goblin", null, { attitude: "pc" }),
    onMap("prop", "(5) Goblin", null, { layer: "PROP" }), onMap("attached", "(6) Goblin", null, { attachedTo: "a" })];
  assert.deepEqual(monsterModelTokenTargets(items, "a", card("Goblin|MM")).map((item) => item.id), ["b", "c", "d"]);
  // An explicit library monster never shares by its name.
  items[0].metadata[META].assetMonster = true;
  assert.deepEqual(monsterModelTokenTargets(items, "a", card("Goblin|MM")), []);
  assert.equal(monsterModelTokenHasCard(items[1]), false);
  assert.equal(monsterModelTokenHasCard(items[0]), true);
});

// 19/12: «Modifica» pressed while the card was still loading opened an empty editor, whose save emptied the card.
test("«Modifica» waits for the card", () => {
  const page = readFileSync(new URL("../initiative-card-modal.html", import.meta.url), "utf8");
  assert.match(page, /<button id="edit"[^>]*style="display:none"/);
  assert.match(source, /\$\("edit"\)\.addEventListener\("click", \(\) => \{ if \(profile\) setEditing\(true\); \}\)/);
});

const source = readFileSync(new URL("../src/initiative-card-modal.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../initiative-card-modal.html", import.meta.url), "utf8");

test("the sheet's Salva: «Solo questo token» first (Enter), «Salva per tutti» the primary; a card without a reference keeps «Salva»", () => {
  assert.match(page, /<button id="cancel" type="button">Annulla<\/button>\s*<button id="saveOnly" type="submit" value="only" hidden>Solo questo token<\/button>\s*<button id="saveAll" class="primary" type="submit">Salva<\/button>/);
  assert.match(source, /const saveChoice = monsterModelSaveChoice\(draftMonsterProfile\) \? \(submit\?\.value === "all" \? "all" : "only"\) : "";/);
  const sync = source.slice(source.indexOf("function syncSaveChoice()"), source.indexOf("async function renderMonsterModelState()"));
  assert.match(sync, /const choice = !linked && !modelMode && monsterModelSaveChoice\(draftMonsterProfile\);/);
  assert.match(sync, /all\.textContent = linked \? "Salva modello" : choice \? "Salva per tutti" : "Salva";/);
});

test("«tutti» writes the model, then the tokens of the same monster; «solo» neither; a card without a reference keeps its namesakes", () => {
  const save = source.slice(source.indexOf(`$("form").addEventListener("submit"`));
  assert.match(save, /if \(saveChoice === "all"\) \{\n\s+modelStatus = await writeMonsterModelFromToken\(profile,/);
  assert.match(save, /const shareStatus = saveChoice === "only" \|\| \(modelStatus && sheetLinks\(\)\) \? "" : await shareMonsterStatblock\(item, profile, \{[\s\S]*?\.\.\.\(saveChoice === "all" \? \{ targetsOf: monsterModelTokenTargets \} : \{\}\) \}\);/);
  const share = source.slice(source.indexOf("async function shareMonsterStatblock("), source.indexOf("function setSheetImportStatus("));
  assert.match(share, /targetsOf = monsterStatblockTargets/);
  // A token that had no card gets its hit points and size too.
  assert.match(share, /applyHydratedMonsterExtras\(\{ hydratedIds: filled, isCurrent \}\)/);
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
