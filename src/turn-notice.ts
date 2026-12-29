import { rollMetamagicControl } from "./metamagicControl.js";
import { hostAnimation } from "#platform";
import { windControls, readWind } from "./catalogueWindEscapePanel.js";
import { offerRise } from "./catalogueNecroticEvents.js";
import { escapeReminder } from "./catalogueWindEscape.js";
import { reminderCastingId, mayUseMetamagic } from "./metamagicEligibility.js";
import { lifeReminder, lifeReminderSpell } from "./clericHealing.js";
import { INDOMITABLE } from "./classProgression.js";
import { legendReaction, oathActive } from "./paladinCapstone.js";
import { LEGEND } from "./paladinGlory.js";
import { indomitableSpend } from "./fighterCore.js";
import { DIAMOND, LUCK } from "./monkOptions.js";
import { slowFallReduction, monkHighLevelOperation } from "./monkDefenseCore.js";
import { setPicture } from "./iconGlyph.js";
import OBR from "@owlbear-rodeo/sdk";
import { ID, REMINDER_HISTORY_REARM_CHANNEL, RUNTIME_CACHE_CLEANUP_CHANNEL } from "./constants.js";
import { historyReminderReplayWithdrawal } from "./historyReminderReplayCore.js";
import { leaveNoticeThen } from "./noticeLeave.js";
import {
  SPELL_ZONE_TRIGGER_WORKFLOW_ENABLED,
  pendingSpellZoneTriggerActivations,
} from "./spellZoneTriggerCore.js";
import {
  planZoneTriggerNoticeDelivery,
  shouldClearZoneNoticeAtTurn,
  zoneTriggerNoticeDetail,
  zoneTriggerNoticesFromActivation,
} from "./zoneTriggerNoticeCore.js";
import {
  mergeSaveReminderNoticeBatch,
  pruneEffectSaveReminderNoticeBatch,
  pruneZoneReminderNoticeBatch,
  saveReminderNoticeBatchPresentation,
} from "./saveReminderNoticeCore.js";
import { effectSaveReminderNoticeFromHistoryReplay } from "./effectSaveReminderCore.js";
import {
  REMINDER_OUTCOMES,
  REMINDER_REMOVE_CONDITION_OUTCOME,
  normalizeReminderResolution,
  reminderRemovalChoices,
  reminderDamageDefenseRows,
  reminderWardPreview,
  reminderRemovableConditions,
  reminderResolutionNeedsDamage,
  reminderResolutionOutcomeNeedsDamage,
  reminderTemporaryHpBonus,
} from "./reminderResolutionCore.js";
import {
  spellDamageAfterDefense,
  spellDamageDefenseText,
  spellDamageDefenseTitle,
} from "./spellDamageDefenseCore.js";
import {
  resolveTurbineSaveChain,
  turbineSizeFromToken,
} from "./xanatharTurbineCore.js";
import { lazyModule } from "./lazyModule.js";
import { DEATH_SAVE_OUTCOME_LABELS, DEATH_SAVE_RESOLUTION_MODE } from "./deathSaveCore.js";
import {
  createSpellAreaPlacementRequestId,
  requestSpellAreaPlacement,
} from "./spellAreaPlacementClient.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { isTurnNoticeForScene } from "./turnNotice.js";
import { projectReminderNotices } from "./options/optionsProjection.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import { selectOnlineRoomProfile, selectReminderProjectionPolicy } from "./options/optionsSelectors.js";
import { fallData, mountFallControls } from "./fallNotice.js";
import { SPELL_AURA_META_KEY } from "./spellAuraCore.js";
import { CUSTOM_AURA_META_KEY } from "./customAuraCore.js";
import { perfBootPage } from "./perfProbe.js";

perfBootPage(OBR);
// The reminder's outcome buttons only: not needed before the notice's first paint.
const loadReminderMetamagic = lazyModule(() => import("./metamagicReminder.js"));
const loadReminderResolution = lazyModule(() => import("./reminderResolution.js"));

const CHANNEL = ID + "/turn-notice";
const READY_CHANNEL = CHANNEL + "/ready";
const LAYOUT_CHANNEL = CHANNEL + "/layout";
const UI_CHANNEL = CHANNEL + "/ui";
const CONTROL_CHANNEL = CHANNEL + "/control";
const AUTO_CLOSE_MS = 4500;
const ZONE_AUTO_CLOSE_MS = 6500;
const SAVE_REMINDER_AGGREGATION_MS = 16;
const FADE_MS = 220;
const ATTITUDES = new Set(["pc", "ally", "enemy", "neutral"]);

type TurnNotice = {
  currentName: string;
  nextName: string;
  // The next creature the players know (lot L16), when the next one is hidden and not met yet.
  nextPlayerName?: string;
  currentPortrait: string;
  currentAttitude: string;
  round: number;
  noticeId: number;
  turnKey: string;
  sceneEpoch: number;
  // Online room profile (lot O4a), set by this screen's host: the turn is this player's ("current") or the next one
  // is ("next").
  forYou?: "current" | "next";
};

type ZoneNoticeTarget = {
  id: string;
  name: string;
  portrait: string;
};

type ZoneTriggerNotice = {
  activationId: string;
  turnKey?: string;
  timing?: "turn-start" | "turn-end" | "damage" | "enter" | "leave";
  spellName: string;
  spellId?: string;
  label: string;
  failureEffect?: string;
  dc?: number;
  casterId?: string;
  casterName?: string;
  sourceId?: string;
  sourceName?: string;
  targets: ZoneNoticeTarget[];
  kind?: "zone" | "zone-effect" | "effect-save" | "effect-reminder";
  eyebrow?: string;
  instruction?: string;
  resolution?: any;
};

function normalizeNotice(parsed: any): TurnNotice | null {
  const currentName = String(parsed?.currentName || "").trim().slice(0, 100);
  const nextName = String(parsed?.nextName || "").trim().slice(0, 100);
  const nextPlayerName = String(parsed?.nextPlayerName || "").trim().slice(0, 100);
  const currentPortrait = String(parsed?.currentPortrait || "").trim().slice(0, 2048);
  const attitude = String(parsed?.currentAttitude || "neutral").trim().toLowerCase();
  if (!currentName) return null;
  return {
    currentName,
    nextName: nextName || "Nessuno",
    ...(Object.hasOwn(parsed || {}, "nextPlayerName") ? { nextPlayerName: nextPlayerName || "Nessuno" } : {}),
    currentPortrait,
    currentAttitude: ATTITUDES.has(attitude) ? attitude : "neutral",
    round: Math.max(1, Math.floor(Number(parsed?.round) || 1)),
    noticeId: Math.max(0, Math.floor(Number(parsed?.noticeId) || 0)),
    turnKey: String(parsed?.turnKey || "").trim().slice(0, 300),
    sceneEpoch: Math.max(0, Math.floor(Number(parsed?.sceneEpoch) || 0)),
    ...(parsed?.forYou === "current" || parsed?.forYou === "next" ? { forYou: parsed.forYou } : {}),
  };
}

let currentPanel: HTMLElement | null = null;
let hideTimer = 0;
let currentZonePanel: HTMLElement | null = null;
let zoneHideTimer = 0;
let currentZoneTurnKey = "";
let currentSaveReminderBatch: any = null;
let pendingSaveReminderNotices: ZoneTriggerNotice[] = [];
let saveReminderAggregationTimer = 0;
let lastNoticeId = 0;
const announcedZoneActivationIds = new Set<string>();
const announcedEffectActivationIds = new Set<string>();
let zonePendingBaselineReady = false;
let zonePendingSyncRequested = false;
let zonePendingSyncRunning = false;
let unsubscribeZoneSceneReady: (() => void) | null = null;
let unsubscribeZoneItemChanges: (() => void) | null = null;
let unsubscribeUiBroadcast: (() => void) | null = null;
let unsubscribeTurnNoticeReadyRequest: (() => void) | null = null;
let unsubscribeRuntimeCacheCleanup: (() => void) | null = null;
let unsubscribeHistoryUndoReminders: (() => void) | null = null;
// The reminders the last History Undo reopened (historyReminderReplayCore.js).
let historyReplayActivationIds = new Set<string>();

function withdrawHistoryReplayReminders(data: any) {
  const withdrawal = historyReminderReplayWithdrawal(historyReplayActivationIds, data);
  if (!withdrawal) return;
  historyReplayActivationIds = withdrawal.next;
  const shown = new Set([
    ...(Array.isArray(currentSaveReminderBatch?.entries) ? currentSaveReminderBatch.entries : []),
    ...pendingSaveReminderNotices,
  ].map((entry: any) => String(entry?.activationId || "").trim()));
  for (const activationId of withdrawal.withdraw) {
    if (shown.has(activationId)) dismissResolvedReminder(activationId);
  }
  announceNoticeLayout({ force: true });
}
let noticeSceneEpoch = 0;
let noticeSceneReady = true;
let noticeRole = "PLAYER";
let reminderProjectionPolicy = {
  player: { visibility: "full", showDc: true, showCaster: true },
  popup: true,
  directResolution: "assisted",
};
let unsubscribeOptions: (() => void) | null = null;
let unsubscribeFallProfile: (() => void) | null = null;
let lastNoticeLayoutKey = "";
let noticeLayoutRevision = 0;
const resolutionDrafts = new Map<string, {
  outcome: string;
  damageRoll: string;
  empoweredChoice: string;
  slowFall: boolean;
  legendReroll: boolean;
  indomitable: boolean;
  diamondSoul: boolean;
  drunkLuck: boolean;
  turbineSize: string;
  turbineStrengthOutcome: string;
  ignoredDefenses: string[];
}>();
const resolutionStatus = new Map<string, string>();
const resolvingActivations = new Set<string>();

const MAX_ANNOUNCED_ACTIVATION_IDS = 512;

function rememberAnnouncementIds(target: Set<string>, ids: Iterable<string>) {
  for (const value of ids || []) {
    const activationId = String(value || "").trim();
    if (activationId) target.add(activationId);
  }
  if (target.size <= MAX_ANNOUNCED_ACTIVATION_IDS) return;
  const recent = [...target].slice(-Math.floor(MAX_ANNOUNCED_ACTIVATION_IDS / 2));
  target.clear();
  for (const activationId of recent) target.add(activationId);
}

function clearRuntimeReminderCaches() {
  announcedZoneActivationIds.clear();
  announcedEffectActivationIds.clear();
  resolutionDrafts.clear();
  resolutionStatus.clear();
  resolvingActivations.clear();
  zonePendingBaselineReady = false;
  clearPendingSaveReminderNotices();
  clearZoneNotice();
}

const RESOLUTION_LABELS: Record<string, string> = {
  [REMINDER_OUTCOMES.PASSED]: "Superato",
  [REMINDER_OUTCOMES.FAILED]: "Fallito",
  apply: "Applica cura",
  ignore: "Ignora",
  [REMINDER_REMOVE_CONDITION_OUTCOME]: "Condizione tolta",
  ...DEATH_SAVE_OUTCOME_LABELS,
};
const RESOLUTION_BUTTON_OUTCOMES = [
  REMINDER_OUTCOMES.PASSED,
  REMINDER_OUTCOMES.FAILED,
] as const;

