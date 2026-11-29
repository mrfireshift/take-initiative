// hpMemory.js
import OBR from "@owlbear-rodeo/sdk";
import { sharedHpHydrationTargets, sharedHpFieldsSnapshot, canApplySharedHpHydration } from "./sharedHpHydrationCore.js";
import { ID } from "./constants.js";
import { actorArchiveEnabled } from "./actorArchiveStore.js";
import { actorProfileIdFromItem } from "./actorIdentityCore.js";
import {
  readSceneItemsSnapshot,
  subscribeSceneItemChanges,
} from "./sceneItemEvents.js";
import { reconcileZeroHPConditionsForItems } from "./hpConditionAutomation.js";
import {
  currentSceneEpoch,
  isCurrentSceneEpoch,
  subscribeSceneEpoch,
} from "./sceneEpoch.js";
import { createSceneEpochTimer } from "./sceneEpochTimerCore.js";
import {
  METADATA_OWNERSHIP,
  writeRoomMetadataKey,
} from "./metadataKeyScoped.js";
import { ROOM_METADATA_DOMAIN_MAX_BYTES } from "./roomMetadataBudget.js";
import { retainHPMapWithinByteBudget } from "./hpMemoryRetention.js";
import { maxHpBaseValues, maxHpEffectiveValuesWithin } from "./maxHpModifierCore.js";
import { transformationStashForMeta } from "./transformationHpCore.js";

let __attSubMounted = false;        // evita doppie subscribe
let __hpApplyBusyEpoch = null;
let __roomHPWriteQueue = Promise.resolve();
let __roomHPFallbackWarned = false;
const __autofillCandidatesByEpoch = new Map();
const __autofillItemsByEpoch = new Map();
const __attitudeItemsByEpoch = new Map();

const ROOM_HP_KEY = `${ID}/hpMemory`; // mappa: { "<name>||<portrait>": { hp, hpMax, t } }
const LOCAL_HP_KEY = `${ID}/hpMemory/local`;
const META_KEY = `${ID}/meta`;      // stesso namespace usato nel plugin
const ROOM_HP_MAX_BYTES = ROOM_METADATA_DOMAIN_MAX_BYTES["room-memory"];

const __attitudeRescanTimer = createSceneEpochTimer({
  isCurrent: isCurrentSceneEpoch,
});
const __hpAutofillTimer = createSceneEpochTimer({
  isCurrent: isCurrentSceneEpoch,
});

subscribeSceneEpoch(({ phase }) => {
  if (phase !== "unload") return;
  __attitudeRescanTimer.cancel();
  __hpAutofillTimer.cancel();
  __autofillCandidatesByEpoch.clear();
  __autofillItemsByEpoch.clear();
  __attitudeItemsByEpoch.clear();
});

// ——— helper: normalizza il "nome base" rimuovendo tutti i prefissi "(n) "
function baseName(raw) {
  const s = String(raw || "Unnamed").trim();
  return s.replace(/^(\(\d+\)\s*)+/, "").trim();
}

// ——— chiave stabile per un PG: baseName + portrait url
function portraitUrlFromItem(item) {
  return String(
    item?.image?.url ||
    item?.image?.src ||
    item?.image?.href ||
    item?.asset?.image?.url ||
    item?.asset?.image?.src ||
    item?.asset?.image?.href ||
    item?.asset?.url ||
    item?.asset?.src ||
    item?.data?.src ||
    item?.src ||
    ""
  ).trim();
}

function memoryKeyFromItem(item) {
  // Trasformazioni (16/11/2026): a token wearing its form's portrait is still its own creature: its key keeps the image
  // the transformation put aside (transformationTokenBefore).
  const ownImage = item?.metadata?.[META_KEY]?.transformationTokenBefore?.image?.url;
  return `${baseName(item?.name)}||${typeof ownImage === "string" && ownImage ? ownImage : portraitUrlFromItem(item)}`;
}

