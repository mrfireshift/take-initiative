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

test("F3-6: outside a host there are no sources of the pictures", async () => {
  assert.equal(await platform.imageSources(), null);
});
