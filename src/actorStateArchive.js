// Archivio degli attori (docs/PIANO_ARCHIVIO_ATTORI.md), lotto A5: the play state of the characters (decision D3)
// between the scene's tokens and the room's working archive, in the GM's background. Two roads, as for the hit points:
// - archive → token: restore(), called by actorVitalsStore.js right after its hit points' restore, on the same tokens
//   (the scene opening, a token pasted or linked later, a realignment after the server). A character without a state in
//   the archive gets its token's;
// - token → archive: during the scene, a change of the state of a token already restored writes the actor's section.
// Only with the archive switched on in this browser (decision E9): off, nothing here reads or writes.
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import {
  actorProfileIdFromItem as tokenActorProfileId,
  isActorIdentityCandidate,
} from "./actorIdentityCore.js";
import { ACTOR_ARCHIVE_KIND_ACTOR, withLocalActorArchiveSection } from "./actorArchiveCore.js";
import { actorArchiveEnabled, createActorArchiveStore, notifyActorArchiveDirty } from "./actorArchiveStore.js";
import {
  ACTOR_STATE_ARCHIVE_SECTION,
  ACTOR_STATE_META_FIELDS,
  actorStateFieldsSnapshot,
  actorStateFromMeta,
  actorStateRestoreMeta,
  normalizeActorStateValue,
  sameActorState,
} from "./actorStateArchiveCore.js";
import { changedSceneItemMetadataKeys } from "./sceneItemChangeDispatcherCore.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { currentSceneEpoch, isCurrentSceneEpoch, subscribeSceneEpoch } from "./sceneEpoch.js";

const META = `${ID}/meta`;

function itemId(item) {
  return String(item?.id || "").trim();
}

// The same identity as the hit points' (actorVitalsStore.js): none for a monster's card.
function actorProfileIdFromItem(item) {
  return isActorIdentityCandidate(item) ? tokenActorProfileId(item) : "";
}

function sortItems(items) {
  return [...(Array.isArray(items) ? items : [])]
    .filter((item) => item?.id)
    .sort((left, right) => itemId(left).localeCompare(itemId(right)));
}

// The token whose state an actor's record follows: the lowest id among its tokens, as for the hit points.
function primaryItemsByActor(items) {
  const byActor = new Map();
  for (const item of sortItems(items)) {
    const actorProfileId = actorProfileIdFromItem(item);
    if (actorProfileId && !byActor.has(actorProfileId)) byActor.set(actorProfileId, item);
  }
  return byActor;
}

function metaOf(item) {
  const meta = item?.metadata?.[META];
  return meta && typeof meta === "object" ? meta : {};
}