function announceNoticeLayout({ force = false } = {}) {
  const hasTurnNotice = !!currentPanel;
  const hasPendingSaveReminder = pendingSaveReminderNotices.length > 0 || saveReminderAggregationTimer !== 0;
  const hasZoneNotice = !!currentZonePanel || hasPendingSaveReminder;
  const fallbackHeight = !hasTurnNotice && !hasZoneNotice
    ? 1
    : hasTurnNotice && hasZoneNotice
      ? 232
      : hasZoneNotice
        ? 158
        : 122;
  const stack = document.getElementById("notice-stack");
  const measuredHeight = Number(stack?.scrollHeight || 0);
  const height = hasTurnNotice || hasZoneNotice
    ? Math.max(
      1,
      window.innerWidth > 100 && measuredHeight > 1
        ? Math.ceil(measuredHeight)
        : fallbackHeight,
    )
    : 1;
  const key = `${hasTurnNotice ? 1 : 0}:${hasZoneNotice ? 1 : 0}:${height}`;
  if (!force && key === lastNoticeLayoutKey) return;
  lastNoticeLayoutKey = key;
  const layoutRevision = ++noticeLayoutRevision;
  void OBR.broadcast.sendMessage(
    LAYOUT_CHANNEL,
    {
      type: "turn-notice-layout",
      visible: hasTurnNotice || hasZoneNotice,
      height,
      layoutRevision,
    },
    { destination: "LOCAL" },
  ).catch(() => {});
}

window.addEventListener("resize", () => {
  if (!currentPanel && !currentZonePanel) return;
  lastNoticeLayoutKey = "";
  window.requestAnimationFrame(() => announceNoticeLayout());
});

function buildPanel(notice: TurnNotice) {
  const panel = document.createElement("section");
  panel.className = "notice";
  panel.dataset.attitude = notice.currentAttitude;
  panel.setAttribute("role", "status");
  const shownNextName = noticeRole !== "GM" && notice.nextPlayerName ? notice.nextPlayerName : notice.nextName;
  panel.setAttribute("aria-label", "Turno di " + notice.currentName + ". Prossimo: " + shownNextName);

  const portrait = document.createElement("div");
  portrait.className = "portrait";
  const fallback = document.createElement("div");
  fallback.className = "portrait-fallback";
  fallback.textContent = notice.currentName.slice(0, 1).toUpperCase() || "?";
  portrait.appendChild(fallback);
  if (notice.currentPortrait) {
    const image = document.createElement("img");
    image.alt = "";
    setPicture(image, notice.currentPortrait);
    image.addEventListener("load", () => fallback.remove());
    image.addEventListener("error", () => image.remove());
    portrait.appendChild(image);
  }

  const copy = document.createElement("div");
  copy.className = "copy";
  const eyebrow = document.createElement("div");
  eyebrow.className = "eyebrow";
  const mine = notice.forYou === "current";
  eyebrow.textContent = mine ? "Tocca a te" : "Iniziativa";
  if (mine) panel.classList.add("mine");
  const title = document.createElement("div");
  title.className = "title";
  title.textContent = "Turno di " + notice.currentName;
  copy.append(eyebrow, title);

  const roundBadge = document.createElement("div");
  roundBadge.className = "round-badge";
  const roundLabel = document.createElement("span");
  roundLabel.textContent = "ROUND";
  const roundValue = document.createElement("strong");
  roundValue.textContent = String(notice.round);
  roundBadge.append(roundLabel, roundValue);

  const next = document.createElement("div");
  next.className = "next";
  const nextLabel = document.createElement("span");
  nextLabel.textContent = "A seguire";
  const nextName = document.createElement("strong");
  // Online room profile (lot O4a): the player whose creature comes next reads «Tu» before its name.
  nextName.textContent = notice.forYou === "next" ? `Tu · ${shownNextName}` : shownNextName;
  if (notice.forYou === "next") next.classList.add("is-you");
  next.append(nextLabel, nextName);

  const timer = document.createElement("div");
  timer.className = "timer";
  panel.append(portrait, copy, roundBadge, next, timer);
  return panel;
}

function hideCurrent() {
  if (!currentPanel) return;
  const leaving = currentPanel;
  currentPanel = null;
  leaving.classList.remove("is-visible");
  leaving.classList.add("is-leaving");
  // Lot M2 of the animations study: the layout is told after the fade. Told before, the host closed the popup at once
  // and the notice went at full opacity (measured: still whole at 4.86s, gone the next frame).
  window.setTimeout(() => {
    leaving.remove();
    announceNoticeLayout();
  }, FADE_MS);
}


function requestTurnNoticeHostClose() {
  void OBR.broadcast.sendMessage(
    CONTROL_CHANNEL,
    { type: "close-turn-notice", sceneEpoch: noticeSceneEpoch },
    { destination: "LOCAL" },
  ).catch(() => {});
}

function clearTurnNotice() {
  window.clearTimeout(hideTimer);
  hideTimer = 0;
  currentPanel?.remove();
  currentPanel = null;
  document.getElementById("app")?.replaceChildren();
  announceNoticeLayout();
}

function clearZoneNotice() {
  window.clearTimeout(zoneHideTimer);
  zoneHideTimer = 0;
  currentZonePanel?.remove();
  currentZonePanel = null;
  currentZoneTurnKey = "";
  currentSaveReminderBatch = null;
  document.getElementById("zone-app")?.replaceChildren();
  announceNoticeLayout();
}

function clearPendingSaveReminderNotices() {
  window.clearTimeout(saveReminderAggregationTimer);
  saveReminderAggregationTimer = 0;
  pendingSaveReminderNotices = [];
}

function drainPendingSaveReminderNotices() {
  const values = pendingSaveReminderNotices;
  clearPendingSaveReminderNotices();
  return values;
}

function showNotice(raw: any) {
  const app = document.getElementById("app");
  const notice = normalizeNotice(raw);
  if (!app || !notice) return;
  if (notice.noticeId && notice.noticeId <= lastNoticeId) return;
  if (notice.noticeId) lastNoticeId = notice.noticeId;

  pendingSaveReminderNotices = pendingSaveReminderNotices.filter((pending) =>
    reminderRowRequiresResponse(pending)
    || !pending.turnKey
    || !notice.turnKey
    || pending.turnKey === notice.turnKey,
  );
  const hasOpenZoneResponse = Array.isArray(currentSaveReminderBatch?.entries)
    && currentSaveReminderBatch.entries.some(reminderRowRequiresResponse);
  if (
    currentZonePanel
    && !hasOpenZoneResponse
    && shouldClearZoneNoticeAtTurn(currentZoneTurnKey, notice.turnKey)
  ) {
    clearZoneNotice();
  }

  window.clearTimeout(hideTimer);
  const previous = currentPanel;
  const nextPanel = buildPanel(notice);
  currentPanel = nextPanel;
  app.appendChild(nextPanel);
  requestAnimationFrame(() => nextPanel.classList.add("is-visible"));
  if (previous) {
    previous.classList.remove("is-visible");
    previous.classList.add("is-leaving");
    window.setTimeout(() => previous.remove(), FADE_MS);
  }
  hideTimer = window.setTimeout(hideCurrent, AUTO_CLOSE_MS);
  announceNoticeLayout({ force: true });
}

function resolutionDraftFor(activationId: string) {
  const current = resolutionDrafts.get(activationId);
  if (current) return current;
  const draft = {
    outcome: "",
    damageRoll: "",
    empoweredChoice: "",
    slowFall: false,
    legendReroll: false,
    indomitable: false,
    diamondSoul: false,
    drunkLuck: false,
    // Twilight Sanctuary: the condition the creature drops (outcome REMINDER_REMOVE_CONDITION_OUTCOME).
    removeCondition: "",
    removeConditionInstanceId: "",
    turbineSize: "",
    turbineStrengthOutcome: "",
    ignoredDefenses: [] as string[],
  };
  resolutionDrafts.set(activationId, draft);
  return draft;
}

function setResolutionStatus(line: HTMLElement, activationId: string, message: string) {
  resolutionStatus.set(activationId, message);
  line.dataset.resolutionState = message ? "done" : "";
  line.querySelector("[data-resolution-controls]")?.remove();
  const previous = line.querySelector("[data-resolution-status]");
  previous?.remove();
  if (!message) return;
  const status = document.createElement("span");
  status.dataset.resolutionStatus = "1";
  status.textContent = message;
  status.setAttribute("role", "status");
  line.appendChild(status);
}

function resolutionStatusNode(line: HTMLElement, message: string) {
  const previous = line.querySelector("[data-resolution-status]");
  previous?.remove();
  if (!message) return;
  const status = document.createElement("span");
  status.dataset.resolutionStatus = "1";
  status.textContent = message;
  status.setAttribute("role", "alert");
  line.appendChild(status);
}

// How long a reminder no longer current shows why before it goes away.
const STALE_REMINDER_CLOSE_MS = 3500;

function dismissResolvedReminder(activationId: string, { zone = false } = {}) {
  // Il sender può avere già accodato un payload precedente alla mutation. Lo
  // dreniamo nella stessa transizione del pannello: lasciarlo al timer
  // produrrebbe un render intermedio con la riga appena risolta duplicata.
  const queued = drainPendingSaveReminderNotices().filter((notice) => (
    String(notice?.activationId || "").trim() !== activationId
  ));
  const entries = Array.isArray(currentSaveReminderBatch?.entries)
    ? currentSaveReminderBatch.entries.filter((entry: any) => (
      String(entry?.activationId || "").trim() !== activationId
    ))
    : [];
  resolutionDrafts.delete(activationId);
  resolutionStatus.delete(activationId);
  // Manteniamo l'ID annunciato anche dopo il consume: un broadcast già in volo
  // può ancora arrivare dal transport host. Il sync canonico/il payload di Undo
  // usa rearmActivationIds per riaprire esplicitamente lo stesso ID.
  if (!zone) void zone;
  const currentBatch = entries.length
    ? mergeSaveReminderNoticeBatch(null, entries, {
      preserveCurrentEntries: entries.some(reminderRowRequiresResponse),
    })
    : null;
  const nextBatch = mergeSaveReminderNoticeBatch(currentBatch, queued, {
    preserveCurrentEntries: Array.isArray(currentBatch?.entries)
      && currentBatch.entries.some(reminderRowRequiresResponse),
  });
  if (!nextBatch) {
    clearZoneNotice();
    return;
  }
  currentSaveReminderBatch = nextBatch;
  if (!nextBatch || !renderSaveReminderBatch(nextBatch)) {
    currentSaveReminderBatch = null;
    clearZoneNotice();
    return;
  }
}

