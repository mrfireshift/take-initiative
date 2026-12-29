import test from "node:test";
import assert from "node:assert/strict";
import { zones } from "../src/revZonesData.js";
import { revZonesScores } from "../src/revZones.js";
import { revWindObserver, revZonesPanel, liveRevZone } from "../src/revZonesFacts.js";
import { ID } from "../src/constants.js";
import { getSpellAreaRuleById } from "../src/spellAreaRules.js";
import { buildReminderResolutionPlan, buildZoneTriggerReminderResolution } from "../src/reminderResolutionCore.js";
import { reminderVisual } from "../src/partySecondary.js";
import { visualHpWrite } from "../src/catalogueFacts.js";
import { visualAnchors, publicAnchors } from "../src/visualAudience.js";
import { portraitMotion } from "../src/platform/vtt/portraitMotion.js";
import { buildMatchedVisualEvent, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles, zoneVisualMetadata, EMBERS_ZONE_VISUAL_KEY } from "../src/embersVisualRehydrationCore.js";

const { dawn, winds, hunger, vortex, gas, madness } = zones;
const caster = { id: "c", center: { x: 75, y: 75 } };
const actor = { id: "t", center: { x: 300, y: 300 } };
const center = { x: 900, y: 300 };
const preview = { type: "circle", start: center, dpi: 150 };
const zoneMetaKey = ID + "/spellStaticZone";
const held = (spellId, ruleChoice = "") => ({
  id: "z", position: { x: 0, y: 0 }, metadata: {
    [zoneMetaKey]: { role: "root", spellId, casterId: "c", instanceId: "cast", ruleChoice },
    [EMBERS_ZONE_VISUAL_KEY]: zoneVisualMetadata({ preview, placementChoice: "gusts" }),
  },
});
const build = (spellId, data) => buildMatchedVisualEvent({ spellId, caster, casterId: "c", zoneId: "z", preview,
  lifecycleId: "cast", sceneDpi: 150, targets: data?.targetIds?.length ? [actor] : [], ...data });
const rule = spellId => getSpellAreaRuleById(spellId + ":cast");
const loops = items => activeMatchedVisualLifecycles(items, { zoneMetaKey, isSpellVisual: () => true });
const film = layer => layer.effectId.split("--")[0];

test("Tutte le sei regie hanno un'unica zona persistente e rispettano dimensioni e turni del catalogo", () => {
  const size = { [dawn]:9, [vortex]:9, [winds]:30, [madness]:18, [gas]:6, [hunger]:6 };
  const extent = { [dawn]:15, [vortex]:15, [winds]:24, [madness]:28, [gas]:10, [hunger]:10 };
  for (const { id } of revZonesScores) {
    const { zonePolicy, geometry } = rule(id);
    assert.equal(geometry.size.value, size[id]);
    assert.equal(zonePolicy.movement, id === dawn ? "manual" : "fixed");
    assert.equal(zonePolicy.initialResolution, id === dawn ? "manual-save" : "none");
    const start = build(id);
    assert.equal(start.layers.filter(l => l.persistent).length, 1);
    const loop = start.layers.find(l => l.persistent);
    assert.equal(loop.attachedTo, "zone");
    assert.equal(loop.layer, "DRAWING");
    assert.deepEqual(loop.center, center);
    const plan = matchedVisualLayerPlan(loop, 150);
    assert.equal(plan.scale * plan.width / loop.effect.dpi, extent[id]);
    assert.deepEqual(build(id, { mode: "end" }).layers, []);
    assert.equal(build(id, { zoneId: "" }), null);
    assert.equal(build(id, { preview: null }), null);
    assert.deepEqual(visualAnchors(start), ["c", "z"]);
    assert.equal(publicAnchors([caster, {...held(id), visible: false}], visualAnchors(start)), false);
  }
});

test("Alba sposta solo il ciclo e al rientro non riaccende il lampo", () => {
  const zone = held(dawn);
  const event = build(dawn);
  const [, flash] = event.layers;
  assert.equal(flash.attachedTo, "");
  assert.equal(flash.delay + flash.effect.accentMs, 11 * 1000 / 30);
  assert.equal(flash.opacity, .77);
  zone.position.x += 600;
  const [entry] = loops([zone]);
  const next = build(dawn, entry);
  assert.deepEqual(next.layers.map(film), ["s-rev-daybreak-B"]);
  assert.deepEqual(next.layers[0].center, { x: 1500, y: 300 });
  assert.equal(next.layers[0].delay, 0);
  assert.deepEqual(flash.center, center);
});

test("Controllare Venti segue la scelta della zona, retrocessione, pausa e ripresa della stessa istanza", () => {
  const view = revWindObserver();
  const shown = new Map();
  for (const [mode, clip] of [["gusts", "drift"], ["downdraft", "sink"], ["updraft", "rise"],
    ["paused", null], ["gusts", "drift"], ["downdraft", "sink"]]) {
    const zone = held(winds, mode);
    const entries = loops([zone]);
    const old = shown.get("cast");
    const changed = view.observe([zone], 1);
    if (mode !== "gusts") assert.equal(changed, true);
    assert.equal(view.observe([zone], 1), false);
    assert.equal(view.stale(entries, shown).length, old ? 1 : 0);
    if (old) assert.equal(liveRevZone([zone], { spellId:winds, casterId:"c", zoneId:"z", lifecycleId:"cast" }, old[0]), false);
    shown.clear();
    if (!clip) {
      assert.equal(entries.length, 0);
      assert.equal(build(winds, { placementChoice:mode }), null);
      continue;
    }
    const event = build(winds, entries[0]);
    assert.deepEqual(event.layers.map(film), ["s-rev-" + clip + "-A"]);
    assert.equal(liveRevZone([zone], event, event.layers[0]), true);
    shown.set("cast", [{ ...event.layers[0], spellId:winds }]);
    assert.deepEqual(view.stale(entries, shown), []);
  }
  view.reset();
  assert.equal(view.observe([held(winds, "updraft")], 2), false);
});