export function createActorStateArchive({
  enabled = actorArchiveEnabled,
  getRoomId = () => OBR.room.id,
  createStore = () => createActorArchiveStore(),
  itemsApi = OBR.scene.items,
  subscribeItems = subscribeSceneItemChanges,
  subscribeEpoch = subscribeSceneEpoch,
  getSceneEpoch = currentSceneEpoch,
  isSceneEpochCurrent = isCurrentSceneEpoch,
  now = Date.now,
  notifyDirty = () => notifyActorArchiveDirty(ACTOR_STATE_ARCHIVE_SECTION),
  notifyFailure = (message) => OBR.notification.show(message, "WARNING"),
  logger = console,
  setTimer = setTimeout,
  retryDelayMs = 500,
  // Verifica dei ripristini (docs/STUDIO_VALORI_VECCHI_IN_STANZA.md, 29/11): how long after a restore its write is checked.
  verifyDelayMs = 1500,
} = {}) {
  let store = null;
  let failureTold = false;
  // The tokens restored in this scene (id → actor): only their changes go to the archive.
  let restoredEpoch = null;
  const restoredItems = new Map();
  // Lot S4: per character, the state last written from the scene's primary token.
  const lastSignature = new Map();
  let unsubscribeItems = null;
  let unsubscribeEpoch = null;

  function target() {
    if (!enabled()) return null;
    let roomId = "";
    try { roomId = String(getRoomId() || ""); } catch {}
    if (!roomId) return null;
    store ||= createStore();
    return { store, roomId };
  }

  function failed(error) {
    logger?.warn?.("[actor-state] archivio di lavoro:", error?.message || error);
    if (failureTold) return;
    failureTold = true;
    try {
      void Promise.resolve(notifyFailure("Archivio dello stato di gioco non disponibile in questo browser: slot e risorse restano sui token."))
        .catch(() => {});
    } catch {}
  }

  function claimEpoch(sceneEpoch) {
    if (Number(restoredEpoch) === Number(sceneEpoch)) return;
    restoredEpoch = sceneEpoch;
    restoredItems.clear();
    lastSignature.clear();
  }

  // The actor's section takes this state, unless it already holds it. true when it changed.
  // seed: the archive had no state and the token gives it; a fallback, not a change, dated the oldest possible
  // (updatedAt 1) so any real state beats it, as one imported from a file (room test of lot A6 bis, as the hit points'
  // seed of actorVitalsStore.js).
  // Lot S1: a token that is not PG or ally gives no faction, and the one the archive remembers stays (a change made in
  // a scene stays there). keepDate: the stored state only gains its faction (archives written before S1), with its date.
  async function writeState(archive, actorProfileId, state, { seed = false, keepDate = false } = {}) {
    let changed = false;
    await archive.store.update(archive.roomId, ACTOR_ARCHIVE_KIND_ACTOR, actorProfileId, (record) => {
      const stored = normalizeActorStateValue(record.sections[ACTOR_STATE_ARCHIVE_SECTION]?.value);
      const next = !state.attitude && stored?.attitude ? { ...state, attitude: stored.attitude } : { ...state };
      // Undoing the very first capture removes the field from the token.
      if (stored?.rangerCompanion!==undefined && next.rangerCompanion===undefined) next.rangerCompanion=null;
      if(stored?.summonBonds!==undefined && next.summonBonds===undefined)next.summonBonds={};
      if (stored?.phantomTrinkets && !next.phantomTrinkets) next.phantomTrinkets=[];
      if (sameActorState(stored, next)) return record;
      const updatedAt = seed ? 1 : keepDate && stored?.updatedAt ? stored.updatedAt : now();
      const written = withLocalActorArchiveSection(record, ACTOR_STATE_ARCHIVE_SECTION, { ...next, updatedAt });
      changed = written.changed;
      return written.changed ? written.record : record;
    });
    return changed;
  }

  /**
   * Archive → token, for these tokens (ids) of the scene. Called after the hit points' restore, so a token reads here the
   * hit points it has just taken. appeared (lot S1): these tokens appeared in the scene or got linked, and take the
   * character's faction too. Returns the ids written.
   */
  // vitals (29/11): the hit points' registry the restore just used, { actors: { [actorProfileId]: record } }, or null.
  async function restore(itemIds = [], { sceneEpoch = getSceneEpoch(), appeared = false, attempt = 0, vitals = null, verify = true } = {}) {
    const archive = target();
    if (!archive || !isSceneEpochCurrent(sceneEpoch)) return [];
    claimEpoch(sceneEpoch);
    const requested = new Set([...(itemIds || [])].map(String));
    const vitalsOf = (item) => vitals?.actors?.[actorProfileIdFromItem(item)] || null;
    let records;
    let liveItems;
    try {
      records = await archive.store.list(archive.roomId);
      liveItems = sortItems(await itemsApi.getItems());
    } catch (error) {
      failed(error);
      return [];
    }
    if (!isSceneEpochCurrent(sceneEpoch)) return [];
    const stateByActor = new Map(records
      .filter((record) => record.kind === ACTOR_ARCHIVE_KIND_ACTOR)
      .map((record) => [record.id, normalizeActorStateValue(record.sections[ACTOR_STATE_ARCHIVE_SECTION]?.value)])
      .filter(([, state]) => state));
    const tokens = liveItems.filter((item) => requested.has(itemId(item)) && actorProfileIdFromItem(item));
    const primaryByActor = primaryItemsByActor(liveItems);

    let dirty = false;
    const plans = new Map();
    try {
      for (const actorProfileId of new Set(tokens.map(actorProfileIdFromItem))) {
        if (stateByActor.has(actorProfileId)) continue;
        // The first time: the character's state comes from its token.
        const primary = primaryByActor.get(actorProfileId);
        const state = actorStateFromMeta(metaOf(primary));
        if (await writeState(archive, actorProfileId, state, { seed: true })) dirty = true;
        stateByActor.set(actorProfileId, state);
      }
      // Lots S1 and S4: a state written before has no faction or no list of Aid and Heroes' Feast; it takes its token's,
      // keeping its date and slots.
      for (const actorProfileId of new Set(tokens.map(actorProfileIdFromItem))) {
        const state = stateByActor.get(actorProfileId);
        if (!state) continue;
        const fromToken = actorStateFromMeta(metaOf(primaryByActor.get(actorProfileId)));
        const backfill = {
          ...(!state.attitude && fromToken.attitude ? { attitude: fromToken.attitude } : {}),
          ...(state.rangerCompanion===undefined && fromToken.rangerCompanion!==undefined ? {rangerCompanion:fromToken.rangerCompanion} : {}),
          ...(state.summonBonds===undefined && fromToken.summonBonds!==undefined?{summonBonds:fromToken.summonBonds}:{}),
          ...(!state.phantomTrinkets && fromToken.phantomTrinkets ? {phantomTrinkets:fromToken.phantomTrinkets} : {}),
          ...(!Array.isArray(state.carriedEffects) ? { carriedEffects: fromToken.carriedEffects } : {}),
        };
        if (!Object.keys(backfill).length) continue;
        if (await writeState(archive, actorProfileId, { ...state, ...backfill }, { keepDate: true })) dirty = true;
        stateByActor.set(actorProfileId, { ...state, ...backfill });
      }
    } catch (error) {
      failed(error);
      return [];
    }
    for (const item of tokens) {
      const state = stateByActor.get(actorProfileIdFromItem(item));
      if (state && actorStateRestoreMeta(metaOf(item), state, { appeared, tokenId: itemId(item), vitals: vitalsOf(item) })) {
        plans.set(itemId(item), { state, expected: actorStateFieldsSnapshot(metaOf(item)) });
      }
    }
    const written = [];
    // Verifica dei ripristini: each written token's fields before the write.
    const writtenBefore = new Map();
    // Lot N2 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md (I2): the tokens that changed between the plan and the write.
    const stale = new Set();
    if (plans.size && isSceneEpochCurrent(sceneEpoch)) {
      await itemsApi.updateItems([...plans.keys()], (drafts) => {
        if (!isSceneEpochCurrent(sceneEpoch)) return;
        for (const draft of drafts) {
          const plan = plans.get(itemId(draft));
          if (!plan) continue;
          const current = metaOf(draft);
          // Changed since the plan: the slots, temporary hit points and death saves stay as they are, their change
          // reaches the archive by the other road. Aid, Heroes' Feast and the faction still come, on what the token holds
          // now: other writers change its pills at the same moment (the card's exhaustion, the 0 HP conditions after the
          // hit points' restore), and the carried pills were lost (room test of S4, 28/11).
          if (actorStateFieldsSnapshot(current) !== plan.expected) stale.add(itemId(draft));
          const target = actorStateFieldsSnapshot(current) === plan.expected
            ? plan.state
            : {
              ...actorStateFromMeta(current),
              ...(Array.isArray(plan.state.carriedEffects) ? { carriedEffects: plan.state.carriedEffects } : {}),
              ...(plan.state.attitude ? { attitude: plan.state.attitude } : {}),
              updatedAt: plan.state.updatedAt,
            };
          const next = actorStateRestoreMeta(current, target, { appeared, tokenId: itemId(draft), vitals: vitalsOf(draft) });
          if (!next) continue;
          draft.metadata = { ...(draft.metadata || {}), [META]: next };
          written.push(itemId(draft));
          writtenBefore.set(itemId(draft), { snapshot: actorStateFieldsSnapshot(current), actorProfileId: actorProfileIdFromItem(draft),
            name: draft.name });
        }
      });
    }
    if (!isSceneEpochCurrent(sceneEpoch)) return written;
    // Lot N2: a token whose slots, temporary hit points or death saves were left as they were is not counted restored (its
    // changes would write them to the archive as the newest) and is restored again in half a second, twice at most; after
    // that it is counted restored as before, so its play still reaches the archive.
    const retry = attempt < 2 ? [...stale] : [];
    for (const item of tokens) {
      if (!retry.includes(itemId(item))) restoredItems.set(itemId(item), actorProfileIdFromItem(item));
    }
    if (retry.length) {
      setTimer(() => {
        if (!isSceneEpochCurrent(sceneEpoch)) return;
        void restore(retry, { sceneEpoch, appeared, attempt: attempt + 1, vitals })
          .catch((error) => logger?.warn?.("[actor-state] restore again:", error?.message || error));
      }, retryDelayMs);
    }
    // Verifica dei ripristini (29/11): Owlbear's updateItems sends back the whole metadata it read, so another write on
    // the same token a moment later (the tracker's card at the entry into initiative) can undo this one: Aid was lost.
    // A moment later the written tokens are read again; one back to its fields before the write is restored once more.
    const checked = written.filter((id) => !retry.includes(id));
    if (verify && checked.length) {
      setTimer(() => {
        if (!isSceneEpochCurrent(sceneEpoch)) return;
        void (async () => {
          const live = sortItems(await itemsApi.getItems());
          if (!isSceneEpochCurrent(sceneEpoch)) return;
          const undone = checked.filter((id) => {
            const item = live.find((candidate) => itemId(candidate) === id);
            const before = writtenBefore.get(id);
            return item && before && actorProfileIdFromItem(item) === before.actorProfileId
              && actorStateFieldsSnapshot(metaOf(item)) === before.snapshot;
          });
          if (!undone.length) return;
          logger?.info?.("[actor-state] ripristino annullato da un'altra scrittura, rifatto", undone.map((id) => writtenBefore.get(id)?.name || id));
          await restore(undone, { sceneEpoch, appeared, attempt: 2, vitals, verify: false });
        })().catch((error) => logger?.warn?.("[actor-state] restore check:", error?.message || error));
      }, verifyDelayMs);
    }
    if (dirty) notifyDirty();
    return written;
  }

  // Token → archive: the state of a restored token changed.
  async function handleItemEvent(event) {
    const sceneEpoch = event?.sceneEpoch ?? getSceneEpoch();
    if (!isSceneEpochCurrent(sceneEpoch) || Number(restoredEpoch) !== Number(sceneEpoch)) return;
    const changed = (Array.isArray(event?.changedRecords) ? event.changedRecords : []).filter((record) => {
      if (!record?.after?.item) return false;
      const keys = changedSceneItemMetadataKeys(record.before, record.after);
      return ACTOR_STATE_META_FIELDS.some((field) => keys.has(field));
    });
    if (!changed.length) return;
    const actors = new Set();
    for (const record of changed) {
      const id = itemId(record.after.item);
      const actorProfileId = actorProfileIdFromItem(record.after.item);
      if (actorProfileId && restoredItems.get(id) === actorProfileId) actors.add(actorProfileId);
    }
    if (!actors.size) return;
    const archive = target();
    if (!archive) return;
    const allItems = Array.isArray(event?.allItems) && event.allItems.length
      ? event.allItems
      : changed.map((record) => record.after.item);
    const primaryByActor = primaryItemsByActor(allItems);
    let dirty = false;
    try {
      for (const actorProfileId of actors) {
        const primary = primaryByActor.get(actorProfileId);
        if (!primary || restoredItems.get(itemId(primary)) !== actorProfileId) continue;
        const state = actorStateFromMeta(metaOf(primary));
        // Lot S4: the pills change at every round's tick; a state the same as the last one written opens no transaction.
        const signature = JSON.stringify(state);
        if (lastSignature.get(actorProfileId) === signature) continue;
        if (await writeState(archive, actorProfileId, state)) dirty = true;
        lastSignature.set(actorProfileId, signature);
      }
    } catch (error) {
      failed(error);
    }
    if (dirty) notifyDirty();
  }

  function mount() {
    if (unsubscribeItems) return;
    unsubscribeItems = subscribeItems((event) => {
      void handleItemEvent(event).catch((error) => logger?.warn?.("[actor-state] change:", error?.message || error));
    }, { domains: ["tracker"] });
    unsubscribeEpoch = typeof subscribeEpoch === "function"
      ? subscribeEpoch(({ phase }) => {
        if (phase !== "unload") return;
        restoredEpoch = null;
        restoredItems.clear();
        lastSignature.clear();
      })
      : null;
  }

  function unmount() {
    unsubscribeItems?.();
    unsubscribeEpoch?.();
    unsubscribeItems = null;
    unsubscribeEpoch = null;
    restoredEpoch = null;
    restoredItems.clear();
    lastSignature.clear();
  }

  return Object.freeze({ restore, handleItemEvent, mount, unmount });
}

export const actorStateArchive = createActorStateArchive();

export function mountActorStateArchive() {
  actorStateArchive.mount();
  return () => actorStateArchive.unmount();
}
