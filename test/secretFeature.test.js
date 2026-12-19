import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { publicConditionInstance, publicConditions } from "../src/secretFeatureCore.js";
import { classFeatureConditionInstance } from "../src/classFeatureCore.js";
import { CLASS_FEATURE_BY_ID } from "../src/classFeatureCatalog.js";

mock.module("@owlbear-rodeo/sdk", { defaultExport: {}, namedExports: { buildLabel: () => ({}) } });
const { formatConditionInstance, getConditionWidgetLayoutParts } = await import("../src/conditions.js");

const pill = (featureId) => classFeatureConditionInstance(CLASS_FEATURE_BY_ID.get(featureId), { sourceId: "zelda", instanceId: "a", startedRound: 1 }, "marco", "Zelda");
const SECRETS = [
  ["Parole di Terrore", "Spaventato", "😨", pill("bardo-collegio-dei-sussurri-parole-di-terrore")],
  ["Conoscenze dell'Ombra", "Affascinato", "🤫", pill("bardo-collegio-dei-sussurri-conoscenze-dell-ombra")],
];

for (const [name, condition, emoji, instance] of SECRETS) {
  test(`${name}: the players read the condition alone, the GM keeps name, source and text`, () => {
    const full = formatConditionInstance(instance);
    for (const part of [name, "fonte: Zelda", "bardo"]) assert.ok(full.includes(part), part);
    const shown = formatConditionInstance(publicConditionInstance(instance));
    assert.ok(shown.includes(condition));
    for (const part of [name, "Zelda", "fonte", "bardo"]) assert.ok(!shown.includes(part), part);
    // What ends and counts it is untouched.
    const { displayLabel, sourceName, effectDetail, ...rest } = instance;
    assert.deepEqual(publicConditionInstance(instance), rest);
  });

  test(`${name}: the map's label of a player's window says only the condition, the GM's the feature too`, () => {
    const label = (conditions) => getConditionWidgetLayoutParts(conditions)[0];
    assert.ok(label({ instances: [instance] }).label.includes(`${condition} · ${name}`));
    const shown = label(publicConditions({ instances: [instance] }));
    assert.ok(shown.label.includes(condition) && !shown.label.includes(name));
    assert.equal(shown.icon, emoji);
  });
}

test("every other label stays as it was", () => {
  const other = pill("bardo-collegio-dell-eloquenza-parole-inquietanti");
  assert.equal(publicConditionInstance(other), other);
  assert.deepEqual(publicConditions({ flags: {} }), { flags: {} });
  assert.equal(publicConditions(undefined), undefined);
});
