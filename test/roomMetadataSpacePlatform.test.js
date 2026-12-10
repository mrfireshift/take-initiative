// Lot L1a of the VTT's docs/PIANO_FASE_5.md: who says the room has no ceiling. The VTT's host does, with the capability
// "roomStorageUnlimited" on its top window's global; Owlbear never does. Its own file, because the VTT's platform
// remembers the host's capabilities once they answered (src/platform/vtt/index.js). Runs in the two versions.
import test from "node:test";
import assert from "node:assert/strict";

const vttBuild = import.meta.resolve("#platform").endsWith("/src/platform/vtt/index.js");

test("L1a: no ceiling only with the VTT's host saying so", async () => {
  const { roomStorageUnlimited, roomMetadataLimits } = await import("../src/roomMetadataSpace.js");
  // Outside a host (a page opened by hand, these tests): Owlbear's space in both versions.
  assert.equal(roomStorageUnlimited(), false);
  assert.equal(roomMetadataLimits().unlimited, false);

  globalThis.window = {
    __tivttHost: { contractVersion: "1.21", sdk: {}, capabilities: { roomStorageUnlimited: true } },
  };
  try {
    assert.equal(roomStorageUnlimited(), vttBuild);
    assert.equal(roomMetadataLimits().unlimited, vttBuild);
  } finally {
    delete globalThis.window;
  }
});
