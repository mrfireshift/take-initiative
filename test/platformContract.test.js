// The platform layer's contract ("#platform", lotto L0 of the VTT's docs/STUDIO_VTT.md). The same file runs in both
// versions: `npm test` checks the Owlbear implementation, `npm run test:vtt` (condition "vtt") the VTT one. Both must
// keep the same exports and answer the same shape (mirror rule in AGENTS.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as platform from "#platform";
import { CAPABILITY_NAMES, normalizeCapabilities } from "../src/platform/capabilityNames.js";
import { CONTRACT_MAJOR, contractMajor, hostContractError } from "../src/platform/vtt/hostContractCore.js";

// The file "#platform" resolves to under the conditions this process runs with.
const expectedPlatform = import.meta.resolve("#platform").endsWith("/src/platform/vtt/index.js") ? "vtt" : "obr";

test("#platform resolves to the implementation of this configuration", () => {
  assert.equal(platform.platformName, expectedPlatform);
});

test("both implementations export the same names", async () => {
  const obr = await import("../src/platform/obr/index.js");
  const vtt = await import("../src/platform/vtt/index.js");
  assert.deepEqual(Object.keys(obr).sort(), Object.keys(vtt).sort());
  assert.deepEqual(Object.keys(platform).sort(), Object.keys(obr).sort());
});

test("L2 of the VTT: outside a host with addressed messages, sendTo sends nothing and says so", async () => {
  assert.equal(await platform.sendTo({ players: ["p1"], gm: true }, "canale", { a: 1 }), false);
});

test("capabilities name every known capability, as booleans; outside a host all are off", () => {
  const capabilities = platform.capabilities();
  assert.deepEqual(Object.keys(capabilities).sort(), [...CAPABILITY_NAMES].sort());
  for (const name of CAPABILITY_NAMES) {
    assert.equal(capabilities[name], false);
    assert.equal(platform.hasCapability(name), false);
  }
  assert.equal(platform.hasCapability("not-a-capability"), false);
});

test("a capability is on only when the host says exactly true; unknown names are ignored", () => {
  const capabilities = normalizeCapabilities({ fieldWrites: true, dynamicVision: "yes", somethingNew: true });
  assert.equal(capabilities.fieldWrites, true);
  assert.equal(capabilities.dynamicVision, false);
  assert.equal("somethingNew" in capabilities, false);
});

