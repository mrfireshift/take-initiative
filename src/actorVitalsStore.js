import OBR from "@owlbear-rodeo/sdk";
import { sharedHpHydrationTargets, canApplySharedHpHydration } from "./sharedHpHydrationCore.js";
import { ID } from "./constants.js";
import {
  actorProfileIdFromItem as tokenActorProfileId,
  isActorIdentityCandidate,
  normalizeActorProfileId,
} from "./actorIdentityCore.js";
import {
  actorVitalsRecordFor,
  isAbsentActorVitalsRecord,
  isValidActorVitalsRecord,
  mergeActorVitalsRegistries,
  normalizeActorVitalsRegistry,
  retainActorVitalsRegistryWithinByteBudget,
  upsertActorVitalsAbsentRecord,
  upsertActorVitalsRecord,
} from "./actorVitalsCore.js";
import {
  METADATA_OWNERSHIP,
  writeRoomMetadataKey,
} from "./metadataKeyScoped.js";
import { ROOM_METADATA_DOMAIN_MAX_BYTES } from "./roomMetadataBudget.js";
import {
  currentSceneEpoch,
  isCurrentSceneEpoch,
  subscribeSceneEpoch,
} from "./sceneEpoch.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { DEATH_SAVES_FIELD } from "./deathSaveCore.js";
import { maxHpBaseValues, maxHpEffectiveValuesWithin } from "./maxHpModifierCore.js";
import { transformationHpPill, transformationNormalHp } from "./transformationHpCore.js";
import { ACTOR_ARCHIVE_KIND_ACTOR, withLocalActorArchiveSection } from "./actorArchiveCore.js";
import { actorArchiveEnabled, createActorArchiveStore, notifyActorArchiveDirty } from "./actorArchiveStore.js";
import {
  ACTOR_VITALS_ARCHIVE_SECTION,
  actorVitalsArchiveAccepts,
  actorVitalsArchiveWrites,
  actorVitalsRegistryFromArchive,
} from "./actorVitalsArchiveCore.js";

export const ACTOR_VITALS_ROOM_KEY = `${ID}/actorVitals`;
export const ACTOR_VITALS_LOCAL_KEY = `${ID}/actorVitals/local`;
export const ACTOR_VITALS_ROOM_MAX_BYTES = ROOM_METADATA_DOMAIN_MAX_BYTES["actor-vitals"];
export const ACTOR_VITALS_AUTHORITIES = Object.freeze({
  GM: "GM",
  PLAYER: "PLAYER",
});

function normalizeAuthority(value) {
  return String(value ?? ACTOR_VITALS_AUTHORITIES.GM).trim().toUpperCase()
    === ACTOR_VITALS_AUTHORITIES.GM
    ? ACTOR_VITALS_AUTHORITIES.GM
    : ACTOR_VITALS_AUTHORITIES.PLAYER;
}

function clone(value) {
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return null;
  }
}

function defaultStorage() {
  return typeof localStorage === "undefined" ? null : localStorage;
}

function readLocalRegistry(storage, key = ACTOR_VITALS_LOCAL_KEY) {
  try {
    if (!storage) return normalizeActorVitalsRegistry({});
    return normalizeActorVitalsRegistry(JSON.parse(storage.getItem(key) || "{}"));
  } catch {
    return normalizeActorVitalsRegistry({});
  }
}

function writeLocalRegistry(storage, value, key = ACTOR_VITALS_LOCAL_KEY) {
  try {
    if (!storage) return false;
    storage.setItem(key, JSON.stringify(normalizeActorVitalsRegistry(value)));
    return true;
  } catch {
    return false;
  }
}

function normalizeHP(value) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? Math.max(0, number) : null;
}

function normalizeHPMax(value) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number > 0 ? number : null;
}

// The token's hit points as the registry keeps them: without the bonus or reduction of its pills (CAP-MAXHP, decision M0
// of 13/11/2026), so saving, the hydration's comparison and the initialization all see the creature as if they ended.
// Trasformazioni, lotto W5d (docs/PIANO_TRASFORMAZIONI.md §5.8): in a form, the creature's own, which its pill keeps.
function validCanonicalHP(item) {
  const meta = item?.metadata?.[`${ID}/meta`] || {};
  const own = transformationNormalHp(meta);
  const hp = normalizeHP(own.hp);
  const hpMax = normalizeHPMax(own.hpMax);
  if (hp === null || hpMax === null) return null;
  return maxHpBaseValues({ hp, hpMax }, meta);
}

function canonicalHPPropertiesAbsent(item) {
  const meta = item?.metadata?.[`${ID}/meta`] || {};
  return !Object.prototype.hasOwnProperty.call(meta, "hp")
    && !Object.prototype.hasOwnProperty.call(meta, "hpMax");
}

function itemId(item) {
  return String(item?.id || "").trim();
}

// The actor whose hit points this token carries across scenes: none for a monster's card that is not a PC's, even when
// its namesakes already share an actorProfileId (decision D1 of the bugfix pass).
function actorProfileIdFromItem(item) {
  return isActorIdentityCandidate(item) ? tokenActorProfileId(item) : "";
}

function sortItems(items) {
  return [...(Array.isArray(items) ? items : [])]
    .filter((item) => item?.id)
    .sort((left, right) => itemId(left).localeCompare(itemId(right)));
}

function primaryItemsByActor(items) {
  const byActor = new Map();
  for (const item of sortItems(items)) {
    const actorProfileId = actorProfileIdFromItem(item);
    if (!actorProfileId || !item?.id) continue;
    if (!byActor.has(actorProfileId)) byActor.set(actorProfileId, item);
  }
  return byActor;
}

function metadataWithCanonicalHP(item, hp, hpMax) {
  const metaKey = `${ID}/meta`;
  const previous = item?.metadata?.[metaKey] && typeof item.metadata[metaKey] === "object"
    ? item.metadata[metaKey]
    : {};
  // CAP-MAXHP (decision M0): the registry keeps the creature without its effects; this token gets back the bonus or
  // reduction of its own pills.
  const effective = maxHpEffectiveValuesWithin({ hp, hpMax }, previous);
  const next = {
    ...previous,
    hp: effective.hp,
    hpMax: effective.hpMax,
  };
  // Hit points above 0 brought from another scene: the creature is no longer dying, its death save tally ends, as
  // with any heal from 0 (deathSaveCore).
  if (effective.hp > 0) delete next[DEATH_SAVES_FIELD];
  return {
    ...(item?.metadata || {}),
    [metaKey]: next,
  };
}

