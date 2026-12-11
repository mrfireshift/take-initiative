import OBR from "@owlbear-rodeo/sdk";
import {
  EFFECT_SAVE_REMINDER_NOTICE_CHANNEL,
  ID,
  REMINDER_HISTORY_REARM_CHANNEL,
  SPELL_ZONE_TRIGGER_NOTICE_CHANNEL,
} from "./constants.js";
import {
  acceptTurnNoticeLayoutRevision,
  enqueueTurnNoticeHostPayload,
  shouldCloseTurnNoticeFromHiddenLayout,
  shouldHonorTurnNoticeCloseRequest,
  turnNoticeUrlPayload,
} from "./turnNoticeHostCore.js";
import { receiveDeathSaveNotices, splitDeathSaveNotices, withdrawHistoryReplayDeathSaves } from "./deathSaveNoticeHost.js";
import { noticeReachesPlayer, turnNoticeForPlayer } from "./playerAssignmentCore.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import { selectOnlineRoomProfile, selectPlayerRemindersMineOnly } from "./options/optionsSelectors.js";

const TURN_NOTICE_CHANNEL = `${ID}/turn-notice`;
const TURN_NOTICE_READY_CHANNEL = `${TURN_NOTICE_CHANNEL}/ready`;
const TURN_NOTICE_LAYOUT_CHANNEL = `${TURN_NOTICE_CHANNEL}/layout`;
const TURN_NOTICE_UI_CHANNEL = `${TURN_NOTICE_CHANNEL}/ui`;
const TURN_NOTICE_CONTROL_CHANNEL = `${TURN_NOTICE_CHANNEL}/control`;
// Online room profile (lot O4b): a player who joins or reloads during a combat asks the GM for the turn notice.
export const TURN_NOTICE_REPLAY_CHANNEL = `${TURN_NOTICE_CHANNEL}/replay`;
const TURN_NOTICE_REPLAY_DELAY_MS = 1500;
const TURN_NOTICE_POPOVER_ID = `${ID}/turn-notice-modal`;
const TURN_NOTICE_CARD_WIDTH = 500;
const TURN_NOTICE_FRAME_GUTTER = 4;
const TURN_NOTICE_POPOVER_TOP_RATIO = 0.09;
const TURN_NOTICE_READY_RETRY_MS = 800;
const TURN_NOTICE_LAYOUT_ACK_TIMEOUT_MS = 1800;

let mounted = false;
let popoverOpen = false;
let readySceneEpoch = null;
let requestedSceneEpoch = 0;
let activityRevision = 0;
let awaitingVisibleLayout = false;
let pendingPayloads = [];
let hostQueue = Promise.resolve();
let noticePumpQueued = false;
let noticeAwaitingReady = false;
let readyRetryTimer = null;
let layoutAckTimer = null;
let layoutAckToken = 0;
let latestLayoutRevision = 0;
// Online room profile (lot O4a): the turn shown is this player's own («Tocca a te»). The host does not close it when
// the page cannot confirm its layout in time (a hidden Owlbear tab): the page's own countdown does.
let currentNoticeSticky = false;
let hostRole = "";
let ownConnectionId = "";

function selfPlayerId() {
  try { return String(OBR.player.id || ""); } catch { return ""; }
}

// Online room profile (lot O4b): the reminders this screen keeps. The GM's copy is never filtered.
function remindersMineOnly() {
  try { return runtimeOptionsService.get(selectPlayerRemindersMineOnly) === true; } catch { return false; }
}

function noticesForThisScreen(notices, { deathSave = false } = {}) {
  const selfId = selfPlayerId();
  const mineOnly = remindersMineOnly();
  return (Array.isArray(notices) ? notices : []).filter((notice) => noticeReachesPlayer(notice, selfId, {
    role: hostRole || "PLAYER", mineOnly, deathSave,
  }));
}

function enqueueHostTask(task) {
  hostQueue = hostQueue.then(task, task);
  return hostQueue;
}

function clearReadyRetry() {
  if (readyRetryTimer !== null) clearTimeout(readyRetryTimer);
  readyRetryTimer = null;
}

function clearLayoutAckTimer() {
  if (layoutAckTimer !== null) clearTimeout(layoutAckTimer);
  layoutAckTimer = null;
  layoutAckToken += 1;
}

