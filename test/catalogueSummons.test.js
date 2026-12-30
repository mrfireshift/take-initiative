import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { summonLayers, summonScores } from "../src/catalogueSummons.js";
import { dispatchSummons, summonLinks } from "../src/catalogueSummonsEvents.js";
import { createSummonControls } from "../src/catalogueSummonsPanel.js";
import { buildSpellUnifiedPanelContract, createSpellPanelSession } from "../src/spellUnifiedPanelCore.js";
import { buildSpellUnifiedLifecycleRequest } from "../src/spellUnifiedLifecycleAdapter.js";
import { buildSpellApplicationIntent, buildSpellApplicationPlan } from "../src/spellApplicationPlanCore.js";
import { buildEffectsMutationPlan } from "../src/effectsMutationCore.js";
import { buildPcAttackMutation } from "../src/pcAttackCore.js";
import { publicAnchors, visualAnchors } from "../src/visualAudience.js";
import { compileDirections } from "../src/spellDirection.js";
import { matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";

import { mock } from "node:test";
mock.module("@owlbear-rodeo/sdk", { exports: {
 default: { onReady() {}, scene: { items: { getItems: async () => [] } } },
 buildPath: () => ({}), buildLabel: () => ({}), buildImage: () => ({}), buildText: () => ({}), buildShape: () => ({}),
 Command: { MOVE: 0, LINE: 1, CUBIC: 2, CLOSE: 3 },
}});

const META = ID + "/meta", SPELLS = ID + "/spells";
const { effects } = compileDirections(summonScores);
const token = (id, x) => ({ id, name: id, layer: "CHARACTER", type: "IMAGE", position: { x, y: 170 },
  metadata: { [META]: { inInitiative: true, hp: 15, hpMax: 40 } } });
const target = item => ({ id: item.id, center: item.position, diameter: 100 });

function room(form, settings = {}) {
  const score = summonScores.find(s => s.forms.some(f => f.id === form));
  const options = { spellId: score.id, phase: "cast", slotLevel: score.level };
  const castContext = { slotLevel: score.level, ...settings };
  const contract = buildSpellUnifiedPanelContract({ ...options, castContext });
  const session = createSpellPanelSession({ ...options, contract, casterId: "mage", castContext });
  const [mage, spirit, other] = [token("mage", 0), token("spirit", 300), token("other", 400)];
  const items = [mage, spirit, other];
  const obr = { player: { getRole: async () => "GM" }, scene: {
    items: { getItems: async filter => items.filter(t => Array.isArray(filter) ? filter.includes(t.id) : filter(t)) },
    grid: { getDpi: async () => 100, getScale: async () => ({ parsed: { unit: "m", multiplier: 1.5 } }) },
  } };
  const summonVisual = { id: spirit.id, form };
  const cast = (extra = {}, selected = { ...session, castContext: { ...session.castContext, summonVisual, ...extra } }) => {
    const request = buildSpellUnifiedLifecycleRequest({ contract, session: selected });
    assert.deepEqual(request.targetIds, [mage.id]);
    const intent = buildSpellApplicationIntent(request);
    const plan = buildSpellApplicationPlan({ intent, instanceId: "active-summon" });
    const mutation = buildEffectsMutationPlan([{ id: mage.id }], plan.operations);
    const after = mutation.changes.find(c => c.id === mage.id).after;
    mage.metadata[META][SPELLS] = after.spells;
    return mutation;
  };
  const dispatch = async (delta = {}, history, epoch) => {
    const messages = [];
    const snapshot = structuredClone(items);
    await dispatchSummons(obr, event => messages.push(event),
      { status: "applied", commandId: "command", ...delta }, history, epoch);
    assert.deepEqual(items, snapshot);
    return messages;
  };
  const draw = (event, extra = {}) => summonLayers({ ...event, score, effects, dpi: 100,
    gridScale: { multiplier: 1.5, unit: "m" }, source: items.find(t => t.id === event.casterId)?.position,
    targets: items.filter(t => event.targetIds.includes(t.id)).map(target), ...extra });
  return { score, contract, session, cast, dispatch, draw, items, mage, spirit, other, obr, summonVisual };
}

function attack(sourceItem, targetItem, range, type, outcome) {
  const action = { id: "spirit-action", label: "Colpo", kind: "attack", range,
    components: [{ type, formula: "1d8+4" }] };
  const attacker = structuredClone(sourceItem);
  attacker.metadata[META].initiativeCard = { quickActions: [action] };
  return buildPcAttackMutation({ action, sourceItem: attacker, targetItem, outcome,
    componentAmounts: { c1: 6 }, attackInstanceId: "spirit-attack" }).options.history.payload;
}

test("Una forma senza clip conserva il collegamento senza annunciare arrivi o cancellare la creatura", async () => {
  const { mage, spirit, dispatch } = room("land");
  for (const form of ["fear", "despair"]) {
    const summon = { id: spirit.id, form };
    const pill = { spellId: "tasha-evoca-bestia-dombra", casterId: mage.id, instanceId: "shadow",
      castContext: { summon, summonVisual: { id: "obsolete", form: "fury" } } };
    const state = { spells: [pill] };
    mage.metadata[META][SPELLS] = state.spells;
    assert.deepEqual(summonLinks(mage)[0].summon, summon);
    assert.deepEqual(await dispatch({ changes: [{ id: mage.id, after: state }] }), []);
    mage.metadata[META][SPELLS] = [];
    assert.deepEqual(await dispatch({ changes: [{ id: mage.id, before: state }] }), []);
    assert.deepEqual(summonLinks(mage), []);
  }
});

test("Summoning 019 · 24 forms retain the caster pill and use the spirit's last position for dismissal", async () => {
  assert.deepEqual(summonScores.map(s => s.variant), ["C", "A", "A", "A", "B", "C", "A", "B"]);
  assert.equal(new Set(summonScores.flatMap(s => s.phases.map(p => p.clip))).size, 36);
  assert.equal(summonScores.flatMap(s => s.forms).length, 24);
  for (const score of summonScores) for (const { id } of score.forms) {
    const { mage, spirit, cast, dispatch, draw, items } = room(id);
    const applied = cast();
    assert.equal(applied.changes.length, 1);
    const owner = applied.changes[0];
    assert.equal(owner.id, mage.id);
    assert.equal(owner.after.spells[0].conc, true);
    assert.deepEqual(summonLinks(mage)[0].summon, { id: spirit.id, form: id });
    const events = await dispatch(applied);
    assert.equal(events.length, 1);
    const [opening] = events;
    const [layer] = draw(opening);
    assert.equal(layer.effectId.split("--")[0], "s-summoning-" + id + "-" + score.variant);
    assert.ok(matchedVisualLayerPlan(layer, 100).url.endsWith("/vfx/" + layer.effectId.split("--")[0] + ".webm"));
    assert.equal(layer.persistent, false);
    assert.equal(layer.layer, "DRAWING");
    assert.equal(layer.delay, 0);
    assert.deepEqual(layer.center, spirit.position);
    assert.equal(draw(opening, { gridScale: { multiplier: 10, unit: "ft" } })[0].radius, 25);
    assert.equal(publicAnchors(items, visualAnchors(opening)), true);
    spirit.visible = false;
    assert.equal(publicAnchors(items, visualAnchors(opening)), false);
    spirit.visible = true;
    mage.metadata[META].conditions = { instances: [{ condition: "Invisibile" }] };
    assert.equal(publicAnchors(items, visualAnchors(opening)), false);
    assert.deepEqual(draw(opening, { facts: { ...opening.facts, restoring: true } }), []);
    assert.deepEqual(draw(opening, { targets: [target(mage)] }), []);
    assert.deepEqual(draw(opening, { facts: {} }), []);
    spirit.position = { x: 1200, y: 635 };
    const cleanup = buildEffectsMutationPlan([{ id: mage.id, ...owner.after }], [
      { type: "concentration:break", casterIds: [mage.id] },
    ]);
    mage.metadata[META][SPELLS] = cleanup.changes[0].after.spells;
    const ended = await dispatch(cleanup);
    assert.equal(ended.length, 1);
    assert.equal(ended[0].mode, "end");
    const dismissal = draw(ended[0]);
    assert.equal(dismissal.length, 1);
    assert.deepEqual(dismissal[0].center, spirit.position);
    assert.equal(dismissal[0].radius, id === "demon" ? 50 : score.footprint * 50);
    assert.equal(dismissal[0].effectId.split("--")[0],
      "s-summoning-" + (id === "demon" ? "throes" : "return") + "-" + score.variant);
  }
});

test("Spirits do not appear for held, unlinked, stale, rejected or duplicated casts", async () => {
  const { cast, dispatch, mage, spirit } = room("mace");
  const plan = cast();
  for (const delta of [{ status: "rejected" }, { duplicate: true }, { commandId: "" }])
    assert.deepEqual(await dispatch({ ...plan, ...delta }), []);
  assert.deepEqual(await dispatch(plan, null, -7), []);
  const pill = mage.metadata[META][SPELLS][0];
  pill.castContext.phase = "prepare";
  assert.deepEqual(await dispatch(plan), []);
  pill.castContext.phase = "cast";
  spirit.metadata[META].hp = 0;
  assert.deepEqual(await dispatch(plan), []);
  spirit.metadata[META].hp = 10;
  spirit.attachedTo = "other";
  assert.deepEqual(await dispatch(plan), []);
  delete spirit.attachedTo;
  for (const link of [undefined, { id: "mage", form: "mace" }, { id: "spirit", form: "star" }]) {
    pill.castContext.summonVisual = link;
    assert.deepEqual(await dispatch(plan), []);
  }
});

test("Zero HP ends the spirit once even when the owner pill is removed later or in the same commit", async () => {
  const { cast, dispatch, draw, mage, spirit } = room("demon");
  const [owner] = cast().changes;
  const drop = { id: spirit.id, beforeMetadata: { hp: { value: 15 } }, afterMetadata: { hp: { value: 0 } } };
  const cleanup = { id: mage.id, before: owner.after, after: { spells: [] } };
  spirit.metadata[META].hp = 0;
  const [end] = await dispatch({ changes: [drop] });
  assert.match(draw(end)[0].effectId, /throes-C/);
  mage.metadata[META][SPELLS] = [];
  assert.deepEqual(await dispatch({ changes: [cleanup] }), []);
  assert.equal((await dispatch({ changes: [drop, cleanup] })).length, 1);
});

test("Real attack history selects a single landed clip after reload and ignores misses, wrong modes and forms", async () => {
  for (const [form, range, type, clip] of [
    ["water", "melee", "piercing", "maul-B"], ["air", "melee", "piercing", "maul-B"],
    ["land", "melee", "piercing", "maul-B"], ["flame", "melee", "fire", "impact-A"],
    ["bone", "ranged", "necrotic", "grave-A"], ["crag", "melee", "fire"], ["putrid", "ranged", "necrotic"],
    ["land", "ranged", "piercing"], ["flame", "melee", "cold"], ["bone", "melee", "necrotic"],
  ]) {
    const { cast, dispatch, draw, spirit, other } = room(form);
    cast();
    for (const outcome of ["hit", "critical", "miss"]) {
      const result = await dispatch({}, attack(spirit, other, range, type, outcome));
      if (!clip || outcome === "miss") { assert.deepEqual(result, []); continue; }
      assert.equal(result.length, 1);
      const [effect] = draw(result[0]);
      assert.equal(effect.effectId.split("--")[0], "s-summoning-" + clip);
      assert.equal(effect.targetId, other.id);
      if (form === "bone") {
        assert.equal(effect.kind, "target");
        assert.deepEqual(effect.source, spirit.position);
        assert.deepEqual(effect.destination, other.position);
      } else assert.deepEqual(effect.center, other.position);
    }
  }
});

test("A metal body reacts on the attacker only after a close melee hit", async () => {
  const { cast, dispatch, draw, other, spirit } = room("metal");
  cast();
  const hit = attack(other, spirit, "melee", "slashing", "critical");
  const [contact] = await dispatch({}, hit);
  const [effect] = draw(contact);
  assert.match(effect.effectId, /heat-A/);
  assert.deepEqual(effect.center, other.position);
  assert.deepEqual(await dispatch({}, attack(other, spirit, "melee", "slashing", "miss")), []);
  assert.deepEqual(await dispatch({}, attack(other, spirit, "ranged", "piercing", "hit")), []);
  other.position.x += 100;
  assert.deepEqual(await dispatch({}, hit), []);
});

test("Star whispers at the spirit's real start boundary, except while incapacitated", async () => {
  const { cast, dispatch, draw, spirit } = room("star");
  const owner = cast().changes[0];
  const tick = (actorId, phase) => buildEffectsMutationPlan([{ id: "mage", ...owner.after }, { id: spirit.id }], [
    { type: "effects:tick-boundaries", targetIds: ["mage", "spirit"], boundaries: [{ actorId, phase, turnKey: "t5" }] },
  ]);
  assert.deepEqual(await dispatch(tick("mage", "start")), []);
  assert.deepEqual(await dispatch(tick("spirit", "end")), []);
  const action = tick("spirit", "start");
  const [whisper] = await dispatch(action);
  assert.equal(draw(whisper)[0].layer, "DRAWING");
  assert.match(draw(whisper)[0].effectId, /whisper-C/);
  spirit.metadata[META].conditions = { instances: [{ condition: "Stordito" }] };
  assert.deepEqual(await dispatch(action), []);
});

// DOM adapter for the visual fields only. The session, request and mutation
// builders and the contact distance query are the same ones used at the table.
function panel(r) {
  const elements = new Map(), sent = [];
  class Element {
    set id(id) { this.key = id; elements.set(id, this); }
    get id() { return this.key; }
    append() {}
    setAttribute() {}
    addEventListener(type, cb) { this[type] = cb; }
  }
  let current = true, count = 0;
  const ui = createSummonControls({ obr: r.obr, documentRef: { createElement: () => new Element() },
    root: { querySelector: () => new Element() }, captureSceneOperation: () => ({ operationId: "ui-" + (++count) }),
    isCurrent: () => current, emit: event => sent.push(event) });
  const render = async () => { elements.clear(); await ui.render({ contract: r.contract, session: r.session }); };
  const get = field => elements.get("summon-visual-" + field) || elements.get("summon-"+field);
  const select = (name, value) => { const element = get(name); element.value = value; element.change(); };
  return { ...ui, sent, render, get, select, stale: () => { current = false; } };
}

test("E3 · Applica attende le scelte del GM e la gestione manuale non crea legami", async () => {
  const r = room("mirth");
  const ui = panel(r);
  const pending = ui.render();
  assert.match(ui.problem(r.session), /Attendi/);
  await pending;
  assert.match(ui.problem(r.session), /forma/);
  ui.select("mode","manual");
  await ui.render();
  assert.equal(ui.problem(r.session), "");
  assert.equal(ui.withSummon(r.session),r.session);
});

test("GM links an ordinary token outside initiative through the panel, preserving the original session", async () => {
  const r = room("mirth", { feyMinute: true });
  r.spirit.metadata[META].inInitiative = false;
  const ui = panel(r);
  r.obr.player.getRole = async () => "PLAYER";
  await ui.render();
  assert.equal(ui.get("form"), undefined);
  r.obr.player.getRole = async () => "GM";
  await ui.render();
  ui.select("mode","link");
  await ui.render();
  assert.equal(ui.get("token").disabled, true);
  ui.select("form", "mirth");
  ui.select("token", "spirit");
  await ui.render();
  assert.equal(ui.get("token").value, "spirit");
  const selected = ui.withSummon(r.session);
  assert.equal(r.session.castContext.summonVisual, undefined);
  assert.deepEqual(selected.castContext.summonVisual, r.summonVisual);
  assert.deepEqual(selected.castContext.summon, r.summonVisual);
  const plan = r.cast({}, selected);
  const pill = plan.changes[0].after.spells[0];
  assert.equal(pill.conc, false);
  assert.equal(pill.turns, 10);
  assert.equal((await r.dispatch(plan))[0].facts.cue, "arrival");
  ui.stale();
  assert.equal(ui.withSummon(r.session), r.session);
});

test("Fey Step needs two distinct real positions; the two films are ten frames apart", async () => {
  const r = room("fuming");
  r.cast();
  const ui = panel(r);
  await ui.render();
  await ui.get("action").click();
  await ui.get("action").click();
  assert.deepEqual(ui.sent, []);
  const origin = structuredClone(r.spirit.position);
  r.spirit.position.x += 200;
  await ui.render();
  await ui.get("action").click();
  assert.equal(ui.sent.length, 1);
  const [leaving, arriving] = r.draw(ui.sent[0]);
  assert.match(leaving.effectId, /step-B/);
  assert.match(arriving.effectId, /landfall-B/);
  assert.deepEqual(leaving.center, origin);
  assert.deepEqual(arriving.center, r.spirit.position);
  assert.equal(arriving.delay - leaving.delay, 10 * 1000 / 30);
});

test("Healing Touch needs confirmed HP recovery, including after a refresh, never temporary HP", async () => {
  const r = room("bow");
  r.cast();
  const ui = panel(r);
  await ui.render();
  ui.select("target", "other");
  await ui.get("action").click();
  r.other.metadata[META].tempHp = 7;
  await ui.render();
  await ui.get("action").click();
  assert.deepEqual(ui.sent, []);
  r.other.metadata[META].hp += 7;
  await ui.render();
  await ui.get("action").click();
  assert.equal(ui.sent.length, 1);
  const [touch] = r.draw(ui.sent[0]);
  assert.match(touch.effectId, /touch-A/);
  assert.deepEqual(touch.center, r.other.position);
});

test("Contact requires an active link and a GM confirmation, even when the target is already adjacent", async () => {
  const r = room("metal");
  r.cast();
  const ui = panel(r);
  await ui.render();
  ui.select("target", "other");
  assert.deepEqual(ui.sent, []);
  await ui.get("action").click();
  assert.match(r.draw(ui.sent[0])[0].effectId, /heat-A/);
  r.mage.metadata[META][SPELLS] = [];
  await ui.get("action").click();
  assert.equal(ui.sent.length, 1);
});
