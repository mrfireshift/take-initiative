import assert from "node:assert/strict";
import test from "node:test";
import { pcAttackFeatureSpellRequest } from "../src/pcAttackFeatureSpellCore.js";

import { planSpeciesSpellCost } from "../src/speciesInnateSpellCore.js";

const featureId = "specie-tiefling-eredita-infernale-intimorire-infernale";
const card = { species: { id: "tiefling" }, characterBuild: [{ classId: "mago", level: 3 }], abilityModifiers: { cha: 2, int: 5 } };
const ask = (overrides = {}) => pcAttackFeatureSpellRequest({
  sourceId: "pg", featureId, spellId: "hellish-rebuke", card, ...overrides
});

test("A1 · Intimorire infernale usa il tratto e Carisma, anche senza una voce di grimorio", () => {
  const { request, cast } = ask();
  assert.deepEqual(request, { sourceId:"pg", casterId:"pg", origin:"quick-action", intent:"spell-cast",
    spellId:"hellish-rebuke", slotLevel:2, slotSource:"none", quickActionId:"species-spell:"+featureId });
  assert.equal(cast.dc,12);
  assert.equal(planSpeciesSpellCost({cast,sourceId:"pg",card}).operation.requireAvailable,true);
  for (const invalid of [{spellId:"darkness"}, {spellId:""}, {featureId:"barbaro-ira"}, {card:{}}, {sourceId:""}]) {
    assert.ok(ask(invalid).error);
  }
  assert.match(ask({resources:{[cast.uses.pool.id]:{current:0}}}).error,/Nessun uso/);
});
