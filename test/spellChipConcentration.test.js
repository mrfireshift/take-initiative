import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FakeNode } from "../test-support/fakeBossActionsDom.js";

// Chip rendering has no SDK or mutation side effects; fail if it crosses that boundary.
const unexpectedMutation = () => { throw new Error("rendering a spell chip must not mutate the scene"); };
mock.module("@owlbear-rodeo/sdk", { exports: { default: {} } });
mock.module("../src/effectsMutations.js", { exports: { requireAppliedEffectsMutation: unexpectedMutation, runEffectsMutation: unexpectedMutation, tickRoundEffects: unexpectedMutation } });
const { buildSpellChips } = await import("../src/spells.js");
const doc = { createElement: tag => { const node = new FakeNode(doc, tag); node.style = {}; return node; },
  createDocumentFragment: () => doc.createElement("fragment") };
globalThis.document = doc;

test("the concentration marker is nested in the spell pill and termination keeps the actual spell", async () => {
  const spell = { name: "Animare oggetti", instanceId: "cast-1", turns: 5 };
  const terminated = [];
  const fragment = buildSpellChips([spell], { concentrating: true, onTerminate: value => terminated.push(value) });
  assert.equal(fragment.children.length, 1);
  const chip = fragment.children[0];
  assert.equal(chip.dataset.referenceEntry, "Animare oggetti");
  const marker = chip.querySelector('[data-concentration-marker="1"]');
  assert.ok(marker, "C is inside the associated spell pill");
  assert.equal(marker.textContent, "C");
  assert.equal(marker.querySelector("button"), null);
  await chip.querySelector("button").click();
  assert.deepEqual(terminated, [spell]);
  assert.equal(buildSpellChips([spell]).querySelector('[data-concentration-marker="1"]'), null);
});

// 19/12, Luminescenza: no × on its caster's card when the caster is not a target, and one that freed only the caster when it is.
test("the × of the pill with the C ends the spell, on a target's pill it frees that target", () => {
  const spell = { name: "Luminescenza", instanceId: "ff", casterId: "mago", conc: true };
  const own = buildSpellChips([spell], { concentrating: true, concentrationOnly: true, onTerminate: () => {} }).children[0];
  assert.equal(own.querySelector("button").title, "Termina Luminescenza");
  const target = buildSpellChips([spell], { onTerminate: () => {} }).children[0];
  assert.equal(target.querySelector("button").title, "Termina Luminescenza su questo bersaglio");
  const builder = readFileSync(new URL("../src/initiativeCardClassicBuilder.js", import.meta.url), "utf8");
  assert.match(builder, /const spellChipOptions = canTerminate\s+\? \{ onTerminate:/);
  const list = readFileSync(new URL("../src/initiativeList.js", import.meta.url), "utf8");
  const end = list.slice(list.indexOf("async function __terminateSpellOnTrackerCard("), list.indexOf("async function __terminateClassFeatureOnTrackerCard("));
  assert.match(end, /if \(endsConcentration\) \{\s+operations\.push\(\{ type: "concentration:break", casterIds: \[itemId\], reference: instanceId \|\| spellName \}\);/);
  assert.match(end, /mutation\.changedIds/);
});

test("a concentration-only reference does not invent an expired round counter", () => {
  const chip = buildSpellChips([{ name: "Turbine" }], { concentrating: true, concentrationOnly: true }).children[0];
  assert.equal(chip.children[1].textContent, "Turbine");
  assert.match(chip.title, /Concentrazione attiva/);
});
