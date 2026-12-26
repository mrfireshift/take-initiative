import { ID } from "./constants.js";
import { canonicalImageUrl, normalizedItemName } from "./factionRegistryCore.js";
import { isMonsterProfileCard } from "./monsterProfileCore.js";

export const ACTOR_PROFILE_ID_FIELD = "actorProfileId";
export const ACTOR_PROFILE_ID_PREFIX = "actor_";
export const ACTOR_META_KEY = `${ID}/meta`;
// docs/STUDIO_RIUNIRE_IDENTITA.md, «PNG ricorrente»: a card with a monster's stat block whose hit points, play state and
// card follow the character across scenes, as a PC's (Ezmerelda, 29/11).
export const FOLLOWS_CHARACTER_FIELD = "followsCharacter";

function plainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function normalizeActorProfileId(value) {
  const id = String(value ?? "").trim();
  if (!id || id.length > 160) return "";
  return id;
}

export function createActorProfileId({
  randomUUID,
  now = Date.now,
  random = Math.random,
} = {}) {
  const uuidFactory = typeof randomUUID === "function"
    ? randomUUID
    : typeof globalThis.crypto?.randomUUID === "function"
      ? () => globalThis.crypto.randomUUID()
      : null;
  if (uuidFactory) {
    const uuid = String(uuidFactory()).trim();
    if (uuid) return `${ACTOR_PROFILE_ID_PREFIX}${uuid}`;
  }

  // crypto.randomUUID è disponibile nei runtime Owlbear correnti. Questo
  // fallback mantiene comunque un'identità non basata sull'item ID quando il
  // plugin viene eseguito in un ambiente più vecchio o nei test.
  const timestamp = Math.max(0, Math.floor(Number(now()) || Date.now())).toString(36);
  const entropy = Math.floor(Math.max(0, Number(random()) || 0) * 0x100000000)
    .toString(36)
    .padStart(7, "0");
  return `${ACTOR_PROFILE_ID_PREFIX}${timestamp}-${entropy}-${Math.random().toString(36).slice(2, 10)}`;
}

export function actorProfileIdFromItem(item, metadataKey = ACTOR_META_KEY) {
  return normalizeActorProfileId(item?.metadata?.[metadataKey]?.[ACTOR_PROFILE_ID_FIELD]);
}

export function actorProfileIdFromProfile(profile) {
  return normalizeActorProfileId(profile?.[ACTOR_PROFILE_ID_FIELD]);
}

export function actorProfileIdFromRegistryEntry(entry) {
  return normalizeActorProfileId(
    entry?.[ACTOR_PROFILE_ID_FIELD]
      || entry?.profile?.[ACTOR_PROFILE_ID_FIELD],
  );
}

export function actorProfileIdForCardSave({
  item = null,
  existingProfile = null,
  value = null,
  registryMatch = null,
  create = createActorProfileId,
} = {}) {
  return actorProfileIdFromItem(item)
    || actorProfileIdFromProfile(existingProfile)
    || normalizeActorProfileId(registryMatch?.actorProfileId)
    || actorProfileIdFromProfile(value)
    || create();
}

export function metadataWithActorProfileId(metadata, actorProfileId) {
  const id = normalizeActorProfileId(actorProfileId);
  if (!id) return plainObject(metadata) ? { ...metadata } : {};
  return {
    ...(plainObject(metadata) ? metadata : {}),
    [ACTOR_PROFILE_ID_FIELD]: id,
  };
}

export function legacyActorIdentityKeys(item) {
  const imageKey = canonicalImageUrl(item);
  const nameKey = normalizedItemName(item);
  return Array.from(new Set([
    imageKey ? `asset:${imageKey}` : "",
    nameKey,
  ].filter(Boolean)));
}

export function legacyActorIdentitySignature(item) {
  return legacyActorIdentityKeys(item).join("\u001f");
}

export function legacyActorAttitude(item) {
  const meta = item?.metadata?.[ACTOR_META_KEY] || {};
  return String(meta.attitude || (meta.inInitiative === true ? "ally" : ""))
    .trim()
    .toLowerCase();
}

export function isLegacyActorMigrationEligible(item) {
  const attitude = legacyActorAttitude(item);
  return attitude === "pc" || attitude === "ally";
}

// docs/STUDIO_CARICAMENTO_FUORI_INIZIATIVA.md, lot K1: a token dragged from Owlbear's bar holds none of the plugin's
// data, not even its faction, so isLegacyActorMigrationEligible leaves it out until it enters the initiative. A bare
// token on the CHARACTER layer (F5: a statue on the PROP layer stays bare), not attached, without identity, faction or
// initiative, is a candidate the relink may link when the actor archive remembers its character as a PC or an ally.
export function isBareActorRelinkCandidate(item) {
  return !!item?.id && item.layer === "CHARACTER" && !item.attachedTo && !actorProfileIdFromItem(item)
    && !legacyActorAttitude(item);
}

// The bare candidates whose character the archive remembers as PC or ally (remembered: item id → faction, as
// rememberedActorAttitudesForItems gives it). Never a monster: monsters are never actors (D1 of the bugfix pass).
export function bareActorRelinkIds(items = [], remembered = new Map()) {
  const factions = remembered instanceof Map ? remembered : new Map();
  return new Set((Array.isArray(items) ? items : [])
    .filter((item) => isBareActorRelinkCandidate(item) && ["pc", "ally"].includes(String(factions.get(item.id) || "")))
    .map((item) => item.id));
}

// A monster's card (an imported stat block) that is not a PC's is never an actor (decision D1 of the bugfix pass): its
// namesakes share the stat block, never an identity or the hit points. A boss without a stat block (Auril and its
// shared hit points) stays one, as a character does. card: the card being saved or read (default: the token's).
// A card with «PNG ricorrente» on (FOLLOWS_CHARACTER_FIELD) is one too, with its stat block.
export function isActorIdentityCandidate(item, card = item?.metadata?.[ACTOR_META_KEY]?.initiativeCard) {
  if (item?.metadata?.[ACTOR_META_KEY]?.sceneClone) return false;
  const attitude = String(item?.metadata?.[ACTOR_META_KEY]?.attitude || "").trim().toLowerCase();
  return attitude === "pc" || card?.[FOLLOWS_CHARACTER_FIELD] === true || !isMonsterProfileCard(card);
}

export function isValidActorIdentityItem(item) {
  return !!item?.id && plainObject(item?.metadata?.[ACTOR_META_KEY]);
}