function historyReplayForReminder(row: any) {
  const resolution = row?.resolution && typeof row.resolution === "object"
    ? row.resolution
    : null;
  const activation = resolution?.activation && typeof resolution.activation === "object"
    ? resolution.activation
    : null;
  const activationId = String(row?.activationId || activation?.activationId || "").trim();
  const target = Array.isArray(row?.targets) ? row.targets[0] : null;
  const targetId = String(
    target?.id
      || resolution?.target?.id
      || "",
  ).trim();
  const compactResolution = normalizeReminderResolution(resolution, {
    targetId,
    activation,
  });
  if (!activationId || !targetId || !resolution || !activation || !compactResolution) return null;
  const owner = activation.kind === "zone"
    ? activation.metadataKey === SPELL_AURA_META_KEY
      ? "spell-aura"
      : activation.metadataKey === CUSTOM_AURA_META_KEY
        ? "custom-aura"
        : "static-zone"
    : "effect-save";
  const descriptor = {
    activationId,
    targetId,
    ...(String(resolution?.effect?.instanceId || "").trim()
      ? { instanceId: String(resolution.effect.instanceId).trim().slice(0, 200) }
      : {}),
    ...(String(activation?.zoneItemId || "").trim()
      ? { zoneItemId: String(activation.zoneItemId).trim().slice(0, 200) }
      : {}),
    notice: {
      activationId,
      ...(String(row?.turnKey || "").trim()
        ? { turnKey: String(row.turnKey).trim().slice(0, 300) }
        : {}),
      ...(String(row?.timing || "").trim()
        ? { timing: String(row.timing).trim().slice(0, 40) }
        : {}),
      ...(String(row?.spellName || "").trim()
        ? { spellName: String(row.spellName).trim().slice(0, 120) }
        : {}),
      ...(String(row?.spellId || "").trim()
        ? { spellId: String(row.spellId).trim().slice(0, 200) }
        : {}),
      ...(String(row?.effectName || "").trim()
        ? { effectName: String(row.effectName).trim().slice(0, 120) }
        : {}),
      ...(String(row?.saveLabel || "").trim()
        ? { saveLabel: String(row.saveLabel).trim().slice(0, 160) }
        : {}),
      ...(String(row?.instruction || "").trim()
        ? { instruction: String(row.instruction).trim().slice(0, 320) }
        : {}),
      ...(String(row?.ability || "").trim()
        ? { ability: String(row.ability).trim().slice(0, 20) }
        : {}),
      ...(Number.isFinite(Number(row?.dc)) ? { dc: Number(row.dc) } : {}),
      ...(String(row?.casterId || "").trim()
        ? { casterId: String(row.casterId).trim().slice(0, 200) }
        : {}),
      ...(String(row?.casterName || "").trim()
        ? { casterName: String(row.casterName).trim().slice(0, 100) }
        : {}),
      ...(String(row?.sourceId || "").trim()
        ? { sourceId: String(row.sourceId).trim().slice(0, 200) }
        : {}),
      ...(String(row?.sourceName || "").trim()
        ? { sourceName: String(row.sourceName).trim().slice(0, 100) }
        : {}),
      ...(String(row?.kind || "").trim()
        ? { kind: String(row.kind).trim().slice(0, 40) }
        : {}),
      ...(String(row?.eyebrow || "").trim()
        ? { eyebrow: String(row.eyebrow).trim().slice(0, 80) }
        : {}),
      targets: [{
        id: targetId,
        name: String(target?.name || "Token").trim().slice(0, 100) || "Token",
      }],
       resolution: compactResolution,
    },
  };
  return {
    type: "reminder",
    owner,
    activationId,
    targetId,
    descriptor,
  };
}

function currentEffectSaveReminderActivationIds(batch: any, items: any[]) {
  const current = new Set<string>();
  for (const entry of Array.isArray(batch?.entries) ? batch.entries : []) {
    const activationId = String(entry?.activationId || "").trim();
    if (!activationId
      || (entry?.kind !== "effect-save" && entry?.kind !== "effect-reminder")) {
      continue;
    }
    const replay = historyReplayForReminder(entry);
    // Preserve unknown informational rows: only descriptors understood by the
    // effect-save owner may be invalidated from canonical scene state.
    if (!replay || replay.owner !== "effect-save") {
      current.add(activationId);
      continue;
    }
    if (effectSaveReminderNoticeFromHistoryReplay({ replay, items })) {
      current.add(activationId);
    }
  }
  return current;
}

function isBlinkReturnNotice(row: any) {
  return row?.resolution?.activation?.kind === "spell-turn-boundary"
    && row?.resolution?.activation?.resolutionData?.kind === "blink-return";
}

function buildBlinkReturnResolutionControls(line: HTMLElement, row: any, activationId: string) {
  const controls = document.createElement("div");
  controls.dataset.resolutionControls = "1";
  controls.className = "zone-resolution";

  let requestId = "";
  let requestPromise: Promise<any> | null = null;
  let chosenPosition: { x: number; y: number } | null = null;

  const placeButton = document.createElement("button");
  placeButton.type = "button";
  placeButton.textContent = "Scegli destinazione";
  const status = document.createElement("div");
  status.className = "hint";
  status.hidden = true;

  const setPlacementStatus = (message: string) => {
    status.textContent = message;
    status.hidden = !message;
  };

  const setBusy = (value: boolean) => {
    placeButton.disabled = value;
  };

  const beginPlacement = async () => {
    if (resolvingActivations.has(activationId) || requestPromise) return;
    chosenPosition = null;
    requestId = createSpellAreaPlacementRequestId();
    setBusy(true);
    setPlacementStatus("");
    try {
      requestPromise = requestSpellAreaPlacement({
        ruleId: "blink:return",
        casterId: row.casterId || row.resolution?.activation?.casterId,
        context: {
          pointSelection: true,
          autoConfirmPoint: true,
          directPointSelection: true,
          snapToItemCenter: true,
        },
        requestId,
      }, {
        broadcast: OBR.broadcast,
        windowRef: window,
      });
      const result = await requestPromise;
      if (result?.status !== "confirmed" || !result.preview) {
        setPlacementStatus(result?.status === "cancelled"
          ? "Scelta dello spazio annullata."
          : "Spazio di ritorno non confermato.");
        return;
      }
      const candidate = result.preview.position || result.preview.start;
      const x = Number(candidate?.x);
      const y = Number(candidate?.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        setPlacementStatus("Il punto scelto non è valido.");
        return;
      }
      chosenPosition = { x, y };
      await resolve();
    } catch (error) {
      setPlacementStatus(String(error?.message || "Scelta dello spazio non riuscita."));
    } finally {
      requestPromise = null;
      requestId = "";
      setBusy(false);
    }
  };

  const resolve = async () => {
    if (!chosenPosition || resolvingActivations.has(activationId)) return;
    resolvingActivations.add(activationId);
    for (const button of Array.from(controls.querySelectorAll("button"))) {
      (button as HTMLButtonElement).disabled = true;
    }
    resolutionStatusNode(line, "Risoluzione in corso…");
    const resolution = {
      ...row.resolution,
      activation: {
        ...(row.resolution?.activation || {}),
        resolutionData: {
          ...(row.resolution?.activation?.resolutionData || {}),
          kind: "blink-return",
          returnPosition: chosenPosition,
        },
      },
    };
    try {
      const { resolveReminder } = await loadReminderResolution();
      const result = await resolveReminder({
        notice: {
          activationId,
          spellName: row.spellName,
          ...(row.spellId ? { spellId: row.spellId } : {}),
          ...((row.casterId || row.resolution?.activation?.casterId)
            ? { casterId: row.casterId || row.resolution.activation.casterId }
            : {}),
          casterName: row.casterName || row.resolution?.activation?.casterName,
          ...(row.sourceId ? { sourceId: row.sourceId } : {}),
          ...(row.sourceName ? { sourceName: row.sourceName } : {}),
          kind: row.kind,
          targets: row.targets || [],
          resolution,
        },
        outcome: REMINDER_OUTCOMES.PASSED,
        sceneEpoch: currentSceneEpoch(),
        historyReplay: historyReplayForReminder(row),
      });
      if (result.status === "applied" || result.status === "already-resolved") {
        setResolutionStatus(line, activationId, result.message || "Ritorno completato.");
        dismissResolvedReminder(activationId);
      } else {
        resolutionStatusNode(line, result.message || "Ritorno non più corrente.");
        for (const button of Array.from(controls.querySelectorAll("button"))) {
          (button as HTMLButtonElement).disabled = false;
        }
      }
    } catch (error) {
      resolutionStatusNode(line, String(error?.message || "Ritorno non riuscito."));
      for (const button of Array.from(controls.querySelectorAll("button"))) {
        (button as HTMLButtonElement).disabled = false;
      }
    } finally {
      resolvingActivations.delete(activationId);
      if (SPELL_ZONE_TRIGGER_WORKFLOW_ENABLED) window.setTimeout(requestPendingZoneNoticeSync, 0);
    }
  };

  placeButton.addEventListener("click", () => void beginPlacement());
  controls.append(placeButton, status);
  line.appendChild(controls);
}