function metadataWithoutCanonicalHP(item) {
  const metaKey = `${ID}/meta`;
  const previous = item?.metadata?.[metaKey] && typeof item.metadata[metaKey] === "object"
    ? item.metadata[metaKey]
    : {};
  const next = { ...previous };
  delete next.hp;
  delete next.hpMax;
  return {
    ...(item?.metadata || {}),
    [metaKey]: next,
  };
}

function canonicalHPFieldsSnapshot(item) {
  const meta = item?.metadata?.[`${ID}/meta`] || {};
  return Object.fromEntries(["hp", "hpMax"].map((field) => [field,
    Object.prototype.hasOwnProperty.call(meta, field)
      ? { present: true, value: meta[field] }
      : { present: false },
  ]));
}

function sameCanonicalHPFields(item, snapshot) {
  const current = canonicalHPFieldsSnapshot(item);
  return ["hp", "hpMax"].every((field) => (
    current[field].present === snapshot?.[field]?.present
    && (!current[field].present || Object.is(current[field].value, snapshot[field].value))
  ));
}

function changedRecordItem(snapshot) {
  return snapshot?.item || snapshot || null;
}

function actorIdsAffectedByEvent(event, candidates) {
  const ids = new Set();
  for (const item of candidates) {
    const actorProfileId = actorProfileIdFromItem(item);
    if (actorProfileId) ids.add(actorProfileId);
  }
  for (const record of Array.isArray(event?.changedRecords) ? event.changedRecords : []) {
    for (const snapshot of [record?.before, record?.after]) {
      const actorProfileId = actorProfileIdFromItem(changedRecordItem(snapshot));
      if (actorProfileId) ids.add(actorProfileId);
    }
  }
  return [...ids].sort((left, right) => left.localeCompare(right));
}

function primaryExplicitlyBecameAbsent(event, actorProfileId, primary) {
  const primaryId = itemId(primary);
  if (!primaryId || !canonicalHPPropertiesAbsent(primary)) return false;
  return (Array.isArray(event?.changedRecords) ? event.changedRecords : []).some((record) => {
    const before = changedRecordItem(record?.before);
    const after = changedRecordItem(record?.after);
    return itemId(after) === primaryId
      && actorProfileIdFromItem(before) === actorProfileId
      && actorProfileIdFromItem(after) === actorProfileId
      && !!validCanonicalHP(before)
      && canonicalHPPropertiesAbsent(after);
  });
}

