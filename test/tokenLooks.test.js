// VFX-D1 / VFX-D2: unit and runtime tests for temporary token portrait looks (Invisibility, Greater Invisibility,
// Cloak of Shadows, Invisible condition) synchronized with p-fade-A / out-fade-A and cleared on Undo.
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { ID } from "../src/constants.js";
import {
  buildSceneTokenLooks,
  tokenLookKindForItem,
  visualTransitionCueFromEvent,
  TOKEN_LOOK_LEAD_MS,
  TOKEN_LOOK_TRANSITION_MS,
} from "../src/tokenLooksCore.js";
import { EMBERS_MATCHED_VISUAL_CHANNEL, ownMatchedVisual } from "../src/embersMatchedVisualCore.js";

const META = `${ID}/meta`;
const SPELLS = `${ID}/spells`;

test("VFX-D1: detects invisible look from spells, Cloak of Shadows, and Invisible condition", () => {
  assert.equal(tokenLookKindForItem({
    id: "t1", layer: "CHARACTER", metadata: { [META]: { [SPELLS]: [{ spellId: "invisibility" }] } },
  }), "invisible");
  assert.equal(tokenLookKindForItem({
    id: "t2", layer: "CHARACTER", metadata: { [META]: { [SPELLS]: [{ spellId: "greater-invisibility" }] } },
  }), "invisible");
  assert.equal(tokenLookKindForItem({
    id: "t3", layer: "CHARACTER", metadata: { [META]: {
      conditions: { version: 2, instances: [{ id: "c1", condition: "Invisibile", active: true }] },
    } },
  }), "invisible");
  assert.equal(tokenLookKindForItem({
    id: "t4", layer: "CHARACTER", metadata: { [META]: {
      classFeatureState: { instances: [{ instanceId: "f1", featureId: "chierico-dominio-dell-inganno-incanalare-divinita-manto-di-ombre" }] },
    } },
  }), "invisible");
  // Attachments and non-character items never get a portrait look.
  assert.equal(tokenLookKindForItem({
    id: "att", layer: "ATTACHMENT", attachedTo: "t1", metadata: { [META]: { [SPELLS]: [{ spellId: "invisibility" }] } },
  }), null);
  assert.equal(tokenLookKindForItem({
    id: "t5", layer: "CHARACTER", metadata: { [META]: { [SPELLS]: [{ spellId: "bless" }] } },
  }), null);
});

test("VFX-D2: visualTransitionCueFromEvent aligns enter/exit with p-fade-A / out-fade-A accents and clears on Undo", () => {
  const startCue = visualTransitionCueFromEvent({
    type: "embers-matched",
    mode: "start",
    spellId: "invisibility",
    targetIds: ["t1"],
    startAt: 1000,
    layers: [{ effectId: "ti-invisibility-0", delay: 0, targetId: "t1", effect: { accentMs: 20 * 1000 / 30 } }],
  }, 1000);
  assert.equal(startCue?.type, "cue");
  assert.equal(startCue?.kind, "invisible");
  assert.equal(startCue?.mode, "start");
  assert.deepEqual(startCue?.targetIds, ["t1"]);
  assert.equal(startCue?.at, Math.round(1000 + (20 * 1000 / 30) - TOKEN_LOOK_LEAD_MS));
  assert.equal(startCue?.durationMs, TOKEN_LOOK_TRANSITION_MS);

  const endCue = visualTransitionCueFromEvent({
    type: "embers-matched",
    mode: "end",
    spellId: "invisibility",
    targetIds: ["t1"],
    startAt: 5000,
    layers: [{ effectId: "ti-invisibility-1", delay: 0, targetId: "t1", effect: { accentMs: 27 * 1000 / 30 } }],
  }, 5000);
  assert.equal(endCue?.mode, "end");
  assert.equal(endCue?.at, Math.round(5000 + (27 * 1000 / 30) - TOKEN_LOOK_LEAD_MS));

  assert.deepEqual(visualTransitionCueFromEvent({ type: "embers-matched-undo" }, 6000), { type: "undo" });
  assert.equal(visualTransitionCueFromEvent({ type: "embers-matched", spellId: "bless", layers: [] }, 6000), null);
});