function buildResolutionControls(line: HTMLElement, row: any) {
  if (!reminderRowRequiresResponse(row)) return;
  const activationId = String(row.activationId || "").trim();
  const completed = resolutionStatus.get(activationId);
  if (completed) {
    setResolutionStatus(line, activationId, completed);
    return;
  }
  if (isBlinkReturnNotice(row)) {
    buildBlinkReturnResolutionControls(line, row, activationId);
    return;
  }
  const draft = resolutionDraftFor(activationId);
  const manualHeal = row.resolution?.mode === "manual-heal";
  // CAP-TEMP: the same manual roll for temporary hit points (Twilight Sanctuary).
  const manualTempHp = manualHeal && row.resolution?.activation?.resolutionData?.temporaryHp === true;
  // Twilight Sanctuary (docs/STUDIO_SANTUARIO_HOMEBREW.md): the die alone, the cleric's level added by the plugin and
  // shown beside it; Charmed or Frightened taken away instead, one button for each the creature has.
  const tempHpBonus = manualTempHp ? reminderTemporaryHpBonus(row.resolution) : { bonus: 0, faces: 0, dice: "" };
  const removableConditions = reminderRemovableConditions(row.resolution);
  // The amount already known (Heroism: the caster's modifier; Regenerate: 1), entered for the GM, who can still change it.
  const maximized = row.resolution?.activation?.resolutionData?.overchannel === true;
  const suggestedAmount = (manualHeal || row.resolution?.mode === "manual-damage" || maximized)
    ? row.resolution?.activation?.resolutionData?.suggestedAmount : undefined;
  if (Number.isInteger(suggestedAmount) && !draft.outcome && draft.damageRoll === "") draft.damageRoll = String(suggestedAmount);
  const manualDamage = row.resolution?.mode === "manual-damage";
  const fall = fallData(row);
  const turbine = row.resolution?.activation?.resolutionData?.turbine === true;
  const controls = document.createElement("div");
  controls.dataset.resolutionControls = "1";
  controls.className = "zone-resolution";
  const windTarget = escapeReminder(row) && hostAnimation()?.escapeView ? row.resolution.effect.targetId : "";
  if (windTarget) windControls(controls,windTarget);

  let damageInput: HTMLInputElement | null = null;
  if (reminderResolutionNeedsDamage(row.resolution) || manualHeal) {
    const damageLabel = document.createElement("label");
    damageLabel.className = "zone-resolution-damage";
    damageLabel.textContent = manualTempHp
      ? (tempHpBonus.bonus ? `PF temporanei ${tempHpBonus.dice}` : "PF temporanei")
      : manualHeal ? "Cura" : "Danni";
    damageInput = document.createElement("input");
    damageInput.type = manualDamage ? "text" : "number";
    damageInput.min = tempHpBonus.bonus ? "1" : "0";
    if (tempHpBonus.bonus) damageInput.max = String(tempHpBonus.faces);
    damageInput.step = "1";
    damageInput.inputMode = "numeric";
    damageInput.value = draft.damageRoll;
    damageInput.placeholder = tempHpBonus.bonus ? `1–${tempHpBonus.faces}` : "0";
    damageInput.setAttribute("aria-label", tempHpBonus.bonus ? `Risultato del ${tempHpBonus.dice}` : "Risultato dei dadi");
    // The level the plugin adds, and the sum once the die is in: «+ 5 = 9».
    const bonusHint = tempHpBonus.bonus ? document.createElement("span") : null;
    const renderBonusHint = () => {
      if (!bonusHint) return;
      const roll = Math.floor(Number(damageInput?.value));
      const valid = Number.isInteger(roll) && roll >= 1 && roll <= tempHpBonus.faces;
      bonusHint.textContent = valid ? `+ ${tempHpBonus.bonus} = ${roll + tempHpBonus.bonus}` : `+ ${tempHpBonus.bonus}`;
    };
    if (bonusHint) {
      bonusHint.dataset.temporaryHpBonus = String(tempHpBonus.bonus);
      bonusHint.title = "Il livello da chierico, aggiunto dal plugin";
    }
    damageInput.addEventListener("input", () => {
      draft.damageRoll = damageInput?.value || "";
      renderBonusHint();
    });
    damageLabel.appendChild(damageInput);
    const healerId = row.resolution?.source?.id;
    if (healerId && lifeReminderSpell(row.resolution)) {
      const field = damageInput;
      const recipient=row.resolution?.target?.id;
      void OBR.scene.items.getItems([...new Set([healerId,...(recipient?[recipient]:[])])]).then(items => {
        const source=items.find(item=>item.id===healerId);
        const healed=items.find(item=>item.id===recipient)?.metadata?.[`${ID}/meta`] as {hp?:number}|undefined;
        if (!field.isConnected) return;
        const meta = source?.metadata?.[`${ID}/meta`] as { initiativeCard?: unknown } | undefined;
        const life = lifeReminder(meta?.initiativeCard, row.resolution, healed?.hp);
        if (!life) return;
        if (life.fixed != null) {
          field.readOnly = true;
          field.value = draft.damageRoll = String(life.fixed);
        }
        if (life.bonus) {
          const hint = document.createElement("span");
          hint.textContent = "+" + life.bonus;
          hint.title = "Discepolo della Vita · bonus automatico";
          damageLabel.appendChild(hint);
        }
      }).catch(() => {});
    }
    if (bonusHint) {
      renderBonusHint();
      damageLabel.appendChild(bonusHint);
    }
    controls.appendChild(damageLabel);
    const casterId=row.resolution?.source?.id || row.resolution?.activation?.casterId;
    if (casterId && !manualHeal && !maximized && reminderCastingId(row.resolution)) {
      const holderIds=[...new Set<string>([casterId,row.resolution?.target?.id].filter(Boolean))];
      void Promise.all([OBR.scene.items.getItems(holderIds),OBR.scene.getMetadata()]).then(async ([items,scene])=>{
        if (!controls.isConnected || resolvingActivations.has(activationId)) return;
        if (!mayUseMetamagic(items.find(item=>item.id===casterId))) {
          draft.empoweredChoice="";
          return;
        }
        const {reminderEmpoweredOffers}=await loadReminderMetamagic();
        if (!controls.isConnected || resolvingActivations.has(activationId)) return;
        const offers=reminderEmpoweredOffers(row.resolution,items,scene[ID+"/state"] || {});
        if (!offers.some(option=>option.value===draft.empoweredChoice)) draft.empoweredChoice="";
        const buttons: HTMLButtonElement[]=[];
        const refresh=()=>{
          for (const button of buttons) {
            const selected=draft.empoweredChoice===button.value;
            button.classList.toggle("is-selected",selected);
            button.setAttribute("aria-pressed",String(selected));
          }
        };
        for (const option of offers) {
          const button=document.createElement("button");
          button.type="button";
          button.dataset.reminderEmpowered="";
          button.value=option.value;
          button.textContent=option.label;
          button.title="Ritira fino a "+option.limit+(option.limit===1?" dado":" dadi")+" di danno e usa il nuovo totale.";
          button.addEventListener("click",event=>{
            event.stopPropagation();
            draft.empoweredChoice=draft.empoweredChoice===option.value ? "" : option.value;
            refresh();
            damageInput?.focus();
          });
          buttons.push(button);
          controls.insertBefore(rollMetamagicControl(document,button,option),damageLabel);
        }
        refresh();
      }).catch(()=>{draft.empoweredChoice="";});
    }
  }

  // A defense at work on this damage, beside the number: the same chip as the panel's. Its tooltip says whose it is, and a
  // click ignores it for this reminder. Choosing an outcome applies it at once, so the sum shown is the damage in full.
  const defenseTargetId = String(row?.targets?.[0]?.id || "").trim();
  if (damageInput && !manualHeal && defenseTargetId) {
    const defenseBox = document.createElement("span");
    defenseBox.className = "zone-resolution-defenses";
    defenseBox.hidden = true;
    controls.appendChild(defenseBox);
    let defenseTarget: any = null;
    let reduction = 0;
    const renderDefenseChips = () => {
      const rows = defenseTarget
        ? reminderDamageDefenseRows({ resolution: row.resolution, target: defenseTarget, ignoredTypes: draft.ignoredDefenses })
        : [];
      const roll = Math.max(0, Math.floor(Number(damageInput?.value) || 0) - (draft.slowFall ? reduction : 0));
      const halves = !manualDamage && row.resolution?.damage?.onPassed === "half";
      const ward = reminderWardPreview(row.resolution, defenseTarget, roll);
      const incoming = ward?.incoming ?? roll;
      defenseBox.replaceChildren(...rows.map((defenseRow: any) => {
        const numbers = { before: incoming, after: defenseRow.ignored ? incoming : spellDamageAfterDefense(incoming, "full", defenseRow.defense) };
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = `zone-resolution-defense is-${defenseRow.defense}`;
        chip.textContent = spellDamageDefenseText(defenseRow, numbers);
        chip.title = `${spellDamageDefenseTitle(defenseRow, {
          name: String(row.targets[0]?.name || defenseTarget?.name || "La creatura"),
          ...numbers,
          where: "in questo promemoria",
        })}${halves && !defenseRow.ignored ? " Con il TS superato conta prima la metà." : ""}`;
        chip.dataset.defenseType = defenseRow.type;
        if (defenseRow.ignored) chip.dataset.ignored = "true";
        chip.setAttribute("aria-pressed", String(!defenseRow.ignored));
        chip.addEventListener("click", (event) => {
          event.stopPropagation();
          draft.ignoredDefenses = defenseRow.ignored
            ? draft.ignoredDefenses.filter((type: string) => type !== defenseRow.type)
            : [...draft.ignoredDefenses, defenseRow.type];
          renderDefenseChips();
        });
        return chip;
      }));
      if (ward) {
        const label=document.createElement("span");
        label.className="zone-micropill zone-micropill--damage";
        const both=halves && ward.passed!==ward.absorbed;
        label.textContent="Interdizione −"+ward.absorbed+(both?(ward.passed?" (−"+ward.passed+" se superato)":" (0 se superato)"):"");
        label.title=manualDamage ? "Interdizione Arcana prima delle difese" : "Interdizione Arcana in caso di fallimento, prima delle difese";
        defenseBox.prepend(label);
      }
      defenseBox.hidden = rows.length === 0 && !ward;
    };
    damageInput.addEventListener("input", renderDefenseChips);
    void OBR.scene.items.getItems([defenseTargetId]).then((items) => {
      defenseTarget = items?.[0] || null;
      reduction = manualDamage ? slowFallReduction(defenseTarget, row.resolution?.effect?.instanceId) : 0;
      if (reduction && !fall) {
        const label = document.createElement("label");
        const box = document.createElement("input");
        box.type = "checkbox";
        box.checked = draft.slowFall;
        box.addEventListener("change", () => { draft.slowFall = box.checked; renderDefenseChips(); });
        label.append(box, " Caduta Lenta · −" + reduction + " · reazione");
        controls.insertBefore(label, defenseBox);
      } else if (!reduction) draft.slowFall = false;
      renderDefenseChips();
    }).catch(() => {});
  }

  const outcomes = document.createElement("div");
  if (defenseTargetId && row.resolution?.save?.ability && !row.resolution.mode) {
    void OBR.scene.items.getItems([defenseTargetId]).then(async ([actor]) => {
      const turn=oathActive(actor,LEGEND,undefined)
        ? (await OBR.scene.getMetadata())[ID+"/state"] : null;
      const choices = [
        ["legendReroll", LEGEND, " Leggenda Vivente · reazione dopo un fallimento, usa il secondo esito"],
        ["drunkLuck", LUCK, " Fortuna dell’Ubriacone · 2 ki per annullare lo svantaggio di questo TS"],
        ["indomitable", INDOMITABLE, " Indomito · dopo un fallimento consuma un uso e indica il secondo esito"],
        ["diamondSoul", DIAMOND, " Anima Adamantina · dopo un fallimento spendi 1 ki e indica il secondo esito"],
      ] as const;
      for (const [key,featureId,description] of choices) {
        if (!(featureId===LEGEND ? turn && legendReaction(actor,turn) : featureId===INDOMITABLE ? indomitableSpend(actor) : monkHighLevelOperation(actor,featureId))) { draft[key] = false; continue; }
        const label = document.createElement("label");
        const box = document.createElement("input");
        box.type = "checkbox";
        box.checked = draft[key];
        box.addEventListener("change", () => { draft[key] = box.checked; });
        label.append(box,description);
        outcomes.before(label);
      }
    }).catch(() => { draft.legendReroll = draft.indomitable = draft.diamondSoul = draft.drunkLuck = false; });
  }
  outcomes.className = "zone-resolution-outcomes";

  const refreshSelection = () => {
    for (const button of Array.from(outcomes.querySelectorAll("button"))) {
      button.classList.toggle("is-selected", button.dataset.outcome === draft.outcome
        && (!button.dataset.condition || button.dataset.condition === draft.removeCondition)
        && (!button.dataset.instance || button.dataset.instance===draft.removeConditionInstanceId));
    }
  };

  const turbineChain = () => resolveTurbineSaveChain({
    dexOutcome: draft.outcome,
    size: draft.turbineSize,
    strengthOutcome: draft.turbineStrengthOutcome,
  });

  const targetId = String(row?.targets?.[0]?.id || "").trim();
  const turbineSizePromise = turbine
    ? Promise.all([
      targetId ? OBR.scene.items.getItems([targetId]) : Promise.resolve([]),
      OBR.scene?.grid?.getDpi?.().catch?.(() => 150) || Promise.resolve(150),
    ]).then(([items, dpi]) => turbineSizeFromToken({
      item: items?.[0],
      dpi,
    })).catch(() => "")
    : Promise.resolve("");

  const turbineStrengthGroup = document.createElement("div");
  turbineStrengthGroup.className = "zone-resolution-outcomes";
  const turbineStrengthLabel = document.createElement("span");
  turbineStrengthLabel.className = "zone-resolution-damage";
  turbineStrengthLabel.textContent = "TS Forza";
  turbineStrengthGroup.appendChild(turbineStrengthLabel);
  for (const option of [
    { value: "passed", label: "Superato" },
    { value: "failed", label: "Fallito" },
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.turbineStrength = option.value;
    button.textContent = option.label;
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      draft.turbineStrengthOutcome = option.value;
      updateTurbineControls();
      if (draft.outcome) void resolve(draft.outcome);
    });
    turbineStrengthGroup.appendChild(button);
  }

  const updateTurbineControls = () => {
    if (!turbine) {
      turbineStrengthGroup.hidden = true;
      return;
    }
    const failedDex = draft.outcome === REMINDER_OUTCOMES.FAILED;
    turbineStrengthGroup.hidden = !failedDex || draft.turbineSize !== "large-or-smaller";
    for (const button of Array.from(turbineStrengthGroup.querySelectorAll("button"))) {
      button.classList.toggle("is-selected", button.dataset.turbineStrength === draft.turbineStrengthOutcome);
    }
  };

  if (turbine) {
    void turbineSizePromise.then((size) => {
      if (size) draft.turbineSize = size;
      updateTurbineControls();
    });
  }

  const resolve = async (outcome: string) => {
    if (resolvingActivations.has(activationId)) return;
    draft.outcome = outcome;
    // A condition's button writes its name in the draft just before; any other outcome drops it.
    if (outcome !== REMINDER_REMOVE_CONDITION_OUTCOME) {
      draft.removeCondition = "";
      draft.removeConditionInstanceId = "";
    }
    refreshSelection();
    if (turbine && !draft.turbineSize) {
      draft.turbineSize = await turbineSizePromise;
    }
    if (turbine && !turbineChain().valid) {
      updateTurbineControls();
      resolutionStatusNode(
        line,
        turbineChain().status === "needs-strength-save"
          ? "Scegli il risultato del TS Forza."
          : "La footprint del bersaglio non è disponibile.",
      );
      return;
    }
    if (
      damageInput
      && outcome !== "ignore"
      && (manualHeal
        ? outcome === "apply"
        : reminderResolutionOutcomeNeedsDamage(row.resolution, outcome))
      && (!damageInput.value.trim() || !Number.isFinite(Number(damageInput.value)))
    ) {
      resolutionStatusNode(line, "Inserisci un risultato dei dadi valido.");
      damageInput.focus();
      return;
    }

    resolvingActivations.add(activationId);
    for (const button of Array.from(controls.querySelectorAll("button, input"))) {
      (button as HTMLButtonElement | HTMLInputElement).disabled = true;
    }
    resolutionStatusNode(line, "Risoluzione in corso…");
    try {
      const { resolveReminder } = await loadReminderResolution();
      const result = await resolveReminder({
        notice: {
          activationId,
          spellName: row.spellName,
          ...(row.spellId ? { spellId: row.spellId } : {}),
          ...(row.casterId ? { casterId: row.casterId } : {}),
          casterName: row.casterName,
          ...(row.sourceId ? { sourceId: row.sourceId } : {}),
          ...(row.sourceName ? { sourceName: row.sourceName } : {}),
          ...(row.kind ? { kind: row.kind } : {}),
          targets: row.targets || [],
          resolution: row.resolution,
        },
        outcome: draft.outcome,
        ...(windTarget && draft.outcome === "passed" ? { windBearing:readWind(controls,windTarget) } : {}),
        damageRoll: draft.damageRoll,
        ...(draft.empoweredChoice ? {empoweredChoice:draft.empoweredChoice} : {}),
        ...(draft.slowFall && outcome !== "ignore" ? { slowFall: true } : {}),
        ...(draft.legendReroll ? {legendReroll:true} : {}),
        ...(draft.indomitable ? { indomitable:true } : {}),
        ...(draft.diamondSoul ? { diamondSoul:true } : {}),
        ...(draft.drunkLuck ? { drunkLuck:true } : {}),
        ...(draft.removeCondition ? { removeCondition: draft.removeCondition } : {}),
        ...(draft.removeConditionInstanceId ? {removeConditionInstanceId:draft.removeConditionInstanceId} : {}),
        ...(draft.ignoredDefenses.length ? { ignoredDefenses: draft.ignoredDefenses } : {}),
        ...(turbine ? {
          turbineSize: draft.turbineSize,
          turbineStrengthOutcome: draft.turbineStrengthOutcome,
        } : {}),
        sceneEpoch: currentSceneEpoch(),
        historyReplay: historyReplayForReminder(row),
      });
      if (result.status === "applied" || result.status === "already-resolved") {
        setResolutionStatus(
          line,
          activationId,
          result.message || `Risolto: ${RESOLUTION_LABELS[draft.outcome]}.`,
        );
        dismissResolvedReminder(activationId, {
          zone: row?.resolution?.activation?.kind === "zone",
        });
      } else if (result.status === "stale") {
        // A reminder no longer current has nothing left to resolve and no × to close it (removed in August): it says
        // why and goes away by itself (lot L20).
        resolutionStatusNode(line, `${result.message || "Il promemoria non è più corrente."} Si chiude da solo.`);
        window.setTimeout(() => dismissResolvedReminder(activationId, {
          zone: row?.resolution?.activation?.kind === "zone",
        }), STALE_REMINDER_CLOSE_MS);
      } else {
        resolutionStatusNode(line, result.message || "Registrazione non riuscita: riprova.");
        for (const button of Array.from(controls.querySelectorAll("button, input"))) {
          (button as HTMLButtonElement | HTMLInputElement).disabled = false;
        }
        refreshSelection();
      }
    } catch (error) {
      resolutionStatusNode(line, String((error as any)?.message || "Registrazione non riuscita: riprova."));
      for (const button of Array.from(controls.querySelectorAll("button, input"))) {
        (button as HTMLButtonElement | HTMLInputElement).disabled = false;
      }
      refreshSelection();
    } finally {
      resolvingActivations.delete(activationId);
      if (SPELL_ZONE_TRIGGER_WORKFLOW_ENABLED) {
        window.setTimeout(requestPendingZoneNoticeSync, 0);
      }
    }
  };

  // Death saving throw: the four results of the d20 the player rolls at the table.
  const outcomeOptions = row.resolution?.mode === DEATH_SAVE_RESOLUTION_MODE
    ? Object.entries(DEATH_SAVE_OUTCOME_LABELS).map(([value, label]) => ({ value, label }))
    : fall
    ? [{ value: "confirmed", label: "Applica" }, { value: "ignore", label: "Ignora" }]
    : manualDamage
    ? [{ value: "confirmed", label: "Conferma" }]
    : manualHeal
      ? [{ value: "apply", label: manualTempHp ? "Applica PF temporanei" : "Applica cura" }, { value: "ignore", label: "Ignora" }]
      : RESOLUTION_BUTTON_OUTCOMES.map((value) => ({
      value,
      label: row.resolution?.choiceLabels?.[value]
        || RESOLUTION_LABELS[value]
        || value,
      }));
  for (const option of outcomeOptions) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.outcome = option.value;
    button.textContent = option.label;
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      void resolve(option.value);
    });
    outcomes.appendChild(button);
  }
  // Twilight Sanctuary: «Togli Affascinato», «Togli Spaventato» before Ignora, only for the conditions the creature has
  // now, read from its token.
  const conditionTargetId = String(row?.targets?.[0]?.id || "").trim();
  if (manualHeal && removableConditions.length && conditionTargetId) {
    const conditionBox = document.createElement("span");
    conditionBox.className = "zone-resolution-outcomes";
    conditionBox.dataset.removableConditions = "1";
    conditionBox.hidden = true;
    outcomes.insertBefore(conditionBox, outcomes.querySelector('button[data-outcome="ignore"]'));
    void OBR.scene.items.getItems([conditionTargetId]).then((items) => {
      const choices = removableConditions.flatMap((name) =>
        reminderRemovalChoices(items?.[0], name, row.resolution?.activation?.spellId || row.spellId));
      conditionBox.replaceChildren(...choices.map(({name,instanceId,label}) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.outcome = REMINDER_REMOVE_CONDITION_OUTCOME;
        button.dataset.condition = name;
        button.dataset.instance = instanceId;
        button.textContent = label;
        button.disabled = resolvingActivations.has(activationId);
        button.addEventListener("click", (event) => {
          event.stopPropagation();
          if (resolvingActivations.has(activationId)) return;
          draft.removeConditionInstanceId = instanceId;
          draft.removeCondition = name;
          void resolve(REMINDER_REMOVE_CONDITION_OUTCOME);
        });
        return button;
      }));
      conditionBox.hidden = choices.length === 0;
      refreshSelection();
      announceNoticeLayout({ force: true });
    }).catch(() => {});
  }
  controls.append(outcomes);
  if (fall && damageInput) mountFallControls({
    line,
    controls, input: damageInput, row, draft, resize: () => announceNoticeLayout(),
    busy: () => resolvingActivations.has(activationId),
  });
  if (turbine) controls.append(turbineStrengthGroup);
  updateTurbineControls();
  line.appendChild(controls);
}

