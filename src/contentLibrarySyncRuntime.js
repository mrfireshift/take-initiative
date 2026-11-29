// La libreria dei contenuti (docs/STUDIO_LIBRERIA_CONTENUTI.md), lotto L5: the service in the GM's background that
// mirrors the monsters' stat blocks of this browser and the library on the archive server. It runs only with the
// library switched on in this browser (decision L-D5) and the archive's server configured (same address, same key).
// The deposit stays this browser's working copy: the pages read and write it as before, and the mirror only adds to it
// what the library holds newer. It never reads or writes a scene, a room or a token.
// A round: the stat blocks newer here go into the library's outbox, the outbox goes up and the server's changes come
// down (the actors' archive engine, in the space «~libreria»), then what the library holds newer is kept here.
// When: at start-up, when the switch or the server changes, when a page saves a stat block, when the network comes
// back, and every thirty seconds while something is still unsent after a failure.
import { createActorArchiveStore } from "./actorArchiveStore.js";
import { ACTOR_ARCHIVE_SERVER_KEY, readActorArchiveServer } from "./actorArchiveConfig.js";
import { createActorArchiveSync } from "./actorArchiveSync.js";
import {
  CONTENT_LIBRARY_FLAG_KEY,
  CONTENT_LIBRARY_KIND_STATBLOCK,
  CONTENT_LIBRARY_SECTION,
  CONTENT_LIBRARY_SPACE,
  contentLibraryEnabled,
  contentLibraryErrorText,
  contentLibraryPrefersLocal,
  openContentLibraryChannel,
  statblocksToKeep,
  statblocksToSend,
  writeContentLibraryStatus,
} from "./contentLibraryCore.js";
import { createMonsterStatblockTextStore } from "./monsterStatblockTextStore.js";

export const CONTENT_LIBRARY_RETRY_MS = 30_000;
const DIRTY_DELAY_MS = 400;

/**
 * obr: the SDK, only for the one notice of a failure (none in the tests). Returns { syncNow, stop }.
 */
export function mountContentLibrarySync({
  obr = null,
  store = createActorArchiveStore(),
  statblocks = createMonsterStatblockTextStore(),
  fetch = globalThis.fetch,
  enabled = contentLibraryEnabled,
  readServer = readActorArchiveServer,
  writeStatus = writeContentLibraryStatus,
  host = globalThis,
  setTimer = (callback, delay) => setTimeout(callback, delay),
  clearTimer = (handle) => clearTimeout(handle),
  now = Date.now,
} = {}) {
  const engine = createActorArchiveSync({ store, fetch, preferLocal: contentLibraryPrefersLocal });
  let stopped = false;
  let timer = null;
  let failureTold = false;

  const notify = (message) => {
    try { void obr?.notification?.show?.(message, "WARNING")?.catch?.(() => {}); } catch {}
  };

  function schedule(delay) {
    if (stopped) return;
    if (timer !== null) clearTimer(timer);
    timer = setTimer(() => {
      timer = null;
      void syncNow();
    }, delay);
    // Node (the tests): a pending round must not keep the process alive.
    timer?.unref?.();
  }

  async function round(server) {
    // 1. What this browser holds newer goes into the outbox.
    const sent = statblocksToSend(await statblocks.list(), await store.list(CONTENT_LIBRARY_SPACE));
    for (const record of sent) {
      await store.writeSection(CONTENT_LIBRARY_SPACE, CONTENT_LIBRARY_KIND_STATBLOCK, record.key, CONTENT_LIBRARY_SECTION, record,
        { name: record.name || record.ref || record.key, now });
    }
    // 2. The outbox goes up, the server's changes come down.
    const summary = await engine.sync(CONTENT_LIBRARY_SPACE, server);
    // 3. What the library holds newer is kept here, also after a failed round: the copy already received stays.
    const library = await store.list(CONTENT_LIBRARY_SPACE);
    let kept = 0;
    for (const record of statblocksToKeep(library, await statblocks.list())) {
      if ((await statblocks.putIfNewer(record)).written) kept += 1;
    }
    const inLibrary = library.filter((record) => record.kind === CONTENT_LIBRARY_KIND_STATBLOCK && record.sections?.[CONTENT_LIBRARY_SECTION]).length;
    return { ...summary, kept, statblocks: inLibrary };
  }

  async function syncNow() {
    if (stopped || !enabled()) return null;
    const server = readServer();
    if (!server) return null;
    let summary;
    try {
      summary = await round(server);
    } catch (error) {
      summary = { ok: false, error: String(error?.message || error || "errore"), pending: 0, pulled: 0, pushed: 0, kept: 0, statblocks: 0 };
    }
    if (stopped) return summary;
    const error = summary.ok ? "" : contentLibraryErrorText(summary.error);
    writeStatus({ at: now(), ok: summary.ok, error, pending: summary.pending, pulled: summary.pulled, pushed: summary.pushed,
      kept: summary.kept, statblocks: summary.statblocks });
    if (summary.ok) {
      failureTold = false;
    } else {
      console.warn("[content-library] sincronizzazione:", summary.error);
      // Told once, until a round succeeds: the deposit and the outbox keep everything meanwhile.
      if (!failureTold) notify(`Libreria: ${error || "server non raggiungibile."} Gli statblock restano in questo browser.`);
      failureTold = true;
    }
    if (!summary.ok || summary.pending > 0) schedule(CONTENT_LIBRARY_RETRY_MS);
    return summary;
  }

  const channel = openContentLibraryChannel();
  if (channel) {
    channel.onmessage = (event) => schedule(event?.data?.type === "sync-now" ? 0 : DIRTY_DELAY_MS);
  }
  const onStorage = (event) => {
    if (event?.key === CONTENT_LIBRARY_FLAG_KEY || event?.key === ACTOR_ARCHIVE_SERVER_KEY) schedule(0);
  };
  const onOnline = () => schedule(0);
  host?.addEventListener?.("storage", onStorage);
  host?.addEventListener?.("online", onOnline);
  schedule(0);

  function stop() {
    stopped = true;
    if (timer !== null) clearTimer(timer);
    timer = null;
    try { channel?.close(); } catch {}
    host?.removeEventListener?.("storage", onStorage);
    host?.removeEventListener?.("online", onOnline);
  }

  return { syncNow, stop };
}
