import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { publicConditionInstance, publicConditions } from "../src/secretFeatureCore.js";
import { classFeatureConditionInstance } from "../src/classFeatureCore.js";
import { CLASS_FEATURE_BY_ID } from "../src/classFeatureCatalog.js";

mock.module("@owlbear-rodeo/sdk", { defaultExport: {}, namedExports: { buildLabel: () => ({}) } });
const { formatConditionInstance, getConditionWidgetLayoutParts } = await import("../src/conditions.js");

const pill = (featureId) => classFeatureConditionInstance(CLASS_FEATURE_BY_ID.get(featureId), { sourceId: "zelda", instanceId: "a", startedRound: 1 }, "marco", "Zelda");
const DREAD = pill("bardo-collegio-dei-sussurri-parole-di-terrore");

test("Parole di Terrore: the players read the condition alone, the GM keeps name, source and text", () => {
  assert.match(formatConditionInstance(DREAD), /Parole di Terrore.*fonte: Zelda.*bardo/);
  const shown = formatConditionInstance(publicConditionInstance(DREAD));
  assert.match(shown, /Spaventato/);
  assert.doesNotMatch(shown, /Terrore|Zelda|fonte|bardo/i);
  // What ends and counts it is untouched.
  const { displayLabel, sourceName, effectDetail, ...rest } = DREAD;
  assert.deepEqual(publicConditionInstance(DREAD), rest);
});

test("the map's label of a player's window says only the condition, the GM's the feature too", () => {
  const label = (conditions) => getConditionWidgetLayoutParts(conditions)[0];
  assert.match(label({ instances: [DREAD] }).label, /Spaventato · Parole di Terrore/);
  const shown = label(publicConditions({ instances: [DREAD] }));
  assert.match(shown.label, /Spaventato/);
  assert.doesNotMatch(shown.label, /Terrore/);
  assert.equal(shown.icon, "😨");
});

test("every other label stays as it was", () => {
  const other = pill("bardo-collegio-dell-eloquenza-parole-inquietanti");
  assert.equal(publicConditionInstance(other), other);
  assert.deepEqual(publicConditions({ flags: {} }), { flags: {} });
  assert.equal(publicConditions(undefined), undefined);
});
