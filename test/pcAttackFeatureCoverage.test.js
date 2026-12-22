import test from "node:test";
import assert from "node:assert/strict";
import { getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
import { pcAttackFeatureEntries } from "../src/pcAttackPickerCore.js";
import { pcAttackFeatureForm, pcAttackFeatureRequest } from "../src/pcAttackFeatureFormCore.js";

const tiefling = level => ({ species:{id:"tiefling"}, characterBuild:[{classId:"mago",level}], abilityModifiers:{cha:3} });
test("A1 · in Capacità il Tiefling guadagna due lanci separati, ai livelli 3 e 5", () => {
  for (const [level, count] of [[1,0],[3,1],[5,2]]) {
    const card = tiefling(level);
    const entries = pcAttackFeatureEntries(card).filter(e=>e.species && e.mode==="activate");
    assert.equal(entries.length,count);
    for (const entry of entries) {
      const feature = getClassFeatureDefinition(entry.featureId);
      const form = pcAttackFeatureForm(feature, {}, {card,sourceId:"pg"});
      assert.equal(form.kind,"feature-spell");
      assert.equal(form.label,"Lancia");
      assert.match(form.note,/Carisma/);
      assert.deepEqual(pcAttackFeatureRequest(feature,form),{
        featureSpell:{featureId:entry.featureId,spellId:feature.innateSpell.spellId}
      });
    }
  }
});