function scheduleLayoutAckTimeout() {
  clearLayoutAckTimer();
  const token = layoutAckToken;
  const revision = activityRevision;
  layoutAckTimer = setTimeout(() => {
    layoutAckTimer = null;
    if (
      token !== layoutAckToken
      || !popoverOpen
      || !awaitingVisibleLayout
      || revision !== activityRevision
      || pendingPayloads.length
      || currentNoticeSticky
    ) return;
    awaitingVisibleLayout = false;
    void enqueueHostTask(async () => {
      if (
        !popoverOpen
        || token !== layoutAckToken
        || revision !== activityRevision
        || pendingPayloads.length
      ) return;
      await OBR.popover.close(TURN_NOTICE_POPOVER_ID).catch(() => {});
      popoverOpen = false;
      readySceneEpoch = null;
      awaitingVisibleLayout = false;
      latestLayoutRevision = 0;
      noticeAwaitingReady = false;
      clearReadyRetry();
    }).catch(() => {});
  }, TURN_NOTICE_LAYOUT_ACK_TIMEOUT_MS);
}

function scheduleReadyRetry() {
  clearReadyRetry();
  readyRetryTimer = setTimeout(() => {
    readyRetryTimer = null;
    if (
      !popoverOpen
      || !pendingPayloads.length
      || readySceneEpoch === requestedSceneEpoch
    ) return;
    noticeAwaitingReady = false;
    scheduleNoticePump();
  }, TURN_NOTICE_READY_RETRY_MS);
}

function payloadSceneEpoch(payload) {
  const value = Number(payload?.sceneEpoch);
  return Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : null;
}

function initialPopoverHeight(payload) {
  if (payload?.type === "show-turn-notice") return 122;
  return 158;
}

// True when the payload rode in the popup's URL: the page draws it before announcing that it is ready.
async function openTurnNoticePopover(payload) {
  if (popoverOpen) return false;
  let viewportWidth = 1200;
  let viewportHeight = 800;
  const [reportedWidth, reportedHeight] = await Promise.all([
    OBR.viewport.getWidth().catch(() => viewportWidth),
    OBR.viewport.getHeight().catch(() => viewportHeight),
  ]);
  viewportWidth = Number(reportedWidth) || viewportWidth;
  viewportHeight = Number(reportedHeight) || viewportHeight;
  const cardWidth = Math.min(TURN_NOTICE_CARD_WIDTH, Math.max(312, viewportWidth - 40));
  const width = cardWidth + TURN_NOTICE_FRAME_GUTTER * 2;
  const top = Math.max(12, Math.round(viewportHeight * TURN_NOTICE_POPOVER_TOP_RATIO));
  const anchorTop = Math.max(8, top - TURN_NOTICE_FRAME_GUTTER);
  const urlPayload = turnNoticeUrlPayload(payload);
  await OBR.popover.open({
    id: TURN_NOTICE_POPOVER_ID,
    url: urlPayload ? `/turn-notice.html?payload=${urlPayload}` : "/turn-notice.html",
    width,
    height: initialPopoverHeight(payload),
    anchorReference: "POSITION",
    anchorPosition: { left: viewportWidth / 2, top: anchorTop },
    anchorOrigin: { horizontal: "CENTER", vertical: "TOP" },
    transformOrigin: { horizontal: "CENTER", vertical: "TOP" },
    hidePaper: true,
    disableClickAway: true,
    marginThreshold: 12,
  });
  popoverOpen = true;
  readySceneEpoch = null;
  awaitingVisibleLayout = false;
  latestLayoutRevision = 0;
  clearLayoutAckTimer();
  return !!urlPayload;
}

async function requestReadySceneEpoch() {
  await OBR.broadcast.sendMessage(
    TURN_NOTICE_READY_CHANNEL,
    {
      type: "turn-notice-ready-request",
      sceneEpoch: requestedSceneEpoch,
    },
    { destination: "LOCAL" },
  );
}

async function flushPendingPayloads() {
  if (!popoverOpen || readySceneEpoch !== requestedSceneEpoch) return;
  while (pendingPayloads.length) {
    const payload = pendingPayloads.shift();
    awaitingVisibleLayout = true;
    scheduleLayoutAckTimeout();
    try {
      await OBR.broadcast.sendMessage(
        TURN_NOTICE_UI_CHANNEL,
        payload,
        { destination: "LOCAL" },
      );
    } catch (error) {
      pendingPayloads.unshift(payload);
      throw error;
    }
  }
}

