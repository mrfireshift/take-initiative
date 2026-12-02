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

// Lot F3-6 of the VTT (docs/PIANO_FASE_3.md): the host's list of where the items' pictures came from, so the data
// Take Initiative keys by a picture's address (factions, cards, the memory by name) follow the picture to its address
// in the VTT. { items: [{ from, to }], library: [{ id, to }] }: `from` is the address in Owlbear's backup (a remote
// address or a path in the package), `id` the id of a library entry imported from Owlbear (the id of Owlbear's asset).
// null outside the host or with a host older than contract 1.1.
export async function imageSources() {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.imageSources !== "function") return null;
  try {
    return await host.imageSources();
  } catch {
    return null;
  }
}
