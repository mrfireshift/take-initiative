// SB-1 and SB-4 of take-initiative-vtt (docs/STUDIO_STATBLOCK_CLIC_CENTRALE.md): the answer to a middle click on a token
// and to the phases of the middle button (src/statblockInspectCore.js), and the platform layer that hands them to the
// host (offerItemInspect and offerItemPeek in src/platform/*/index.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { statblockInspectAnswer, statblockPeekAnswer } from "../src/statblockInspectCore.js";
import * as obr from "../src/platform/obr/index.js";
import * as vtt from "../src/platform/vtt/index.js";

const META = "com.thebigpicture.initiative/meta";
const token = (id, meta) => ({ id, layer: "CHARACTER", metadata: meta === undefined ? {} : { [META]: meta } });
const scene = {
  gnoll: token("gnoll", { attitude: "enemy", initiativeCard: { monster: { source: "5etools", ref: "Gnoll|MM" } } }),
  manual: token("manual", { attitude: "enemy", initiativeCard: { monster: { source: "manual" } } }),
  hero: token("hero", { attitude: "pc", initiativeCard: { monster: { source: "5etools", ref: "Gnoll|MM" } } }),
  tree: token("tree"),
};

test("a middle click opens the stat block of a monster that has one, and nothing for any other token", async () => {
  const opened = [];
  const answer = statblockInspectAnswer({ getItem: async (id) => scene[id] ?? null, open: async (id) => { opened.push(id); return true; } });
  assert.equal(await answer({ id: "gnoll" }), true);
  // SB-D4 (a): a second click opens it again (openStatblockPopout brings an open one to the front, unfolded).
  assert.equal(await answer({ id: "gnoll" }), true);
  for (const id of ["manual", "hero", "tree", "gone", ""]) assert.equal(await answer({ id }), false, id);
  assert.equal(await answer(null), false);
  assert.deepEqual(opened, ["gnoll", "gnoll"]);
});

