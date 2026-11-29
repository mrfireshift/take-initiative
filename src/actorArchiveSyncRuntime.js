// Archivio degli attori (docs/PIANO_ARCHIVIO_ATTORI.md), lotto A3: the service in the GM's background that keeps the
// working archive of the room and the archive server aligned. It runs only with the archive switched on in this browser
// and a server configured (the Options). It never stands between the GM and a card: opening and saving work on the
// working archive, and what is not sent yet waits in the outbox.
// When: at start-up, at every scene opening, when a page of the plugin writes to the archive, when the configuration
// changes, when the network comes back, and every thirty seconds while something is still unsent after a failure.
import {
  ACTOR_ARCHIVE_FLAG_KEY,
  actorArchiveEnabled,
  createActorArchiveStore,
  openActorArchiveChannel,
} from "./actorArchiveStore.js";
import {
  ACTOR_ARCHIVE_SERVER_KEY,
  readActorArchiveServer,
  readActorArchiveStatus,
  writeActorArchiveStatus,
} from "./actorArchiveConfig.js";
import { createActorArchiveSync } from "./actorArchiveSync.js";
import { initiativeCardArchivePrefersLocal } from "./initiativeCardArchiveCore.js";
import { ACTOR_VITALS_ARCHIVE_SECTION, actorVitalsArchivePrefersLocal } from "./actorVitalsArchiveCore.js";

export const ACTOR_ARCHIVE_RETRY_MS = 30_000;
const DIRTY_DELAY_MS = 400;
// Decision E6 (lot A4): hit points go to the server after two seconds of quiet; every new hit starts them again.
export const ACTOR_ARCHIVE_VITALS_QUIET_MS = 2_000;

function italianList(names) {
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names.at(-1)}` : names.join("");
}

// The rule of a conflict between the two computers, section by section: the newer card (lot A3) and the newer hit
// points (decision F2 of lot A4) stay; for any other section the server's wins (decision E4).
export function actorArchivePrefersLocal(section, localValue, serverValue) {
  return initiativeCardArchivePrefersLocal(section, localValue, serverValue)
    || actorVitalsArchivePrefersLocal(section, localValue, serverValue);
}

function conflictNames(conflicts, section) {
  return [...new Set((Array.isArray(conflicts) ? conflicts : [])
    .filter((conflict) => conflict?.section === section)
    .map((conflict) => String(conflict.name || "").trim() || "un personaggio"))];
}

// What the GM reads when cards or hit points written here gave way to newer ones of another computer; "" when none did.
export function actorArchiveConflictNotice(conflicts) {
  const notices = [];
  const cards = conflictNames(conflicts, "card");
  if (cards.length) {
    notices.push(`Archivio: su un altro computer c'è una versione più recente ${cards.length === 1 ? "della scheda" : "delle schede"} di ${italianList(cards)}. Uso quella.`);
  }
  const vitals = conflictNames(conflicts, ACTOR_VITALS_ARCHIVE_SECTION);
  if (vitals.length) {
    notices.push(`Archivio: su un altro computer ci sono PF più recenti per ${italianList(vitals)}. Uso quelli.`);
  }
  // Lot A5: the play state follows decision E4, the server's wins.
  const state = conflictNames(conflicts, "state");
  if (state.length) {
    notices.push(`Archivio: su un altro computer lo stato di gioco di ${italianList(state)} è più recente. Uso quello.`);
  }
  return notices.join(" ");
}

/**
 * obr: the SDK (room.id, notification). onCardsPulled: called after cards arrived from the server, to realign the
 * scene's tokens. onVitalsPulled(actorProfileIds): the same for hit points (lot A4), onStatePulled(actorProfileIds) for
 * the play state of other characters (lot A5). onImported(): a page of the plugin imported a file into the archive
 * (lot A6 bis), to relink the open scene's tokens. subscribeSceneReady(listener):
 * calls listener at every scene opening and returns its unsubscribe. Returns { syncNow, stop }.
 */