function scheduleNoticePump() {
  if (noticePumpQueued || noticeAwaitingReady || !pendingPayloads.length) return;
  noticePumpQueued = true;
  let completed = true;
  void enqueueHostTask(async () => {
    const first = pendingPayloads[0];
    if (await openTurnNoticePopover(first)) {
      // Delivered with the page: out of the queue, unless a newer turn already took its place (that one follows
      // after the handshake and wins by its noticeId). Its visible layout is awaited as for a flushed payload; the
      // timeout starts once the page is ready, since the page draws it before announcing that.
      if (pendingPayloads[0] === first) pendingPayloads.shift();
      awaitingVisibleLayout = true;
    }
    if (readySceneEpoch !== requestedSceneEpoch) {
      noticeAwaitingReady = true;
      try {
        await requestReadySceneEpoch();
        scheduleReadyRetry();
      } catch (error) {
        noticeAwaitingReady = false;
        throw error;
      }
      return;
    }
    await flushPendingPayloads();
  }).catch(() => {
    completed = false;
  }).finally(() => {
    noticePumpQueued = false;
    if (completed && !noticeAwaitingReady && pendingPayloads.length) scheduleNoticePump();
  });
}

function receiveNoticePayload(payload) {
  if (payload?.type === "show-turn-notice") {
    const forYou = turnNoticeForPlayer(payload, selfPlayerId(), hostRole);
    if (forYou) payload = { ...payload, forYou };
    currentNoticeSticky = forYou === "current";
  }
  activityRevision += 1;
  const sceneEpoch = payloadSceneEpoch(payload);
  if (sceneEpoch !== null) requestedSceneEpoch = sceneEpoch;
  pendingPayloads = enqueueTurnNoticeHostPayload(pendingPayloads, payload);
  scheduleNoticePump();
}

function receiveReadyMessage(payload) {
  let completed = true;
  void enqueueHostTask(async () => {
    if (!popoverOpen) {
      noticeAwaitingReady = false;
      return;
    }
    const sceneEpoch = payloadSceneEpoch(payload);
    if (sceneEpoch !== requestedSceneEpoch) {
      try {
        await requestReadySceneEpoch();
        scheduleReadyRetry();
      } catch (error) {
        noticeAwaitingReady = false;
        throw error;
      }
      return;
    }
    clearReadyRetry();
    noticeAwaitingReady = false;
    readySceneEpoch = sceneEpoch;
    // A notice delivered in the URL and not yet shown: the page is up, so its layout now has the usual time.
    if (awaitingVisibleLayout && layoutAckTimer === null && !pendingPayloads.length) scheduleLayoutAckTimeout();
    await flushPendingPayloads();
  }).catch(() => {
    completed = false;
  }).finally(() => {
    if (completed && !noticeAwaitingReady && pendingPayloads.length) scheduleNoticePump();
  });
}


function receiveControlMessage(payload) {
  if (payload?.type !== "close-turn-notice") return;
  const requestEpoch = payloadSceneEpoch(payload);
  if (!shouldHonorTurnNoticeCloseRequest({
    popoverOpen,
    requestSceneEpoch: requestEpoch,
    currentSceneEpoch: requestedSceneEpoch,
    pendingPayloadCount: pendingPayloads.length,
  })) return;
  activityRevision += 1;
  void enqueueHostTask(async () => {
    if (!shouldHonorTurnNoticeCloseRequest({
      popoverOpen,
      requestSceneEpoch: requestEpoch,
      currentSceneEpoch: requestedSceneEpoch,
      pendingPayloadCount: pendingPayloads.length,
    })) return;
    await OBR.popover.close(TURN_NOTICE_POPOVER_ID).catch(() => {});
    popoverOpen = false;
    readySceneEpoch = null;
    awaitingVisibleLayout = false;
    latestLayoutRevision = 0;
    noticeAwaitingReady = false;
    clearLayoutAckTimer();
    clearReadyRetry();
  }).catch(() => {});
}

function receiveLayoutMessage(payload) {
  const activityAtMessage = activityRevision;
  if (!popoverOpen) return;
  const layoutRevision = acceptTurnNoticeLayoutRevision(
    latestLayoutRevision,
    payload?.layoutRevision,
  );
  if (!layoutRevision.accepted) return;
  latestLayoutRevision = layoutRevision.revision;
  if (payload?.visible === true) {
    awaitingVisibleLayout = false;
    clearLayoutAckTimer();
    const requestedHeight = Number(payload?.height);
    const height = Math.min(
      428,
      Math.max(1, Number.isFinite(requestedHeight) ? requestedHeight : 150),
    );
    void OBR.popover.setHeight(TURN_NOTICE_POPOVER_ID, height).catch(() => {});
    return;
  }
  const scheduledLayoutRevision = layoutRevision.revision;
  void enqueueHostTask(async () => {
    if (!shouldCloseTurnNoticeFromHiddenLayout({
      scheduledLayoutRevision,
      latestLayoutRevision,
      awaitingVisibleLayout,
      scheduledActivityRevision: activityAtMessage,
      currentActivityRevision: activityRevision,
      pendingPayloadCount: pendingPayloads.length,
    })) return;
    await OBR.popover.close(TURN_NOTICE_POPOVER_ID).catch(() => {});
    popoverOpen = false;
    readySceneEpoch = null;
    awaitingVisibleLayout = false;
    latestLayoutRevision = 0;
    noticeAwaitingReady = false;
    clearLayoutAckTimer();
    clearReadyRetry();
  }).catch(() => {});
}