function reminderRowRequiresResponse(row: any) {
  return noticeRole === "GM"
    && !!row?.resolution
    && row.resolution?.mode !== "consume"
    && Array.isArray(row.targets)
    && row.targets.length === 1
    && !!String(row.activationId || "").trim();
}

function zoneResponseIdentityKey(entry: any, itemsById: Map<string, any> | null = null) {
  if (!(itemsById instanceof Map)) return "";
  const activation = entry?.resolution?.activation;
  const rootId = String(activation?.zoneItemId || "").trim();
  const instanceId = String(activation?.instanceId || "").trim();
  const metadataKey = String(activation?.metadataKey || "").trim();
  const root = rootId ? itemsById.get(rootId) : null;
  const metadata = metadataKey ? root?.metadata?.[metadataKey] : null;
  if (
    !root
    || !metadata
    || !instanceId
    || String(metadata.instanceId || "").trim() !== instanceId
  ) return "";
  const activationGroupId = String(
    activation?.sourceActivationId
      || activation?.rootActivationId
      || activation?.activationId
      || entry?.activationId
      || "",
  ).trim();
  if (!activationGroupId) return "";
  return `${rootId}\u0000${instanceId}\u0000${activationGroupId}`;
}

function openZoneResponseIds(entries: any[], itemsById: Map<string, any> | null = null) {
  const responseEntries = (Array.isArray(entries) ? entries : [])
    .filter((entry: any) => (
      (entry?.kind === "zone" || entry?.kind === "zone-effect")
      && reminderRowRequiresResponse(entry)
    ));
  if (!(itemsById instanceof Map)) return [];
  const inFlightGroupKeys = new Set(
    responseEntries
      .filter((entry: any) => resolvingActivations.has(String(entry?.activationId || "").trim()))
      .map((entry: any) => zoneResponseIdentityKey(entry, itemsById))
      .filter(Boolean),
  );
  return responseEntries
    .filter((entry: any) => inFlightGroupKeys.has(zoneResponseIdentityKey(entry, itemsById)))
    .map((entry: any) => String(entry?.activationId || "").trim())
    .filter(Boolean);
}

// A player's window in the VTT never receives a hidden zone (F4-10 and F4-11 of the VTT): its pending activation is not
// there to keep the reminder open, so the entries of a zone the window cannot see stay until the panel's timeout, as the
// informational ones do. On Owlbear the zone is always there and nothing changes.
function hiddenZoneEntryIds(entries: any[], itemsById: Map<string, any>) {
  if (noticeRole === "GM") return [];
  return (Array.isArray(entries) ? entries : [])
    .filter((entry: any) => {
      const activation = entry?.resolution?.activation;
      const zoneIds = [
        activation?.zoneItemId,
        ...(Array.isArray(activation?.zoneItemIds) ? activation.zoneItemIds : []),
      ].map((id: any) => String(id || "").trim()).filter(Boolean);
      return zoneIds.length > 0 && zoneIds.every((id: string) => !itemsById.has(id));
    })
    .map((entry: any) => String(entry?.activationId || "").trim())
    .filter(Boolean);
}

function reminderRowRequiresPersistentDisplay(row: any) {
  return row?.spellId === "prismatic-wall"
    && row.resolution?.mode === "manual-save";
}