function pcKeyFromItem(item) {
  if (!item) return null;
  // Un token già collegato al nuovo profilo non deve aggiornare né leggere la
  // memoria legacy come seconda fonte concorrente.
  if (actorProfileIdFromItem(item, META_KEY)) return null;
  const meta = item.metadata?.[META_KEY] || {};
  // Il tracker tratta un token in iniziativa senza attitude esplicita come Ally.
  // Manteniamo lo stesso fallback anche per la memoria HP; le attitude esplicite
  // (enemy/neutral) continuano invece a essere escluse.
  const att = String(meta.attitude || (meta.inInitiative === true ? "ally" : ""))
    .trim()
    .toLowerCase();
  if (att !== "pc" && att !== "ally") return null; // memorizziamo personaggi e alleati
  return memoryKeyFromItem(item);
}

function normalizeHPMap(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const normalized = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!key || !entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    normalized[key] = { ...entry };
  }
  return normalized;
}

function hpMemoryTimestamp(entry) {
  return Math.max(
    Math.max(0, Number(entry?.t) || 0),
    Math.max(0, Number(entry?.tAtt) || 0)
  );
}

function mergeHPMaps(...sources) {
  const merged = {};
  for (const source of sources) {
    for (const [key, entry] of Object.entries(normalizeHPMap(source))) {
      const current = merged[key];
      if (!current || hpMemoryTimestamp(entry) >= hpMemoryTimestamp(current)) {
        merged[key] = entry;
      }
    }
  }
  return merged;
}

// Lot A7 of docs/PIANO_ARCHIVIO_ATTORI.md (G1, G3), A7b: with the actor archive on, the memory by name (the tokens never linked) lives in the room only; the old
// copy of the browser, shared by every room, is neither read nor written.
function oldLocalHPCopyRetired() {
  return actorArchiveEnabled();
}

function readLocalHPMap() {
  if (oldLocalHPCopyRetired()) return {};
  try {
    if (typeof localStorage === "undefined") return {};
    return normalizeHPMap(JSON.parse(localStorage.getItem(LOCAL_HP_KEY) || "{}"));
  } catch {
    return {};
  }
}

function writeLocalHPMap(map) {
  if (oldLocalHPCopyRetired()) return true; // as before, a room write that fails does not throw
  try {
    if (typeof localStorage === "undefined") return false;
    localStorage.setItem(LOCAL_HP_KEY, JSON.stringify(normalizeHPMap(map)));
    return true;
  } catch {
    return false;
  }
}

// ——— lettura/scrittura su Room metadata
async function readRoomHPMap(sceneEpoch = currentSceneEpoch()) {
  if (!isCurrentSceneEpoch(sceneEpoch)) return {};
  const md = await OBR.room.getMetadata().catch(() => ({}));
  if (!isCurrentSceneEpoch(sceneEpoch)) return {};
  return mergeHPMaps(readLocalHPMap(), md?.[ROOM_HP_KEY]);
}
async function writeRoomHPMap(
  updater,
  { sceneEpoch = currentSceneEpoch(), isCurrent = isCurrentSceneEpoch } = {},
) {
  if (!isCurrent(sceneEpoch)) return {};
  const write = async () => {
    if (!isCurrent(sceneEpoch)) return {};
    // A failed read gives no snapshot: the writer then reads the room for its budget, as before.
    const md = await OBR.room.getMetadata().catch(() => null);
    if (!isCurrent(sceneEpoch)) return {};
    const prev = mergeHPMaps(readLocalHPMap(), md?.[ROOM_HP_KEY]);
    const next = (typeof updater === "function") ? updater({ ...prev }) : { ...prev, ...(updater || {}) };
    const normalizedNext = normalizeHPMap(next);
    if (!isCurrent(sceneEpoch)) return {};
    const localWritten = writeLocalHPMap(normalizedNext);
    // La copia locale resta completa. La replica Room ha un budget esplicito
    // per non saturare i metadata condivisi e lasciare spazio agli altri domini.
    try {
      // setMetadata fa già merge con gli altri metadata della Room.
      if (!isCurrent(sceneEpoch)) return normalizedNext;
      // Il writer invia soltanto la chiave di memoria Room posseduta.
      await writeRoomMetadataKey(
        OBR.room,
        METADATA_OWNERSHIP.ROOM_MEMORY,
        normalizedNext,
        {
          runtime: "hpMemory",
          metadataSnapshot: md,
          roomBudget: {
            domainMaxBytes: ROOM_HP_MAX_BYTES,
            retain: retainHPMapWithinByteBudget,
          },
        },
      );
      if (!isCurrent(sceneEpoch)) return normalizedNext;
      __roomHPFallbackWarned = false;
    } catch (error) {
      if (!isCurrent(sceneEpoch)) return normalizedNext;
      if (!localWritten) throw error;
      if (!__roomHPFallbackWarned) {
        __roomHPFallbackWarned = true;
        console.warn("[hpMemory] Room metadata unavailable or full; using local fallback:", error?.message || error);
      }
    }
    return normalizedNext;
  };

  // La scansione attitude e il salvataggio HP possono partire quasi insieme.
  // Serializzare il read-modify-write evita di perdere uno dei due aggiornamenti.
  const result = __roomHPWriteQueue.then(write, write);
  __roomHPWriteQueue = result.catch(() => {});
  return result;
}

