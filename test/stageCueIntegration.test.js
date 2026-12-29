import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { platformName } from "#platform";
const { buildSpellUnifiedPanelContract } = await import("../src/spellUnifiedPanelCore.js");
const { buildSpellAreaResolutionCommand } = await import("../src/spellAreaResolutionCommandCore.js");
const { executeSpellAreaResolution } = await import("../src/spellAreaResolutionExecutor.js");
const { emitFireballVisual } = await import("../src/fireballVisualRenderer.js");

test("A7: the actual Fireball transaction and renderer, failed write, undo and hidden caster", async t => {
  const seen = [];
  const previous = globalThis.window;
  t.after(() => {
    cleanup();
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  globalThis.window = { __tivttHost: { contractVersion: "1.63", sdk, clock: () => Date.now(), reportStageCue: cue => seen.push(cue) } };
  await reset([token("mage", { attitude: "pc" }), token("target")]);
  const cast = async (commandId, overrides = {}) => {
    const spellId = "fireball", casterId = "mage", slotLevel = 3;
    const contract = buildSpellUnifiedPanelContract({ spellId, phase: "cast", castContext: { slotLevel } });
    const command = buildSpellAreaResolutionCommand({ contract, commandId, spellId, phase: "cast", casterId, slotLevel,
      placement: { status: "confirmed", spellId, ruleId: "fireball:cast", casterId,
        preview: { start: { x: 0, y: 0 }, end: { x: 150, y: 0 }, dpi: 150, radius: 600, targetIds: ["target"] } },
      outcomes: { target: "failed" }, hpAmount: 7, validateSpatial: false });
    assert.equal(command.valid, true);
    let dispatch;
    const outcome = await executeSpellAreaResolution(command, {
      getItems: sdk.scene.items.getItems, updateItems: sdk.scene.items.updateItems,
      currentSceneEpoch, isCurrent: () => true, syncHPVisuals: async () => {},
      emitFireballVisual: event => dispatch = emitFireballVisual(event),
      withItemMetaHistory: history.withItemMetaHistory, ...overrides,
    });
    // The game transaction deliberately does not wait for the renderer.
    const receipt = await dispatch;
    if (outcome.status === "applied") assert.equal(receipt?.sent, true, JSON.stringify(receipt));
    else assert.equal(dispatch, undefined);
    return outcome;
  };
  assert.equal((await cast("failed", { updateItems: async () => { throw Error("write rejected"); } })).status, "failed");
  assert.deepEqual(seen, []);
  const before = Date.now();
  assert.equal((await cast("public")).status, "applied");
  assert.equal(meta("target").hp, 293);
  if (platformName === "vtt") {
    assert.equal(seen.length, 1);
    assert.equal(seen[0].kind, "vfx");
    assert.equal(seen[0].timbre, "fire");
    assert.ok(seen[0].at > before && seen[0].at < Date.now() + 5000);
    seen.length = 0;
  }
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("target").hp, 300);
  await sdk.scene.items.updateItems(["mage"], ([mage]) => { mage.visible = false; });
  assert.equal((await cast("hidden")).status, "applied");
  assert.deepEqual(seen, []);
});
