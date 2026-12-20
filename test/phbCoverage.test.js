import test from "node:test";
import assert from "node:assert/strict";
import { getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
import { phbCoverage } from "../src/phbCoverage.js";

test("C0: l'attacco e la visione vengono indicati anche quando la card è descrittiva", () => {
  const hint = id => phbCoverage(getClassFeatureDefinition(id)).notes;
  assert.match(hint("ladro-attacco-furtivo"), /attacchi/i);
  assert.match(hint("warlock-suppliche-occulte-vista-del-diavolo"), /visione/i);
  assert.match(hint("stregone-metamagia-incantesimo-esteso"), /spesa/i);
  assert.equal(phbCoverage(getClassFeatureDefinition("stregone-metamagia-incantesimo-esteso")).kind, "Ausilio");
  assert.equal(phbCoverage(getClassFeatureDefinition("warlock-suppliche-occulte-tomba-di-levistus")), null);
});
