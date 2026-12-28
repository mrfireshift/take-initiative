import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, meta, sdk, history, items, failNextWrite } from "../test-support/sharedHpHarness.js";
const { currentSceneEpoch } = await import("../src/sceneEpoch.js");
const { buildSpellUnifiedPanelContract } = await import("../src/spellUnifiedPanelCore.js");
const { buildSpellAreaResolutionCommand } = await import("../src/spellAreaResolutionCommandCore.js");
const { executeSpellAreaResolution } = await import("../src/spellAreaResolutionExecutor.js");
const { staticSpellZoneMetadata, SPELL_STATIC_ZONE_META_KEY: zoneKey } = await import("../src/spellStaticZoneCore.js");
const { buildMatchedVisualEvent } = await import("../src/embersMatchedVisualCore.js");
const { ID } = await import("../src/constants.js");
const { AOE_AREA_META_KEY } = await import("../src/aoeStyle.js");
const { requestStaticSpellZoneReconcile, mountStaticSpellZoneController, unmountStaticSpellZoneController } =
  await import("../src/spellStaticZone.js");
const { executeSpellActiveAction } = await import("../src/spellApplicationExecutor.js");
const { getSpellDefinition } = await import("../src/spells-srd.js");
const { emitMatchedSpellVisual } = await import("../src/embersMatchedVisualRenderer.js");
const stone = "xanathar-trasmutare-roccia", water = "control-water";
const casterId = "caster";
const center = { x: 123, y: 65 };
const gridScale = { unit: "m", multiplier: 1.5 };
async function setup() {
  await reset([token(casterId, { attitude: "pc", inInitiative: true }), token("a", { attitude: "enemy", inInitiative: true })]);
  items[0].position = { x: 120, y: 160 };
  items[1].position = { x: 320, y: 480 };
  sdk.scene.items.getItemBounds = async ([id]) => {
    const center = items.find(i => i.id === id)?.position;
    return !center ? null : { center, width: 160, height: 160,
      min: { x: center.x - 80, y: center.y - 80 }, max: { x: center.x + 80, y: center.y + 80 } };
  };
  sdk.scene.grid = { getDpi: async () => 160, getScale: async () => ({ parsed: gridScale }) };
}
function request(spellId, choiceValue, targets = ["a"], outcome = "passed") {
  const slotLevel = spellId === stone ? 5 : 4;
  const contract = buildSpellUnifiedPanelContract({ spellId, phase: "cast", choiceValue, castContext: { slotLevel } });
  const side = spellId === stone ? 1280 : 3200;
  const placement = { status: "confirmed", spellId, ruleId: spellId + ":cast", casterId, ruleChoice: choiceValue,
    preview: { type: "square", start: { x: 160, y: 320 }, end: { x: 160 + side, y: 320 + side },
      gridOrigin: { x: 0, y: 0 }, dpi: 160, targetIds: targets } };
  return buildSpellAreaResolutionCommand({
    contract, spellId, phase: "cast", casterId, slotLevel, choiceValue, placement,
    ...(spellId === stone ? { outcomes: Object.fromEntries(targets.map(id => [id, outcome])) } : {}),
    ...(choiceValue === "falling-mud" ? { hpAmount: 7 } : {}), validateSpatial: false,
  });
}
function runtime(log) {
  return {
    syncHPVisuals: async () => {},
    // Only the SDK path builder and final display are synthetic. The executor,
    // metadata, cast choices, history, rollback and director are the real ones.
    buildStaticZoneItems: options => [{ id: "zone", type: "PATH", layer: "DRAWING", position: { x: 0, y: 0 },
      metadata: { [AOE_AREA_META_KEY]: { version: 2, ...options.preview, basePosition: { x: 0, y: 0 } },
        [zoneKey]: staticSpellZoneMetadata({ ...options, spellId: options.ruleId.split(":")[0] }) } }],
    emitMatchedSpellVisual: async context => {
      log.push({ context, event: buildMatchedVisualEvent({ ...context, sceneDpi: 160, gridScale, caster: { center } }) });
    },
  };
}

