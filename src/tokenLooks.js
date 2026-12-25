// VFX-D1 / VFX-D2 (contract 1.57): offers temporary portrait looks (starting with Invisibility) to the VTT host in
// every window (GM, table, players) from that window's visible scene items, aligned with fade clips and cleared on
// Undo or scene unload. No-op on Owlbear or on hosts older than 1.57.
import OBR from "@owlbear-rodeo/sdk";
import { hostClock, offerTokenLooks } from "#platform";
import { EMBERS_MATCHED_VISUAL_CHANNEL, onOwnMatchedVisual } from "./embersMatchedVisualCore.js";
import { subscribeSceneEpoch } from "./sceneEpoch.js";
import {
  TOKEN_LOOK_MANUAL_MS,
  TOKEN_LOOK_PENDING_CUE_WAIT_MS,
  buildSceneTokenLooks,
  tokenLookKindForItem,
  visualTransitionCueFromEvent,
} from "./tokenLooksCore.js";

export const TOKEN_LOOKS_SOURCE = "take-initiative";

let mounted = false;
let initialized = false;
let timer = 0;
let expireTimer = 0;
let revision = 0;
let unsubscribers = [];
const cues = new Map();
const pending = new Map();
const previousKindById = new Map();

function clockNow() {
  const clock = hostClock();
  return clock ? clock() : Date.now();
}

function resetSceneTracking() {
  initialized = false;
  cues.clear();
  pending.clear();
  previousKindById.clear();
  clearTimeout(expireTimer);
  expireTimer = 0;
}

function pruneState(now) {
  for (const [id, cue] of cues) {
    if (!(cue.expiresAt > now)) cues.delete(id);
  }
  for (const [id, entry] of pending) {
    if (now >= entry.until + TOKEN_LOOK_MANUAL_MS + 200) pending.delete(id);
  }
}

function scheduleNextExpiry(now) {
  clearTimeout(expireTimer);
  expireTimer = 0;
  let soonest = Infinity;
  for (const cue of cues.values()) {
    const finish = cue.mode === "end" ? cue.at + cue.durationMs + 40 : cue.expiresAt;
    if (finish > now && finish < soonest) soonest = finish;
  }
  for (const entry of pending.values()) {
    if (entry.until > now && entry.until < soonest) soonest = entry.until;
  }
  if (Number.isFinite(soonest)) {
    expireTimer = setTimeout(() => {
      expireTimer = 0;
      schedule(0);
    }, Math.max(20, Math.min(10_000, soonest - now)));
  }
}

function updatePendingTransitions(items, now) {
  const seenIds = new Set();
  for (const item of Array.isArray(items) ? items : []) {
    const id = String(item?.id || "").trim();
    if (!id) continue;
    seenIds.add(id);
    const nextKind = tokenLookKindForItem(item);
    const prevKind = previousKindById.get(id) ?? null;
    if (initialized && nextKind !== prevKind) {
      const cue = cues.get(id);
      const hasValidCue = cue && cue.expiresAt > now
        && ((nextKind && cue.mode === "start" && cue.kind === nextKind)
          || (!nextKind && cue.mode === "end"));
      if (!hasValidCue) {
        if (nextKind && !prevKind) {
          pending.set(id, { mode: "enter", kind: nextKind, until: now + TOKEN_LOOK_PENDING_CUE_WAIT_MS });
        } else if (!nextKind && prevKind) {
          pending.set(id, { mode: "leave", kind: prevKind, until: now + TOKEN_LOOK_PENDING_CUE_WAIT_MS });
        }
      }
    }
    if (nextKind) previousKindById.set(id, nextKind);
    else previousKindById.delete(id);
  }
  for (const id of [...previousKindById.keys()]) {
    if (!seenIds.has(id)) {
      previousKindById.delete(id);
      pending.delete(id);
      cues.delete(id);
    }
  }
  initialized = true;
}

async function offerNow() {
  const own = ++revision;
  try {
    if (!await OBR.scene.isReady().catch(() => false)) {
      if (mounted && own === revision) {
        resetSceneTracking();
        offerTokenLooks(TOKEN_LOOKS_SOURCE, []);
      }
      return;
    }
    const items = await OBR.scene.items.getItems();
    if (!mounted || own !== revision) return;
    const now = clockNow();
    pruneState(now);
    updatePendingTransitions(items, now);
    const looks = buildSceneTokenLooks(items, { cues, pending, now });
    offerTokenLooks(TOKEN_LOOKS_SOURCE, looks);
    scheduleNextExpiry(now);
  } catch (error) {
    console.warn("[token-looks]", error?.message || error);
  }
}

function schedule(delay = 30) {
  if (!mounted) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    timer = 0;
    void offerNow();
  }, Math.max(0, Number(delay) || 0));
}

function handleVisualEvent(rawEvent) {
  if (!mounted) return;
  const now = clockNow();
  const parsed = visualTransitionCueFromEvent(rawEvent, now);
  if (!parsed) return;
  if (parsed.type === "undo") {
    cues.clear();
    pending.clear();
    // Undo applies immediately without waiting for a clip cue.
    initialized = false;
    schedule(0);
    return;
  }
  for (const targetId of parsed.targetIds) {
    pending.delete(targetId);
    cues.set(targetId, {
      kind: parsed.kind,
      mode: parsed.mode,
      at: parsed.at,
      durationMs: parsed.durationMs,
      expiresAt: parsed.expiresAt,
    });
  }
  schedule(0);
}

export function mountTokenLooks() {
  if (mounted) return true;
  if (!offerTokenLooks(TOKEN_LOOKS_SOURCE, [])) return false;
  mounted = true;
  resetSceneTracking();
  const stopItems = OBR.scene.items?.onChange?.(() => schedule(30));
  const stopBroadcast = OBR.broadcast?.onMessage?.(EMBERS_MATCHED_VISUAL_CHANNEL, (event) => {
    handleVisualEvent(event?.data);
  });
  const stopOwn = onOwnMatchedVisual((event) => handleVisualEvent(event));
  const stopEpoch = subscribeSceneEpoch(({ phase }) => {
    if (phase === "unload") {
      resetSceneTracking();
      offerTokenLooks(TOKEN_LOOKS_SOURCE, []);
      return;
    }
    if (phase === "ready") {
      resetSceneTracking();
      schedule(0);
    }
  });
  const stopReady = OBR.scene?.onReadyChange?.((ready) => {
    resetSceneTracking();
    if (!ready) offerTokenLooks(TOKEN_LOOKS_SOURCE, []);
    else schedule(0);
  });
  unsubscribers = [stopItems, stopBroadcast, stopOwn, stopEpoch, stopReady].filter((fn) => typeof fn === "function");
  if (typeof globalThis.window?.addEventListener === "function") {
    globalThis.window.addEventListener("pagehide", unmountTokenLooks, { once: true });
  }
  schedule(0);
  return true;
}

export function unmountTokenLooks() {
  if (!mounted) return;
  mounted = false;
  revision += 1;
  clearTimeout(timer);
  timer = 0;
  resetSceneTracking();
  for (const stop of unsubscribers) stop?.();
  unsubscribers = [];
  offerTokenLooks(TOKEN_LOOKS_SOURCE, null);
}
