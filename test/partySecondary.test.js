import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { auraVisual, confirmedVisual, manualVisuals, reminderVisual, turnVisuals } from "../src/partySecondary.js";
import { areaVisualFacts, areaVisualTargets } from "../src/partyResults.js";
import { activeMatchedVisualLifecycles, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";

const token = (id, meta = {}) => ({ id, layer: "CHARACTER", type: "IMAGE", metadata: { [ID + "/meta"]: meta } });
const effect = (spellId, phase = "cast") => ({ spellId, casterId: "c", instanceId: "instance", castContext: { phase } });
const subject = (id, phase) => token("t", { [ID + "/spells"]: [effect(id, phase)] });
const start = { phase: "start", turnKey: "1:2:t", actorId: "t" };
test("start of turn deduplicates snares and ignores a prepared or ended strike", () => {
  const spell = "phb2014-colpo-intrappolante";
  const turns = [start, start, { ...start, phase: "end", turnKey: "1:3:t" }];
  assert.deepEqual(turnVisuals(turns, [subject(spell, "prepare")]), []);
  assert.deepEqual(turnVisuals(turns, []), []);
  const events = turnVisuals(turns, [subject(spell, "resolve")]);
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].targetIds, ["t"]);
  assert.equal(events[0].facts.cue, "turn");
  assert.equal(events[0].persistent, false);
});

test("secondary save uses the active parent and the committed outcome", () => {
  const spellId = "phantasmal-killer";
  const notice = { spellId, resolution: { effect: { parentEffectId: "instance" } } };
  const failed = { activationId: "a", targetId: "t", outcome: "failed" };
  const items = [subject(spellId)];
  assert.equal(reminderVisual(notice, failed, items).facts.cue, "turn");
  assert.equal(reminderVisual(notice, { ...failed, outcome: "passed" }, items), undefined);
  assert.equal(reminderVisual(notice, failed, []), undefined);
  notice.resolution.effect.parentEffectId = "expired";
  assert.equal(reminderVisual(notice, failed, items), undefined);
  const crown = "phb2014-corona-di-follia";
  const maintenance = { spellId: crown, timing: "turn-start", resolution: { mode: "choice" } };
  assert.equal(reminderVisual(maintenance, failed, [subject(crown)]), undefined);
  assert.equal(reminderVisual(maintenance, { ...failed, outcome: "passed" }, [subject(crown)]).facts.cue, "turn");
});

test("Holy Aura responds to a qualifying melee hit on a protected target, without inferring blindness", () => {
  const attacker = token("a", { creatureTypeName: "Non morto" });
  const target = subject("holy-aura");
  const hit = { range: "melee", outcome: "critical" };
  const event = auraVisual(attacker, target, hit, "atk");
  assert.deepEqual(event.targetIds, ["a"]);
  assert.deepEqual(event.facts, { cue: "hit" });
  assert.equal(auraVisual(attacker, target, { ...hit, range: "ranged" }, "atk"), undefined);
  assert.equal(auraVisual(attacker, target, { ...hit, outcome: "miss" }, "atk"), undefined);
  assert.equal(auraVisual(token("a"), target, hit, "atk"), undefined);
  assert.equal(auraVisual(attacker, token("t"), hit, "atk"), undefined);
});

test("GM cue verifies a current instance and a real character before rendering", () => {
  const caster = spellId => token("c", { [ID + "/concentration"]: { a: { ...effect(spellId), targets: ["t"] } } });
  const spell = "phb2014-allucinazione-di-forza";
  assert.equal(manualVisuals(token("c")).length, 0);
  assert.equal(confirmedVisual(caster(spell), "gone", subject(spell), "a"), undefined);
  assert.equal(confirmedVisual(caster(spell), "instance", token("t"), "a"), undefined);
  assert.deepEqual(confirmedVisual(caster(spell), "instance", subject(spell), "a").targetIds, ["t"]);
  const release = caster("dispel-evil-and-good");
  assert.equal(confirmedVisual(release, "instance", token("other"), "a").facts.cue, "release");
  assert.equal(confirmedVisual(release, "instance", { ...token("other"), layer: "MAP" }, "a"), undefined);
});

const visual = (spellId, facts, preview = null) => buildMatchedVisualEvent({
  spellId, casterId: "c", caster: { id: "c", center: { x: 10, y: 30 }, diameter: 150 },
  targets: [{ id: "t", center: { x: 90, y: 90 }, diameter: 150 }], targetIds: ["t"],
  sceneDpi: 150, lifecycleId: "life", eventId: "event", facts, preview,
});
test("illusion origins and local strangers survive reconnection without replaying impacts", () => {
  const origin = { x: 15, y: 55 };
  const image = visual("mislead", { doubleOrigin: origin });
  const [loop] = rehydrationLayers(image.layers);
  assert.deepEqual(loop.center, origin);
  assert.equal(loop.privateCaster, true);
  assert.equal(loop.attachedTo, "");
  const enemies = visual("xanathar-nemici-in-abbondanza", { outcomes: { t: "failed" } });
  assert.equal(rehydrationLayers(enemies.layers)[0].localOthers, true);
  assert.equal(visual("xanathar-nemici-in-abbondanza", { outcomes: { t: "passed" } }), null);
});
test("occupied destination plays rejection at the origin and never an arrival", () => {
  const origin = { x: 10, y: 30 };
  const { layers } = visual("dimension-door", { blocked: true }, { origin, destination: { x: 90, y: 90 } });
  assert.deepEqual(layers.map(l => l.effect.asset), ["/vfx/p-cleft-A.webm", "/vfx/p-reject-A.webm"]);
  assert.ok(layers.every(l => l.center.x === 10 && l.center.y === 30));
});
test("only instant effects can address a recipient without a spell entry", () => {
  const resolved = { spellTargetIds: [], immuneIds: ["b"] };
  assert.deepEqual(areaVisualTargets("hold-person", resolved, ["a", "b"]), []);
  assert.deepEqual(areaVisualTargets("harm", resolved, ["a", "b"]), ["a"]);
  assert.deepEqual(areaVisualTargets("dispel-magic", resolved, ["a"]), []);
  assert.deepEqual(areaVisualTargets("dispel-magic", resolved, ["a"], { subjectIds: ["a", "caster"] }), ["a"]);
  assert.deepEqual(areaVisualTargets("mass-cure-wounds", { spellTargetIds: ["b"] }, ["a", "b"]), ["b"]);
});
test("committed recipients include healing with no spell pill, and a reduction lasts only with Harm", () => {
  const facts = areaVisualFacts({ visualOutcomes: { t: "failed" }, entries: [
    { item: token("t"), change: { hp: 1, afterHP: 3, changed: true } },
    { item: token("u"), change: { hp: 4, afterHP: 4 } },
  ] });
  assert.deepEqual(facts.healed, ["t"]);
  assert.equal(facts.outcomes.t, "failed");
  const condition = active => token("t", { conditions: { instances: [
    { id: "scar", spellId: "harm", effectId: "harm-reduction", active, sourceId: "c" },
  ] } });
  const lifecycles = active => activeMatchedVisualLifecycles([condition(active)], { isSpellVisual: id => id === "harm" });
  assert.equal(lifecycles(false).length, 0);
  assert.deepEqual(lifecycles(true)[0].facts.reduced, ["t"]);
});