const { EMBERS_ZONE_VISUAL_KEY } = await import("../src/embersVisualRehydrationCore.js");
const { GROUND } = await import("../src/catalogueGround.js");
test.after(cleanup);

async function apply(spellId, choice, targets, outcome, dependencies = {}) {
  const cmd = request(spellId, choice, targets, outcome);
  assert.ok(cmd.valid, JSON.stringify(cmd.errors));
  const log = [];
  const result = await executeSpellAreaResolution(cmd, { ...runtime(log), ...dependencies });
  return { result, log };
}

test("a confirmed square uses the committed choice, never the saving throw participant or the target list", async () => {
  for (const [id, choice, film, outcome] of [
    [stone, "rock-to-mud", "s-earth-slurry-A", "failed"],
    [stone, "rock-to-mud", "s-earth-slurry-A", "passed"],
    [water, "flood", "s-water-swell-A", ""],
  ]) {
    await setup();
    const { result, log } = await apply(id, choice, ["a"], outcome);
    assert.equal(result.status, "applied");
    assert.equal(log.length, 1);
    const [{ context, event }] = log;
    const root = items.find(i => i.id === context.zoneId);
    assert.equal(root.metadata[zoneKey].ruleChoice, choice);
    assert.equal(root.metadata[EMBERS_ZONE_VISUAL_KEY].placementChoice, choice);
    assert.equal(root.metadata[zoneKey].instanceId, event.lifecycleId);
    assert.deepEqual(event.targetIds, []);
    assert.deepEqual(event.layers.map(l => l.effect.asset), ["/vfx/" + film + ".webm"]);
    assert.equal(meta(casterId)[GROUND], undefined);
  }
});

test("mud to rock commits once with its own history even on an empty square and Undo removes the deposit", async () => {
  for (const targets of [[], ["a"]]) {
    await setup();
    const { result, log } = await apply(stone, "mud-to-rock", targets);
    assert.equal(result.status, "applied");
    assert.ok(result.undoAvailable);
    assert.equal(log.length, 1);
    const [{ context, event }] = log;
    assert.equal(context.zoneId, undefined);
    assert.deepEqual(event.targetIds, []);
    assert.equal(event.layers[0].effect.asset, "/vfx/s-earth-crust-A.webm");
    assert.equal(event.layers[0].deposit, true);
    assert.deepEqual(meta(casterId)[GROUND].map(d => d.id), [event.lifecycleId]);
    assert.deepEqual(items.map(i => i.id), [casterId, "a"]);
    const undo = await history.undoHistoryThrough(result.historyEntryId, { sceneEpoch: currentSceneEpoch() });
    assert.equal(undo.status, "applied");
    assert.equal(meta(casterId)[GROUND], undefined);
    assert.equal(log.length, 1);
  }
});

test("the unselected branches resolve normally with no substitute clip or deposit", async () => {
  for (const [id, choice] of [[stone, "falling-mud"], [water, "part"], [water, "redirect"]]) {
    await setup();
    const { result, log } = await apply(id, choice);
    assert.equal(result.status, "applied");
    assert.deepEqual(log.flatMap(row => row.event?.layers ?? []), []);
    assert.equal(meta(casterId)[GROUND], undefined);
  }
});

test("a rejected write or a duplicate mutation does not emit a new visual", async () => {
  for (const [id, choice] of [[stone, "rock-to-mud"], [stone, "mud-to-rock"], [water, "flood"]]) {
    await setup();
    failNextWrite();
    const { result, log } = await apply(id, choice);
    assert.equal(result.status, "failed");
    assert.deepEqual(log, []);
    assert.deepEqual(items.map(item => item.id), [casterId, "a"]);
    assert.equal(meta(casterId)[GROUND], undefined);
  }
  await setup();
  const retried = await apply(stone, "mud-to-rock", [], "", {
    runEffectsMutation: async () => ({ status: "applied", committed: true, duplicate: true, changes: [] }),
  });
  assert.equal(retried.result.status, "applied");
  assert.deepEqual(retried.log, []);
});

