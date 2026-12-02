// The room's keys the GM's background keeps within the room's space at start-up (compactOwnedRoomMetadata), with how
// each one shrinks. In one place since lot F3-7 of take-initiative-vtt: the campaign import plans with the same list, so
// what it writes into the room is what stays there after the next start-up. Pure.
import { METADATA_OWNERSHIP } from "./metadataKeyScoped.js";
import { retainHPMapWithinByteBudget } from "./hpMemoryRetention.js";
import { retainFactionRegistryWithinByteBudget } from "./factionRegistryCore.js";
import { retainInitiativeCardRegistryWithinByteBudget } from "./initiativeCardRegistryCore.js";
import { retainActorVitalsRegistryWithinByteBudget } from "./actorVitalsCore.js";
import { retainPlayerAssignmentMemoryWithinByteBudget } from "./playerAssignmentMemoryCore.js";

// cardsBudgetBytes: the cards' space, larger with the archive on and a server set (roomCardsBudgetBytes, lot A7c-3);
// undefined for the default one.
export function ownedRoomMetadataBudgetEntries({ cardsBudgetBytes } = {}) {
  return [
    {
      key: METADATA_OWNERSHIP.ACTOR_VITALS.key,
      retain: retainActorVitalsRegistryWithinByteBudget,
    },
    {
      key: METADATA_OWNERSHIP.ROOM_MEMORY.key,
      retain: retainHPMapWithinByteBudget,
    },
    {
      key: METADATA_OWNERSHIP.INITIATIVE_CARDS.key,
      retain: retainInitiativeCardRegistryWithinByteBudget,
      domainMaxBytes: cardsBudgetBytes,
    },
    {
      key: METADATA_OWNERSHIP.REGISTRY.key,
      retain: retainFactionRegistryWithinByteBudget,
    },
    { key: METADATA_OWNERSHIP.ROOM_OPTIONS.key },
    { key: METADATA_OWNERSHIP.SHARED_UI.key },
    { key: METADATA_OWNERSHIP.SPEED_CHECK_CONTROL.key },
    {
      key: METADATA_OWNERSHIP.PLAYER_ASSIGNMENTS.key,
      retain: retainPlayerAssignmentMemoryWithinByteBudget,
    },
  ];
}
