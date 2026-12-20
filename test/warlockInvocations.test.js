import test from "node:test";
import assert from "node:assert/strict";
import { getClassFeatureDefinition, getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { classFeatureConditionInstance, planClassFeatureActivation } from "../src/classFeatureCore.js";
import { invocationChecks, witchSightResult } from "../src/warlockChecks.js";

const inv = "warlock-suppliche-occulte-";
const profile = {
  classFeaturesConfigured: true, abilityModifiers: { cha: 3 },
  characterBuild: [{classId:"warlock",level:15},{classId:"mago",level:2}],
  enabledClassFeatureIds: ["influenza-seducente","occhi-del-custode-delle-rune","vista-stregata"].map(s => inv + s),
};

test("W5: Inganno e Persuasione usano la competenza totale una sola volta, lettura senza parlato", () => {
  const checks = invocationChecks(getEnabledClassFeatures(profile), profile);
  assert.equal(checks.socialBonus, 9);
  assert.equal(checks.readWriting, true);
  assert.equal(checks.witchSight, true);
  assert.equal(invocationChecks([], profile).readWriting, false);
  assert.equal(invocationChecks(getEnabledClassFeatures(profile), {}).socialBonus, null);
  const adept = [{sourceFeatureId:inv+"occhi-del-custode-delle-rune"}];
  assert.ok(invocationChecks(adept, {}).readWriting);
});

test("W5: tutte le suppliche PHB distinguono meccaniche e ausili", async () => {
  const { CLASS_FEATURES } = await import("../src/classFeatureCatalog.js");
  const { phbCoverage } = await import("../src/phbCoverage.js");
  const options = CLASS_FEATURES.filter(f => f.source === "phb2014" && f.id.startsWith(inv));
  assert.equal(options.length, 32);
  for (const feature of options) {
    const coverage = phbCoverage(feature);
    assert.ok(["Meccanica", "Ausilio"].includes(coverage.kind), feature.id);
    assert.ok(coverage.files.length, feature.id);
  }
});

test("W5: Vista Stregata richiede linea di vista, limite incluso e niente vista pura", () => {
  assert.match(witchSightResult(9), /linea di vista/i);
  assert.match(witchSightResult(9.1), /fuori/i);
  assert.match(witchSightResult(null), /misurabile/i);
  assert.equal(getClassFeatureDefinition(inv+"vista-stregata").passiveMechanics?.truesight, undefined);
});

function use(slug) {
  const feature = getClassFeatureDefinition(inv+slug);
  assert.equal(feature.activation.primary, "azione");
  const plan = planClassFeatureActivation({ feature, sourceId:"w", targetIds:["w"], currentTurnKey:"t1", instanceId:"test" });
  assert.equal(plan.ok,true);
  return classFeatureConditionInstance(feature,plan.instance,"w");
}
test("W5: Sguardo scade alla fine del prossimo turno del warlock e non acceca il bersaglio", () => {
  const state = use("sguardo-delle-due-menti");
  assert.equal(state.targetId, "w");
  assert.equal(state.expiry.actorId, "w");
  assert.equal(state.expiry.mode, "turn-end");
  assert.equal(state.expiry.anchor, "next-turn");
  assert.match(state.effectDetail,/consenziente/);
});

test("W5: le Ombre rendono invisibili finché non si agisce o ci si muove", () => {
  const state = use("tutt-uno-con-le-ombre");
  assert.equal(state.condition,"Invisibile");
  assert.match(state.effectDetail,/reazione/);
  assert.equal(getClassFeatureDefinition(state.effectId).endsOnAttack,true);
});