test("the active action and source-turn controller broadcast only the current wave, including after reload", async () => {
  await setup();
  const events = [], listeners = new Set();
  const send = sdk.broadcast.sendMessage;
  const observe = sdk.scene.onMetadataChange;
  sdk.scene.onMetadataChange = callback => {
    listeners.add(callback);
    return () => listeners.delete(callback);
  };
  sdk.broadcast.sendMessage = async (channel, event, options) => {
    if (event?.spellId === water) events.push({ event, destination: options?.destination });
    return send(channel, event, options);
  };
  const drain = () => new Promise(resolve => setImmediate(resolve));
  async function turn(round, current) {
    await sdk.scene.setMetadata({ [ID + "/state"]: { order: [casterId, "a"], round, current } });
    const state = await sdk.scene.getMetadata();
    for (const listener of listeners) listener(state);
    await requestStaticSpellZoneReconcile({ reason: "test", force: true, immediate: true });
    await drain();
  }
  try {
    await mountStaticSpellZoneController();
    const { result } = await apply(water, "flood", ["a"], "", { emitMatchedSpellVisual });
    assert.equal(result.status, "applied");
    const { instanceId } = result;
    const group = { casterId, instanceId, spellId: water, name: "Acqua", zoneItemId: "zone", holders: [], targets: [], castContext: {} };
    const switchTo = (choice, commandId) => executeSpellActiveAction({
      spell: getSpellDefinition(water), actionId: "control-water-" + choice, group, commandId,
    });
    await turn(1, 0);
    assert.equal(events.length, 1);
    assert.deepEqual(events[0].event.layers[0].center, { x: 1760, y: 1920 });
    assert.equal(events[0].event.layers[0].delay, 1000 / 30);
    items.find(item => item.id === "zone").position = { x: 300, y: 200 };
    await turn(1, 1);
    await turn(2, 0);
    assert.equal(events.length, 2);
    unmountStaticSpellZoneController();
    await mountStaticSpellZoneController();
    await turn(2, 0);
    assert.equal(events.length, 2);
    await switchTo("part", "separate");
    await turn(2, 1);
    await turn(3, 0);
    assert.equal(events.length, 2);
    const stale = await emitMatchedSpellVisual({
      spellId: water, casterId, placementChoice: "flood", eventId: "stale", lifecycleId: instanceId,
      facts: { cue: "flood", zoneOf: instanceId },
    });
    assert.deepEqual(stale, { sent: false, reason: "missing-zone" });
    await switchTo("flood", "back");
    await turn(3, 0);
    await turn(3, 1);
    await turn(4, 0);
    await turn(4, 0);
    assert.deepEqual(events.map(({ event }) => event.eventId), [
      instanceId, instanceId + ":flood:turn:2:0:caster", instanceId + ":flood:action:back",
      instanceId + ":flood:turn:4:0:caster",
    ]);
    for (const { event, destination } of events) {
      assert.equal(destination, "ALL");
      assert.deepEqual(event.targetIds, []);
      assert.equal(event.layers.length, 1);
      const [wave] = event.layers;
      assert.equal(wave.effect.asset, "/vfx/s-water-swell-A.webm");
      if (event.eventId !== instanceId) {
        assert.equal(wave.delay, 0);
        assert.deepEqual(wave.center, { x: 2060, y: 2120 });
      }
    }
  } finally {
    unmountStaticSpellZoneController();
    sdk.broadcast.sendMessage = send;
    if (observe) sdk.scene.onMetadataChange = observe;
    else delete sdk.scene.onMetadataChange;
  }
});
