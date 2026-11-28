// Riunire due identità dello stesso personaggio (docs/STUDIO_RIUNIRE_IDENTITA.md), lotto R1: the characters of a room's
// archive that have more than one identity with the same name, and what each identity holds. Pure: the panel reads the
// archive and the scene.
import { ACTOR_ARCHIVE_KIND_ACTOR } from "./actorArchiveCore.js";
import { normalizedItemName } from "./factionRegistryCore.js";
import { actorProfileIdFromItem } from "./actorIdentityCore.js";

function plainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function timestamp(value) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function cardEntryOf(record) {
  const value = record?.sections?.card?.value;
  return plainObject(value) && plainObject(value.entry) && value.entry.deleted !== true ? value.entry : null;
}

// What one identity holds: its card (and when it was saved), its hit points, its play state, its tokens in the scene.
function identitySummary(record, tokensById) {
  const card = cardEntryOf(record);
  const vitals = record?.sections?.vitals?.value;
  const state = record?.sections?.state?.value;
  const hasVitals = plainObject(vitals) && Number.isFinite(Number(vitals.hp)) && Number(vitals.hpMax) > 0;
  return {
    id: String(record.id),
    name: String(card?.name || record.name || "").trim(),
    cardUpdatedAt: timestamp(card?.updatedAt),
    vitals: hasVitals ? { hp: Math.floor(Number(vitals.hp)), hpMax: Math.floor(Number(vitals.hpMax)), updatedAt: timestamp(vitals.updatedAt) } : null,
    hasState: plainObject(state),
    tokens: tokensById.get(String(record.id)) || 0,
  };
}

// Decision R2: the identity proposed to stay is the one that holds the most (hit points, play state, tokens in the
// scene), then the one whose hit points or card are the most recent.
function proposedSurvivor(identities) {
  const score = (identity) => (identity.vitals ? 4 : 0) + (identity.hasState ? 2 : 0) + (identity.tokens ? 1 : 0);
  return [...identities].sort((left, right) => score(right) - score(left)
    || Math.max(right.vitals?.updatedAt || 0, right.cardUpdatedAt) - Math.max(left.vitals?.updatedAt || 0, left.cardUpdatedAt)
    || left.id.localeCompare(right.id))[0].id;
}

/**
 * records: the room's archive records; items: the open scene's items (to count each identity's tokens).
 * Returns [{ name, identities: [{ id, name, cardUpdatedAt, vitals, hasState, tokens }], proposedId }], by name, for the
 * names with more than one identity. A record merged into another (lot R2) is not one.
 */
export function actorIdentityDuplicates(records = [], { items = [] } = {}) {
  const tokensById = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const id = actorProfileIdFromItem(item);
    if (id) tokensById.set(id, (tokensById.get(id) || 0) + 1);
  }
  const groups = new Map();
  for (const record of Array.isArray(records) ? records : []) {
    if (record?.kind !== ACTOR_ARCHIVE_KIND_ACTOR || !record.id) continue;
    if (record?.sections?.card?.value?.mergedInto) continue;
    const identity = identitySummary(record, tokensById);
    const key = normalizedItemName(identity.name);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(identity);
  }
  return [...groups.values()]
    .filter((identities) => identities.length > 1)
    .map((identities) => ({
      name: identities.find((identity) => identity.cardUpdatedAt)?.name || identities[0].name,
      identities: identities.sort((left, right) => left.id.localeCompare(right.id)),
      proposedId: proposedSurvivor(identities),
    }))
    .sort((left, right) => left.name.localeCompare(right.name, "it"));
}

// Lot R1 of docs/STUDIO_RIUNIRE_IDENTITA.md: the characters with more than one identity, as the GM reads them.
function shortId(id) {
  return `…${String(id).slice(-8)}`;
}

function shortTime(at) {
  const date = new Date(Number(at) || 0);
  return Number.isFinite(date.getTime()) && at
    ? date.toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    : "";
}

// Lot R2: what the GM confirms before «Riunisci» (decision R5: no undo, an export first).
export function actorIdentityMergeConfirmText(group, survivorId) {
  const survivor = group?.identities?.find((identity) => identity.id === survivorId);
  if (!survivor) return "";
  const others = group.identities.filter((identity) => identity.id !== survivorId).map((identity) => shortId(identity.id));
  const holds = [survivor.vitals ? `PF ${survivor.vitals.hp}/${survivor.vitals.hpMax}` : "senza PF"];
  if (survivor.hasState) holds.push("stato di gioco");
  return `Resta ${shortId(survivor.id)} (${holds.join(", ")}). ${others.join(", ")} ${others.length === 1 ? "diventa un rimando" : "diventano rimandi"} a lei: chiavi, token della scena e giocatore ricordato passano a ${shortId(survivor.id)}. Non si annulla: prima esporta un file con «Esporta su file». Premi Conferma per riunire.`;
}

export function actorIdentityDuplicateLines(groups = []) {
  if (!groups.length) return ["Nessun personaggio doppio in questa stanza."];
  const lines = [];
  for (const group of groups) {
    lines.push(`${group.name}: ${group.identities.length} identità.`);
    for (const identity of group.identities) {
      const parts = [shortId(identity.id)];
      parts.push(identity.vitals ? `PF ${identity.vitals.hp}/${identity.vitals.hpMax}` : "senza PF");
      if (identity.hasState) parts.push("stato di gioco");
      if (identity.tokens) parts.push(`${identity.tokens} token nella scena`);
      if (identity.cardUpdatedAt) parts.push(`scheda del ${shortTime(identity.cardUpdatedAt)}`);
      if (identity.id === group.proposedId) parts.push("(proposta da tenere)");
      lines.push(`  ${parts.join(" · ")}`);
    }
  }
  return lines;
}