export function createActorVitalsStore({
  api = OBR.room,
  itemsApi = OBR.scene.items,
  storage = defaultStorage(),
  roomKey = ACTOR_VITALS_ROOM_KEY,
  localKey = ACTOR_VITALS_LOCAL_KEY,
  roomMaxBytes = ACTOR_VITALS_ROOM_MAX_BYTES,
  now = Date.now,
  authority = ACTOR_VITALS_AUTHORITIES.GM,
  getSceneEpoch = currentSceneEpoch,
  isSceneEpochCurrent = isCurrentSceneEpoch,
  subscribeItems = null,
  subscribeEpoch = null,
  logger = console,
  setTimer = setTimeout,
  retryDelayMs = 300,
  sceneRetryDelayMs = 1000,
  // Verifica dei ripristini (docs/STUDIO_VALORI_VECCHI_IN_STANZA.md, 29/11): how long after a restore its write is checked.
  verifyDelayMs = 1500,
  // After a restore, the automatic Privo di sensi follows the restored hit points (null: nothing, as in most tests).
  reconcileZeroHP = null,
  // Trasformazioni, decision G41: a token still in a form whose creature was hurt or healed elsewhere: the form ends and
  // the registry's HP come back, in one command of the coordinator (null: the token is left as it is).
  endTransformations = null,
  // Archivio degli attori, lotto A4: the room's working archive (createActorVitalsArchive), or null. Its read() gives
  // null with the archive switched off in this browser, and then everything here is as before.
  archive = null,
  // Archivio degli attori, lotto A5: after the hit points' restore, the play state of the same tokens
  // (actorStateArchive.js), called with their ids. null: nothing, as in the tests of the hit points.
  restoreState = null,
} = {}) {
  let runtimeAuthority = normalizeAuthority(authority);
  let stopped = false;
  let started = false;
  let roomUnsubscribe = null;
  let itemUnsubscribe = null;
  let epochUnsubscribe = null;
  let storageUnsubscribe = null;
  let latestRegistry = normalizeActorVitalsRegistry({});
  let currentItems = [];
  let reconcileQueue = Promise.resolve();
  let writeQueue = Promise.resolve();
  let queuedWriteCount = 0;
  let lastAcceptedSourceRevision = new Map();
  let lastReconciledEpoch = null;
  let hydratedEpoch = null;
  let hydratedItems = new Map();
  // Lots V2 and N4 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md: the tokens that appeared or got linked whose restore is
  // still waiting (the scene's first restore not done yet, or a restore tried again): they do not save their hit points
  // in the registry until then. The tokens restored with the scene save as ever.
  const awaitingRestore = new Set();

  const canWrite = () => runtimeAuthority === ACTOR_VITALS_AUTHORITIES.GM;

  const getLocal = () => readLocalRegistry(storage, localKey);
  // The archive's part of the last read, for the Room's change events (null: archive off or unreadable).
  let latestArchive = null;

  // Lot A4: the GM's only; null with the archive off, unreadable or missing.
  async function readArchive() {
    if (!archive || !canWrite()) return null;
    latestArchive = await archive.read().catch(() => null);
    return latestArchive;
  }

  const mergeSources = (local, archived, room) => (archived
    ? mergeActorVitalsRegistries(local, archived, room)
    : mergeActorVitalsRegistries(local, room));

  async function readRegistry() {
    const local = getLocal();
    const archived = await readArchive();
    const metadata = await api?.getMetadata?.().catch?.(() => ({})) || {};
    const room = normalizeActorVitalsRegistry(metadata?.[roomKey]);
    latestRegistry = mergeSources(local, archived, room);
    return clone(latestRegistry) || normalizeActorVitalsRegistry({});
  }

  function emitChange(reason, registry) {
    latestRegistry = normalizeActorVitalsRegistry(registry);
    for (const listener of listeners) {
      try {
        listener(clone(latestRegistry), { reason });
      } catch (error) {
        logger?.warn?.("[actorVitals] listener:", error?.message || error);
      }
    }
  }

  const listeners = new Set();

  async function writeRegistry(updater, {
    sceneEpoch = getSceneEpoch(),
    reason = "write",
  } = {}) {
    const write = async () => {
      if (!canWrite() || stopped || !isSceneEpochCurrent(sceneEpoch)) return latestRegistry;
      const local = getLocal();
      const archived = await readArchive();
      // A failed read gives no snapshot: the writer then reads the room for its budget, as before.
      const roomSnapshot = await api?.getMetadata?.().catch?.(() => null) || null;
      const metadata = roomSnapshot || {};
      if (!canWrite() || stopped || !isSceneEpochCurrent(sceneEpoch)) return latestRegistry;
      const previous = mergeSources(local, archived, metadata?.[roomKey]);
      const next = normalizeActorVitalsRegistry(
        typeof updater === "function" ? updater(clone(previous)) : updater,
      );
      if (JSON.stringify(next) === JSON.stringify(previous)) {
        latestRegistry = previous;
        return previous;
      }
      latestRegistry = next;
      if (!canWrite() || stopped || !isSceneEpochCurrent(sceneEpoch)) return latestRegistry;
      const localWritten = writeLocalRegistry(storage, next, localKey);
      if (!canWrite() || stopped || !isSceneEpochCurrent(sceneEpoch)) return next;
      // Lot A4: the records this write changed go to the archive too; the Room is written as before.
      if (archived) {
        await archive.write(actorVitalsArchiveWrites(previous, next, {
          archiveRegistry: archived,
          roomRegistry: metadata?.[roomKey],
        })).catch(() => {});
        if (!canWrite() || stopped || !isSceneEpochCurrent(sceneEpoch)) return next;
      }
      try {
        await writeRoomMetadataKey(
          api,
          { ...METADATA_OWNERSHIP.ACTOR_VITALS, key: roomKey },
          next,
          {
            runtime: "actorVitalsStore",
            metadataSnapshot: roomSnapshot,
            roomBudget: {
              domainMaxBytes: roomMaxBytes,
              retain: retainActorVitalsRegistryWithinByteBudget,
            },
          },
        );
      } catch (error) {
        if (!localWritten) throw error;
        logger?.warn?.("[actorVitals] Room unavailable; local fallback:", error?.message || error);
      }
      if (!canWrite() || stopped || !isSceneEpochCurrent(sceneEpoch)) return next;
      emitChange(reason, next);
      return next;
    };
    queuedWriteCount += 1;
    const result = writeQueue.then(write, write);
    writeQueue = result
      .catch(() => {})
      .finally(() => {
        queuedWriteCount = Math.max(0, queuedWriteCount - 1);
      });
    return result;
  }

  async function refresh(reason = "metadata-change") {
    if (stopped) return latestRegistry;
    const registry = await readRegistry();
    emitChange(reason, registry);
    return registry;
  }

  async function saveCanonicalHP(actorProfileId, hp, hpMax, {
    sceneEpoch = getSceneEpoch(),
    sourceRevision = null,
    force = false,
    // Lot V4 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md (C7): hit points that are only a fallback (the legacy memory by
    // name at start-up) are dated the oldest possible, as the other seeds, so an import or the server beat them.
    seed = false,
  } = {}) {
    const id = normalizeActorProfileId(actorProfileId);
    const nextHP = normalizeHP(hp);
    const nextHPMax = normalizeHPMax(hpMax);
    if (!canWrite() || !id || nextHP === null || nextHPMax === null || stopped
      || !isSceneEpochCurrent(sceneEpoch)) return latestRegistry;

    const revisionNumber = sourceRevision === null || sourceRevision === undefined
      ? NaN
      : Number(sourceRevision);
    const previousSourceRevision = lastAcceptedSourceRevision.get(id);
    if (!force && Number.isFinite(revisionNumber)
      && previousSourceRevision !== undefined
      && revisionNumber < previousSourceRevision) {
      return latestRegistry;
    }
    if (Number.isFinite(revisionNumber)) lastAcceptedSourceRevision.set(id, revisionNumber);

    return writeRegistry((previous) => {
      const current = actorVitalsRecordFor(previous, id);
      if (!force && current
        && Number(current.hp) === nextHP
        && Number(current.hpMax) === nextHPMax) {
        return previous;
      }
      const next = upsertActorVitalsRecord(previous, id, nextHP, nextHPMax, { now: seed ? () => 0 : now });
      return next;
    }, { sceneEpoch, reason: "canonical-hp" });
  }

  async function invalidateCanonicalHP(actorProfileId, {
    sceneEpoch = getSceneEpoch(),
    sourceRevision = null,
    force = false,
  } = {}) {
    const id = normalizeActorProfileId(actorProfileId);
    if (!canWrite() || !id || stopped || !isSceneEpochCurrent(sceneEpoch)) {
      return latestRegistry;
    }

    const revisionNumber = sourceRevision === null || sourceRevision === undefined
      ? NaN
      : Number(sourceRevision);
    const previousSourceRevision = lastAcceptedSourceRevision.get(id);
    if (!force && Number.isFinite(revisionNumber)
      && previousSourceRevision !== undefined
      && revisionNumber < previousSourceRevision) {
      return latestRegistry;
    }
    if (Number.isFinite(revisionNumber)) lastAcceptedSourceRevision.set(id, revisionNumber);

    return writeRegistry((previous) => {
      const current = actorVitalsRecordFor(previous, id);
      if (!force && isAbsentActorVitalsRecord(current)) return previous;
      return upsertActorVitalsAbsentRecord(previous, id, { now });
    }, { sceneEpoch, reason: "canonical-hp-absent" });
  }

  async function reconcileSceneItems(
    items = [],
    sceneEpoch = getSceneEpoch(),
    options = {},
  ) {
    // appeared (lot S1 of docs/STUDIO_COSA_SEGUE_IL_PERSONAGGIO.md): these tokens appeared in the scene or got linked;
    // only the play state's restore reads it, to give them the character's faction.
    const { itemIds = null, baseline = itemIds === null, appeared = false, attempt = 0, verify = true } = options || {};
    // Lot A5: the play state of the tokens of this round, once their hit points are restored.
    const restoreStateOf = async (sceneItems, requestedItemIds, registry = null) => {
      if (typeof restoreState !== "function" || stopped || !isSceneEpochCurrent(sceneEpoch)) return;
      const ids = sceneItems
        .filter((item) => requestedItemIds.has(itemId(item)) && actorProfileIdFromItem(item))
        .map((item) => itemId(item));
      if (!ids.length) return;
      await Promise.resolve()
        .then(() => restoreState(ids, { sceneEpoch, appeared, vitals: registry }))
        .catch((error) => logger?.warn?.("[actorVitals] play state restore:", error?.message || error));
    };
    const run = async () => {
      if (!canWrite() || stopped || !isSceneEpochCurrent(sceneEpoch)) {
        if (!baseline) {
          logger?.info?.("[actorVitals] ripristino fermato", { canWrite: canWrite(), stopped, sceneEpoch,
            currentEpoch: getSceneEpoch() });
        }
        return latestRegistry;
      }
      const sceneItems = sortItems(items);
      currentItems = sceneItems;
      if (baseline && Number(hydratedEpoch) !== Number(sceneEpoch)) {
        hydratedItems.clear();
      }
      const registry = await readRegistry();
      if (!canWrite() || stopped || !isSceneEpochCurrent(sceneEpoch)) return registry;
      const primaryByActor = primaryItemsByActor(sceneItems);
      const requestedItemIds = itemIds === null
        ? new Set(sceneItems.map((item) => itemId(item)))
        : new Set([...itemIds].map((id) => String(id)));
      const actorsToHydrate = new Set(
        sceneItems
          .filter((item) => requestedItemIds.has(itemId(item)))
          .map((item) => actorProfileIdFromItem(item))
          .filter(Boolean),
      );
      const initializations = [];

      for (const [actorProfileId, primary] of primaryByActor) {
        if (!actorsToHydrate.has(actorProfileId)) continue;
        const stored = actorVitalsRecordFor(registry, actorProfileId);
        if (!isAbsentActorVitalsRecord(stored) && !isValidActorVitalsRecord(stored)) {
          const hp = validCanonicalHP(primary);
          if (hp) initializations.push({ actorProfileId, ...hp });
        }
      }

      // Room test of 29/11 (Ezmerelda linked, 87/87 on the token, no hit points in the registry): for each character
      // asked here without a record, whether it is seeded from its token, or why not.
      const unseeded = [];
      for (const actorProfileId of actorsToHydrate) {
        const stored = actorVitalsRecordFor(registry, actorProfileId);
        if (isAbsentActorVitalsRecord(stored) || isValidActorVitalsRecord(stored)) continue;
        if (initializations.some((initialization) => initialization.actorProfileId === actorProfileId)) continue;
        const primary = primaryByActor.get(actorProfileId);
        const meta = primary?.metadata?.[`${ID}/meta`] || {};
        unseeded.push({
          identita: `…${String(actorProfileId).slice(-8)}`,
          primario: primary ? `${primary.name || primary.id} (${primary.layer || "?"})` : "nessuno",
          pfPrimario: `${meta.hp}/${meta.hpMax}`,
          registro: stored ? JSON.stringify(stored) : "nessuno",
        });
      }
      if (unseeded.length) logger?.info?.("[actorVitals] senza PF e senza seme", unseeded);
      if (initializations.length) {
        logger?.info?.("[actorVitals] seme dal token", initializations.map((initialization) => ({
          identita: `…${String(initialization.actorProfileId).slice(-8)}`,
          pf: `${initialization.hp}/${initialization.hpMax}`,
        })));
      }
      if (initializations.length) {
        const liveBeforeRegistryCommit = sortItems(await itemsApi.getItems());
        if (stopped || !isSceneEpochCurrent(sceneEpoch)) return latestRegistry;
        currentItems = liveBeforeRegistryCommit;
        const livePrimaryByActor = primaryItemsByActor(liveBeforeRegistryCommit);
        initializations.splice(0, initializations.length, ...initializations.flatMap((initialization) => {
          const primary = livePrimaryByActor.get(initialization.actorProfileId);
          const hp = validCanonicalHP(primary);
          return hp ? [{ ...initialization, ...hp }] : [];
        }));
      }

      let nextRegistry = registry;
      // A token that seeds the registry is a fallback, not a change of hit points: dated the oldest possible (the
      // record gets updatedAt 1), so any real record beats it, as one imported from a file, the archive's or the other
      // computer's (found in a room test of lot A6). The first real change after it is dated now, as ever.
      const seededAt = () => 0;
      for (const initialization of initializations) {
        nextRegistry = upsertActorVitalsRecord(
          nextRegistry,
          initialization.actorProfileId,
          initialization.hp,
          initialization.hpMax,
          { now: seededAt },
        );
      }
      const restoreById = new Map();
      const wholeHpUpgrades = new Map();
      // Se più token condividono l'ID, il token primario deterministico è la
      // sola sorgente iniziale; tutti gli altri ricevono lo stesso snapshot.
      // Questo evita che un duplicato appena aggiunto vinca per ultimo e
      // riattivi un ciclo di scritture.
      for (const [actorProfileId, primary] of primaryByActor) {
        if (!actorsToHydrate.has(actorProfileId)) continue;
        const stored = actorVitalsRecordFor(nextRegistry, actorProfileId);
        if (!stored) continue;
        if (isAbsentActorVitalsRecord(stored)) {
          for (const item of sceneItems) {
            if (!requestedItemIds.has(itemId(item))) continue;
            if (actorProfileIdFromItem(item) !== actorProfileId) continue;
            if (!canonicalHPPropertiesAbsent(item)) {
              restoreById.set(item.id, {
                actorProfileId,
                absent: true,
                expectedFields: canonicalHPFieldsSnapshot(item),
              });
            }
          }
          continue;
        }
        const hp = normalizeHP(stored.hp);
        const hpMax = normalizeHPMax(stored.hpMax);
        if (hp === null || hpMax === null) continue;
        for (const item of sceneItems) {
          if (!requestedItemIds.has(itemId(item))) continue;
          if (actorProfileIdFromItem(item) !== actorProfileId) continue;
          const current = validCanonicalHP(item);
          // 29/11: a registry written before Aid kept current hit points whole holds them cut to the maximum without
          // the pill (87/87 with Aid kept as 82/82). That is this token's own value, not a change: the token stays.
          const oldCut = !!current && current.hpMax === hpMax && current.hp > current.hpMax && hp === current.hpMax;
          // ...and the registry learns them, from the character's primary token, its date moved by one millisecond only.
          if (oldCut && itemId(primary) === itemId(item)) wholeHpUpgrades.set(actorProfileId, current);
          if (!current || ((current.hp !== hp || current.hpMax !== hpMax) && !oldCut)) {
            // G41: in a form, the HP of the token are the form's; the restore ends it rather than write over them.
            const form = transformationHpPill(item?.metadata?.[`${ID}/meta`]?.conditions);
            restoreById.set(item.id, {
              actorProfileId,
              hp,
              hpMax,
              expectedFields: canonicalHPFieldsSnapshot(item),
              ...(form ? { transformationInstanceId: String(form.id || "") } : {}),
            });
          }
        }
      }
      if (initializations.length) {
        nextRegistry = await writeRegistry(nextRegistry, {
          sceneEpoch,
          reason: "initialize-from-token",
        });
      }
      if (wholeHpUpgrades.size && canWrite() && !stopped && isSceneEpochCurrent(sceneEpoch)) {
        logger?.info?.("[actorVitals] registro aggiornato con i PF interi", [...wholeHpUpgrades].map(([actorProfileId, hp]) => ({
          identita: `…${String(actorProfileId).slice(-8)}`, pf: `${hp.hp}/${hp.hpMax}` })));
        for (const [actorProfileId, hp] of wholeHpUpgrades) {
          nextRegistry = await saveCanonicalHP(actorProfileId, hp.hp, hp.hpMax, { sceneEpoch, force: true, seed: true });
        }
      }
      const groupedRestores = sharedHpHydrationTargets(sceneItems, [...restoreById].map(([id, update]) => ({ id, ...update })));
      restoreById.clear();
      for (const { id, ...update } of groupedRestores) restoreById.set(id, update);
      if (!restoreById.size || stopped || !isSceneEpochCurrent(sceneEpoch)) {
        for (const item of sceneItems) {
          const actorProfileId = actorProfileIdFromItem(item);
          if (actorProfileId && requestedItemIds.has(itemId(item))) {
            hydratedItems.set(itemId(item), actorProfileId);
            awaitingRestore.delete(itemId(item));
          }
        }
        if (baseline) hydratedEpoch = sceneEpoch;
        lastReconciledEpoch = sceneEpoch;
        await restoreStateOf(sceneItems, requestedItemIds, nextRegistry);
        return nextRegistry;
      }

      const liveItems = sortItems(await itemsApi.getItems());
      if (stopped || !isSceneEpochCurrent(sceneEpoch)) return latestRegistry;
      currentItems = liveItems;
      const livePrimaryByActor = primaryItemsByActor(liveItems);
      const changedCanonicalByActor = new Map();
      const safeRestoreById = new Map();
      // Room test of 29/11 (tokens dropped in a new scene, right only after F5): the planned restores left because the
      // token changed meanwhile, in the background's console.
      const skippedRestores = [];
      const skippedRow = (item, update, step) => {
        const meta = item?.metadata?.[`${ID}/meta`] || {};
        return { nome: item?.name || itemId(item), passo: step, pianificati: update.absent ? "assenti" : `${update.hp}/${update.hpMax}`,
          primaSulToken: JSON.stringify(update.expectedFields), oraSulToken: `${meta.hp}/${meta.hpMax}`,
          salvatiComeNuovi: itemId(livePrimaryByActor.get(update.actorProfileId)) === itemId(item) && !!validCanonicalHP(item)
            && !(appeared && attempt === 0) };
      };
      for (const [id, update] of restoreById) {
        const liveItem = liveItems.find((item) => itemId(item) === id);
        const liveHP = validCanonicalHP(liveItem);
        if (liveItem && sameCanonicalHPFields(liveItem, update.expectedFields)) {
          safeRestoreById.set(id, update);
          continue;
        }
        if (liveItem) skippedRestores.push(skippedRow(liveItem, update, "rilettura"));
        if (liveItem
          && itemId(livePrimaryByActor.get(update.actorProfileId)) === id
          && liveHP) {
          changedCanonicalByActor.set(update.actorProfileId, liveHP);
        }
      }

      const sharedSafeRestores = sharedHpHydrationTargets(liveItems, [...safeRestoreById].map(([id, update]) => ({ id, ...update })));
      safeRestoreById.clear();
      for (const { id, ...update } of sharedSafeRestores) safeRestoreById.set(id, update);
      const restoredIds = [];
      const transformationRestores = [];
      // Verifica dei ripristini: the tokens this restore wrote, with their fields before it.
      const writtenRestores = [];
      if (safeRestoreById.size) {
        await itemsApi.updateItems([...safeRestoreById.keys()], (drafts) => {
          if (stopped || !isSceneEpochCurrent(sceneEpoch)) return;
          const draftsById = new Map(drafts.map(item => [item.id, item]));
          const allowedIds = new Set([...safeRestoreById].filter(([id, update]) =>
            canApplySharedHpHydration({ id, ...update }, draftsById)).map(([id]) => id));
          for (const item of drafts) {
            const update = safeRestoreById.get(item.id);
            if (!update || !allowedIds.has(item.id)) continue;
            const current = validCanonicalHP(item);
            if (!sameCanonicalHPFields(item, update.expectedFields)) {
              skippedRestores.push(skippedRow(item, update, "scrittura"));
              if (itemId(livePrimaryByActor.get(update.actorProfileId)) === itemId(item)
                && current) {
                changedCanonicalByActor.set(update.actorProfileId, current);
              }
              continue;
            }
            if (update.transformationInstanceId && !update.absent) {
              const effective = maxHpEffectiveValuesWithin({ hp: update.hp, hpMax: update.hpMax }, item.metadata?.[`${ID}/meta`] || {});
              transformationRestores.push({ itemId: item.id, instanceId: update.transformationInstanceId, ...effective,
                expectedFields: update.expectedFields });
              continue;
            }
            item.metadata = update.absent
              ? metadataWithoutCanonicalHP(item)
              : metadataWithCanonicalHP(item, update.hp, update.hpMax);
            if (!update.absent) restoredIds.push(item.id);
            writtenRestores.push({ id: item.id, name: item.name, actorProfileId: update.actorProfileId,
              expectedFields: update.expectedFields });
          }
        });
      }
      if (skippedRestores.length) logger?.info?.("[actorVitals] ripristino saltato: il token è cambiato", skippedRestores);
      if (transformationRestores.length && typeof endTransformations === "function" && isSceneEpochCurrent(sceneEpoch)) {
        await endTransformations(transformationRestores, { sceneEpoch }).catch((error) => {
          logger?.warn?.("[actorVitals] transformation restore:", error?.message || error);
        });
      }
      if (restoredIds.length && typeof reconcileZeroHP === "function" && isSceneEpochCurrent(sceneEpoch)) {
        await reconcileZeroHP(restoredIds, { sceneEpoch }).catch((error) => {
          logger?.warn?.("[actorVitals] zero HP conditions:", error?.message || error);
        });
      }
      // Lot N4 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md (I3): a token that just appeared or got linked and changed
      // between the plan and the write (another writer at its arrival, such as the memory by name) does not save its
      // hit points as the newest: its restore is tried again once, a moment later. The second time, as ever.
      const retryActors = new Set(appeared && attempt === 0 ? changedCanonicalByActor.keys() : []);
      const retryIds = new Set(sceneItems
        .filter((item) => requestedItemIds.has(itemId(item)) && retryActors.has(actorProfileIdFromItem(item)))
        .map((item) => itemId(item)));
      for (const [actorProfileId, hp] of changedCanonicalByActor) {
        if (retryActors.has(actorProfileId)) continue;
        await saveCanonicalHP(actorProfileId, hp.hp, hp.hpMax, { sceneEpoch });
      }
      for (const item of sceneItems) {
        const actorProfileId = actorProfileIdFromItem(item);
        if (actorProfileId && requestedItemIds.has(itemId(item))) {
          if (retryIds.has(itemId(item))) {
            hydratedItems.delete(itemId(item));
            awaitingRestore.add(itemId(item));
            continue;
          }
          hydratedItems.set(itemId(item), actorProfileId);
          awaitingRestore.delete(itemId(item));
        }
      }
      if (baseline) hydratedEpoch = sceneEpoch;
      lastReconciledEpoch = sceneEpoch;
      await restoreStateOf(sceneItems, new Set([...requestedItemIds].filter((id) => !retryIds.has(id))), nextRegistry);
      if (retryIds.size) {
        setTimer(() => {
          if (stopped || !isSceneEpochCurrent(sceneEpoch)) return;
          void restoreAwaiting(sceneEpoch, { ids: retryIds, attempt: attempt + 1 })
            .catch((error) => logger?.warn?.("[actorVitals] restore again:", error?.message || error));
        }, retryDelayMs);
      }
      // Verifica dei ripristini (29/11): Owlbear's updateItems sends back the whole metadata it read, so another write on
      // the same token a moment later (the tracker's card, the initiative fill at the entry) can undo this one. A moment
      // later the written tokens are read again; one back to its fields before the restore is restored once more.
      const verified = writtenRestores.filter((written) => !retryIds.has(written.id));
      if (!baseline && verify && verified.length) {
        setTimer(() => {
          if (stopped || !isSceneEpochCurrent(sceneEpoch)) return;
          void verifyRestores(verified, sceneEpoch)
            .catch((error) => logger?.warn?.("[actorVitals] restore check:", error?.message || error));
        }, verifyDelayMs);
      }
      return nextRegistry;
    };
    const result = reconcileQueue.then(run, run);
    reconcileQueue = result.catch(() => {});
    return result;
  }

  // Verifica dei ripristini: the tokens whose restore was undone (their hit points' fields are again the ones the restore
  // replaced, with the same character) are restored once more, with their play state; not verified again.
  async function verifyRestores(written, sceneEpoch) {
    if (!canWrite() || stopped || !isSceneEpochCurrent(sceneEpoch)) return latestRegistry;
    const items = await itemsApi.getItems();
    if (stopped || !isSceneEpochCurrent(sceneEpoch)) return latestRegistry;
    const byId = new Map(items.map((item) => [itemId(item), item]));
    const undone = written.filter((entry) => {
      const live = byId.get(entry.id);
      return live && actorProfileIdFromItem(live) === entry.actorProfileId && sameCanonicalHPFields(live, entry.expectedFields);
    });
    if (!undone.length) return latestRegistry;
    logger?.info?.("[actorVitals] ripristino annullato da un'altra scrittura, rifatto", undone.map((entry) => entry.name || entry.id));
    return reconcileSceneItems(items, sceneEpoch, { itemIds: new Set(undone.map((entry) => entry.id)), baseline: false, verify: false });
  }

  async function reconcileCurrentScene(sceneEpoch = getSceneEpoch()) {
    if (!canWrite() || !isSceneEpochCurrent(sceneEpoch)) return latestRegistry;
    const items = await itemsApi.getItems();
    if (!isSceneEpochCurrent(sceneEpoch)) return latestRegistry;
    const result = await reconcileSceneItems(items, sceneEpoch, { baseline: true });
    // Lot V2 (C2): the tokens that appeared while the scene's first restore ran get theirs now.
    await restoreAwaiting(sceneEpoch);
    return result;
  }

  // Lots V2 and N4: the waiting tokens (ids: only these) still in the scene with an identity are restored as tokens
  // that appeared.
  async function restoreAwaiting(sceneEpoch = getSceneEpoch(), { ids = null, attempt = 0 } = {}) {
    if (!canWrite() || stopped || !isSceneEpochCurrent(sceneEpoch) || !awaitingRestore.size) return latestRegistry;
    const items = await itemsApi.getItems();
    if (stopped || !isSceneEpochCurrent(sceneEpoch)) return latestRegistry;
    const itemIds = new Set(items
      .filter((item) => awaitingRestore.has(itemId(item)) && (!ids || ids.has(itemId(item))) && actorProfileIdFromItem(item))
      .map((item) => itemId(item)));
    if (!itemIds.size) return latestRegistry;
    return reconcileSceneItems(items, sceneEpoch, { itemIds, baseline: false, appeared: true, attempt });
  }

  // Lot V2 (C3): a scene's first restore that failed leaves a line in the log and is tried again once.
  function reconcileCurrentSceneFailed(sceneEpoch, error, attempt = 0) {
    logger?.warn?.("[actorVitals] scene restore:", error?.message || error);
    if (attempt > 0) return;
    setTimer(() => {
      if (stopped || !isSceneEpochCurrent(sceneEpoch)) return;
      void reconcileCurrentScene(sceneEpoch).catch((again) => reconcileCurrentSceneFailed(sceneEpoch, again, attempt + 1));
    }, sceneRetryDelayMs);
  }

  // Lot A4: hit points of these actors arrived from the archive server. Their tokens in the scene take them by the
  // scene opening's road (reconcileSceneItems), which reads each token again and leaves one changed meanwhile; a hit
  // given here after them is newer, and the registry keeps it.
  async function realignActors(actorProfileIds = [], sceneEpoch = getSceneEpoch()) {
    // Room test of 29/11: why a realignment did nothing, in the background's console.
    const skipped = (reason) => {
      logger?.info?.("[actorVitals] riallineamento fermato:", reason, { canWrite: canWrite(), stopped, sceneEpoch,
        currentEpoch: getSceneEpoch() });
      return latestRegistry;
    };
    if (!canWrite() || stopped || !isSceneEpochCurrent(sceneEpoch)) return skipped("prima di leggere la scena");
    const wanted = new Set([...(actorProfileIds || [])].map(normalizeActorProfileId).filter(Boolean));
    if (!wanted.size) return latestRegistry;
    const items = await itemsApi.getItems();
    if (stopped || !isSceneEpochCurrent(sceneEpoch)) return skipped("dopo aver letto la scena");
    const itemIds = new Set(sortItems(items)
      .filter((item) => wanted.has(actorProfileIdFromItem(item)))
      .map((item) => itemId(item)));
    if (!itemIds.size) return latestRegistry;
    logger?.info?.("[actorVitals] riallineo", { personaggi: wanted.size, token: itemIds.size });
    return reconcileSceneItems(items, sceneEpoch, { itemIds, baseline: false });
  }

  async function handleItemEvent(event) {
    const sceneEpoch = event?.sceneEpoch ?? getSceneEpoch();
    if (stopped || !isSceneEpochCurrent(sceneEpoch)) return;
    const previousItems = currentItems;
    const previousById = new Map(previousItems.map((item) => [itemId(item), item]));
    const allItems = Array.isArray(event?.allItems) && event.allItems.length
      ? event.allItems
      : currentItems;
    currentItems = sortItems(allItems);
    if (!canWrite()) return;
    const primaryByActor = primaryItemsByActor(currentItems);
    const candidates = [
      ...(Array.isArray(event?.items) ? event.items : []),
      ...(Array.isArray(event?.removedItems) ? event.removedItems : []),
    ];
    const beforeById = new Map(
      (Array.isArray(event?.changedRecords) ? event.changedRecords : [])
        .map((record) => [
          itemId(record?.after?.item || record?.before?.item),
          record?.before?.item || null,
        ])
        .filter(([id]) => id),
    );
    const hydrationIds = new Set();
    const baseReady = Number(hydratedEpoch) === Number(sceneEpoch);
    // Lot V0 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md: the linked tokens this event says appeared, and whether each
    // one was already restored, for the line written below.
    const appearedIds = [...beforeById].filter(([id, before]) => !before
      && actorProfileIdFromItem(candidates.find((item) => itemId(item) === id))).map(([id]) => id);
    const alreadyRestored = new Set(appearedIds.filter((id) => hydratedItems.get(id)
      === actorProfileIdFromItem(candidates.find((item) => itemId(item) === id))));
    // Lot Q3 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md: a token that lost its identity (another page sent back its old
    // metadata, 29/11) is forgotten; when it takes it again it is restored again, as a token just linked.
    for (const item of candidates) {
      const id = itemId(item);
      if (id && hydratedItems.has(id) && !actorProfileIdFromItem(item)) hydratedItems.delete(id);
    }
    for (const item of candidates) {
      const id = itemId(item);
      const actorProfileId = actorProfileIdFromItem(item);
      if (!id || !actorProfileId || hydratedItems.get(id) === actorProfileId) continue;
      // Lot V1 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md: the event's own record says whether the token was there
      // before (null = it was not), even when a live read made while the previous event was handled already
      // holds it; the store's last list counts only for tokens the event does not speak of.
      const before = beforeById.has(id) ? beforeById.get(id) : (previousById.get(id) ?? null);
      const wasAdded = event?.flags?.added === true && !before;
      const wasLinked = !!before
        && actorProfileIdFromItem(before) !== actorProfileId;
      if (!wasAdded && !wasLinked) continue;
      // Lot V2 (C2): the scene's first restore is still running; the token waits for it.
      if (!baseReady) {
        awaitingRestore.add(id);
        continue;
      }
      hydrationIds.add(id);
      // Claim before the await so duplicate events cannot plan two hydrations.
      hydratedItems.set(id, actorProfileId);
    }
    if (hydrationIds.size) {
      await reconcileSceneItems(currentItems, sceneEpoch, {
        itemIds: hydrationIds,
        baseline: false,
        appeared: true,
      });
    }
    if (appearedIds.length) {
      logger?.info?.("[actorVitals] token comparsi", appearedIds.map((id) => {
        const item = candidates.find((candidate) => itemId(candidate) === id);
        const meta = item?.metadata?.[`${ID}/meta`] || {};
        return {
          nome: item?.name,
          pfAllArrivo: `${meta.hp}/${meta.hpMax}`,
          esito: hydrationIds.has(id) ? "ripristinato"
            : alreadyRestored.has(id) ? "già ripristinato"
              : !baseReady ? "in attesa: la scena non ha finito il primo ripristino"
                : "saltato",
        };
      }));
    }
    const hydratedActors = new Set(
      [...hydrationIds]
        .map((id) => actorProfileIdFromItem(currentItems.find((item) => itemId(item) === id)))
        .filter(Boolean),
    );
    for (const actorProfileId of actorIdsAffectedByEvent(event, candidates)) {
      if (hydratedActors.has(actorProfileId)) continue;
      const primary = primaryByActor.get(actorProfileId);
      if (!primary) continue;
      // Lots V2 and N4: a token whose restore is waiting does not write its hit points (the asset's, or another
      // writer's) over the registry's.
      if (awaitingRestore.has(itemId(primary))) continue;
      const hp = validCanonicalHP(primary);
      if (hp) {
        await saveCanonicalHP(actorProfileId, hp.hp, hp.hpMax, {
          sceneEpoch,
          sourceRevision: event?.revision,
        });
      } else if (primaryExplicitlyBecameAbsent(event, actorProfileId, primary)) {
        await invalidateCanonicalHP(actorProfileId, {
          sceneEpoch,
          sourceRevision: event?.revision,
        });
      }
    }
  }

  function subscribe(listener) {
    if (typeof listener !== "function") throw new TypeError("actorVitals listener must be a function");
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  async function start({ authority: requestedAuthority } = {}) {
    if (started) return latestRegistry;
    if (requestedAuthority !== undefined) {
      runtimeAuthority = normalizeAuthority(requestedAuthority);
    }
    started = true;
    stopped = false;
    if (typeof api?.onMetadataChange === "function") {
      roomUnsubscribe = api.onMetadataChange((metadata) => {
        if (stopped) return;
        const incoming = normalizeActorVitalsRegistry(metadata?.[roomKey]);
        const merged = mergeSources(getLocal(), latestArchive, incoming);
        latestRegistry = merged;
        emitChange("room-metadata", merged);
      });
    }
    const itemSource = subscribeItems || subscribeSceneItemChanges;
    if (typeof itemSource === "function") {
      itemUnsubscribe = itemSource(handleItemEvent, {
        domains: ["hp", "hp-memory", "hp-memory-autofill", "tracker"],
      });
    }
    const epochSource = subscribeEpoch || subscribeSceneEpoch;
    if (typeof epochSource === "function") {
      epochUnsubscribe = epochSource(({ phase, epoch }) => {
        if (phase === "unload") {
          currentItems = [];
          lastReconciledEpoch = null;
          hydratedEpoch = null;
          hydratedItems.clear();
          awaitingRestore.clear();
          return;
        }
        if (!canWrite()) {
          void refresh("scene-ready").catch(() => {});
          return;
        }
        void reconcileCurrentScene(epoch).catch((error) => reconcileCurrentSceneFailed(epoch, error));
      });
    }
    if (typeof globalThis.addEventListener === "function") {
      const onStorage = (event) => {
        if (event?.key !== localKey || stopped) return;
        void refresh("local-storage").catch(() => {});
      };
      globalThis.addEventListener("storage", onStorage);
      storageUnsubscribe = () => globalThis.removeEventListener("storage", onStorage);
    }
    if (canWrite()) {
      const sceneEpoch = getSceneEpoch();
      try {
        await reconcileCurrentScene(sceneEpoch);
      } catch (error) {
        reconcileCurrentSceneFailed(sceneEpoch, error);
        throw error;
      }
    } else await refresh("player-start");
    return latestRegistry;
  }

  function stop() {
    stopped = true;
    started = false;
    roomUnsubscribe?.();
    itemUnsubscribe?.();
    epochUnsubscribe?.();
    storageUnsubscribe?.();
    roomUnsubscribe = null;
    itemUnsubscribe = null;
    epochUnsubscribe = null;
    storageUnsubscribe = null;
    currentItems = [];
    hydratedEpoch = null;
    hydratedItems.clear();
    awaitingRestore.clear();
  }

  return {
    start,
    stop,
    subscribe,
    read: readRegistry,
    refresh,
    write: writeRegistry,
    saveCanonicalHP,
    invalidateCanonicalHP,
    reconcileSceneItems,
    reconcileCurrentScene,
    realignActors,
    getSnapshot: () => clone(latestRegistry) || normalizeActorVitalsRegistry({}),
    getState: () => ({
      started,
      stopped,
      authority: runtimeAuthority,
      canWrite: canWrite(),
      lastReconciledEpoch,
      hydratedEpoch,
      hydratedItems: hydratedItems.size,
      awaitingRestore: [...awaitingRestore],
      queuedWrites: queuedWriteCount,
    }),
  };
}

// The automatic Privo di sensi after a restore, as the HP memory does (hpMemory.js): loaded with the coordinator.
async function reconcileZeroHPAfterRestore(itemIds, options) {
  const { reconcileZeroHPConditionsForItems } = await import("./hpConditionAutomation.js");
  return reconcileZeroHPConditionsForItems(itemIds, options);
}

async function endTransformationsAfterRestore(restores, options) {
  const { endTransformationsForRestoredHp } = await import("./transformationHpRestore.js");
  return endTransformationsForRestoredHp(restores, options);
}

/**
 * Archivio degli attori, lotto A4: the `vitals` sections of this room's working archive (actorArchiveStore.js), for
 * createActorVitalsStore. read() gives the registry they hold, or null with the archive switched off in this browser
 * (decision E9: then the store is not even opened) or unreadable. write(writes) stores [{ id, value }], each in its
 * own transaction, and tells the GM's background that hit points wait for the server. A failure is told once.
 */
export function createActorVitalsArchive({
  enabled = actorArchiveEnabled,
  getRoomId = () => OBR.room.id,
  createStore = () => createActorArchiveStore(),
  notifyDirty = () => notifyActorArchiveDirty(ACTOR_VITALS_ARCHIVE_SECTION),
  notifyFailure = (message) => OBR.notification.show(message, "WARNING"),
  logger = console,
} = {}) {
  let store = null;
  let failureTold = false;

  function target() {
    if (!enabled()) return null;
    let roomId = "";
    try { roomId = String(getRoomId() || ""); } catch {}
    if (!roomId) return null;
    store ||= createStore();
    return { store, roomId };
  }

  function failed(error) {
    logger?.warn?.("[actorVitals] archivio di lavoro:", error?.message || error);
    if (failureTold) return;
    failureTold = true;
    try {
      void Promise.resolve(notifyFailure("Archivio dei PF non disponibile in questo browser: uso la copia di prima."))
        .catch(() => {});
    } catch {}
  }

  async function read() {
    const archive = target();
    if (!archive) return null;
    try {
      return actorVitalsRegistryFromArchive(await archive.store.list(archive.roomId));
    } catch (error) {
      failed(error);
      return null;
    }
  }

  async function write(writes = []) {
    const archive = target();
    if (!archive || !writes.length) return false;
    let changed = false;
    try {
      for (const { id, value } of writes) {
        await archive.store.update(archive.roomId, ACTOR_ARCHIVE_KIND_ACTOR, id, (record) => {
          if (!actorVitalsArchiveAccepts(record.sections[ACTOR_VITALS_ARCHIVE_SECTION]?.value, value)) return record;
          const written = withLocalActorArchiveSection(record, ACTOR_VITALS_ARCHIVE_SECTION, value);
          if (written.changed) changed = true;
          return written.changed ? written.record : record;
        });
      }
    } catch (error) {
      failed(error);
    }
    if (changed) notifyDirty();
    return changed;
  }

  return Object.freeze({ read, write });
}

// Lot A5: the play state, loaded only with the archive switched on in this browser.
async function restoreStateAfterRestore(itemIds, options) {
  if (!actorArchiveEnabled()) return [];
  const { actorStateArchive } = await import("./actorStateArchive.js");
  return actorStateArchive.restore(itemIds, options);
}

export const actorVitalsStore = createActorVitalsStore({ reconcileZeroHP: reconcileZeroHPAfterRestore,
  endTransformations: endTransformationsAfterRestore, archive: createActorVitalsArchive(),
  restoreState: restoreStateAfterRestore });

export async function startActorVitalsRuntime(options = {}) {
  return actorVitalsStore.start(options);
}

export function stopActorVitalsRuntime() {
  actorVitalsStore.stop();
}

export function subscribeActorVitals(listener) {
  return actorVitalsStore.subscribe(listener);
}

export async function saveActorCanonicalHP(actorProfileId, hp, hpMax, options = {}) {
  return actorVitalsStore.saveCanonicalHP(actorProfileId, hp, hpMax, options);
}

export async function reconcileActorVitalsScene(items, sceneEpoch = currentSceneEpoch()) {
  return actorVitalsStore.reconcileSceneItems(items, sceneEpoch);
}

export function actorVitalsFromToken(item) {
  const actorProfileId = actorProfileIdFromItem(item);
  const hp = validCanonicalHP(item);
  return actorProfileId && hp ? {
    actorProfileId,
    ...hp,
  } : null;
}