export function mountActorArchiveSync({
  obr,
  store = createActorArchiveStore(),
  fetch = globalThis.fetch,
  onCardsPulled = null,
  onVitalsPulled = null,
  onStatePulled = null,
  onImported = null,
  // «Salva gli attori della scena» (docs/STUDIO_SALVA_ATTORI_SCENA.md, SA2): the save, whose result goes back to the panel.
  onSaveScene = null,
  subscribeSceneReady = null,
  host = globalThis,
  setTimer = (callback, delay) => setTimeout(callback, delay),
  clearTimer = (handle) => clearTimeout(handle),
  now = Date.now,
} = {}) {
  const engine = createActorArchiveSync({ store, fetch, preferLocal: actorArchivePrefersLocal });
  let stopped = false;
  let timer = null;
  // When the pending round starts, and whether it waits for quiet after hit points (lot A4).
  let timerDue = 0;
  let timerQuiet = false;
  let failureTold = false;

  const notify = (message) => {
    try { void obr?.notification?.show?.(message, "WARNING")?.catch?.(() => {}); } catch {}
  };

  // quiet: the round of a hit points write. It never puts off a sooner round for a card, which takes the hit points
  // with it; another hit puts it off again.
  function schedule(delay, { quiet = false } = {}) {
    if (stopped) return;
    if (quiet && timer !== null && !timerQuiet && timerDue <= now() + delay) return;
    if (timer !== null) clearTimer(timer);
    timerDue = now() + delay;
    timerQuiet = quiet;
    timer = setTimer(() => {
      timer = null;
      void syncNow();
    }, delay);
    // Node (the tests): a pending round must not keep the process alive.
    timer?.unref?.();
  }

  async function syncNow() {
    if (stopped || !actorArchiveEnabled()) return null;
    const server = readActorArchiveServer();
    let roomId = "";
    try { roomId = String(obr?.room?.id || ""); } catch {}
    if (!server || !roomId) return null;
    const summary = await engine.sync(roomId, server);
    if (stopped) return summary;
    const conflictNotice = actorArchiveConflictNotice(summary.conflicts);
    // Decision G4 of lot A6: the status keeps the last conflict of this room until another one comes.
    const previous = readActorArchiveStatus();
    const conflict = conflictNotice ? { at: now(), text: conflictNotice }
      : previous?.roomId === roomId && previous?.conflict?.text ? previous.conflict : undefined;
    writeActorArchiveStatus({ at: now(), roomId, ok: summary.ok, error: summary.error, pending: summary.pending,
      pulled: summary.pulled, pushed: summary.pushed, ...(conflict ? { conflict } : {}) });
    if (typeof onCardsPulled === "function" && summary.pulledSections.some((entry) => entry.section === "card")) {
      try { await onCardsPulled(); } catch (error) { console.warn("[actor-archive] realignment:", error?.message || error); }
    }
    const pulledVitals = [...new Set(summary.pulledSections
      .filter((entry) => entry.section === ACTOR_VITALS_ARCHIVE_SECTION && entry.kind === "actor")
      .map((entry) => entry.id))];
    if (typeof onVitalsPulled === "function" && pulledVitals.length) {
      try { await onVitalsPulled(pulledVitals); } catch (error) { console.warn("[actor-archive] hit points realignment:", error?.message || error); }
    }
    // The characters already realigned for their hit points took their play state too (lot A5).
    const pulledState = [...new Set(summary.pulledSections
      .filter((entry) => entry.section === "state" && entry.kind === "actor")
      .map((entry) => entry.id))]
      .filter((id) => typeof onVitalsPulled !== "function" || !pulledVitals.includes(id));
    if (typeof onStatePulled === "function" && pulledState.length) {
      try { await onStatePulled(pulledState); } catch (error) { console.warn("[actor-archive] play state realignment:", error?.message || error); }
    }
    if (conflictNotice) notify(conflictNotice);
    if (summary.ok) {
      failureTold = false;
    } else {
      console.warn("[actor-archive] sincronizzazione:", summary.error);
      // Told once, until a round succeeds: the outbox keeps everything meanwhile.
      if (!failureTold) notify("Archivio online non raggiungibile: le modifiche restano in questo browser e partono appena torna.");
      failureTold = true;
    }
    if (!summary.ok || summary.pending > 0) schedule(ACTOR_ARCHIVE_RETRY_MS);
    return summary;
  }

  const channel = openActorArchiveChannel();
  if (channel) {
    channel.onmessage = (event) => {
      const type = event?.data?.type;
      // Hit points and play state (lot A5) alike: after two seconds of quiet.
      if (type === ACTOR_VITALS_ARCHIVE_SECTION || type === "state") schedule(ACTOR_ARCHIVE_VITALS_QUIET_MS, { quiet: true });
      else schedule(type === "sync-now" || type === "imported" ? 0 : DIRTY_DELAY_MS);
      // Lot A6 bis (decision H1): after an import the open scene's tokens are relinked at once.
      if (type === "imported" && typeof onImported === "function" && !stopped) {
        Promise.resolve().then(onImported).catch((error) => console.warn("[actor-archive] relink after import:", error?.message || error));
      }
      // Lot SA2: the open scene's characters to the archive, then at once to the server; the result to the panel.
      if (type === "save-scene" && typeof onSaveScene === "function" && !stopped) {
        Promise.resolve().then(onSaveScene)
          .then((result) => ({ ok: true, ...(result || {}) }), (error) => ({ ok: false, error: String(error?.message || error) }))
          .then((result) => {
            try { channel.postMessage({ type: "save-scene-done", result }); } catch {}
            schedule(0);
          });
      }
    };
  }
  const onStorage = (event) => {
    if (event?.key === ACTOR_ARCHIVE_FLAG_KEY || event?.key === ACTOR_ARCHIVE_SERVER_KEY) schedule(0);
  };
  const onOnline = () => schedule(0);
  host?.addEventListener?.("storage", onStorage);
  host?.addEventListener?.("online", onOnline);
  const unsubscribeScene = typeof subscribeSceneReady === "function" ? subscribeSceneReady(() => schedule(0)) : null;
  schedule(0);

  function stop() {
    stopped = true;
    if (timer !== null) clearTimer(timer);
    timer = null;
    try { channel?.close(); } catch {}
    host?.removeEventListener?.("storage", onStorage);
    host?.removeEventListener?.("online", onOnline);
    try { unsubscribeScene?.(); } catch {}
  }

  return { syncNow, stop };
}
