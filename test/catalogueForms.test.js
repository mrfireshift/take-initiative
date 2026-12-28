import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { formLayers, formScores } from "../src/catalogueForms.js";
import { formChoice, formEvents, tenserStrike } from "../src/catalogueFormsFacts.js";
import { formExample, formOptions } from "../src/catalogueFormsStudio.js";
import { confirmedForms, manualFormChoices } from "../src/catalogueFormsManual.js";
import { compileDirections } from "../src/spellDirection.js";
import { buildEffectsMutationPlan } from "../src/effectsMutationCore.js";
import { buildSpellApplicationIntent, buildSpellApplicationPlan } from "../src/spellApplicationPlanCore.js";
import { getSpellDefinition } from "../src/spells-srd.js";
import { planTransformationFormChange, transformationSpellApplications } from "../src/transformationSpellsCore.js";
import { saveSpellResolutionOperations } from "../src/saveSpellOperationsCore.js";

const caster = "mage", target = "fighter", cast = "cast-1";
const guise = "tasha-abito-ultraterreno-di-tasha", tenser = "xanathar-trasformazione-di-tenser";
const mass = "xanathar-metamorfosi-di-massa";
const metaKey = ID + "/meta", spellsKey = ID + "/spells";
const wolf = { name: "Wolf", type: "beast", cr: "1/4", size: "medium", hitPoints: { average: 11 } };
const bear = { name: "Bear", type: "beast", cr: "1", size: "large", hitPoints: { average: 34 } };
const score = id => formScores.find(s => s.id === id);
const { effects } = compileDirections(formScores);
const body = (id, meta = {}) => ({ id, name: id, metadata: { [metaKey]: {
  hp: 29, hpMax: 39, initiativeCard: { characterBuild: [{ classId: "mago", level: 18 }] }, ...meta,
} } });

function apply(operations, items) {
  const withIds = operations.map((op, i) => ({
    ...op, instanceIds: Object.fromEntries((op.targetIds || []).map(id => [id, id + "-" + i])),
  }));
  const plan = buildEffectsMutationPlan(items, withIds);
  assert.notEqual(plan.status, "conflict");
  return { ...plan, status: "applied", commandId: "command" };
}

function panel(spellId, selectedChoice = "", id = caster) {
  const spell = getSpellDefinition(spellId);
  const intent = buildSpellApplicationIntent({
    spell, selectedChoice, casterId: caster, targetIds: [id], enteredName: spell.name, turns: 10,
  });
  const plan = buildSpellApplicationPlan({ intent, instanceId: cast, casterName: caster });
  return apply(plan.operations, [{ id: caster }, { id: target }]);
}

function transform(spellId, ids, form = bear) {
  const shaped = transformationSpellApplications({
    spellId, caster: body(caster), items: ids.map(id => body(id)), takenIds: ids,
    targetContexts: Object.fromEntries(ids.map(id => [id, { form }])),
  });
  assert.deepEqual(shaped.errors, []);
  const operations = saveSpellResolutionOperations({
    instanceId: cast, turns: 10, resolution: {
      spellId, spellName: score(spellId).name, valid: true, casterId: caster, concentration: true,
      spellTargetIds: ids, conditionApplications: shaped.applications,
    },
  });
  return apply(operations, [...new Set([caster, target, ...ids])].map(id => ({ id })));
}

function layers({ spellId, mode = "start", targetIds = [target], facts, placementChoice } = {}, x = 700) {
  return formLayers({
    score: score(spellId), effects, mode, choice: placementChoice, facts, casterId: caster, dpi: 150,
    source: { x: 100, y: 80 }, diameter: 150,
    targets: targetIds.map(id => ({ id, center: { x, y: 200 }, diameter: 150 })),
  });
}
const clips = event => layers(event).map(l => l.effect.asset.slice(7, -5));
const finish = plan => apply([{ type: "concentration:break", casterIds: [caster] }], plan.states);

test("020/021 · nove regie, ventuno master, esempi separati dalla conferma in partita", () => {
  assert.equal(formScores.length, 9);
  assert.equal(new Set(Object.values(effects).map(e => e.asset)).size, 21);
  for (const s of formScores) {
    assert.deepEqual(layers({ spellId: s.id, facts: { active: true, applied: [target] } }), []);
    for (const { value } of formOptions(s)) {
      const mode = value.endsWith("end") ? "end" : "start";
      const result = layers({ spellId: s.id, mode, facts: formExample(s.id, caster, [target], value) });
      assert.ok(result.length, s.id + "/" + value);
      assert.ok(result.every(l => l.effect.asset.startsWith("/vfx/s-") && !l.gmOnly && !l.privateTarget));
    }
  }
});

