// The VTT's implementation of Take Initiative's platform layer ("#platform" with the "vtt" condition; lotto L0 of the
// VTT's docs/STUDIO_VTT.md). The capabilities come from the host of take-initiative-vtt; outside it (Node tests, a page
// opened by hand) every capability is off, as on Owlbear. Same exports as src/platform/obr/index.js (mirror rule in
// AGENTS.md, checked by test/platformContract.test.js).
import { normalizeCapabilities } from "../capabilityNames.js";
import { findHost, hostContractError } from "./hostContractCore.js";

export const platformName = "vtt";

let cached = null;

export function capabilities() {
  if (cached) return cached;
  const host = findHost();
  const usable = host && !hostContractError(host);
  const resolved = normalizeCapabilities(usable ? host.capabilities : {});
  // Remembered only once a host answered: before it, the next call looks again.
  if (usable) cached = resolved;
  return resolved;
}

export function hasCapability(name) {
  return capabilities()[name] === true;
}