test("VFX-D2: buildSceneTokenLooks applies timed enter, immediate steady state, timed exit, and instant Undo", () => {
  const tokenInvis = { id: "t1", layer: "CHARACTER", metadata: { [META]: { [SPELLS]: [{ spellId: "invisibility" }] } } };
  const tokenNormal = { id: "t1", layer: "CHARACTER", metadata: { [META]: { [SPELLS]: [] } } };

  // Enter with cue: uses cue's at and durationMs.
  const cues = new Map([["t1", { kind: "invisible", mode: "start", at: 1527, durationMs: 320, expiresAt: 3847 }]]);
  assert.deepEqual(buildSceneTokenLooks([tokenInvis], { cues, now: 1100 }), [
    { id: "t1", kind: "invisible", at: 1527, durationMs: 320 },
  ]);

  // Steady / reload / Undo of end (no cue): immediate durationMs: 0.
  assert.deepEqual(buildSceneTokenLooks([tokenInvis], { cues: new Map(), now: 10000 }), [
    { id: "t1", kind: "invisible", durationMs: 0 },
  ]);

  // End with out-fade-A cue: keeps removing:true until at + durationMs.
  const endCues = new Map([["t1", { kind: "invisible", mode: "end", at: 5760, durationMs: 320, expiresAt: 8080 }]]);
  assert.deepEqual(buildSceneTokenLooks([tokenNormal], { cues: endCues, now: 5100 }), [
    { id: "t1", kind: "invisible", at: 5760, durationMs: 320, removing: true },
  ]);
  assert.deepEqual(buildSceneTokenLooks([tokenNormal], { cues: endCues, now: 6200 }), []);
});

test("VFX-D1 runtime: mounts on VTT host 1.57, reacts to scene changes, clips and Undo, and unmounts cleanly", async () => {
  const itemListeners = new Set();
  const broadcastListeners = new Map();
  let items = [
    { id: "hero", layer: "CHARACTER", metadata: { [META]: { [SPELLS]: [] } } },
  ];
  const offered = [];
  let clock = 2000;

  const sdkStub = {
    onReady() {},
    scene: {
      isReady: async () => true,
      onReadyChange: () => () => {},
      items: {
        getItems: async () => structuredClone(items),
        onChange: (fn) => { itemListeners.add(fn); return () => itemListeners.delete(fn); },
      },
    },
    broadcast: {
      onMessage: (channel, fn) => {
        const set = broadcastListeners.get(channel) || new Set();
        set.add(fn);
        broadcastListeners.set(channel, set);
        return () => set.delete(fn);
      },
    },
  };
  mock.module("@owlbear-rodeo/sdk", { exports: { default: sdkStub } });

  const previousWindow = globalThis.window;
  const vttMode = import.meta.resolve("#platform").endsWith("/src/platform/vtt/index.js");
  if (vttMode) {
    globalThis.window = {
      __tivttHost: {
        contractVersion: "1.57",
        sdk: {},
        capabilities: {},
        clock: () => clock,
        offerTokenLooks: (source, list) => offered.push([source, structuredClone(list)]),
      },
    };
  }
  const { mountTokenLooks, unmountTokenLooks } = await import("../src/tokenLooks.js");
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  try {
    const mounted = mountTokenLooks();
    if (!vttMode) {
      assert.equal(mounted, false, "does not mount on Owlbear");
      return;
    }
    assert.equal(mounted, true);
    await sleep(50);
    assert.deepEqual(offered.at(-1), ["take-initiative", []]);

    // Cast Invisibility: ownMatchedVisual delivers the start cue, then item metadata updates.
    ownMatchedVisual({
      type: "embers-matched",
      mode: "start",
      spellId: "invisibility",
      targetIds: ["hero"],
      startAt: 2000,
      layers: [{ effectId: "ti-invisibility-0", delay: 0, targetId: "hero", effect: { accentMs: 667 } }],
    });
    items = [{ id: "hero", layer: "CHARACTER", metadata: { [META]: { [SPELLS]: [{ spellId: "invisibility", instanceId: "inv-1" }] } } }];
    for (const fn of itemListeners) fn(items);
    await sleep(60);
    const afterCast = offered.at(-1)[1];
    assert.equal(afterCast.length, 1);
    assert.equal(afterCast[0].id, "hero");
    assert.equal(afterCast[0].kind, "invisible");
    assert.equal(afterCast[0].at, Math.round(2000 + 667 - TOKEN_LOOK_LEAD_MS));

    // Undo clears cues and drops the look immediately.
    items = [{ id: "hero", layer: "CHARACTER", metadata: { [META]: { [SPELLS]: [] } } }];
    for (const fn of broadcastListeners.get(EMBERS_MATCHED_VISUAL_CHANNEL) || []) {
      fn({ data: { type: "embers-matched-undo" } });
    }
    await sleep(50);
    assert.deepEqual(offered.at(-1), ["take-initiative", []]);

    unmountTokenLooks();
    assert.deepEqual(offered.at(-1), ["take-initiative", null]);
  } finally {
    unmountTokenLooks();
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});