function parseReminderRowContent(row: any, primaryTargetName: string = "") {
  const pills: Array<{ text: string; type?: string }> = [];
  let instruction = String(row?.detail || "").trim();

  // 1. TS & CD
  const resSave = row?.resolution?.save;
  if (resSave?.ability) {
    const abilityMap: Record<string, string> = {
      str: "TS FOR",
      dex: "TS DES",
      con: "TS COS",
      int: "TS INT",
      wis: "TS SAG",
      cha: "TS CAR",
    };
    const abKey = String(resSave.ability).toLowerCase();
    const abilityLabel = abilityMap[abKey] || `TS ${abKey.toUpperCase().slice(0, 3)}`;
    pills.push({ text: abilityLabel, type: "save" });
    if (resSave.dc !== undefined && resSave.dc !== null) {
      pills.push({ text: `CD ${resSave.dc}`, type: "dc" });
    }
  } else {
    const tsMatch = instruction.match(/\bTS\s+([\p{L}\p{M}]+)/iu);
    if (tsMatch) {
      const fullAb = tsMatch[1].toLowerCase();
      const abilityMap: Record<string, string> = {
        forza: "TS FOR",
        destrezza: "TS DES",
        costituzione: "TS COS",
        intelligenza: "TS INT",
        saggezza: "TS SAG",
        carisma: "TS CAR",
        str: "TS FOR",
        dex: "TS DES",
        con: "TS COS",
        int: "TS INT",
        wis: "TS SAG",
        cha: "TS CAR",
      };
      pills.push({ text: abilityMap[fullAb] || `TS ${tsMatch[1].slice(0, 3).toUpperCase()}`, type: "save" });
    }
    const cdMatch = instruction.match(/\bCD\s+(\d+)/i);
    if (cdMatch) {
      pills.push({ text: `CD ${cdMatch[1]}`, type: "dc" });
    }
  }

  // 2. Danni / Cura
  const resDamage = row?.resolution?.damage;
  const resHealing = row?.resolution?.healing;
  if (resDamage?.dice) {
    const dType = resDamage.type ? ` ${resDamage.type}` : "";
    pills.push({ text: `${resDamage.dice}${dType}`.trim(), type: "damage" });
    if (resDamage.onSave === "half") {
      pills.push({ text: "Metà se supera" });
    } else if (resDamage.onSave === "none") {
      pills.push({ text: "Nullo se supera" });
    }
  } else if (resHealing?.dice) {
    // CAP-TEMP: not a healing when the same popup gives temporary hit points (Twilight Sanctuary, Heroism).
    const tempHp = row?.resolution?.activation?.resolutionData?.temporaryHp === true;
    pills.push({ text: `${tempHp ? "PF temp." : "Cura"} ${resHealing.dice}`, type: "healing" });
  } else {
    const diceMatch = instruction.match(/(\d+d\d+)(?:\s+danni(?:\s+da)?\s+([\p{L}\p{M}\s]+?))?(?=\s*(?:automatici|se fallito|\.|$))/iu);
    if (diceMatch) {
      const typeStr = diceMatch[2] ? ` ${diceMatch[2].trim()}` : "";
      pills.push({ text: `${diceMatch[1]}${typeStr}`.trim(), type: "damage" });
    }
    if (instruction.includes("automatici")) {
      pills.push({ text: "Automatico" });
    }
  }

  // 3. Condizione / Effetto
  const effect = row?.resolution?.effect;
  if (effect?.label) {
    pills.push({ text: effect.label, type: "condition" });
  } else {
    const condMatch = instruction.match(/(?:—\s*Fallimento:\s*|se fallito:?\s*)([\p{L}\p{M}\s]+?)(?:\.|$)/iu);
    if (condMatch) {
      const cond = condMatch[1].trim();
      const firstWord = cond.split(/\s+/)[0];
      if (firstWord && firstWord.length > 2) {
        pills.push({ text: firstWord, type: "condition" });
      }
    }
  }

  // 4. Pruning accurato dell'istruzione RAW
  // Gestisce correttamente parentesi nidificate come ((1) Cultist) evitando leak di stringhe malformate come "Cultist)"
  instruction = instruction.replace(/^TS\s+[\p{L}\p{M}'’-]+(?:\s+CD\s+\d+)?(?:\s*\((?:[^()]|\([^()]*\))*\))?\s*(?:—|;|:|\.)?\s*/iu, "");
  if (row.casterName) {
    const escapedCaster = String(row.casterName).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    instruction = instruction.replace(new RegExp(`\\s*\\(?${escapedCaster}\\)?\\s*`, "gi"), "");
  }
  instruction = instruction.replace(/(?:—\s*)?Fallimento:\s*[^.]+\.?/iu, "");
  instruction = instruction.replace(/;\s*\d+d\d+\s+danni(?:\s+da\s+[\p{L}\p{M}]+)?\s+se\s+fallito\.?/iu, "");
  instruction = instruction.replace(/(?:—\s*)?\d+d\d+\s+danni(?:\s+da\s+[\p{L}\p{M}]+)?\s+se\s+fallito\.?/iu, "");
  instruction = instruction.replace(/^\d+d\d+\s+danni(?:\s+(?:da\s+)?[\p{L}\p{M}]+)?\s+automatici\.?/iu, "");
  const targetNames = [
    primaryTargetName,
    ...(Array.isArray(row?.targets) ? row.targets.map((t: any) => t?.name) : []),
  ].filter(Boolean);
  for (const tName of targetNames) {
    if (tName) {
      const escapedTarget = String(tName).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      instruction = instruction.replace(new RegExp(`^${escapedTarget}\\s+`, "iu"), "");
    }
  }
  instruction = instruction.replace(/(?:Dopo il TS Destrezza fallito\s+)?indica il risultato del TS Forza\.?/iu, "");
  instruction = instruction.replace(/^[—;.:,\s]+/, "").trim();

  // Se l'istruzione residua è un frammento isolato con parentesi chiusa o pura punteggiatura, azzerala
  if (/^[—:;,.\s]*$/.test(instruction) || /^[a-zA-Z0-9\s-]+\)\s*$/.test(instruction)) {
    instruction = "";
  }

  return { pills, instruction };
}

function formatTargetIdentity(rawName: string) {
  const prefixMatch = String(rawName || "").match(/^\s*(?:\((\d+)\)|\[(\d+)\]|#(\d+))\s+(.+)$/);
  if (prefixMatch) {
    const num = prefixMatch[1] || prefixMatch[2] || prefixMatch[3];
    const name = prefixMatch[4].trim();
    return { name, index: num };
  }
  const suffixMatch = String(rawName || "").match(/^(.+?)\s*(?:\((\d+)\)|\[(\d+)\]|#(\d+))$/);
  if (suffixMatch) {
    const name = suffixMatch[1].trim();
    const num = suffixMatch[2] || suffixMatch[3] || suffixMatch[4];
    return { name, index: num };
  }
  return { name: String(rawName || "").trim(), index: null };
}

function renderSaveReminderBatch(batch: any) {
  const app = document.getElementById("zone-app");
  const presentation = saveReminderNoticeBatchPresentation(batch);
  if (!app || !presentation) return false;
  const primary = presentation.primaryTarget;
  const onlyFalls = presentation.rows.every(fallData);
  const singleFall = presentation.rows.length === 1 && fallData(presentation.rows[0]);
  const isMultiTarget = Array.isArray(batch.targets) && batch.targets.length > 1;
  const panel = document.createElement("section");
  panel.className = "zone-notice";
  panel.dataset.kind = presentation.kind;
  panel.dataset.activationId = batch.activationIds.join(" ");
  panel.setAttribute("role", "status");
  panel.setAttribute("aria-label", presentation.ariaLabel);

  const portrait = document.createElement("div");
  portrait.className = "zone-portrait";
  const fallback = document.createElement("div");
  fallback.className = isMultiTarget ? "zone-portrait-fallback is-aggregate" : "zone-portrait-fallback";
  if (!isMultiTarget) {
    fallback.textContent = primary.name.slice(0, 1).toUpperCase() || "?";
    portrait.appendChild(fallback);
    if (primary.portrait) {
      const image = document.createElement("img");
      image.alt = "";
      setPicture(image, primary.portrait);
      image.addEventListener("load", () => fallback.remove());
      image.addEventListener("error", () => image.remove());
      portrait.appendChild(image);
    }
  } else {
    // Multi-target: nessun portrait individuale arbitrario; indicatore numerico aggregato
    fallback.textContent = String(batch.targets.length);
    portrait.appendChild(fallback);
  }

  const copy = document.createElement("div");
  copy.className = "zone-copy";

  // Eyebrow testuale arancio senza box, con timing secondario
  const eyebrow = document.createElement("div");
  eyebrow.className = "zone-eyebrow";
  const eventText = presentation.eventType || presentation.eyebrow.split(" · ")[0] || "Effetto";
  const timingText = presentation.timing || (presentation.eyebrow.includes(" · ") ? presentation.eyebrow.split(" · ")[1] : "");
  eyebrow.textContent = onlyFalls ? "Danno da caduta" : eventText;
  if (timingText) {
    const timingSpan = document.createElement("span");
    timingSpan.className = "zone-eyebrow-timing";
    timingSpan.textContent = ` · ${timingText}`;
    eyebrow.appendChild(timingSpan);
  }
  copy.appendChild(eyebrow);

  // Target H1 (con indice o compatto ×N per multi-target)
  const title = document.createElement("div");
  title.className = "zone-title";
  const rawTargetName = presentation.targetName || (isMultiTarget ? `${batch.targets.length} bersagli` : primary.name);
  if (isMultiTarget) {
    const names = batch.targets.map((t: any) => formatTargetIdentity(t?.name || "").name);
    const uniqueNames = Array.from(new Set(names));
    const targetBase = uniqueNames.length === 1 ? uniqueNames[0] : null;
    title.textContent = targetBase ? `${targetBase} ×${batch.targets.length}` : `${batch.targets.length} bersagli`;
  } else {
    const { name: cleanTargetName, index: targetIndex } = formatTargetIdentity(rawTargetName);
    title.textContent = cleanTargetName;
    if (targetIndex) {
      const badge = document.createElement("span");
      badge.className = "zone-target-index";
      badge.textContent = `#${targetIndex}`;
      title.appendChild(badge);
    }
  }
  if (singleFall) {
    const height = String(presentation.spellName || "").replace(/^Caduta da /, "");
    if (height) title.append(" · " + height);
  }
  copy.appendChild(title);

  // Spell e Caster / Source separati come sottotitolo con semantica "da [Caster]"
  if (singleFall) {
    const change = singleFall.manualFall;
    if (change) {
      const subtitle = document.createElement("div");
      subtitle.className = "zone-subtitle";
      subtitle.textContent = "Quota manuale · " + change.from + " → " + change.to;
      copy.appendChild(subtitle);
    }
  } else if (presentation.spellName) {
    const subtitle = document.createElement("div");
    subtitle.className = "zone-subtitle";
    const spellSpan = document.createElement("span");
    spellSpan.className = "zone-spell-name";
    spellSpan.textContent = presentation.spellName;
    subtitle.appendChild(spellSpan);

    if (presentation.casterName) {
      const sourceSpan = document.createElement("span");
      sourceSpan.className = "zone-source";
      sourceSpan.textContent = ` da ${presentation.casterName}`;
      subtitle.appendChild(sourceSpan);
    }
    copy.appendChild(subtitle);
  } else if (isMultiTarget && presentation.casterName) {
    const subtitle = document.createElement("div");
    subtitle.className = "zone-subtitle";
    const sourceSpan = document.createElement("span");
    sourceSpan.className = "zone-source";
    sourceSpan.textContent = `da ${presentation.casterName}`;
    subtitle.appendChild(sourceSpan);
    copy.appendChild(subtitle);
  }

  const detail = document.createElement("div");
  detail.className = "zone-detail";
  detail.dataset.multiple = presentation.rows.length > 1 ? "true" : "false";
  const actionableRows = presentation.rows.filter(reminderRowRequiresResponse);
  const informationalRows = presentation.rows.filter((row: any) => !reminderRowRequiresResponse(row));
  const hasMixedGroups = actionableRows.length > 0 && informationalRows.length > 0;
  const orderedRows = hasMixedGroups ? [...actionableRows, ...informationalRows] : presentation.rows;
  let insertedExpiryHeader = false;
  for (const row of orderedRows) {
    if (hasMixedGroups && !insertedExpiryHeader && !reminderRowRequiresResponse(row)) {
      insertedExpiryHeader = true;
      const sectionHead = document.createElement("div");
      sectionHead.className = "zone-detail-section";
      sectionHead.textContent = "In scadenza";
      detail.append(sectionHead);
    }
    const line = document.createElement("div");
    line.className = "zone-detail-row";
    line.dataset.activationId = row.activationId;
    if (row.title) {
      const rowTitle = document.createElement("strong");
      rowTitle.className = "zone-detail-row-title";
      const { name: cleanRowName, index: rowTargetIndex } = formatTargetIdentity(row.title);
      rowTitle.textContent = cleanRowName;
      rowTitle.title = row.title;
      if (rowTargetIndex) {
        const badge = document.createElement("span");
        badge.className = "zone-target-index";
        badge.textContent = `#${rowTargetIndex}`;
        rowTitle.appendChild(badge);
      }
      line.append(rowTitle);
    }
    const { pills: rowPills, instruction: cleanText } = parseReminderRowContent(
      row,
      presentation.targetName || primary.name,
    );
    if (rowPills.length) {
      const micropills = document.createElement("div");
      micropills.className = "zone-micropills";
      for (const p of rowPills) {
        const span = document.createElement("span");
        span.className = p.type ? `zone-micropill zone-micropill--${p.type}` : "zone-micropill";
        span.textContent = p.text;
        micropills.appendChild(span);
      }
      line.append(micropills);
    }
    // I controlli di risoluzione risiedono sulla stessa fascia (action shelf) dei micropill
    buildResolutionControls(line, row);
    if (noticeRole === "GM" && row.resolution?.mode === "consume") {
      const stage = noticeSceneEpoch;
      void offerRise(OBR,line,row,() => noticeSceneReady && stage === noticeSceneEpoch,
        () => announceNoticeLayout({ force:true })).catch(error => console.warn("[dito] avviso",error));
    }

    const instruction = document.createElement("span");
    instruction.className = "zone-instruction";
    instruction.textContent = fallData(row) ? "" : cleanText || (!rowPills.length ? row.detail : "");
    if (!instruction.textContent) {
      instruction.hidden = true;
    }
    line.append(instruction);
    detail.append(line);
  }

  const requiresResponse = presentation.rows.some(reminderRowRequiresResponse);
  const hasPersistentReminder = presentation.rows.some((row: any) =>
    row.resolution?.mode === "consume"
  );
  const hasPersistentPrismaticWallSave = presentation.rows.some(
    reminderRowRequiresPersistentDisplay,
  );
  panel.append(portrait, copy, detail);
  window.clearTimeout(zoneHideTimer);
  zoneHideTimer = 0;
  app.replaceChildren(panel);
  currentZonePanel = panel;
  currentZoneTurnKey = String(batch.turnKey || "").trim();
  announceNoticeLayout({ force: true });
  if (!requiresResponse && !hasPersistentReminder && !hasPersistentPrismaticWallSave) {
    const timer = document.createElement("div");
    timer.className = "zone-timer";
    panel.appendChild(timer);
    zoneHideTimer = window.setTimeout(() => {
      if (currentZonePanel === panel) {
        currentZonePanel = null;
        currentZoneTurnKey = "";
        currentSaveReminderBatch = null;
        zoneHideTimer = 0;
        // Lot M2: it fades like the turn notice, and the layout is told once it is gone.
        leaveNoticeThen([panel], () => {
          panel.remove();
          announceNoticeLayout();
        });
        return;
      }
      panel.remove();
    }, ZONE_AUTO_CLOSE_MS);
  }
  return true;
}

function flushSaveReminderNotices() {
  saveReminderAggregationTimer = 0;
  const currentActivationIds = new Set(
    Array.isArray(currentSaveReminderBatch?.entries)
      ? currentSaveReminderBatch.entries
        .map((entry: any) => String(entry?.activationId || "").trim())
        .filter(Boolean)
      : [],
  );
  const values = pendingSaveReminderNotices.filter((notice) =>
    !currentActivationIds.has(String(notice?.activationId || "").trim())
  );
  pendingSaveReminderNotices = [];
  if (!values.length) return;
  const baseBatch = currentZonePanel ? currentSaveReminderBatch : null;
  const batch = mergeSaveReminderNoticeBatch(baseBatch, values, {
    // Responses waiting for the aggregation timer are operational rows too:
    // a later turn's aura reminder must not replace an unrendered saving throw.
    preserveCurrentEntries: values.some(reminderRowRequiresResponse)
      || (Array.isArray(baseBatch?.entries)
        && baseBatch.entries.some(reminderRowRequiresResponse)),
  });
  if (!batch || !renderSaveReminderBatch(batch)) {
    announceNoticeLayout({ force: true });
    return;
  }
  currentSaveReminderBatch = batch;
}

function queueSaveReminderNotices(values: ZoneTriggerNotice[]) {
  const knownActivationIds = new Set([
    ...(Array.isArray(currentSaveReminderBatch?.entries)
      ? currentSaveReminderBatch.entries
        .map((entry: any) => String(entry?.activationId || "").trim())
        .filter(Boolean)
      : []),
    ...pendingSaveReminderNotices
      .map((entry) => String(entry?.activationId || "").trim())
      .filter(Boolean),
  ]);
  const notices = (Array.isArray(values) ? values : [])
    .filter(Boolean)
    .filter((notice) => {
      const activationId = String(notice?.activationId || "").trim();
      if (!activationId || knownActivationIds.has(activationId)) return false;
      knownActivationIds.add(activationId);
      return true;
    });
  if (!notices.length) return false;
  pendingSaveReminderNotices.push(...notices.map((notice) => ({
    ...notice,
    instruction: notice.instruction || zoneTriggerNoticeDetail(notice),
  })));
  window.clearTimeout(saveReminderAggregationTimer);
  saveReminderAggregationTimer = window.setTimeout(
    flushSaveReminderNotices,
    SAVE_REMINDER_AGGREGATION_MS,
  );
  return true;
}

function effectSaveNotice(raw: any): ZoneTriggerNotice | null {
  const activationId = String(raw?.activationId || "").trim();
  const effectName = String(raw?.effectName || "").trim().slice(0, 100);
  const saveLabel = String(raw?.saveLabel || "").trim().slice(0, 160);
  const targetId = String(raw?.target?.id || "").trim();
  if (!activationId || !effectName || !saveLabel || !targetId) return null;
  const targetName = String(raw?.target?.name || "Token").trim().slice(0, 100)
    || "Token";
  const casterName = String(raw?.sourceName || "").trim().slice(0, 100);
  const sourceId = String(raw?.sourceId || "").trim().slice(0, 200);
  const spellId = String(raw?.spellId || "").trim().slice(0, 200);
  const informational = raw?.kind === "effect-reminder";
  const rawInstruction = String(raw?.instruction || "")
    .trim()
    .replace(/\s*\.?\s*Risolvi il tiro salvezza\.?\s*$/iu, "")
    .trim();
  const saveLabelWithCaster = `${saveLabel}${casterName ? ` (${casterName})` : ""}`;
  const normalizeInstruction = (value: string) => String(value || "")
    .replace(/[.!?]+$/gu, "")
    .trim()
    .toLocaleLowerCase("it");
  const repeatedLabels = new Set([saveLabel, saveLabelWithCaster].map(normalizeInstruction));
  const instructionParts = rawInstruction
    .split(/\s*\.\s*/u)
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part, index) => index !== 0 || !repeatedLabels.has(normalizeInstruction(part)));
  const saveInstruction = [
    saveLabelWithCaster,
    instructionParts.join(". "),
  ].filter(Boolean).join(". ");
  return {
    activationId,
    turnKey: String(raw?.turnKey || "").trim().slice(0, 300) || undefined,
    timing: (
      raw?.timing === "turn-start"
      || raw?.timing === "turn-end"
      || raw?.timing === "damage"
    ) ? raw.timing : undefined,
    spellName: effectName,
    ...(spellId ? { spellId } : {}),
    label: saveLabel,
    kind: informational ? "effect-reminder" : "effect-save",
    eyebrow: informational
      ? String(raw?.eyebrow || "Promemoria").trim().slice(0, 80)
      : "Tiro salvezza",
    instruction: informational
      ? String(raw?.instruction || saveLabel).trim()
      : saveInstruction,
    ...(raw?.resolution ? { resolution: raw.resolution } : {}),
    ...(sourceId ? { sourceId } : {}),
    ...(casterName ? { sourceName: casterName } : {}),
    targets: [{
      id: targetId,
      name: targetName,
      portrait: String(raw?.target?.portrait || "").trim().slice(0, 2048),
    }],
  };
}

function showEffectSaveNotices(raw: any) {
  const values = projectReminderNotices(raw?.notices, {
    role: noticeRole,
    policy: reminderProjectionPolicy.player,
    directResolution: reminderProjectionPolicy.directResolution,
  });
  const notices: ZoneTriggerNotice[] = [];
  for (const value of values) {
    const notice = effectSaveNotice(value);
    if (!notice) continue;
    if (Array.isArray(raw?.rearmActivationIds)
      && raw.rearmActivationIds.some((value: any) => (
        String(value || "").trim() === notice.activationId
      ))) {
      announcedEffectActivationIds.delete(notice.activationId);
    }
    if (announcedEffectActivationIds.has(notice.activationId)) continue;
    notices.push(notice);
  }
  rememberAnnouncementIds(
    announcedEffectActivationIds,
    notices.map((notice) => notice.activationId),
  );
  queueSaveReminderNotices(notices);
}

function showZoneNotices(raw: any, { baseline = false } = {}) {
  const values = projectReminderNotices(raw?.notices, {
    role: noticeRole,
    policy: reminderProjectionPolicy.player,
    directResolution: reminderProjectionPolicy.directResolution,
  });
  if (Array.isArray(raw?.rearmActivationIds)) {
    const rearmIds = new Set(
      raw.rearmActivationIds
        .map((value: any) => String(value || "").trim())
        .filter(Boolean),
    );
    for (const activationId of rearmIds) {
      announcedZoneActivationIds.delete(activationId);
    }
  }
  const plan = planZoneTriggerNoticeDelivery(
    values,
    [...announcedZoneActivationIds],
    { baseline },
  );
  if (baseline) return;
  if (queueSaveReminderNotices(plan.notices as ZoneTriggerNotice[])) {
    rememberAnnouncementIds(announcedZoneActivationIds, plan.announcedIds);
  }
}

async function syncPendingZoneNotices() {
  if (!await OBR.scene.isReady().catch(() => false)) {
    zonePendingBaselineReady = false;
    announcedZoneActivationIds.clear();
    clearPendingSaveReminderNotices();
    clearZoneNotice();
    return;
  }
  const sceneEpoch = currentSceneEpoch();
  // I reminder ripristinati da Undo devono essere letti dallo stato canonico
  // della scena, non da uno snapshot eventualmente ancora debounced.
  const items = await OBR.scene.items.getItems();
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  const itemsById = new Map(items.map((item) => [item.id, item]));
  currentZonePanel?.querySelectorAll(".fall-controls").forEach(node =>
    node.dispatchEvent(new CustomEvent("fall-refresh", { detail: items })));
  const notices = pendingSpellZoneTriggerActivations(items)
    .flatMap((activation) => zoneTriggerNoticesFromActivation(
      activation,
      itemsById,
    ))
    .filter((notice): notice is ZoneTriggerNotice => !!notice);
  const pendingIds = new Set(notices.map((notice) => notice.activationId));

  // Riconcilia soltanto un batch che è già realmente renderizzato.
  // Un nuovo iframe Turn Notice esegue questo sync prima di ricevere il payload
  // riannunciato da Undo: non dobbiamo quindi potare i reminder ancora accodati,
  // altrimenti il primo Undo può cancellare il payload prima che diventi visibile.
  if (currentZonePanel && currentSaveReminderBatch) {
    const currentEntries = Array.isArray(currentSaveReminderBatch.entries)
      ? currentSaveReminderBatch.entries
      : [];
    const openResponseIds = openZoneResponseIds(currentEntries, itemsById);
    const zonePrunedBatch = pruneZoneReminderNoticeBatch(
      currentSaveReminderBatch,
      pendingIds,
      {
        // I reminder informativi e i danni automatici non hanno una
        // activation pendente da consumare: restano visibili fino al timeout
        // del pannello, invece di essere chiusi dal sync a 500 ms.
        preserveActivationIds: currentEntries
          .filter((entry: any) => (
            entry?.kind === "zone-effect"
            && !entry?.resolution
          ))
          .map((entry: any) => entry.activationId)
          .concat(openResponseIds)
          .concat(hiddenZoneEntryIds(currentEntries, itemsById)),
      },
    );
    const nextCurrentBatch = pruneEffectSaveReminderNoticeBatch(
      zonePrunedBatch,
      currentEffectSaveReminderActivationIds(currentSaveReminderBatch, items),
    );
    const currentIds = new Set(
      currentEntries.map((entry: any) => String(entry?.activationId || "").trim())
        .filter(Boolean),
    );
    const nextCurrentIds = new Set(
      Array.isArray(nextCurrentBatch?.entries)
        ? nextCurrentBatch.entries.map((entry: any) => String(entry?.activationId || "").trim())
        : [],
    );
    const currentIdsChanged = nextCurrentIds.size !== currentIds.size
      || [...currentIds].some((activationId) => !nextCurrentIds.has(activationId));
    if (currentIdsChanged) {
      for (const entry of currentEntries) {
        const activationId = String(entry?.activationId || "").trim();
        if (!activationId || nextCurrentIds.has(activationId)) continue;
        const isResolving = resolvingActivations.has(activationId);
        if (!isResolving) {
          resolutionDrafts.delete(activationId);
          resolutionStatus.delete(activationId);
          resolvingActivations.delete(activationId);
        }
        if (entry?.kind === "zone" || entry?.kind === "zone-effect") {
          // Non rimuovere il guard qui: il sender host può consegnare dopo il
          // reconcile un payload prodotto prima del consume. Un Undo riapre
          // esplicitamente l'ID tramite rearmActivationIds.
        } else {
          announcedEffectActivationIds.delete(activationId);
        }
      }
      if (!nextCurrentBatch) {
        clearZoneNotice();
        if (!currentPanel && !pendingSaveReminderNotices.length) {
          requestTurnNoticeHostClose();
        }
      } else if (!renderSaveReminderBatch(nextCurrentBatch)) {
        clearZoneNotice();
        if (!currentPanel && !pendingSaveReminderNotices.length) {
          requestTurnNoticeHostClose();
        }
      } else {
        currentSaveReminderBatch = nextCurrentBatch;
      }
    }
  }

  // A scene-item event can be observed between the canonical commit and the
  // follow-up render of a multi-target reminder.  In that short window the
  // current panel may contain fewer rows than the still-pending activation
  // set, while announcedZoneActivationIds would otherwise suppress the
  // missing rows forever.  Re-arm only canonical notices that are neither
  // visible, queued, nor actively resolving; the normal delivery planner
  // keeps the operation idempotent.
  const visibleActivationIds = new Set(
    Array.isArray(currentSaveReminderBatch?.entries)
      ? currentSaveReminderBatch.entries
        .map((entry: any) => String(entry?.activationId || "").trim())
        .filter(Boolean)
      : [],
  );
  const queuedActivationIds = new Set(
    pendingSaveReminderNotices
      .map((entry) => String(entry?.activationId || "").trim())
      .filter(Boolean),
  );
  const rearmActivationIds = notices
    .map((notice) => String(notice.activationId || "").trim())
    .filter((activationId) => (
      activationId
      && !visibleActivationIds.has(activationId)
      && !queuedActivationIds.has(activationId)
      && !resolvingActivations.has(activationId)
    ));

  // Un activation consumata resta soppressa anche quando il sender consegna in
  // ritardo un payload già prodotto prima del commit. Il riarmo esplicito di
  // Undo passa da rearmActivationIds; il limite della cache evita crescita
  // illimitata tra trigger distinti.
  const baseline = !zonePendingBaselineReady;
  showZoneNotices({ notices, rearmActivationIds }, { baseline });
  zonePendingBaselineReady = true;
}

function requestPendingZoneNoticeSync() {
  zonePendingSyncRequested = true;
  if (zonePendingSyncRunning) return;
  zonePendingSyncRunning = true;
  const run = async () => {
    try {
      while (zonePendingSyncRequested) {
        zonePendingSyncRequested = false;
        await syncPendingZoneNotices();
      }
    } catch (error) {
      console.warn(
        "[turn-notice] zone sync:",
        (error as any)?.message || error,
      );
    } finally {
      zonePendingSyncRunning = false;
      if (zonePendingSyncRequested) requestPendingZoneNoticeSync();
    }
  };
  void run();
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    const controls = (event.target as Element)?.closest?.(".fall-controls") || currentZonePanel?.querySelector(".fall-controls");
    const ignore = controls?.querySelector<HTMLButtonElement>('button[data-outcome="ignore"]');
    if (noticeRole === "GM" && ignore) {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat && !ignore.disabled) ignore.click();
      return;
    }
    hideCurrent();
    clearZoneNotice();
  }
});

