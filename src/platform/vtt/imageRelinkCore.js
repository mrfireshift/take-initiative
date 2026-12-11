// LA-RL-2: live VTT images have a pair of local addresses (ET-5: or a 5eTools portrait on GitHub and a local one). This
// plan is separate from an Owlbear import.
import { ID } from "../../constants.js";
import {
  isPackedInitiativeCardRegistry, mergeInitiativeCardRegistries, packInitiativeCardRegistryForRoom, ROOM_CARD_ALIAS_FIELD, unpackInitiativeCardRegistryFromRoom,
} from "../../initiativeCardRegistryCore.js";
import { initiativeCardRegistryFromArchive } from "../../initiativeCardArchiveCore.js";
import { ACTOR_ARCHIVE_KIND_CARD_KEY, emptyActorArchiveRecord, withLocalActorArchiveSection } from "../../actorArchiveCore.js";

const HP = ID + "/hpMemory", FACTIONS = ID + "/factionRegistry", CARDS = ID + "/initiativeCards", META = ID + "/meta";
const registries = [HP, FACTIONS, CARDS];
const address = /^\/files\/[0-9a-f]{64}$/;
// ET-5 of the VTT (docs/STUDIO_5ETOOLS_LOCALE.md, ET-D9 (a)): a token's 5eTools portrait on GitHub (5etools-img, any
// mirror and branch) may be the address that moves, to the campaign's file of the same picture.
const fiveToolsToken = /^https:\/\/raw\.githubusercontent\.com\/[^/?#]+\/[^/?#]+\/[^?#]+\/bestiary\/tokens\/[A-Za-z0-9-]{1,24}\/[^/?#]+\.webp$/i;
const object = (value) => !!value && typeof value === "object" && !Array.isArray(value);
const canonical = (value) => JSON.stringify(value, (_key, item) =>
  object(item) ? Object.fromEntries(Object.keys(item).sort().map((key) => [key, item[key]])) : item);
const same = (left, right) => left === right || canonical(left) === canonical(right);
const deferred = (reason) => ({ ok: false, reason });
const conflict = () => { throw new Error("Esistono già dati diversi per questa copia WebP."); };
const valid = ({ pair, roomId, targets } = {}) => typeof roomId === "string" && roomId && Array.isArray(targets)
  && typeof pair?.from === "string" && typeof pair?.to === "string" && (address.test(pair.from) || fiveToolsToken.test(pair.from))
  && address.test(pair.to) && pair.from !== pair.to;

// The portraits of the transformations on a token's pills (mechanics.transformation.portrait), moved: the token wears
// the pill's portrait, so a pill left with the old address would put it back.
function movePillPortraits(meta, pair) {
  const conditions = meta?.conditions;
  const list = Array.isArray(conditions) ? conditions : Array.isArray(conditions?.instances) ? conditions.instances : null;
  if (!list) return meta;
  let changed = false;
  const moved = list.map((instance) => {
    const portrait = instance?.mechanics?.transformation?.portrait;
    const url = moveUrl(portrait?.url, pair);
    if (!object(portrait) || url === portrait.url) return instance;
    changed = true;
    const transformation = { ...instance.mechanics.transformation, portrait: { ...portrait, url } };
    return { ...instance, mechanics: { ...instance.mechanics, transformation } };
  });
  if (!changed) return meta;
  return { ...meta, conditions: Array.isArray(conditions) ? moved : { ...conditions, instances: moved } };
}

function moveUrl(url, { from, to, origin }) {
  if (typeof url !== "string") return url;
  const matches = (prefix) => url === prefix || url.startsWith(prefix + "?") || url.startsWith(prefix + "#");
  if (matches(from)) return to + url.slice(from.length);
  if (origin && matches(origin + from)) return origin + to + url.slice(origin.length + from.length);
  if (url.includes(from)) throw new Error("Un indirizzo del plugin è ambiguo.");
  return url;
}

function moveCardKey(key, pair) {
  return typeof key === "string" && key.startsWith("asset:") ? "asset:" + moveUrl(key.slice(6), pair) : key;
}

function registryData(value, key) {
  const packed = key === CARDS && isPackedInitiativeCardRegistry(value);
  const registry = packed ? unpackInitiativeCardRegistryFromRoom(value) : value ?? {};
  if (!object(registry) || (packed && !Object.keys(registry).length && !same(value, packInitiativeCardRegistryForRoom({})))) {
    throw new Error("Il registro del plugin non è leggibile.");
  }
  return { packed, registry };
}

function registryChanges(registry, key, pair) {
  const changes = [];
  for (const [name, entry] of Object.entries(registry)) {
    const separator = key === HP ? name.lastIndexOf("||") : -1;
    const renamed = key === FACTIONS ? moveUrl(name, pair) : key === CARDS ? moveCardKey(name, pair)
      : separator < 0 ? name : name.slice(0, separator + 2) + moveUrl(name.slice(separator + 2), pair);
    const alias = key === CARDS && object(entry) ? moveCardKey(entry[ROOM_CARD_ALIAS_FIELD], pair) : undefined;
    const next = alias !== undefined && alias !== entry[ROOM_CARD_ALIAS_FIELD] ? { ...entry, [ROOM_CARD_ALIAS_FIELD]: alias } : entry;
    if (alias === renamed) continue;
    if (renamed !== name || next !== entry) changes.push({ name, renamed, next });
  }
  return changes;
}

function moveRegistry(value, key, pair) {
  const { packed, registry } = registryData(value, key);
  const changes = registryChanges(registry, key, pair);
  if (!changes.length) return value;
  const out = { ...registry };
  for (const { name, renamed, next } of changes) {
    const existingAlias = key === CARDS && out[renamed]?.[ROOM_CARD_ALIAS_FIELD] === name;
    if (renamed !== name && Object.hasOwn(out, renamed) && !existingAlias && !same(out[renamed], next)) conflict();
    if (renamed !== name) delete out[name];
    out[renamed] = next;
  }
  return packed ? packInitiativeCardRegistryForRoom(out) : out;
}

// Local fallbacks are shared by all campaigns that use this browser. Promote only the affected keys into the current
// room's registry. A different existing value is a collision, including one in a local fallback for the copy.
function promoteLocalRegistry(query, edits, key, text) {
  const source = registryData(JSON.parse(text), key).registry;
  const changes = registryChanges(source, key, query.pair);
  if (!changes.length) return;
  const room = query.targets.find((target) => target.col === "room");
  if (!room) throw new Error("La campagna è cambiata. Riprova.");
  const slot = edits.findIndex((edit) => edit.col === "room" && edit.key === key);
  const { packed, registry } = registryData(edits[slot]?.value ?? room.metadata[key], key);
  const next = { ...registry };
  for (const { name, renamed, next: value } of changes) {
    if (Object.hasOwn(next, renamed) && !same(next[renamed], value)) conflict();
    if (name !== renamed && Object.hasOwn(source, renamed) && !same(source[renamed], value)) conflict();
    next[renamed] = value;
  }
  if (same(next, registry)) return;
  const edit = { col: room.col, id: room.id, key, value: packed ? packInitiativeCardRegistryForRoom(next) : next };
  if (slot < 0) edits.push(edit);
  else edits[slot] = edit;
}

export function prepareImageRelinkEdits(query) {
  if (!query || !valid(query)) return deferred("Indirizzo WebP non valido.");
  const edits = [];
  try {
    for (const { col, id, metadata } of query.targets) {
      if (!object(metadata)) continue;
      for (const [key, old] of Object.entries(metadata)) {
        let value = old;
        if (col === "room" && registries.includes(key)) value = moveRegistry(old, key, query.pair);
        if (col === "item" && key === META) {
          const saved = old?.transformationTokenBefore;
          const url = moveUrl(saved?.image?.url, query.pair);
          if (url !== saved?.image?.url) {
            value = { ...old, transformationTokenBefore: { ...saved, image: { ...saved.image, url, mime: "image/webp" } } };
          }
          value = movePillPortraits(value, query.pair);
        }
        if (value !== old) edits.push({ col, id, key, value });
      }
    }
    return { ok: true, edits };
  } catch (error) {
    return deferred(error.message);
  }
}

function ensureCardDestinations(query, records, local) {
  const room = query.targets.find((target) => target.col === "room");
  const registry = mergeInitiativeCardRegistries(
    local, initiativeCardRegistryFromArchive(records), registryData(room?.metadata[CARDS], CARDS).registry,
  );
  const resolved = (key) => {
    const seen = new Set();
    while (typeof registry[key]?.[ROOM_CARD_ALIAS_FIELD] === "string" && !seen.has(key)) {
      seen.add(key);
      key = registry[key][ROOM_CARD_ALIAS_FIELD];
    }
    return registry[key];
  };
  for (const key of Object.keys(registry)) {
    const next = moveCardKey(key, query.pair);
    if (next === key || !Object.hasOwn(registry, next)) continue;
    const source = resolved(key), destination = resolved(next);
    if (!source || !destination || !same(source.profile ?? source, destination.profile ?? destination)) conflict();
  }
}

function archiveRelink(records, pair) {
  const byKey = new Map(records.map((record) => [record.kind + "|" + record.id, record]));
  const owners = new Map();
  const claim = (key, owner) => {
    if (typeof key !== "string") return;
    if (!owners.has(key)) owners.set(key, new Set());
    owners.get(key).add(owner);
  };
  for (const record of records) {
    const owner = record.kind + "|" + record.id;
    if (record.kind === ACTOR_ARCHIVE_KIND_CARD_KEY) claim(record.id, owner);
    const keys = record.sections?.card?.value?.keys;
    if (Array.isArray(keys)) for (const key of keys) claim(key, owner);
  }
  const edits = [];
  for (const record of records) {
    const card = record.sections?.card?.value;
    if (!object(card)) continue;
    const id = record.kind === ACTOR_ARCHIVE_KIND_CARD_KEY ? moveCardKey(record.id, pair) : record.id;
    const keys = Array.isArray(card.keys) ? card.keys.map((key) => moveCardKey(key, pair)) : card.keys;
    const addKeys = Array.isArray(keys) && !same(keys, card.keys);
    if (id === record.id && !addKeys) continue;
    const owner = record.kind + "|" + id;
    const claimed = [
      ...(id !== record.id ? [id] : []),
      ...(addKeys ? keys.filter((key, index) => key !== card.keys[index]) : []),
    ];
    for (const key of claimed) {
      if ([...(owners.get(key) ?? [])].some((other) => other !== owner)) conflict();
      claim(key, owner);
    }
    const before = byKey.get(record.kind + "|" + id)?.sections?.card?.value;
    const value = addKeys ? { ...card, keys: id === record.id ? [...new Set([...card.keys, ...keys])] : [...new Set(keys)] } : card;
    if (id !== record.id && before !== undefined && !same(before, value)) conflict();
    edits.push({ id, kind: record.kind, name: record.name, value });
  }
  return edits;
}

// Prepare room-scoped archive aliases before the replica changes. The original address stays usable if the host
// abandons the relink. Replica metadata is returned as a patch and committed by the host.
export async function performImageRelink(query, { roomId, storage, store, sync, useLocalFallbacks = true }, signal) {
  const plan = prepareImageRelinkEdits(query);
  if (!plan.ok) return plan;
  const current = () => !signal?.aborted && roomId() === query.roomId;
  const stale = () => deferred("La campagna è cambiata. Riprova.");
  try {
    if (!current()) return stale();
    if (sync && !(await sync())?.ok) return deferred("L’archivio del plugin non risponde.");
    if (!current()) return stale();
    const local = [];
    let localCards;
    for (const key of useLocalFallbacks ? registries : []) {
      const storageKey = key + "/local";
      const before = storage.getItem(storageKey);
      if (before === null) continue;
      if (key === CARDS) localCards = registryData(JSON.parse(before), key).registry;
      promoteLocalRegistry(query, plan.edits, key, before);
      local.push({ storageKey, before });
    }
    let archive;
    await store.updateRoomCards(query.roomId, (records) => {
      if (!current()) throw new Error("La campagna è cambiata. Riprova.");
      ensureCardDestinations(query, records, localCards);
      archive = archiveRelink(records, query.pair);
      return archive.flatMap((edit) => {
        const record = records.find(({ kind, id }) => kind === edit.kind && id === edit.id)
          ?? emptyActorArchiveRecord({ roomId: query.roomId, ...edit });
        const next = withLocalActorArchiveSection(record, "card", edit.value, { name: edit.name });
        return next.changed ? [next.record] : [];
      });
    });
    if (sync && archive.length) {
      const summary = await sync();
      if (!summary?.ok || summary.pending > 0) return deferred("Sincronizza l’archivio del plugin e riprova.");
      const confirmed = await store.list(query.roomId);
      ensureCardDestinations(query, confirmed, localCards);
      archiveRelink(confirmed, query.pair);
      for (const edit of archive) {
        const card = confirmed.find((record) => record.kind === edit.kind && record.id === edit.id)?.sections?.card;
        if (!card || card.dirty || !same(card.value, edit.value)) return deferred("L’archivio del plugin è cambiato. Riprova.");
      }
    }
    if (!current()) return stale();
    for (const { storageKey, before } of local) {
      if (storage.getItem(storageKey) !== before) return deferred("La memoria locale del plugin è cambiata. Riprova.");
    }
    return plan;
  } catch (error) {
    if (error?.message === "Esistono già dati diversi per questa copia WebP." || error?.message === "Un indirizzo del plugin è ambiguo.") return deferred(error.message);
    return deferred("Impossibile aggiornare la memoria del plugin.");
  }
}
