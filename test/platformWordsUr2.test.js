// UR-2 of the VTT (UR-D7 (a), UR-D8 (a) of take-initiative-vtt's docs/STUDIO_REVISIONE_UI.md): the words that name the
// platform's own things. Owlbear keeps its own; the VTT's version has no word of Owlbear and no «browser».
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { words as obrWords } from "../src/platform/obr/index.js";
import { words as vttWords } from "../src/platform/vtt/index.js";

const said = (words) => Object.values(words).map((value) => (typeof value === "function" ? value("Cora") : value));

test("UR-2: the same words in the two versions; Owlbear's as they were, the VTT's without Owlbear nor «browser»", () => {
  assert.deepEqual(Object.keys(vttWords).sort(), Object.keys(obrWords).sort());
  assert.equal(obrWords.localScope, "Questo browser");
  assert.match(obrWords.ownerNotChanged("Cora"), /menu Owner di Owlbear/);
  assert.match(obrWords.ownOnlyHint, /«Update» e «Owner Only»/);
  for (const text of said(vttWords)) assert.doesNotMatch(text, /Owlbear|Owner|Update|browser/i, text);
  assert.equal(vttWords.localScope, "Questo computer");
});

test("UR-2: the pages say the words through the platform, not on their own", () => {
  const read = (name) => readFileSync(new URL(`../src/${name}`, import.meta.url), "utf8");
  for (const name of ["initiativeList.js", "playerAssignmentPanel.js", "statblock-popout.js", "pc-attack.js", "monsterModelPanel.js", "initiative-card-modal.js"]) {
    assert.doesNotMatch(read(name), /menu Owner di Owlbear|«Owner Only»|Il testo non è in questo browser/, name);
  }
  const options = read("options-modal.js");
  assert.match(options, /export function quietOptionTexts/);
  assert.match(options, /badge\.textContent = platformWords\.localScope/);
});

test("UR-2: the glossary's names in the tools and the pages", () => {
  const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
  assert.match(read("src/contextMenu.js"), /label: "Fazione ›"/);
  assert.match(read("src/contextMenu.js"), /label: "Condizioni ›"/);
  assert.match(read("src/referenceTool.js"), /label: "Enciclopedia" \}/);
  assert.match(read("src/aoeTargetTool.js"), /label: "Bersagli ad area"/);
  // «Clock» is a term of the game: it stays (the user, 13/12).
  assert.match(read("src/clocksTool.js"), /label: "Clock"/);
  assert.match(read("src/compactAdminMenu.js"), /label: "Azzera round"/);
  assert.match(read("index.html"), /<title>Take Initiative<\/title>/);
  assert.doesNotMatch(read("src/initiativeList.js"), /\(solo GM\)"|"Focus token"|"Movimento tracciato"/);
});
