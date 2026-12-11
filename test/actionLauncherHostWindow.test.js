// L4-3 of take-initiative-vtt (docs/PIANO_FASE_5.md): in the VTT, with windowManagement, the extension icon asks the host
// whether the tracker is open: no probe of its height, no 750 ms wait, and the stored flag follows the host. On Owlbear
// hostWindowOpen says it does not know (null) and the probe stays (actionLauncherTrackerProbe.test.js).
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { platformName } from "#platform";

const previousWindow = globalThis.window;
let trackerOpen = false;
globalThis.window = { addEventListener: () => {}, __tivttHost: { contractVersion: "1.27", sdk: {}, capabilities: { windowManagement: true },
  windowState: (id) => (id === "tracker" && trackerOpen ? { id, front: true, modal: false, left: 0, top: 0, width: 1, height: 1 } : null) } };

let probes = 0;
let storedOpen = true;
const opens = [];
const marksClosed = [];
let runToggle = null;
mock.module("@owlbear-rodeo/sdk", {
  exports: {
    default: {
      onReady: () => {},
      popover: { getHeight: async () => { probes += 1; return 420; } },
      player: { getRole: async () => "PLAYER" },
      action: { close: async () => {}, onOpenChange: () => () => {}, isOpen: async () => false },
      room: { getMetadata: async () => ({}) },
    },
  },
});
mock.module("../src/trackerPopover.js", {
  namedExports: {
    TRACKER_POPOVER_ID: "tracker",
    isTrackerPopoverOpen: () => storedOpen,
    markTrackerPopoverClosed: () => { marksClosed.push(true); storedOpen = false; },
    setTrackerPopoverOpen: async (open) => { opens.push(open); },
  },
});
mock.module("../src/sceneLifecycle.js", {
  namedExports: {
    createSceneLifecycleAdapter: () => ({ capture: () => ({}), isCurrent: () => true, isReady: () => true, subscribe: () => () => {}, mount: async () => {}, dispose: () => {} }),
  },
});
mock.module("../src/actionLauncherReadinessCore.js", {
  namedExports: {
    createActionLauncherReadinessCoordinator: (options) => {
      runToggle = options.runToggle;
      return { onSceneState: async () => {}, onActionOpenChange: async () => {}, setInitialOpen: async () => {}, dispose: () => {} };
    },
  },
});
await import("../src/action-launcher.js");
const { hostWindowOpen } = await import("../src/hostWindowOpen.js");
const skip = platformName === "vtt" ? false : "solo nella versione per il VTT";

test.after(() => { globalThis.window = previousWindow; });

test("hostWindowOpen: what the host says in the VTT, null (not known) on Owlbear", () => {
  trackerOpen = true;
  assert.equal(hostWindowOpen("tracker"), platformName === "vtt" ? true : null);
  trackerOpen = false;
  assert.equal(hostWindowOpen("tracker"), platformName === "vtt" ? false : null);
});

test("the icon asks the host: a tracker it has not open is opened, though the flag says open; no probe", { skip }, async () => {
  trackerOpen = false;
  storedOpen = true;
  opens.length = 0; marksClosed.length = 0; probes = 0;
  await runToggle();
  assert.deepEqual(opens, [true]);
  assert.equal(marksClosed.length, 1, "the flag follows the host");
  assert.equal(probes, 0);
});

test("the icon asks the host: an open tracker is closed, though the flag says closed; no probe", { skip }, async () => {
  trackerOpen = true;
  storedOpen = false;
  opens.length = 0; marksClosed.length = 0; probes = 0;
  await runToggle();
  assert.deepEqual(opens, [false]);
  assert.equal(probes, 0);
});