async function persistRemovedHPItems(items = [], sceneEpoch = currentSceneEpoch()) {
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  const snapshots = [];
  for (const item of items) {
    const key = pcKeyFromItem(item);
    if (!key) continue;

    const meta = item.metadata?.[META_KEY] || {};
    // Trasformazioni, lotto W5d (§5.8): in a form, the creature's own HP, which its pill keeps.
    const own = transformationStashForMeta(meta);
    const hp = Number(own ? own.hp : meta.hp);
    const hpMax = Number(own ? own.hpMax : meta.hpMax);
    if (!Number.isFinite(hp) || !Number.isFinite(hpMax) || hpMax <= 0) continue;
    // CAP-MAXHP (decision M0): the creature without the bonus or reduction of its pills.
    const base = maxHpBaseValues({ hp: Math.max(0, Math.floor(hp)), hpMax: Math.max(0, Math.floor(hpMax)) }, meta);

    snapshots.push({
      key,
      hp: base.hp,
      hpMax: base.hpMax,
      attitude: meta.attitude || null,
    });
  }
  if (!snapshots.length) return;

  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  await writeRoomHPMap((map) => {
    const savedAt = Date.now();
    for (const snapshot of snapshots) {
      const previous = map[snapshot.key] && typeof map[snapshot.key] === "object"
        ? map[snapshot.key]
        : {};
      map[snapshot.key] = {
        ...previous,
        hp: snapshot.hp,
        hpMax: snapshot.hpMax,
        attitude: snapshot.attitude,
        t: savedAt,
      };
    }
    return map;
  }, { sceneEpoch });
}

// Debounce per la scansione delle attitude correnti in scena
function scheduleAttitudeRescan(
  delay = 120,
  sceneEpoch = currentSceneEpoch(),
  items = null,
) {
  if (Array.isArray(items)) __attitudeItemsByEpoch.set(sceneEpoch, items);
  __attitudeRescanTimer.schedule(sceneEpoch, delay, (epoch) =>
    rescanAndPersistAttitudes(epoch, __attitudeItemsByEpoch.get(epoch) || null)
      .catch(() => {})
      .finally(() => __attitudeItemsByEpoch.delete(epoch))
  );
}

// Legge tutti gli item, prende l'attitude presente e la salva come "ultima" in room
async function rescanAndPersistAttitudes(sceneEpoch = currentSceneEpoch(), providedItems = null) {
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  let items = Array.isArray(providedItems) ? providedItems : null;
  if (!items) {
    const sharedSnapshot = readSceneItemsSnapshot(sceneEpoch);
    items = sharedSnapshot.complete ? sharedSnapshot.items : null;
  }
  if (!items) items = await OBR.scene.items.getItems();
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  if (!items || !items.length) return;

  const updates = new Map(); // key -> {attitude}
  for (const it of items) {
    if (actorProfileIdFromItem(it, META_KEY)) continue;
    const meta = it.metadata?.[META_KEY] || {};
    const att = meta?.attitude;
    if (!att || typeof att !== "string" || !att.trim()) continue;

    // Chiave per identità visiva (nome base + portrait) — non filtriamo per "pc":
    const key = memoryKeyFromItem(it);

    if (!key) continue;
    updates.set(key, { attitude: att.trim() });
  }

  if (updates.size === 0) return;

  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  await writeRoomHPMap((m) => {
    for (const [key, payload] of updates) {
      const prev = (m[key] && typeof m[key] === "object") ? m[key] : {};
      // preserva hp/hpMax se già memorizzati; aggiorna SEMPRE attitude e timestamp dedicato
      m[key] = {
        ...prev,
        attitude: String(payload.attitude || "").trim().toLowerCase(),
        tAtt: Date.now(),
      };
    }
    return m;
  }, { sceneEpoch });
}