test("Abito di Tasha · il piano del lancio, ali dietro e al seguito, solo il ciclo alla ripresa", () => {
  for (const [plane, entry] of [["lower", "ash"], ["upper", "vest"]]) {
    const choice = plane + "-planes";
    const plan = panel(guise, choice);
    const [opening] = formEvents(plan);
    assert.deepEqual(clips(opening), ["metamorphosis-" + entry + "-B", "metamorphosis-" + plane + "-B"]);
    const [head, wings] = layers(opening);
    assert.equal(head.delay, 1000 / 30);
    assert.deepEqual([wings.attachedTo, wings.layer, wings.persistent], ["caster", "DRAWING", true]);
    assert.deepEqual([wings.delay, wings.effect.fadeInMs, wings.fadeOutMs], [10000 / 30, 14000 / 30, 14000 / 30]);
    const state = plan.states.find(s => s.id === caster);
    const recovered = formChoice(state.spells[0], state.conditions);
    assert.equal(recovered, choice);
    const facts = { active: true, restoring: true, applied: [caster] };
    const [restored] = layers({ spellId: guise, placementChoice: recovered, facts });
    assert.equal(restored.effectId, wings.effectId);
    assert.equal(restored.delay, 0);
    assert.deepEqual(layers({ spellId: guise, facts }), []);
    assert.deepEqual(layers({ spellId: guise, placementChoice: recovered, facts: { ...facts, applied: [] } }), []);
    const [end] = formEvents(finish(plan));
    assert.deepEqual(clips(end), ["illusion-silver-B"]);
    assert.equal(layers(end)[0].radius, 78);
  }
});

test("Ingrandire/ridurre · solo il verso scelto, inverso al ritorno nella posizione attuale", () => {
  for (const [choice, first, last] of [["reduce", "fall", "rise"], ["enlarge", "rise", "fall"]]) {
    const plan = panel("enlarge-reduce", choice, target);
    const [start] = formEvents(plan);
    assert.deepEqual(clips(start), ["illusion-" + first + "-A"]);
    const [end] = formEvents(finish(plan));
    assert.deepEqual(clips(end), ["illusion-" + last + "-A"]);
    assert.deepEqual(layers(end, 1900)[0].center, { x: 1900, y: 200 });
  }
});

test("Cambi successivi · stesso incantesimo, altra condizione, nessuna uscita intermedia", () => {
  for (const spellId of ["animal-shapes", "shapechange"]) {
    const id = spellId === "shapechange" ? caster : target;
    const plan = transform(spellId, [id]);
    const [start] = formEvents(plan);
    assert.deepEqual(clips(start), [id === caster ? "metamorphosis-jade-A" : "metamorphosis-pack-B"]);
    const saved = plan.states.find(s => s.id === id);
    const item = body(id, { conditions: { instances: saved.conditions } });
    const changed = planTransformationFormChange({ item, form: wolf, newInstanceId: "next" });
    assert.equal(changed.error, "");
    const second = apply([{ type: "condition:set-instances", instancesByTarget: { [id]: [changed.instance] } }], plan.states);
    const events = formEvents(second);
    assert.equal(events.length, 1);
    assert.deepEqual(clips(events[0]), [id === caster ? "metamorphosis-turn-A" : "metamorphosis-pack-B"]);
    const layer = layers(events[0])[0];
    assert.deepEqual([layer.delay, layer.radius], [0, 150]);
    const [end] = formEvents(finish(second));
    assert.deepEqual(clips(end), [id === caster ? "metamorphosis-release-A" : "metamorphosis-release-B"]);
    assert.equal(layers(end)[0].radius, 75);
  }
});

test("Metamorfosi e Metamorfosi pura · contano assegnazione e rimozione della forma", () => {
  for (const spellId of ["polymorph", "true-polymorph"]) {
    const plan = transform(spellId, [target]);
    const [opening] = formEvents(plan);
    assert.deepEqual(clips(opening), [spellId === "polymorph" ? "illusion-silk-A" : "metamorphosis-essence-B"]);
    assert.equal(layers(opening)[0].radius, 150);
    const subject = plan.states.find(s => s.id === target);
    const unchangedBody = { ...subject, spells: [] };
    const changes = [{ id: target, before: subject, after: unchangedBody }];
    assert.deepEqual(formEvents({ ...plan, changes }), []);
    const [removed] = formEvents(plan, [{ id: target, before: unchangedBody, after: { conditions: [] } }]);
    assert.deepEqual(clips(removed), ["metamorphosis-release-B"]);
    assert.equal(layers(removed, 777)[0].center.x, 777);
    assert.deepEqual(formEvents(plan, [{ id: target, after: { spells: subject.spells } }]), []);
  }
});

test("Metamorfosi di massa · dieci centri indipendenti, rientra solo chi ha perso la forma", () => {
  const ids = Array.from({ length: 10 }, (_, i) => "subject-" + i);
  const plan = transform(mass, ids, wolf);
  const events = formEvents(plan);
  assert.deepEqual(events.map(e => e.targetIds), ids.map(id => [id]));
  assert.equal(new Set(events.map(e => e.eventId)).size, 10);
  const fronts = events.map(e => layers(e)[0]);
  assert.deepEqual(fronts.map(l => l.rotation), [72, -35, 156, -108, 20, 105, 4, 142, -54, 34]);
  assert.ok(fronts.every((l, i) => l.delay === 2000 / 30 && l.opacity === .8 && l.mirror === !!(i % 2)));
  const one = apply([{ type: "condition:set-instances", instancesByTarget: { [ids[1]]: [] } }], plan.states);
  const [returning] = formEvents(one);
  assert.deepEqual(returning.targetIds, [ids[1]]);
  assert.ok(returning.partial);
  assert.deepEqual(clips(returning), ["metamorphosis-release-B"]);
  assert.equal(formEvents(finish(one)).length, 9);
});

