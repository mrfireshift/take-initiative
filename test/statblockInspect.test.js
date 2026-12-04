// SB-1 of take-initiative-vtt (docs/STUDIO_STATBLOCK_CLIC_CENTRALE.md): the answer to a middle click on a token
// (src/statblockInspectCore.js), and the platform layer that hands it to the host (offerItemInspect in
// src/platform/*/index.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { statblockInspectAnswer } from "../src/statblockInspectCore.js";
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
