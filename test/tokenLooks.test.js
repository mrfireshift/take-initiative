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

test("VFX-D1: detects invisible look from all invisibility spells, ethereal plane, class features, and Invisible condition", () => {
  const CONC = `${ID}/concentration`;
  for (const spellId of ["invisibility", "greater-invisibility", "mislead", "sequester", "etherealness"]) {
    assert.equal(tokenLookKindForItem({
      id: `sp-${spellId}`, layer: "CHARACTER", metadata: { [META]: { [SPELLS]: [{ spellId }] } },
    }), "invisible", `spell ${spellId} triggers invisible look`);
  }
  // Mislead tracked on caster's concentration map
  assert.equal(tokenLookKindForItem({
    id: "mislead-conc", layer: "CHARACTER", metadata: { [META]: {
      [CONC]: { fuorviare: { instanceId: "m1", spellId: "mislead", targets: [] } },
    } },
  }), "invisible");
  // Blink triggers invisible look ONLY while on the Ethereal Plane
  assert.equal(tokenLookKindForItem({
    id: "blink-mat", layer: "CHARACTER", metadata: { [META]: { [SPELLS]: [{ spellId: "blink", castContext: { blink: { plane: "material" } } }] } },
  }), null);
  assert.equal(tokenLookKindForItem({
    id: "blink-eth", layer: "CHARACTER", metadata: { [META]: { [SPELLS]: [{ spellId: "blink", castContext: { blink: { plane: "ethereal" } } }] } },
  }), "invisible");
  // Condition Invisibile
  assert.equal(tokenLookKindForItem({
    id: "t3", layer: "CHARACTER", metadata: { [META]: {
      conditions: { version: 2, instances: [{ id: "c1", condition: "Invisibile", active: true }] },
    } },
  }), "invisible");
  // All class features conferring invisibility
  for (const featureId of [
    "chierico-dominio-dell-inganno-incanalare-divinita-manto-di-ombre",
    "monaco-via-dell-ombra-manto-di-ombre",
    "monaco-corpo-vuoto",
    "warlock-il-signore-fatato-fuga-velata",
    "warlock-suppliche-occulte-tutt-uno-con-le-ombre",
    "ladro-lama-spirituale-velo-psichico",
    "ranger-natures-veil",
  ]) {
    assert.equal(tokenLookKindForItem({
      id: `feat-${featureId}`, layer: "CHARACTER", metadata: { [META]: {
        classFeatureState: { instances: [{ instanceId: "f1", featureId }] },
      } },
    }), featureId.startsWith("monaco-") ? "absent" : "invisible", featureId);
  }
  // One with Shadows reveal cue maps to end transition
  const revealCue = visualTransitionCueFromEvent({
    type: "embers-matched",
    mode: "start",
    spellId: "warlock-suppliche-occulte-tutt-uno-con-le-ombre",
    casterId: "w1",
    targetIds: [],
    startAt: 3000,
    layers: [{ effectId: "f-shadows-open-A", delay: 0, effect: { accentMs: 233 } }],
  }, 3000);
  assert.equal(revealCue?.mode, "end");
  assert.deepEqual(revealCue?.targetIds, ["w1"]);
  // Mislead start cue falls back to casterId when targetIds is empty
  const misleadCue = visualTransitionCueFromEvent({
    type: "embers-matched",
    mode: "start",
    spellId: "mislead",
    casterId: "m1",
    targetIds: [],
    startAt: 4000,
    layers: [{ effectId: "ti-mislead-0", delay: 0, effect: { accentMs: 500 } }],
  }, 4000);
  assert.equal(misleadCue?.mode, "start");
  assert.deepEqual(misleadCue?.targetIds, ["m1"]);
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
  // Measured p-fade-A veil sweep: starts at +220 ms, lasts 680 ms.
  assert.equal(startCue?.at, 1220);
  assert.equal(startCue?.durationMs, 680);

  const endCue = visualTransitionCueFromEvent({
    type: "embers-matched",
    mode: "end",
    spellId: "invisibility",
    targetIds: ["t1"],
    startAt: 5000,
    layers: [{ effectId: "ti-invisibility-1", delay: 0, targetId: "t1", effect: { accentMs: 27 * 1000 / 30 } }],
  }, 5000);
  assert.equal(endCue?.mode, "end");
  // Measured out-fade-A veil sweep: starts at +420 ms, lasts 700 ms.
  assert.equal(endCue?.at, 5420);
  assert.equal(endCue?.durationMs, 700);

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

    // Cast Invisibility (real-world race: metadata updates BEFORE the visual broadcast arrives!).
    items = [{ id: "hero", layer: "CHARACTER", metadata: { [META]: { [SPELLS]: [{ spellId: "invisibility", instanceId: "inv-1" }] } } }];
    for (const fn of itemListeners) fn(items);
    await sleep(60);
    // Must NOT snap to invisible before the clip broadcast arrives!
    assert.deepEqual(offered.at(-1), ["take-initiative", []], "holds normal look while waiting for p-fade-A cue");

    // Visual broadcast arrives 60 ms later: now offers timed transition aligned with p-fade-A.
    clock = 2060;
    ownMatchedVisual({
      type: "embers-matched",
      mode: "start",
      spellId: "invisibility",
      targetIds: ["hero"],
      startAt: 2060,
      layers: [{ effectId: "ti-invisibility-0", delay: 0, targetId: "hero", effect: { accentMs: 667 } }],
    });
    await sleep(60);
    const afterCast = offered.at(-1)[1];
    assert.equal(afterCast.length, 1);
    assert.equal(afterCast[0].id, "hero");
    assert.equal(afterCast[0].kind, "invisible");
    assert.equal(afterCast[0].at, 2060 + 220);
    assert.equal(afterCast[0].durationMs, 680);

    // End Invisibility (metadata clears BEFORE out-fade-A broadcast arrives): holds look briefly until cue arrives.
    clock = 5000;
    items = [{ id: "hero", layer: "CHARACTER", metadata: { [META]: { [SPELLS]: [] } } }];
    for (const fn of itemListeners) fn(items);
    await sleep(60);
    assert.equal(offered.at(-1)[1][0]?.id, "hero", "holds invisible look while waiting for out-fade-A cue");
    clock = 5060;
    ownMatchedVisual({
      type: "embers-matched",
      mode: "end",
      spellId: "invisibility",
      targetIds: ["hero"],
      startAt: 5060,
      layers: [{ effectId: "ti-invisibility-1", delay: 0, targetId: "hero", effect: { accentMs: 900 } }],
    });
    await sleep(60);
    const afterEnd = offered.at(-1)[1];
    assert.equal(afterEnd[0]?.removing, true);
    assert.equal(afterEnd[0]?.at, 5060 + 420);
    assert.equal(afterEnd[0]?.durationMs, 700);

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