// ——— API: chiamala una volta in onReady (facoltativa ma pulita)
export async function initHPMemory() {
  // Only the GM reads this memory; a Player tracker rewriting it raced the GM's own writes.
  if (!await isGMAuthorized()) return;
  const sceneEpoch = currentSceneEpoch();
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  // best-effort: assicura che la struttura esista
  await writeRoomHPMap(m => m, { sceneEpoch });
  if (!isCurrentSceneEpoch(sceneEpoch)) return;

  // Monta una sola volta un watcher che aggiorna SEMPRE l'ultima attitude
  if (!__attSubMounted) {
    __attSubMounted = true;
    try {
      subscribeSceneItemChanges(async (event) => {
        const eventEpoch = event?.sceneEpoch ?? currentSceneEpoch();
        if (!isCurrentSceneEpoch(eventEpoch)) return;
        try {
          await persistRemovedHPItems(event.removedItems, eventEpoch);
        } catch (err) {
          console.warn("[hpMemory] removed item save failed:", err?.message || err);
        }
        if (!isCurrentSceneEpoch(eventEpoch)) return;
        scheduleAttitudeRescan(120, eventEpoch, event?.allItems); // debounce breve: 120ms
      }, { filter: (event) => event.flags.hpMemory });
    } catch (err) {
      console.warn("[hpMemory] attitude watcher subscribe failed:", err?.message || err);
    }
  }

  // prima scansione all'avvio (copre lo stato attuale)
  scheduleAttitudeRescan(0, sceneEpoch);
}

// ——— Salva nella memoria gli HP dell’item se è un PG
export async function syncHPBatchToMemory(
  updates = [],
  { sceneEpoch = currentSceneEpoch(), items = [], isCurrent = isCurrentSceneEpoch } = {},
) {
  if (!isCurrent(sceneEpoch)) return;
  const updatesById = new Map();
  for (const update of Array.isArray(updates) ? updates : []) {
    const itemId = String(update?.itemId || "").trim();
    if (!itemId) continue;
    updatesById.set(itemId, {
      itemId,
      remove: update?.remove === true,
      hp: update?.hp,
      hpMax: update?.hpMax,
    });
  }
  if (!updatesById.size) return;

  const itemsById = new Map(
    (Array.isArray(items) ? items : [])
      .filter((item) => item?.id && updatesById.has(item.id))
      .map((item) => [item.id, item]),
  );
  // CAP-MAXHP (decision M0 of 13/11/2026): the memory keeps the creature without the bonus or reduction of its pills, so
  // its values and its pills must come from the same moment. Every caller saves after its command: the token is read as
  // the command left it, because the items passed may be older and the values passed may not be the ones written (Death
  // Ward, a pill that ended with the write). The ones passed stay for a token that cannot be read.
  const liveById = new Map();
  const loadedItems = await OBR.scene.items.getItems([...updatesById.keys()]);
  if (!isCurrent(sceneEpoch)) return;
  for (const item of loadedItems) liveById.set(item.id, item);
  if (!isCurrent(sceneEpoch)) return;

  const memoryUpdates = [];
  for (const update of updatesById.values()) {
    const live = liveById.get(update.itemId);
    const item = live || itemsById.get(update.itemId);
    const key = pcKeyFromItem(item);
    if (!key) continue;
    const meta = item.metadata?.[META_KEY] || {};
    const liveHp = Number(meta.hp);
    const liveHpMax = Number(meta.hpMax);
    const fromToken = !!live && Number.isFinite(liveHp) && Number.isFinite(liveHpMax) && liveHpMax > 0;
    // Trasformazioni, lotto W5d (§5.8): in a form, the creature's own HP, which its pill keeps.
    const own = transformationStashForMeta(meta);
    const hp = Math.max(0, Math.floor(own ? own.hp : fromToken ? liveHp : Number(update.hp) || 0));
    const hpMax = Math.max(0, Math.floor(own ? own.hpMax : fromToken ? liveHpMax : Number(update.hpMax) || 0));
    const base = !update.remove && hpMax > 0 ? maxHpBaseValues({ hp, hpMax }, meta) : { hp, hpMax };
    memoryUpdates.push({
      key,
      remove: update.remove,
      hp: base.hp,
      hpMax: base.hpMax,
      attitude: String(meta.attitude || "").trim().toLowerCase() || null,
    });
  }
  if (!memoryUpdates.length || !isCurrent(sceneEpoch)) return;

  await writeRoomHPMap((m) => {
    const savedAt = Date.now();
    for (const update of memoryUpdates) {
      if (update.remove) {
        delete m[update.key];
        continue;
      }
      const previous = m[update.key] && typeof m[update.key] === "object"
        ? m[update.key]
        : {};
      m[update.key] = {
        ...previous,
        hp: update.hp,
        hpMax: update.hpMax,
        attitude: update.attitude,
        t: savedAt,
      };
    }
    return m;
  }, { sceneEpoch, isCurrent });
}

