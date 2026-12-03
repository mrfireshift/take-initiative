// F3-D10 of take-initiative-vtt (its docs/PIANO_FASE_3.md): the GM's Ctrl+Z in the VTT undoes the most recent thing.
// The background offers the host, through the platform layer, the latest History entry that Ctrl+Z may undo
// (historyVttUndoCore.js), each time the History or the scene changes; the host calls back when Ctrl+Z picks it. On
// Owlbear nobody takes the offer (Ctrl+Z never reaches the plugin there) and nothing is mounted: Alt+Z stays the undo.
import OBR from "@owlbear-rodeo/sdk";
import { offerUndo } from "#platform";
import { ID } from "./constants.js";
import { getHistoryEntries, undoHistoryEntry, undoHistoryThrough } from "./history.js";
import { currentSceneEpoch, isCurrentSceneEpoch, subscribeSceneEpoch } from "./sceneEpoch.js";
import { vttUndoTarget } from "./historyVttUndoCore.js";

const HISTORY_CHANGE_CHANNEL = `${ID}/history-change`;
const REFRESH_DELAY_MS = 60;

let mounted = false;
let undoing = false;
let refreshTimer = null;
let refreshRun = 0;

async function refreshOffer() {
  const run = ++refreshRun;
  const sceneEpoch = currentSceneEpoch();
  let target = null;
  try {
    target = vttUndoTarget(await getHistoryEntries());
  } catch {
    target = null;
  }
  // A later refresh, or another scene, has the last word.
  if (run !== refreshRun || !isCurrentSceneEpoch(sceneEpoch)) return;
  offerUndo(target ? { at: target.at, label: target.label, undo: () => undoOffered(sceneEpoch) } : null);
}

function scheduleRefresh() {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    void refreshOffer();
  }, REFRESH_DELAY_MS);
}

// Ctrl+Z picked Take Initiative: the latest entry as the History is now (it may have changed since the offer).
async function undoOffered(sceneEpoch) {
  if (undoing || !isCurrentSceneEpoch(sceneEpoch)) return null;
  undoing = true;
  try {
    const target = vttUndoTarget(await getHistoryEntries());
    if (!target || !isCurrentSceneEpoch(sceneEpoch)) return null;
    const result = target.through
      ? await undoHistoryThrough(undefined, { sceneEpoch })
      : await undoHistoryEntry(target.id, { sceneEpoch });
    if (!isCurrentSceneEpoch(sceneEpoch)) return null;
    const status = result?.status;
    if (status === "conflict" || status === "failed" || status === "rejected") {
      const reason = result?.result?.reason || result?.reason || status;
      console.warn("[history] Ctrl+Z non applicato:", reason);
      const message = status === "conflict"
        ? `«${target.label}» non si annulla: la scena è cambiata da allora. Apri la Cronologia per vedere perché.`
        : `«${target.label}» non si annulla ora (${reason}).`;
      await OBR.notification.show(message, "WARNING").catch(() => {});
    }
    return status || null;
  } catch (error) {
    console.warn("[history] Ctrl+Z:", error?.message || error);
    return null;
  } finally {
    undoing = false;
    scheduleRefresh();
  }
}

export async function mountVttUndoOffer() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM") return false;
  // Nobody takes the offer outside the VTT's host (or with a host older than contract 1.3).
  if (!offerUndo(null)) return false;
  mounted = true;
  OBR.broadcast.onMessage(HISTORY_CHANGE_CHANNEL, (event) => {
    if (event?.data?.type === "changed") scheduleRefresh();
  });
  subscribeSceneEpoch(({ phase }) => {
    if (phase === "unload") {
      refreshRun += 1;
      offerUndo(null);
      return;
    }
    if (phase === "ready") scheduleRefresh();
  });
  scheduleRefresh();
  return true;
}
