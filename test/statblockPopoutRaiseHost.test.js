// L4-2 of take-initiative-vtt (docs/PIANO_FASE_5.md): a click on a stat block popout that is not on top. On Owlbear the
// background closes it and opens it again (docs/STUDIO_ORDINE_RIQUADRI.md); in the VTT, with windowManagement, the host
// raises it: no close, no reload. The same file runs in both versions.
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { platformName } from "#platform";

const listeners = new Map();
const opened = [];
const closed = [];
const sdk = {
  onReady(callback) { callback(); },
  room: { id: "stanza" },
  broadcast: {
    onMessage(channel, listener) { (listeners.get(channel) || listeners.set(channel, new Set()).get(channel)).add(listener); return () => {}; },
    async sendMessage(channel, data) {
      const copy = structuredClone(data);
      setTimeout(() => { for (const listener of [...(listeners.get(channel) || [])]) listener({ data: copy }); }, 0);
    },
  },
  popover: {
    async open(options) { opened.push(options.id); },
    async close(id) { closed.push(id); },
    getWidth: async () => 380,
    getHeight: async () => 560,
  },
  viewport: { getWidth: async () => 1600, getHeight: async () => 900 },
};
const storage = new Map();
globalThis.localStorage = { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)), removeItem: (key) => storage.delete(key) };
const raised = [];
const previousWindow = globalThis.window;
globalThis.window = { __tivttHost: { contractVersion: "1.27", sdk: {}, capabilities: { windowManagement: true },
  raiseWindow: (id) => { raised.push(id); return true; } } };
mock.module("@owlbear-rodeo/sdk", { exports: { default: sdk } });
const popouts = await import("../src/statblockPopout.js");
const { statblockPopoutId } = await import("../src/statblockPopoutCore.js");
const tick = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));

test.after(() => { globalThis.window = previousWindow; });

test("a popout asks to come to the front: the host raises it in the VTT, the background reopens it on Owlbear", async () => {
  popouts.mountStatblockPopoutRaiser();
  await popouts.openStatblockPopout("drago");
  await tick();
  storage.set("com.thebigpicture.initiative/statblock-popout-raise-wait", "0");
  opened.length = 0;
  await popouts.requestStatblockPopoutRaise("drago");
  await tick(60);
  if (platformName === "vtt") {
    assert.deepEqual(raised, [statblockPopoutId("drago")]);
    assert.deepEqual(closed, [], "no close, no reload");
    assert.deepEqual(opened, []);
  } else {
    assert.deepEqual(raised, []);
    assert.deepEqual(closed, [statblockPopoutId("drago")]);
    assert.deepEqual(opened, [statblockPopoutId("drago")]);
  }
  assert.equal(popouts.readTopStatblockPopout(), "drago");
});