export async function saveHPToMemoryByItemId(
  itemId,
  hp,
  hpMax,
  { sceneEpoch = currentSceneEpoch() } = {},
) {
  return syncHPBatchToMemory([
    { itemId, hp, hpMax },
  ], { sceneEpoch });
}

// ——— All’avvio della lista: riempi HP mancanti dei PG da memoria (senza toccare i mostri)
export async function removeHPFromMemoryByItemId(
  itemId,
  { sceneEpoch = currentSceneEpoch() } = {},
) {
  return syncHPBatchToMemory([
    { itemId, remove: true },
  ], { sceneEpoch });
}

/**
 * Legge il fallback legacy per la sola fase di migrazione. La funzione non
 * scrive e restituisce dati soltanto per token ancora privi di actorProfileId.
 */
export async function readLegacyHPMemoryForItem(
  item,
  sceneEpoch = currentSceneEpoch(),
) {
  if (!item || actorProfileIdFromItem(item, META_KEY)) return null;
  const key = pcKeyFromItem(item);
  if (!key || !isCurrentSceneEpoch(sceneEpoch)) return null;
  const map = await readRoomHPMap(sceneEpoch);
  const entry = map?.[key];
  if (!entry || !isCurrentSceneEpoch(sceneEpoch)) return null;
  const hp = Math.max(0, Math.floor(Number(entry.hp)));
  const hpMax = Math.max(0, Math.floor(Number(entry.hpMax)));
  if (!Number.isFinite(hp) || !Number.isFinite(hpMax) || hpMax <= 0) return null;
  return {
    hp,
    hpMax,
    updatedAt: Math.max(0, Number(entry.t) || 0),
  };
}

function normalizeAutofillOptions(options) {
  if (Array.isArray(options)) return { items: options, itemsComplete: true };
  return options && typeof options === "object" ? options : {};
}

function candidateIdsFromOptions(options) {
  if (!Array.isArray(options?.candidateIds)) return null;
  return [...new Set(options.candidateIds
    .map((id) => String(id || "").trim())
    .filter(Boolean))];
}

async function isGMAuthorized() {
  const getRole = OBR?.player?.getRole;
  if (typeof getRole !== "function") return true;
  const role = await getRole.call(OBR.player).catch(() => "PLAYER");
  return String(role || "").toUpperCase() === "GM";
}

// Lot Q1: removes from `eligible` ({ item, key }) the tokens the card registry can link; true when it removed some.
async function linkableTokensLeftToTheLink(eligible) {
  try {
    const { actorArchiveEnabled } = await import("./actorArchiveStore.js");
    if (!actorArchiveEnabled()) return false;
    const { readInitiativeCardRegistry } = await import("./initiativeCards.js");
    const { resolveInitiativeCardActorMatch } = await import("./initiativeCardRegistryCore.js");
    const { registry } = await readInitiativeCardRegistry();
    const before = eligible.length;
    for (let index = eligible.length - 1; index >= 0; index -= 1) {
      const { item, key } = eligible[index];
      if (!key) continue;
      if (resolveInitiativeCardActorMatch(registry, item).status === "matched") eligible.splice(index, 1);
    }
    return eligible.length !== before;
  } catch {
    return false;
  }
}