test("Tenser · la tempra e il ciclo seguono il corpo, il colpo segue solo il bersaglio dell'arma", () => {
  const plan = panel(tenser);
  const [start] = formEvents(plan);
  assert.deepEqual(clips(start), ["illusion-temper-B", "illusion-mettle-B"]);
  const loop = layers(start)[1];
  assert.deepEqual([loop.delay, loop.effect.fadeInMs, loop.fadeOutMs], [23000 / 30, 13000 / 30, 11000 / 30]);
  const item = body(caster, { [spellsKey]: plan.states.find(s => s.id === caster).spells });
  const attack = { source: "weapon", outcome: "critical" }, sword = { id: "sword" };
  const blow = tenserStrike(item, target, attack, "strike", sword);
  assert.deepEqual(clips(blow), ["illusion-strike-B"]);
  assert.equal(layers(blow)[0].targetId, target);
  for (const invalid of [{ ...attack, outcome: "miss" }, { ...attack, source: "spell" }, { ...attack, source: "cantrip" }])
    assert.equal(tenserStrike(item, target, invalid, "strike", sword), null);
  for (const action of [{ ...sword, spellAttack: true }, { ...sword, monkWeapon: "unarmed" }, { ...sword, save: {} }])
    assert.equal(tenserStrike(item, target, attack, "strike", action), null);
  assert.equal(tenserStrike(body(caster), target, attack, "strike", sword), null);
  assert.deepEqual(clips(formEvents(finish(plan))[0]), ["illusion-silver-B"]);
});

test("Un rifiuto, una replica, una preparazione o il solo promemoria di Insetto gigante rimangono silenziosi", () => {
  const plan = panel(tenser);
  for (const status of ["conflict", "rejected", "noop"]) assert.deepEqual(formEvents({ ...plan, status }), []);
  assert.deepEqual(formEvents({ ...plan, duplicate: true }), []);
  const held = { spellId: tenser, instanceId: cast, casterId: caster, castContext: { phase: "prepare" } };
  assert.deepEqual(formEvents(plan, [{ id: caster, after: { spells: [held] } }]), []);
  assert.deepEqual(formEvents(panel("giant-insect")), []);
});

test("Insetto gigante · specie, selezione, promemoria corrente e ritorno individuale espliciti", () => {
  const known = new Set(["giant-insect"]);
  const item = body(caster, { [spellsKey]: panel("giant-insect").states.find(s => s.id === caster).spells });
  const options = manualFormChoices(item, known);
  const wasp = options.find(c => c.choice === "winged");
  const scorpion = options.find(c => c.max === 1);
  const targets = ["a", "b", "c"].map(id => ({ id, type: "IMAGE", layer: "CHARACTER" }));
  const opening = confirmedForms(item, known, wasp, targets, 1, "gm");
  assert.deepEqual(opening.map(e => layers(e)[0].rotation), [-19, -3, 13]);
  assert.deepEqual(clips(opening[1]), ["metamorphosis-moult-B"]);
  const [returned] = confirmedForms(item, known, options.find(c => c.end), [targets[1]], 1, "end");
  assert.deepEqual([returned.mode, returned.targetIds], ["end", ["b"]]);
  assert.deepEqual(clips(returned), ["illusion-silver-B"]);
  assert.deepEqual(confirmedForms(body(caster), known, wasp, targets, 1, "old"), []);
  assert.deepEqual(confirmedForms(item, known, scorpion, targets, 2, "too-many"), []);
  const [single] = confirmedForms(item, known, scorpion, [targets[0]], 2, "solo");
  assert.deepEqual(clips(single), ["metamorphosis-shell-B"]);
  assert.equal(layers(single)[0].radius, 150);
});

test("Conversioni manuali · l'oggetto esiste ed è visibile, la scheda conosce l'incantesimo", () => {
  const known = new Set(["enlarge-reduce", "true-polymorph"]);
  const casterItem = body(caster);
  const prop = { id: "box", type: "IMAGE", layer: "PROP" };
  const options = manualFormChoices(casterItem, known);
  const object = options.find(c => c.choice === "object" && !c.end);
  const reduce = options.find(c => c.choice === "reduce" && !c.end);
  const cue = (choice, target = prop, spells = known) => confirmedForms(casterItem, spells, choice, [target], 2, "object");
  assert.deepEqual(clips(cue(object)[0]), ["metamorphosis-inlay-B"]);
  assert.deepEqual(clips(cue(reduce)[0]), ["illusion-fall-A"]);
  assert.deepEqual(cue(object, prop, new Set()), []);
  for (const bad of [{ id: caster }, { attachedTo: target }, { visible: false }, { layer: "DRAWING" }, { type: "TEXT" }])
    assert.deepEqual(cue(object, { ...prop, ...bad }), []);
  assert.deepEqual(cue(reduce, { ...prop, layer: "CHARACTER" }), []);
});