test("the VTT's host must speak the same major version of the contract", () => {
  assert.equal(contractMajor("1.4"), 1);
  assert.equal(contractMajor("v1"), null);
  assert.match(hostContractError(null), /manca l'host/);
  assert.match(hostContractError({ contractVersion: "2.0", sdk: {} }), /contratto 2/);
  assert.match(hostContractError({ contractVersion: `${CONTRACT_MAJOR}.0` }), /API di base/);
  assert.equal(hostContractError({ contractVersion: `${CONTRACT_MAJOR}.3`, sdk: {} }), null);
});

test("TD-1 of the VTT: outside a host with serverDice there are no host's dice (the browser draws)", () => {
  assert.equal(platform.serverDice(), null);
});

test("TD-9 of the VTT: outside a host with boardDice there is no dice board", () => {
  assert.equal(platform.diceBoard(), null);
});

test("TD-D14 of the VTT: outside a host the play mode is the options' (no campaign mode)", () => {
  assert.equal(platform.campaignMode(), null);
  assert.equal(typeof platform.onCampaignModeChange(() => {}), "function");
});

test("TD-4 of the VTT: outside a host with tableDice there is no table screen and no roll to the table", () => {
  assert.equal(platform.canRollToTable(), false);
  assert.equal(platform.tableScreen(), null);
});

test("TD-17 of the VTT: outside a host the table's window is not known", () => {
  assert.equal(platform.tableOpen(), null);
  assert.equal(typeof platform.onTableOpenChange(() => {}), "function");
});

test("F3-6: outside a host there are no sources of the pictures", async () => {
  assert.equal(await platform.imageSources(), null);
});

test("UI-6: outside a host a window is never dragged live; with a host of contract 1.4 it is, step by step", async () => {
  assert.equal(platform.canDragWindow(), false);
  assert.equal(platform.dragWindow("ti/x", { phase: "start", dx: 0, dy: 0 }), false);
  const vtt = await import("../src/platform/vtt/index.js");
  const steps = [];
  const previous = globalThis.window;
  try {
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.3`, sdk: {} } };
    assert.equal(vtt.canDragWindow(), false);
    assert.equal(vtt.dragWindow("ti/x", { phase: "start", dx: 0, dy: 0 }), false);
    globalThis.window.__tivttHost = { contractVersion: `${CONTRACT_MAJOR}.4`, sdk: {}, dragWindow: (id, step) => steps.push([id, step]) };
    assert.equal(vtt.canDragWindow(), true);
    assert.equal(vtt.dragWindow("ti/x", { phase: "move", dx: 3, dy: 4 }), true);
    assert.deepEqual(steps, [["ti/x", { phase: "move", dx: 3, dy: 4 }]]);
    globalThis.window.__tivttHost.dragWindow = () => { throw new Error("gone"); };
    assert.equal(vtt.dragWindow("ti/x", { phase: "end", dx: 3, dy: 4 }), false);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("L4-1 of the VTT: Take Initiative's windows read, followed and raised only with a host of windowManagement", async () => {
  assert.equal(platform.windowState("ti/x"), null);
  assert.equal(platform.raiseWindow("ti/x"), false);
  assert.equal(typeof platform.onWindowChange(() => {}), "function");
  const previous = globalThis.window;
  try {
    // An older host, without the capability: nothing, as on Owlbear.
    const older = await import("../src/platform/vtt/index.js?l4-1-older");
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.26`, sdk: {}, capabilities: {}, windowState: () => ({ id: "ti/x" }), raiseWindow: () => true } };
    assert.equal(older.windowState("ti/x"), null);
    assert.equal(older.raiseWindow("ti/x"), false);
    // A host of 1.27 that offers it.
    const vtt = await import("../src/platform/vtt/index.js?l4-1");
    const listeners = new Set();
    const raised = [];
    globalThis.window = { __tivttHost: {
      contractVersion: `${CONTRACT_MAJOR}.27`, sdk: {}, capabilities: { windowManagement: true },
      windowState: (id) => (id === "ti/x" ? { id, front: true, modal: false, left: 1, top: 2, width: 3, height: 4 } : null),
      onWindowChange: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
      raiseWindow: (id) => { raised.push(id); return id === "ti/x"; },
    } };
    assert.deepEqual(vtt.windowState("ti/x"), { id: "ti/x", front: true, modal: false, left: 1, top: 2, width: 3, height: 4 });
    assert.equal(vtt.windowState("ti/y"), null);
    assert.equal(vtt.raiseWindow("ti/x"), true);
    assert.equal(vtt.raiseWindow("ti/y"), false);
    assert.deepEqual(raised, ["ti/x", "ti/y"]);
    const heard = [];
    const stop = vtt.onWindowChange((change) => heard.push(change));
    for (const listener of listeners) listener({ id: "ti/x", change: "front", extra: 1 });
    stop();
    assert.equal(listeners.size, 0);
    assert.deepEqual(heard, [{ id: "ti/x", change: "front" }]);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("L5-3 of the VTT: the game events go to a host that takes them, and nowhere else", async () => {
  assert.equal(platform.reportGameEvent({ kind: "combat-end" }), false);
  const previous = globalThis.window;
  try {
    const vtt = await import("../src/platform/vtt/index.js?l5-3");
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.31`, sdk: {}, capabilities: {} } };
    assert.equal(vtt.reportGameEvent({ kind: "combat-end" }), false);
    const seen = [];
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.32`, sdk: {}, capabilities: {}, reportGameEvent: (event) => { seen.push(event); } } };
    assert.equal(vtt.reportGameEvent({ kind: "round", round: 2 }), true);
    assert.deepEqual(seen, [{ kind: "round", round: 2 }]);
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.32`, sdk: {}, capabilities: {}, reportGameEvent: () => { throw new Error("no"); } } };
    assert.equal(vtt.reportGameEvent({ kind: "combat-end" }), false);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("FV-10 of the VTT: spatial asks a host that answers, and is unknown elsewhere", async () => {
  assert.equal(platform.spatial.lineOfSight("a", "b"), "unknown");
  assert.deepEqual(platform.spatial.cover("a", "b"), { grade: "unknown", method: "dmg" });
  assert.equal(platform.spatial.clipCells({ x: 0, y: 0 }, [], "movement"), null);
  assert.equal(platform.spatial.zoneHolds("z", []), null);
  const previous = globalThis.window;
  try {
    const vtt = await import("../src/platform/vtt/index.js?fv-10");
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.42`, sdk: {}, capabilities: {} } };
    assert.deepEqual(vtt.spatial.canSee("a", "b"), { sees: "unknown", obscured: "unknown", light: "unknown" });
    const spatial = {
      lineOfSight: (from, to) => (from === "a" && to === "b" ? "no" : "yes"), lineOfEffect: () => "yes", cover: () => ({ grade: "half", method: "dmg" }),
      lightLevelAt: () => "dim", canSee: () => { throw new Error("no"); }, clipCells: () => [1], path: () => undefined,
    };
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.43`, sdk: {}, capabilities: { spatialQueries: true }, spatial } };
    assert.equal(vtt.spatial.lineOfSight("a", "b"), "no");
    assert.deepEqual(vtt.spatial.cover("a", "b"), { grade: "half", method: "dmg" });
    assert.equal(vtt.spatial.lightLevelAt({ x: 0, y: 0 }), "dim");
    assert.deepEqual(vtt.spatial.canSee("a", "b"), { sees: "unknown", obscured: "unknown", light: "unknown" }, "an answer that fails");
    assert.deepEqual(vtt.spatial.clipCells({ x: 0, y: 0 }, [], "spread"), [1]);
    assert.equal(vtt.spatial.path("a", []), null);
    assert.equal(vtt.spatial.zoneHolds("z", [{ x: 0, y: 0 }]), null, "a host older than 1.55");
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("L10-2 of the VTT: the zones' effects go to a host that keeps them, and nowhere else", async () => {
  const effects = [{ kind: "darkness", magical: true, level: 2 }];
  assert.equal(platform.setZoneEffects("zona", effects), false);
  const previous = globalThis.window;
  try {
    const vtt = await import("../src/platform/vtt/index.js?l10-2");
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.41`, sdk: {}, capabilities: {} } };
    assert.equal(vtt.setZoneEffects("zona", effects), false);
    const seen = [];
    const environment = { setEffects: (zone, list) => { seen.push([zone, list]); return zone === "zona"; } };
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.42`, sdk: {}, capabilities: { environmentEffects: true }, environment } };
    assert.equal(vtt.setZoneEffects("zona", effects), true);
    assert.equal(vtt.setZoneEffects("altra", effects), false, "the host did not keep them");
    assert.equal(vtt.setZoneEffects("zona"), true);
    assert.deepEqual(seen, [["zona", effects], ["altra", effects], ["zona", null]]);
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.42`, sdk: {}, capabilities: { environmentEffects: true }, environment: { setEffects: () => { throw new Error("no"); } } } };
    assert.equal(vtt.setZoneEffects("zona", effects), false);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("FV-8 of the VTT: the senses go to a host that takes them, and nowhere else", async () => {
  const senses = [{ id: "nana", darkvision: 18 }];
  assert.equal(platform.offerSenses("take-initiative", senses), false);
  const previous = globalThis.window;
  try {
    const vtt = await import("../src/platform/vtt/index.js?fv-8");
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.40`, sdk: {}, capabilities: {} } };
    assert.equal(vtt.offerSenses("take-initiative", senses), false);
    const seen = [];
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.41`, sdk: {}, capabilities: { dynamicVision: true }, offerSenses: (source, list) => { seen.push([source, list]); } } };
    assert.equal(vtt.offerSenses("take-initiative", senses), true);
    assert.equal(vtt.offerSenses("take-initiative"), true);
    assert.deepEqual(seen, [["take-initiative", senses], ["take-initiative", null]]);
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.41`, sdk: {}, capabilities: {}, offerSenses: () => { throw new Error("no"); } } };
    assert.equal(vtt.offerSenses("take-initiative", senses), false);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("L6-0 of the VTT: the decorations go to a host that takes them, and nowhere else", async () => {
  const bar = [{ id: "fg", attachedTo: "drago", type: "SHAPE", offset: { x: -50, y: 60 } }];
  assert.equal(platform.offerDecorations("hp", bar), false);
  const previous = globalThis.window;
  try {
    const vtt = await import("../src/platform/vtt/index.js?l6-0");
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.33`, sdk: {}, capabilities: {} } };
    assert.equal(vtt.offerDecorations("hp", bar), false);
    const seen = [];
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.34`, sdk: {}, capabilities: { tokenDecorations: true }, offerDecorations: (source, list) => { seen.push([source, list]); } } };
    assert.equal(vtt.offerDecorations("hp", bar), true);
    assert.equal(vtt.offerDecorations("hp"), true);
    assert.deepEqual(seen, [["hp", bar], ["hp", null]]);
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.34`, sdk: {}, capabilities: {}, offerDecorations: () => { throw new Error("no"); } } };
    assert.equal(vtt.offerDecorations("hp", bar), false);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("VFX-D1 (1.57): portrait looks go to a host that takes them, and nowhere else", async () => {
  const looks = [{ id: "elfo", kind: "invisible", at: 1000, durationMs: 320 }];
  assert.equal(platform.offerTokenLooks("take-initiative", looks), false);
  const previous = globalThis.window;
  try {
    const vtt = await import("../src/platform/vtt/index.js?vfx-d1");
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.56`, sdk: {}, capabilities: {} } };
    assert.equal(vtt.offerTokenLooks("take-initiative", looks), false);
    const seen = [];
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.57`, sdk: {}, capabilities: {}, offerTokenLooks: (source, list) => { seen.push([source, list]); } } };
    assert.equal(vtt.offerTokenLooks("take-initiative", looks), true);
    assert.equal(vtt.offerTokenLooks("take-initiative"), true);
    assert.deepEqual(seen, [["take-initiative", looks], ["take-initiative", null]]);
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.57`, sdk: {}, capabilities: {}, offerTokenLooks: () => { throw new Error("no"); } } };
    assert.equal(vtt.offerTokenLooks("take-initiative", looks), false);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("L9-2 of the VTT: the host's measures only from a host that offers them", async () => {
  assert.equal(await platform.hostMeasures(), null);
  const previous = globalThis.window;
  try {
    const vtt = await import("../src/platform/vtt/index.js?l9-2");
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.28`, sdk: {}, capabilities: {} } };
    assert.equal(await vtt.hostMeasures(), null);
    const measures = { at: "2026-12-11T10:00:00.000Z", roundTripMs: 12, changeToDrawMs: { last: 9, p50: 8, p95: 30, samples: 40 }, memoryMB: 120 };
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.29`, sdk: {}, capabilities: {}, measures: async () => measures } };
    assert.deepEqual(await vtt.hostMeasures(), measures);
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.29`, sdk: {}, capabilities: {}, measures: async () => { throw new Error("no"); } } };
    assert.equal(await vtt.hostMeasures(), null);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("GG-18 of the VTT: outside a host the tracker's view adds nothing to its window", () => {
  assert.deepEqual(platform.windowView("compact"), {});
  assert.deepEqual(platform.windowView(""), {});
});