export async function applyHPMemoryToSceneForMissingHP(
  sceneEpoch = currentSceneEpoch(),
  rawOptions = {},
) {
  const options = normalizeAutofillOptions(rawOptions);
  const isCurrent = typeof options.isCurrent === "function"
    ? options.isCurrent
    : isCurrentSceneEpoch;
  if (!isCurrent(sceneEpoch)) return;
  const candidateIds = candidateIdsFromOptions(options);
  if (!await isGMAuthorized()) return;
  if (!isCurrent(sceneEpoch)) return;
  if (__hpApplyBusyEpoch === sceneEpoch) {
    if (candidateIds) scheduleHPMemoryAutofill(50, sceneEpoch, {
      candidateIds,
      items: options.items,
      itemsComplete: options.itemsComplete,
      isCurrent,
    });
    return;
  }
  __hpApplyBusyEpoch = sceneEpoch;
  try {
    let all = Array.isArray(options.items) ? options.items : null;
    if (candidateIds && !candidateIds.length) return;
    if (candidateIds) {
      const knownIds = new Set((all || []).map((item) => String(item?.id || "")));
      const missingIds = candidateIds.filter((id) => !knownIds.has(id));
      if (missingIds.length && options.itemsComplete !== true) {
        const loadedItems = await OBR.scene.items.getItems(missingIds);
        if (!isCurrent(sceneEpoch)) return;
        all = [...(all || []), ...loadedItems];
      }
    }
    if (!all && !candidateIds) {
      const sharedSnapshot = readSceneItemsSnapshot(sceneEpoch);
      all = sharedSnapshot.complete ? sharedSnapshot.items : null;
      if (!all) all = await OBR.scene.items.getItems();
    }
    if (!isCurrent(sceneEpoch)) return;
    const requestedIds = candidateIds ? new Set(candidateIds) : null;
    const eligible = [];

    for (const it of all || []) {
      if (requestedIds && !requestedIds.has(String(it?.id || ""))) continue;
      if (!it || it.layer !== "CHARACTER" || it.attachedTo) continue;
      if (actorProfileIdFromItem(it, META_KEY)) continue;
      const meta = it.metadata?.[META_KEY] || {};
      const hasHP = (meta.hp ?? null) != null || (meta.hpMax ?? null) != null;
      if (hasHP) continue;
      if (meta.sharedHpSourceId) { eligible.push({ item: it, key: null }); continue; }
      const key = pcKeyFromItem(it);
      if (key) eligible.push({ item: it, key });
    }

    if (!eligible.length) return;
    // Lot Q1 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md: with the actor archive on, a token the card registry can link
    // (one card with an identity for its name and image) is left to the link, which gives it the registry's hit points;
    // this write sent back the token's old metadata and wiped the identity just given by another page (29/11).
    if (await linkableTokensLeftToTheLink(eligible)) {
      if (!eligible.length) return;
    }
    const map = await readRoomHPMap(sceneEpoch);
    if (!isCurrent(sceneEpoch)) return;
    let targets = eligible.flatMap(({ item: it, key }) => {
      if (!key) return [{ id: it.id }];
      const memo = map[key];
      if (!memo) return [];
      const nHP = Math.max(0, Math.floor(Number(memo.hp) || 0));
      const nMax = Math.max(0, Math.floor(Number(memo.hpMax) || 0));
      // CAP-MAXHP (decision M0): the memory keeps the creature without its effects; this token adds its own pills'.
      const values = nMax > 0 ? maxHpEffectiveValuesWithin({ hp: nHP, hpMax: nMax }, it.metadata?.[META_KEY]) : { hp: nHP, hpMax: nMax };
      return [{ id: it.id, hp: values.hp, hpMax: values.hpMax, attitude: memo.attitude }];
    });

    if (!targets.length) return;

    const beforeById = new Map((all || []).map(item => [item.id, item]));
    targets = targets.map(target => ({ ...target, expectedFields: sharedHpFieldsSnapshot(beforeById.get(target.id)) }));
    const liveItems = await OBR.scene.items.getItems();
    if (!isCurrent(sceneEpoch)) return;
    const liveById = new Map(liveItems.map(item => [item.id, item]));
    // Lot N3 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md (I3): a token that took its character's identity meanwhile (a
    // token entering initiative, linked by the tracker or the background) has its hit points from the actor registry:
    // the memory by name does not write over them.
    targets = sharedHpHydrationTargets(liveItems, targets.filter(target => liveById.has(target.id)
      && !actorProfileIdFromItem(liveById.get(target.id), META_KEY)
      && JSON.stringify(sharedHpFieldsSnapshot(liveById.get(target.id))) === JSON.stringify(target.expectedFields)));
    if (!targets.length) return;

    if (!isCurrent(sceneEpoch)) return;
    await OBR.scene.items.updateItems(targets.map(t => t.id), (list) => {
      if (!isCurrent(sceneEpoch)) return;
      const draftsById = new Map(list.map(item => [item.id, item]));
      const allowed = new Set(targets.filter(target => canApplySharedHpHydration(target, draftsById)).map(target => target.id));
      for (const it of list) {
        const t = targets.find(x => x.id === it.id);
        if (!t || !allowed.has(it.id) || (!t.sharedHpGuard && actorProfileIdFromItem(it, META_KEY))
          || JSON.stringify(sharedHpFieldsSnapshot(it)) !== JSON.stringify(t.expectedFields)) continue;

        // Meta esistente del plugin
        const prev = it.metadata?.[`${ID}/meta`] || {};

        // Base: aggiorna sempre HP/HPMax
        const nextMeta = {
          ...prev,
          hp: t.hp,
          hpMax: t.hpMax,
        };

    // NEW: ripristina attitude solo se NON c'è già sul token
    // e solo se in memoria è disponibile (t.attitude valorizzata)
        if ((prev.attitude == null || prev.attitude === "") && t.attitude) {
          nextMeta.attitude = t.attitude;
        }

        it.metadata = {
          ...(it.metadata || {}),
          [`${ID}/meta`]: nextMeta,
        };
      }
    });
    if (!isCurrent(sceneEpoch)) return;
    const restored = await OBR.scene.items.getItems(targets.map(target => target.id));
    if (!isCurrent(sceneEpoch)) return;
    targets = targets.filter(target => restored.some(item => item.id === target.id
      && item.metadata?.[META_KEY]?.hp === target.hp && item.metadata?.[META_KEY]?.hpMax === target.hpMax));
    await reconcileZeroHPConditionsForItems(
      targets.map((target) => target.id),
      { sceneEpoch },
    );
    if (!isCurrent(sceneEpoch)) return;

    try {
      const { syncHPBarNow } = await import("./hpbar-items.js");
      if (!isCurrent(sceneEpoch)) return;
      for (const t of targets) syncHPBarNow(t.id, t.hp, t.hpMax);
    } catch {}
  } finally {
    if (__hpApplyBusyEpoch === sceneEpoch) __hpApplyBusyEpoch = null;
  }
}