test("the platform layer: Owlbear takes no answer; the VTT hands it to a host of 1.12 and newer", () => {
  const answer = () => true;
  assert.equal(obr.offerItemInspect(answer), false);
  const previous = globalThis.window;
  try {
    assert.equal(vtt.offerItemInspect(answer), false);
    globalThis.window = { __tivttHost: { contractVersion: "1.11", sdk: {} } };
    assert.equal(vtt.offerItemInspect(answer), false);
    const offered = [];
    globalThis.window = { __tivttHost: { contractVersion: "1.12", sdk: {}, offerItemInspect: (offer) => offered.push(offer) } };
    assert.equal(vtt.offerItemInspect(answer), true);
    assert.equal(vtt.offerItemInspect(null), true);
    assert.deepEqual(offered, [answer, null]);
    globalThis.window = { __tivttHost: { contractVersion: "1.12", sdk: {}, offerItemInspect: () => { throw new Error("no"); } } };
    assert.equal(vtt.offerItemInspect(answer), false);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

function peekHarness(initialMode = "hold") {
  const calls = [];
  const state = { mode: initialMode };
  const answer = statblockPeekAnswer({
    getItem: async (id) => scene[id] ?? null,
    mode: () => state.mode,
    openPeek: async (id, box) => { await new Promise((resolve) => setTimeout(resolve, 5)); calls.push(["peek", id, box.left]); },
    closePeek: async () => { calls.push(["close"]); },
    openPopout: async (id, box) => { calls.push(["popout", id, box.left]); return true; },
  });
  return { answer, calls, state };
}
const box = { left: 100, top: 50, width: 40, height: 40 };

test("SB-D7 hold: the press opens the preview, the release or the cancel closes it, in this order even when quick", async () => {
  const { answer, calls } = peekHarness();
  const opened = answer({ id: "gnoll", phase: "press", box });
  const closed = answer({ id: "gnoll", phase: "release", box });
  assert.equal(await opened, true);
  assert.equal(await closed, true);
  assert.equal(await answer({ id: "gnoll", phase: "press", box }), true);
  assert.equal(await answer({ id: "gnoll", phase: "cancel", box }), true);
  assert.deepEqual(calls, [["peek", "gnoll", 100], ["close"], ["peek", "gnoll", 100], ["close"]]);
});

test("SB-D3: no preview for a PC, a monster without a stat block or a token without a card, and nothing to close", async () => {
  const { answer, calls } = peekHarness();
  for (const id of ["hero", "manual", "tree", "gone"]) {
    assert.equal(await answer({ id, phase: "press", box }), false, id);
    assert.equal(await answer({ id, phase: "release", box }), false, id);
  }
  assert.deepEqual(calls, []);
});

test("SB-D7 click: the release opens the popout beside the token; the press and the cancel do nothing", async () => {
  const { answer, calls, state } = peekHarness("click");
  assert.equal(await answer({ id: "gnoll", phase: "press", box }), false);
  assert.equal(await answer({ id: "gnoll", phase: "release", box }), true);
  assert.equal(await answer({ id: "gnoll", phase: "press", box }), false);
  assert.equal(await answer({ id: "gnoll", phase: "cancel", box }), false);
  assert.equal(await answer({ id: "hero", phase: "release", box }), false);
  assert.deepEqual(calls, [["popout", "gnoll", 100]]);
  // The mode read at the press holds for the gesture: a change while the button is down waits for the next press.
  state.mode = "hold";
  await answer({ id: "gnoll", phase: "press", box });
  state.mode = "click";
  await answer({ id: "gnoll", phase: "release", box });
  assert.deepEqual(calls.slice(1), [["peek", "gnoll", 100], ["close"]]);
});

test("an unknown mode is the default, hold", async () => {
  const { answer, calls } = peekHarness(undefined);
  await answer({ id: "gnoll", phase: "press", box });
  await answer({ id: "gnoll", phase: "release", box });
  assert.deepEqual(calls, [["peek", "gnoll", 100], ["close"]]);
});

test("the platform layer for the phases: Owlbear takes none; the VTT hands them to a host of 1.13 and newer", () => {
  const answer = () => true;
  assert.equal(obr.offerItemPeek(answer), false);
  const previous = globalThis.window;
  try {
    assert.equal(vtt.offerItemPeek(answer), false);
    // A 1.12 host has no phases: the background falls back to offerItemInspect.
    globalThis.window = { __tivttHost: { contractVersion: "1.12", sdk: {}, offerItemInspect: () => {} } };
    assert.equal(vtt.offerItemPeek(answer), false);
    const offered = [];
    globalThis.window = { __tivttHost: { contractVersion: "1.13", sdk: {}, offerItemPeek: (offer) => offered.push(offer) } };
    assert.equal(vtt.offerItemPeek(answer), true);
    assert.equal(vtt.offerItemPeek(null), true);
    assert.deepEqual(offered, [answer, null]);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("SB-5: the window beside a token: Owlbear does without; the VTT asks a host of 1.14 and newer", () => {
  assert.equal(obr.keepWindowBesideItem("peek", "gnoll"), false);
  const previous = globalThis.window;
  try {
    assert.equal(vtt.keepWindowBesideItem("peek", "gnoll"), false);
    globalThis.window = { __tivttHost: { contractVersion: "1.13", sdk: {}, offerItemPeek: () => {} } };
    assert.equal(vtt.keepWindowBesideItem("peek", "gnoll"), false);
    const asked = [];
    globalThis.window = { __tivttHost: { contractVersion: "1.14", sdk: {}, keepWindowBesideItem: (...args) => asked.push(args) } };
    assert.equal(vtt.keepWindowBesideItem("peek", "gnoll"), true);
    assert.equal(vtt.keepWindowBesideItem("peek", null), true);
    assert.deepEqual(asked, [["peek", "gnoll"], ["peek", null]]);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("GG-18 of the VTT: the tracker's view in its window: nothing on Owlbear nor outside a host, the field in the VTT", () => {
  assert.deepEqual(obr.windowView("compact"), {});
  const previous = globalThis.window;
  try {
    assert.deepEqual(vtt.windowView("compact"), {});
    globalThis.window = { __tivttHost: { contractVersion: "1.45", sdk: {} } };
    assert.deepEqual(vtt.windowView("compact"), { view: "compact" });
    assert.deepEqual(vtt.windowView("classic"), { view: "classic" });
    assert.deepEqual(vtt.windowView(""), {});
    globalThis.window = { __tivttHost: { contractVersion: "2.0", sdk: {} } };
    assert.deepEqual(vtt.windowView("compact"), {});
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