function turn(spellId, index, outcome, roll = 10) {
  const zone = held(spellId);
  const trigger = rule(spellId).zonePolicy.triggers[index];
  const activation = { id: "turn2", instanceId: "cast", targetIds: ["t"], casterId: "c", spellId,
    triggerId: trigger.id, zoneItemId: "z", turnKey: "2:1:t", resolution:trigger.resolution,
    resolutionData:trigger.resolutionData, ability:trigger.resolutionData?.ability, damage:trigger.damage || trigger.resolutionData?.damage };
  zone.metadata[zoneMetaKey].triggerRuntime = { pending: [activation] };
  const items = [zone, { ...caster, metadata:{ [ID+"/meta"]:{initiativeCard:{spellSaveDC:15}} } },
    { ...actor, metadata:{ [ID+"/meta"]:{ hp:40, hpMax:40 } } }];
  const resolution = buildZoneTriggerReminderResolution({ activation, targetId:"t", sourceId:"c", dc:15, metadataKey:zoneMetaKey });
  const notice = { spellId, activationId:"turn2", targets:[{ id:"t" }], resolution };
  const plan = buildReminderResolutionPlan({ notice, items, outcome, damageRoll:roll,
    sceneMetadata:{ [ID+"/state"]:{ round:2, current:1, order:["c","t"] } } });
  assert.equal(plan.outcome, outcome, JSON.stringify(plan));
  const amount = plan.damage?.amount || 0;
  const mutation = { status:"applied", committed:true, changes:[visualHpWrite("t", { hp:40 }, { hp:40-amount })] };
  const args = reminderVisual(notice, plan, items, mutation);
  const panel = { spell:{ id:spellId }, requestedZoneTrigger:activation, spellInstanceId:"cast", caster,
    triggerRootItems:[zone], command:{ targeting:{ targetIds:["t"] } }, visualOutcomes:{ t:outcome } };
  assert.deepEqual(revZonesPanel(panel, mutation), args ? [args] : []);
  assert.equal(reminderVisual(notice, plan, items, {...mutation, duplicate:true}), undefined);
  assert.equal(reminderVisual(notice, plan, items, {...mutation, committed:false}), undefined);
  assert.equal(reminderVisual(notice, plan, [held(spellId === hunger ? madness : hunger), ...items.slice(1)], mutation), undefined);
  assert.deepEqual(revZonesPanel({...panel, spellInstanceId:"another"}, mutation), []);
  return { amount, event: args ? build(spellId, args) : null };
}

test("Fame di Hadar distingue freddo automatico e acido, solo se il bersaglio prende danno", () => {
  const cold = turn(hunger, 0, "confirmed");
  assert.equal(cold.amount, 10);
  assert.deepEqual(cold.event.layers.map(film), ["s-rev-rime-A"]);
  assert.deepEqual(turn(hunger, 1, "failed").event.layers.map(film), ["s-rev-etch-A"]);
  assert.equal(turn(hunger, 1, "passed").event, null);
  assert.equal(turn(hunger, 0, "confirmed", 0).event, null);
});

test("Oscurità della Follia conserva mezzo danno e riduce l'impulso sul TS superato", () => {
  for (const [outcome, damage, opacity] of [["failed", 10, 1], ["passed", 5, .67]]) {
    const { amount, event } = turn(madness, 0, outcome);
    assert.equal(amount, damage);
    assert.deepEqual(event.layers.map(film), ["s-rev-clamour-A"]);
    assert.equal(event.layers[0].opacity, opacity);
    assert.deepEqual(event.layers[0].center, actor.center);
    assert.deepEqual(event.targetIds, ["t"]);
  }
});

test("Maelstrom sincronizza il ritratto per due caselle su fallimento, la scena resta immutata", () => {
  const { event } = turn(vortex, 0, "failed");
  const [layer] = event.layers;
  const actors = [caster, actor];
  const before = structuredClone(actors);
  assert.equal(layer.portraitOnly, true);
  assert.deepEqual(layer.center, center);
  const [track] = portraitMotion(event, event.layers, actors).get(layer);
  assert.equal(track.id, actor.id);
  assert.deepEqual(track.keys[14], [14, 300, 0]);
  assert.deepEqual(track.keys[15], [15, 0, 0]);
  assert.deepEqual(actors, before);
  assert.equal(portraitMotion({ ...event, eventId:"rehydrate:cast" }, event.layers, actors).size, 0);
  assert.equal(portraitMotion(event, event.layers, [caster, {...actor,visible:false}]).size, 0);
  assert.equal(turn(vortex, 0, "passed").event, null);
});