export function scheduleHPMemoryAutofill(
  delay = 150,
  sceneEpoch = currentSceneEpoch(),
  rawOptions = {},
) {
  const options = normalizeAutofillOptions(rawOptions);
  const candidateIds = candidateIdsFromOptions(options);
  if (candidateIds) {
    const previous = __autofillCandidatesByEpoch.get(sceneEpoch) || new Set();
    for (const id of candidateIds) previous.add(id);
    __autofillCandidatesByEpoch.set(sceneEpoch, previous);
  }
  if (Array.isArray(options.items)) {
    __autofillItemsByEpoch.set(sceneEpoch, {
      items: options.items,
      itemsComplete: options.itemsComplete,
      isCurrent: options.isCurrent,
    });
  }
  __hpAutofillTimer.schedule(sceneEpoch, delay, (epoch) => {
    const candidates = __autofillCandidatesByEpoch.get(epoch);
    const itemSnapshot = __autofillItemsByEpoch.get(epoch);
    __autofillCandidatesByEpoch.delete(epoch);
    __autofillItemsByEpoch.delete(epoch);
    const nextOptions = {
      ...(candidates ? { candidateIds: [...candidates] } : {}),
      ...(itemSnapshot || {}),
    };
    return applyHPMemoryToSceneForMissingHP(epoch, nextOptions).catch(() => {});
  });
}
