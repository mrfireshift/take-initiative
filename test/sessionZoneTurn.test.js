import test from "node:test";
import assert from "node:assert/strict";
import { getSpellAreaRuleById } from "../src/spellAreaRules.js";
import { planSpellZoneTriggers } from "../src/spellZoneTriggerCore.js";

const rule = getSpellAreaRuleById("spirit-guardians:aura");
function evaluate(order, current, runtime, round = 1) {
  return planSpellZoneTriggers({ rule, runtime, initiativeState: { order, current, round },
    zoneMetadata: { instanceId: "aura", ruleId: rule.id, spellId: rule.spellId, casterId: "caster", role: "root" },
    currentTargetIds: ["next", "last"], now: 100 });
}

test("plugin: Guardiani Spirituali chiede il TS una volta se sparisce il turno attivo", () => {
  for (const prefix of [[], ["caster"]]) {
    const order = [...prefix, "dead", "next", "last"];
    const first = evaluate(order, prefix.length);
    const after = [...prefix, "next", "last"];
    const step = evaluate(after, prefix.length, first.runtime);
    assert.deepEqual(step.newActivations.map(a => a.targetIds), [["next"]]);
    assert.deepEqual(evaluate(after, prefix.length, step.runtime).newActivations, []);
    assert.deepEqual(evaluate(after, prefix.length + 1, step.runtime).newActivations.map(a => a.targetIds), [["last"]]);
  }
});

test("plugin: cancellazione prima del turno e ritorno indietro non ripetono il TS", () => {
  const order = ["caster", "dead", "next", "last"];
  const first = evaluate(order, 2);
  assert.deepEqual(evaluate(["caster", "next", "last"], 1, first.runtime).newActivations, []);
  const back = evaluate(order, 1, first.runtime);
  assert.deepEqual(evaluate(["caster", "next", "last"], 1, back.runtime).newActivations, []);
});
