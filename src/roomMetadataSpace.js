// Lot L1a of the VTT's docs/PIANO_FASE_5.md: the room's space. On Owlbear the room metadata stay under 16 kB in all
// (roomMetadataBudget.js), and Take Initiative prunes its own keys to fit. The VTT's host keeps them without a ceiling
// (capability "roomStorageUnlimited"): there the limits are endless and nothing is pruned. The registries, their
// retain functions and the local copies stay the same in both versions; only the ceiling they are given changes.
import { hasCapability } from "#platform";
import {
  ROOM_METADATA_HARD_LIMIT_BYTES,
  ROOM_METADATA_SAFE_LIMIT_BYTES,
} from "./roomMetadataBudget.js";

export const UNLIMITED_ROOM_METADATA_BYTES = Number.MAX_SAFE_INTEGER;

// Whether the host keeps the room metadata without a ceiling: always false on Owlbear and outside the VTT.
export function roomStorageUnlimited(has = hasCapability) {
  return has("roomStorageUnlimited") === true;
}

// The ceilings a room write is planned with. `domainMaxBytes(own)`: a key's own ceiling, endless without a room one.
export function roomMetadataLimits(unlimited = roomStorageUnlimited()) {
  if (unlimited) {
    return Object.freeze({
      unlimited: true,
      safeLimitBytes: UNLIMITED_ROOM_METADATA_BYTES,
      hardLimitBytes: UNLIMITED_ROOM_METADATA_BYTES,
      domainMaxBytes: () => UNLIMITED_ROOM_METADATA_BYTES,
    });
  }
  return Object.freeze({
    unlimited: false,
    safeLimitBytes: ROOM_METADATA_SAFE_LIMIT_BYTES,
    hardLimitBytes: ROOM_METADATA_HARD_LIMIT_BYTES,
    domainMaxBytes: (own) => own,
  });
}
