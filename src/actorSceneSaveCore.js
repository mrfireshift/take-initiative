// Salvare sul server tutti gli attori della scena (docs/STUDIO_SALVA_ATTORI_SCENA.md), lotto SA1: what «Salva gli attori
// della scena» writes for the open scene's characters, computed here without the SDK. Never over a newer value
// (decision SA-D2): a card only when the registry has none for the character or the token's is newer, with the token's
// date; hit points and play state only as seeds (date 1) for a character that has none. No identity is created (SA-D3).
import { ACTOR_META_KEY, actorProfileIdFromItem, actorProfileIdFromRegistryEntry, isActorIdentityCandidate,
  isLegacyActorMigrationEligible } from "./actorIdentityCore.js";
import { initiativeCardRegistryKeys, resolveInitiativeCardActorMatch } from "./initiativeCardRegistryCore.js";
import { actorStateFromMeta } from "./actorStateArchiveCore.js";
import { maxHpBaseValues } from "./maxHpModifierCore.js";
import { transformationNormalHp } from "./transformationHpCore.js";
import { isAbsentActorVitalsRecord, isValidActorVitalsRecord } from "./actorVitalsCore.js";

function plainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function timestamp(value) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function metaOf(item) {
  return plainObject(item?.metadata?.[ACTOR_META_KEY]) ? item.metadata[ACTOR_META_KEY] : {};
}

function sortItems(items) {
  return [...(Array.isArray(items) ? items : [])].filter((item) => item?.id).sort((a, b) => String(a.id).localeCompare(String(b.id)));
}

// The token's hit points as the registry keeps them (the form's put aside, the pills' bonus taken off), or null.
function baseHitPoints(meta) {
  const own = transformationNormalHp(meta);
  const hp = Math.floor(Number(own?.hp));
  const hpMax = Math.floor(Number(own?.hpMax));
  if (!Number.isFinite(hp) || !Number.isFinite(hpMax) || hp < 0 || hpMax <= 0) return null;
  return maxHpBaseValues({ hp, hpMax }, meta);
}

/**
 * items: the open scene's items (after the relink); cardRegistry: the merged card registry; vitalsRegistry: the merged hit
 * points' registry ({ actors }); archiveRecords: the room archive's records.
 * Returns { characters: [{ actorProfileId, name }], cardWrites: [{ actorProfileId, itemId, keys, updatedAt }],
 * hpSeeds: [{ actorProfileId, hp, hpMax }], vitalsToArchive: [{ actorProfileId, record }], stateSeeds: [{ actorProfileId,
 * state }], noCard: [name], ambiguous: [name] }.
 */
export function actorSceneSavePlan({ items = [], cardRegistry = {}, vitalsRegistry = {}, archiveRecords = [] } = {}) {
  const characters = [];
  const cardWrites = [];
  const hpSeeds = [];
  const vitalsToArchive = [];
  const stateSeeds = [];
  const noCard = [];
  const ambiguous = [];
  const archiveById = new Map((Array.isArray(archiveRecords) ? archiveRecords : [])
    .filter((record) => record?.kind === "actor" && record.id).map((record) => [String(record.id), record]));
  const registry = plainObject(cardRegistry) ? cardRegistry : {};
  const vitals = plainObject(vitalsRegistry?.actors) ? vitalsRegistry.actors : {};
  const seen = new Set();
  for (const item of sortItems(items)) {
    if (item.layer !== "CHARACTER" || item.attachedTo) continue;
    const actorProfileId = actorProfileIdFromItem(item);
    if (!actorProfileId) {
      // Not linked after the relink: a PC or ally without a single card for its name and image.
      if (!isLegacyActorMigrationEligible(item)) continue;
      const match = resolveInitiativeCardActorMatch(registry, item);
      (match.status === "none" ? noCard : ambiguous).push(String(item.name || item.id));
      continue;
    }
    if (!isActorIdentityCandidate(item) || seen.has(actorProfileId)) continue;
    // The character's primary token: the first by id, as the hit points' store reads it.
    seen.add(actorProfileId);
    const meta = metaOf(item);
    characters.push({ actorProfileId, name: String(item.name || "") });
    // Card: the token's, when the registry has none for this character or an older one.
    const card = plainObject(meta.initiativeCard) ? meta.initiativeCard : null;
    if (card) {
      const newest = Object.values(registry)
        .filter((entry) => plainObject(entry) && entry.deleted !== true && actorProfileIdFromRegistryEntry(entry) === actorProfileId)
        .reduce((best, entry) => Math.max(best, timestamp(entry.updatedAt)), 0);
      const tokenAt = timestamp(card.updatedAt);
      if (!newest || tokenAt > newest) {
        cardWrites.push({ actorProfileId, itemId: item.id, keys: initiativeCardRegistryKeys(item), updatedAt: tokenAt || 1 });
      }
    }
    // Hit points: a seed for a character without them; the archive takes the registry's when it lacks them.
    const record = vitals[actorProfileId];
    const archived = archiveById.get(actorProfileId);
    if (isValidActorVitalsRecord(record) || isAbsentActorVitalsRecord(record)) {
      if (!plainObject(archived?.sections?.vitals?.value)) vitalsToArchive.push({ actorProfileId, record });
    } else {
      const base = baseHitPoints(meta);
      if (base) hpSeeds.push({ actorProfileId, hp: base.hp, hpMax: base.hpMax });
    }
    // Play state: a seed for a character without one in the archive.
    if (!plainObject(archived?.sections?.state?.value)) {
      stateSeeds.push({ actorProfileId, state: { ...actorStateFromMeta(meta), updatedAt: 1 } });
    }
  }
  return { characters, cardWrites, hpSeeds, vitalsToArchive, stateSeeds, noCard, ambiguous };
}

// What the panel says after the save (lot SA3).
export function actorSceneSaveText(result = {}) {
  const count = Number(result.characters) || 0;
  const written = (Number(result.cards) || 0) + (Number(result.hpSeeds) || 0) + (Number(result.stateSeeds) || 0)
    + (Number(result.vitalsToArchive) || 0);
  const parts = [count
    ? `${count} ${count === 1 ? "personaggio" : "personaggi"} della scena nell'archivio${written ? `: ${written} ${written === 1 ? "voce scritta" : "voci scritte"}, il resto era già a posto` : ", tutto già a posto"}. Invio al server in corso.`
    : "Nessun personaggio agganciato in questa scena."];
  if (result.noCard?.length) parts.push(`Senza scheda: ${result.noCard.join(", ")} (apri la scheda e salvala).`);
  if (result.ambiguous?.length) parts.push(`Con più schede: ${result.ambiguous.join(", ")} (usa «Personaggi doppi»).`);
  return parts.join(" ");
}
