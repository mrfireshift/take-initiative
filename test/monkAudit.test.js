import test from "node:test";
import assert from "node:assert/strict";
import { auditMonk, disciplines } from "../scripts/audit-monk2014.mjs";
import { getClassFeatureDefinition, getAvailableClassFeatures, CLASS_FEATURE_RESOURCE_POOL_BY_ID } from "../src/classFeatureCatalog.js";
import { classFeatureResourceRefreshEvents, resolveClassFeatureResourceMaximum } from "../src/classFeatureCore.js";
import { classChoiceStatus } from "../src/classChoiceCore.js";
import { getPcAttackActivation, pcAttackActivationDice } from "../src/pcAttackActivationCatalog.js";
import { getSpellDefinition } from "../src/spells-srd.js";

const group = "monaco-via-dei-quattro-elementi-discipline-elementali";
const ki = CLASS_FEATURE_RESOURCE_POOL_BY_ID.get("monaco-punti-ki");
const build = (level, extra = 0) => [
  {classId:"monaco", level, subclassId:"monaco-via-dei-quattro-elementi"},
  ...(extra ? [{classId:"mago",level:extra}] : []),
];

test("M0 · tre fonti, otto tradizioni, identità e soglie dei dati importati", async () => {
  const report = await auditMonk();
  assert.deepEqual(report.problems, []);
  assert.deepEqual(report.sources.map(s=>[s.source,s.imported,s.traditions]), [
    ["phb2014",49,3], ["xanathar",17,3], ["tasha",13,2],
  ]);
});

test("M0 · ki, dado dei colpi e limiti delle discipline seguono il livello da monaco", () => {
  const strike = getPcAttackActivation("monaco-via-del-kensei-tutt-uno-con-la-lama");
  for (let level=1;level<=20;level++) {
    for (const extra of new Set([0,20-level])) {
      const characterBuild = build(level,extra);
      const maximum = resolveClassFeatureResourceMaximum(ki,characterBuild).maximum;
      assert.equal(maximum,level===1 ? 0 : level);
      assert.equal(pcAttackActivationDice(strike,{characterBuild}),level<5?"1d4":level<11?"1d6":level<17?"1d8":"1d10");
      const status = classChoiceStatus({characterBuild,enabledClassFeatureIds:[]}).get(group);
      assert.equal(status?.limit ?? 0,level<3?0:level<6?2:level<11?3:level<17?4:5);
      assert.equal(!!status?.warnings.some(w=>w.includes("Sintonia")),level>=3 && level<6);
    }
  }
  assert.deepEqual(classFeatureResourceRefreshEvents(ki,build(5)).sort(),["riposo_breve","riposo_lungo"]);
});

test("M0 · 17 discipline, 12 magie di destinazione e costi base espliciti", () => {
  const all = getAvailableClassFeatures(build(20)).filter(f=>f.parentFeatureId===group);
  assert.equal(all.length,17);
  assert.deepEqual(Object.keys(disciplines).sort(),all.map(f=>f.id.slice(group.length+1)).sort());
  const ids = new Set();
  for (const [slug,[level,cost,spellId,spellLevel]] of Object.entries(disciplines)) {
    const feature = getClassFeatureDefinition(group+"-"+slug);
    assert.equal(feature.minimumLevel,level,slug);
    assert.equal(feature.resourceCosts.find(c=>c.poolId===ki.id)?.amount ?? 0,cost,slug);
    if (!spellId) continue;
    assert.equal(getSpellDefinition(spellId)?.level,spellLevel,slug);
    ids.add(spellId);
  }
  assert.equal(ids.size,12);
});