// The notices the host sends on the UI channel; the first turn notice of a closed popup arrives in the URL instead
// (turnNoticeHost.js) and goes through the same checks.
function receiveUiPayload(data: any) {
  if (
    data?.type === "show-turn-notice"
    && reminderProjectionPolicy.popup
    && isTurnNoticeForScene(data, noticeSceneEpoch, noticeSceneReady)
  ) {
    showNotice(data);
    return;
  }
  if (data?.type === "show-turn-notice") {
    announceNoticeLayout({ force: true });
    return;
  }
  if (data?.type === "show-effect-save-notices") {
    showEffectSaveNotices(data);
    announceNoticeLayout({ force: true });
    return;
  }
  if (data?.type === "show-zone-trigger-notices") {
    showZoneNotices(data);
    announceNoticeLayout({ force: true });
  }
}

const urlTurnNotice = (() => {
  try {
    const payload = JSON.parse(new URLSearchParams(window.location.search).get("payload") || "null");
    return payload?.type === "show-turn-notice" ? payload : null;
  } catch {
    return null;
  }
})();

OBR.onReady(async () => {
  // The options and the role at once (one round trip instead of two on every client, every turn); the role is
  // still set once both have answered, as before.
  const [, role] = await Promise.all([
    startRuntimeOptions().catch(() => {}),
    OBR.player.getRole()
      .then((value) => value === "GM" ? "GM" : "PLAYER")
      .catch(() => "PLAYER"),
  ]);
  noticeRole = role;
  unsubscribeFallProfile = runtimeOptionsService.subscribe(selectOnlineRoomProfile, () => {
    currentZonePanel?.querySelectorAll(".fall-controls").forEach(node => node.dispatchEvent(new Event("fall-profile")));
  }, { emitCurrent: false });
  if (noticeRole === "GM" && currentSaveReminderBatch) {
    renderSaveReminderBatch(currentSaveReminderBatch);
  }
  reminderProjectionPolicy = runtimeOptionsService.get(selectReminderProjectionPolicy);
  unsubscribeOptions = runtimeOptionsService.subscribe(
    selectReminderProjectionPolicy,
    (policy) => {
      reminderProjectionPolicy = policy;
      if (!policy.popup) clearTurnNotice();
      clearPendingSaveReminderNotices();
      clearZoneNotice();
    },
    { emitCurrent: false },
  );
  unsubscribeUiBroadcast = OBR.broadcast.onMessage(UI_CHANNEL, (event) => receiveUiPayload(event?.data));
  // The notice in the URL is drawn before this page says it is ready, so every notice the host sends afterwards
  // comes later and wins by its noticeId. Its scene epoch is the one the host's ready request would carry.
  if (urlTurnNotice) {
    const urlEpoch = Number(urlTurnNotice.sceneEpoch);
    if (Number.isFinite(urlEpoch) && urlEpoch >= 0) noticeSceneEpoch = Math.floor(urlEpoch);
    receiveUiPayload(urlTurnNotice);
  }
  unsubscribeHistoryUndoReminders = OBR.broadcast.onMessage(
    REMINDER_HISTORY_REARM_CHANNEL,
    (event) => withdrawHistoryReplayReminders(event?.data),
  );
  unsubscribeRuntimeCacheCleanup = OBR.broadcast.onMessage(
    RUNTIME_CACHE_CLEANUP_CHANNEL,
    (event) => {
      if (event?.data?.type !== "clear-runtime-caches") return;
      clearRuntimeReminderCaches();
      if (SPELL_ZONE_TRIGGER_WORKFLOW_ENABLED) requestPendingZoneNoticeSync();
    },
  );
  const announceReady = () => OBR.broadcast.sendMessage(
    READY_CHANNEL,
    { type: "turn-notice-ready", sceneEpoch: noticeSceneEpoch },
    { destination: "LOCAL" },
  ).catch(() => {});
  unsubscribeTurnNoticeReadyRequest = OBR.broadcast.onMessage(
    READY_CHANNEL,
    (event) => {
      if (event?.data?.type !== "turn-notice-ready-request") return;
      const requestedEpoch = Number(event?.data?.sceneEpoch);
      if (Number.isFinite(requestedEpoch) && requestedEpoch >= 0) {
        noticeSceneEpoch = Math.floor(requestedEpoch);
      }
      void announceReady();
    },
  );
  void announceReady();
  unsubscribeZoneSceneReady = OBR.scene.onReadyChange((ready) => {
    if (!ready) {
      noticeSceneEpoch += 1;
      noticeSceneReady = false;
      clearTurnNotice();
      zonePendingBaselineReady = false;
      clearRuntimeReminderCaches();
      return;
    }
    noticeSceneReady = true;
    void announceReady();
    if (SPELL_ZONE_TRIGGER_WORKFLOW_ENABLED) requestPendingZoneNoticeSync();
  });
  announceNoticeLayout();
  if (!SPELL_ZONE_TRIGGER_WORKFLOW_ENABLED) return;
  unsubscribeZoneItemChanges = subscribeSceneItemChanges(() => {
    requestPendingZoneNoticeSync();
  });
  requestPendingZoneNoticeSync();
});

window.addEventListener("beforeunload", () => {
  clearTurnNotice();
  clearPendingSaveReminderNotices();
  unsubscribeZoneSceneReady?.();
  unsubscribeZoneItemChanges?.();
  unsubscribeUiBroadcast?.();
  unsubscribeTurnNoticeReadyRequest?.();
  unsubscribeRuntimeCacheCleanup?.();
  unsubscribeHistoryUndoReminders?.();
  unsubscribeOptions?.();
  unsubscribeFallProfile?.();
});