export function mountTurnNoticeHost() {
  if (mounted) return;
  mounted = true;
  void Promise.resolve().then(() => OBR.player.getRole()).then((role) => { hostRole = String(role || ""); }, () => {});
  hostQueue = Promise.all([
    OBR.modal.close(TURN_NOTICE_POPOVER_ID).catch(() => {}),
    OBR.popover.close(TURN_NOTICE_POPOVER_ID).catch(() => {}),
  ]).then(() => {});
  OBR.broadcast.onMessage(TURN_NOTICE_CHANNEL, (event) => {
    if (event?.data?.type !== "show-turn-notice") return;
    // A replay answers one screen only (lot O4b): the others already saw that turn.
    if (event.data.replayFor && event.data.replayFor !== ownConnectionId) return;
    receiveNoticePayload(event.data);
  });
  OBR.broadcast.onMessage(EFFECT_SAVE_REMINDER_NOTICE_CHANNEL, (event) => {
    if (event?.data?.type !== "show-effect-save-notices") return;
    // The death saves have a popup of their own (deathSaveNoticeHost.js).
    const { deathSaves: allDeathSaves, rest: allRest } = splitDeathSaveNotices(event.data);
    // Online: a death save reaches its character's player, and «solo i miei» keeps this player's reminders.
    const deathSaves = noticesForThisScreen(allDeathSaves, { deathSave: true });
    const restNotices = noticesForThisScreen(allRest.notices);
    const rest = restNotices.length === (allRest.notices || []).length ? allRest : { ...allRest, notices: restNotices };
    if (deathSaves.length) void receiveDeathSaveNotices(deathSaves, event.data.rearmActivationIds);
    // As before: without death saves the payload always goes on, an empty one closes the previous reminders. The rest of
    // a payload whose death saves went to their players alone (L2 of the VTT) counts as one that had them.
    const hadDeathSaves = allDeathSaves.length > 0 || event.data.deathSavesElsewhere === true;
    if (!hadDeathSaves || rest.notices.length) receiveNoticePayload(rest);
  });
  // A History Undo closes the death save the previous Undo reopened (historyReminderReplayCore.js).
  OBR.broadcast.onMessage(REMINDER_HISTORY_REARM_CHANNEL, (event) => {
    void withdrawHistoryReplayDeathSaves(event?.data);
  });
  OBR.broadcast.onMessage(SPELL_ZONE_TRIGGER_NOTICE_CHANNEL, (event) => {
    if (event?.data?.type !== "show-zone-trigger-notices") return;
    const notices = Array.isArray(event.data.notices) ? event.data.notices : null;
    const kept = notices ? noticesForThisScreen(notices) : null;
    // An emptied payload still goes on: it closes the previous zone reminders, as an empty one always did.
    receiveNoticePayload(kept && kept.length !== notices.length ? { ...event.data, notices: kept } : event.data);
  });
  OBR.broadcast.onMessage(TURN_NOTICE_READY_CHANNEL, (event) => {
    if (event?.data?.type === "turn-notice-ready") receiveReadyMessage(event.data);
  });
  OBR.broadcast.onMessage(TURN_NOTICE_LAYOUT_CHANNEL, (event) => {
    if (event?.data?.type === "turn-notice-layout") receiveLayoutMessage(event.data);
  });
  void requestTurnNoticeReplay();
}

// Online room profile (lot O4b): a player's screen that opens during a combat asks the GM's tracker for the turn in
// course, once, after the room has settled. The Table profile never asks.
async function requestTurnNoticeReplay() {
  try {
    const [role, connectionId] = await Promise.all([
      OBR.player.getRole(),
      OBR.player.getConnectionId(),
      startRuntimeOptions(),
    ]);
    ownConnectionId = String(connectionId || "");
    if (String(role || "").toUpperCase() !== "PLAYER" || !ownConnectionId) return;
    if (runtimeOptionsService.get(selectOnlineRoomProfile) !== true) return;
    await new Promise((resolve) => setTimeout(resolve, TURN_NOTICE_REPLAY_DELAY_MS));
    await OBR.broadcast.sendMessage(TURN_NOTICE_REPLAY_CHANNEL, {
      type: "turn-notice-replay-request",
      connectionId: ownConnectionId,
    }, { destination: "REMOTE" });
  } catch {}
}
