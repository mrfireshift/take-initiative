// ME-3 and ME-6 of take-initiative-vtt (contract 1.18): the background of the GM's window offers the VTT's host its answer
// to a transfer between floors (floorTransferCore.js). It gathers what the answer needs (the tracker's scene state, the
// speed check's snapshot of the turn from the tracker page, the token's meta, the cells of the two ends), announces the
// move in the plane as a relocation before saying yes, and writes the Combat Log's line once per rid when the host says
// the transfer happened (onTransfer). On Owlbear nobody takes it: no floors.
// ME-7 (contract 1.20, floorFallCore.js): it also answers the host's service "fall" (a flyer does not fall), puts the pill
// of a fall on the token the host told fell, and proposes the fall of a token whose flight ended while nothing holds
// under it at its height.
// ME-8 (contract 1.21, floorFlightCore.js): a token whose height changed (or that moved at a height) and that has another
// floor of reference there asks the host to move it to that floor, with the same absolute height.
import OBR from "@owlbear-rodeo/sdk";
import { floorAt, floors, onTransfer, proposeFall, provide, requestTransfer, supportBelow } from "#platform";
import { ID } from "./constants.js";
import { appendCombatLogEvent } from "./combatLog.js";
import { suppressMovementHistory } from "./history.js";
import { answerFloorTransfer, floorTransferLogEvent } from "./floorTransferCore.js";
import { resolveSpeedCheckTurn } from "./speedCheckCore.js";
import { answerFloorFall, flightEnded, floorFallOperation } from "./floorFallCore.js";
import { flightCandidate, flightTransferRequest } from "./floorFlightCore.js";
import { gridScaleParts } from "./distance3dCore.js";
import { runEffectsMutation } from "./effectsMutations.js";
import { tokenHasFlyingSpeed } from "./speedCheck.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { currentSceneEpoch, isCurrentSceneEpoch, subscribeSceneEpoch } from "./sceneEpoch.js";

const META_KEY = ID + "/meta";
const STATE_KEY = ID + "/state";
const SPEED_STATE_CHANNEL = ID + "/speed-state";
const SNAPSHOT_WAIT_MS = 800;

let mounted = false;
let latestSnapshot = null;
let snapshotWaiters = [];
let stopSnapshots = null;
let stopTransfers = null;
let stopFlights = null;
// rid → what the answer said, for the Combat Log's line; and the rids already written.
const answers = new Map();
const logged = new Set();

function keepSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object") return;
  latestSnapshot = { ...snapshot };
  const waiting = snapshotWaiters;
  snapshotWaiters = [];
  for (const waiter of waiting) waiter(latestSnapshot);
}

// The speed check's snapshot of the turn: the one heard, or asked to the tracker page (it answers LOCAL to the GM).
async function speedSnapshot(turnKey) {
  if (!turnKey) return null;
  if (latestSnapshot?.turnKey === turnKey) return latestSnapshot;
  const heard = new Promise((resolve) => {
    const waiter = (snapshot) => { if (snapshot?.turnKey === turnKey) resolve(snapshot); else snapshotWaiters.push(waiter); };
    snapshotWaiters.push(waiter);
    setTimeout(() => resolve(null), SNAPSHOT_WAIT_MS);
  });
  void OBR.broadcast.sendMessage(SPEED_STATE_CHANNEL, { type: "request-speed-state", turnKey }, { destination: "LOCAL" }).catch(() => {});
  return heard;
}

async function snapCell(position) {
  try {
    const snapped = await OBR.scene.grid.snapPosition(position, 1, false, true);
    return snapped && Number.isFinite(snapped.x) && Number.isFinite(snapped.y) ? snapped : position;
  } catch {
    return position;
  }
}

async function transferContext(query) {
  const metadata = await OBR.scene.getMetadata().catch(() => ({}));
  const sceneState = metadata?.[STATE_KEY] || null;
  const { actorId, turnKey } = resolveSpeedCheckTurn(sceneState);
  const tokenId = Array.isArray(query?.items) ? query.items[0] : "";
  if (!actorId || actorId !== tokenId || !Array.isArray(query?.link?.modes)) return { sceneState };
  const [items, snapshot, fromCell, toCell] = await Promise.all([
    OBR.scene.items.getItems([tokenId]).catch(() => []),
    speedSnapshot(turnKey),
    query.from?.position ? snapCell(query.from.position) : null,
    query.to?.position ? snapCell(query.to.position) : null,
  ]);
  const meta = items[0]?.metadata?.[META_KEY] || null;
  return { sceneState, snapshot, meta, fromCell, toCell, elevation: Number(meta?.elevation) || 0 };
}

async function answer(query) {
  const context = await transferContext(query).catch(() => ({}));
  const { decision, log } = answerFloorTransfer(query, suppressMovementHistory, context);
  if (decision.accept && log && typeof query?.rid === "string") {
    answers.set(query.rid, log);
    if (answers.size > 50) answers.delete(answers.keys().next().value);
  }
  return decision;
}

async function logTransfer(event) {
  const rid = String(event?.rid || "");
  if (!rid || logged.has(rid)) return;
  const log = answers.get(rid);
  if (!log) return;
  logged.add(rid);
  answers.delete(rid);
  if (logged.size > 200) logged.delete(logged.values().next().value);
  const tokenId = Array.isArray(event.items) ? event.items[0] : "";
  const items = tokenId ? await OBR.scene.items.getItems([tokenId]).catch(() => []) : [];
  const floorName = (floors()?.floors || []).find((floor) => floor?.id === event.to?.floor)?.name || "";
  const entry = floorTransferLogEvent(event, log, { name: items[0]?.name || "", floorName });
  if (entry) await appendCombatLogEvent(entry);
}

// The scene's grid: its unit and how many of them a square is.
async function gridUnits() {
  const scale = typeof OBR.scene?.grid?.getScale === "function" ? await OBR.scene.grid.getScale().catch(() => null) : null;
  const { multiplier, unit } = gridScaleParts(scale || {});
  return { perSquare: Number(multiplier) > 0 ? Number(multiplier) : 1.5, unit: unit || "m" };
}

// ME-7: whether the token falls.
async function answerFall(query) {
  const tokenId = Array.isArray(query?.items) ? String(query.items[0] || "") : "";
  const [items, units] = await Promise.all([tokenId ? OBR.scene.items.getItems([tokenId]).catch(() => []) : [], gridUnits()]);
  const item = items[0];
  const flies = item ? await tokenHasFlyingSpeed(item, { checkSupport: true }) : false;
  return answerFloorFall(query, { flies, meta: item?.metadata?.[META_KEY] || null, metaKey: META_KEY, ...units });
}

// ME-7: the pill of a fall the host told, once per rid.
async function fallen(event) {
  const rid = String(event?.rid || "");
  if (!rid || logged.has(rid)) return;
  const epoch = currentSceneEpoch();
  const operation = floorFallOperation(event, await gridUnits());
  if (!operation || logged.has(rid) || !isCurrentSceneEpoch(epoch)) return;
  logged.add(rid);
  if (logged.size > 200) logged.delete(logged.values().next().value);
  await runEffectsMutation([operation], { kind: "floor-fall", label: operation.conditionName, targetIds: operation.targetIds });
}

// ME-7: the tokens with nothing under them at their height, and whether they flew when last seen; one that stops flying
// is proposed to fall (the host asks again, and the GM decides).
const flying = new Map();
const tokensInFlight = new Map();
async function watchFlights(event) {
  const epoch = currentSceneEpoch();
  const ids = Array.isArray(event?.changedIds) ? event.changedIds : null;
  const records = new Map((event?.changedRecords || []).map(record => [record.after?.item?.id, record]));
  const items = await OBR.scene.items.getItems(ids || undefined);
  if (!isCurrentSceneEpoch(epoch)) return;
  await Promise.all(items.map(async item => {
    if (item?.attachedTo || (item?.layer !== "CHARACTER" && item?.layer !== "MOUNT")) return;
    const below = supportBelow(item.id);
    if (!below || !(below.drop > 0)) { flying.delete(item.id); tokensInFlight.delete(item.id); return; }
    const key = {};
    tokensInFlight.set(item.id, key);
    const previous = records.get(item.id)?.before?.item;
    const before = flying.get(item.id) ?? (previous && await tokenHasFlyingSpeed(previous, { checkSupport: true }));
    const now = await tokenHasFlyingSpeed(item, { checkSupport: true });
    if (!isCurrentSceneEpoch(epoch) || tokensInFlight.get(item.id) !== key) return;
    tokensInFlight.delete(item.id);
    if (flightEnded(before, now)) proposeFall(item.id);
    flying.set(item.id, now);
  }));
}

// ME-8: the flights between floors, from the records of the change (before and after Take Initiative's write).
let flightRids = 0;
function watchFloorFlights(event) {
  for (const record of Array.isArray(event?.changedRecords) ? event.changedRecords : []) {
    const before = record?.before?.item;
    const after = record?.after?.item;
    if (!flightCandidate(before, after, META_KEY)) continue;
    const target = floorAt(after.id);
    if (!target || target.floor === target.current) continue;
    const request = flightTransferRequest({
      id: after.id, target, meta: after.metadata?.[META_KEY], metaKey: META_KEY, rid: `${Date.now().toString(36)}-${++flightRids}`,
      before: before.metadata?.[META_KEY]?.elevation, after: after.metadata?.[META_KEY]?.elevation,
    });
    if (request) requestTransfer(request);
  }
}

export async function mountFloorTransfer() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM") return false;
  if (!provide("transfer", answer)) return false;
  provide("fall", answerFall);
  mounted = true;
  stopSnapshots = OBR.broadcast.onMessage(SPEED_STATE_CHANNEL, (event) => {
    if (event?.data?.type === "speed-state") keepSnapshot(event.data.snapshot);
  });
  stopTransfers = onTransfer((event) => {
    if (event?.reason === "fall") void fallen(event).catch(() => {});
    else void logTransfer(event).catch(() => {});
  });
  const clearFlightState = subscribeSceneEpoch(() => { flying.clear(); tokensInFlight.clear(); });
  stopFlights = subscribeSceneItemChanges((event) => {
    try { watchFloorFlights(event); } catch { /* the next change asks again */ }
    void watchFlights(event).catch(error => console.warn("[caduta] volo", error));
  });
  // The page going away takes its answer with it: the host waits for the next one, then asks the GM.
  globalThis.addEventListener?.("pagehide", () => {
    clearFlightState();
    provide("transfer", null);
    provide("fall", null);
    if (typeof stopSnapshots === "function") stopSnapshots();
    if (typeof stopTransfers === "function") stopTransfers();
    if (typeof stopFlights === "function") stopFlights();
    mounted = false;
  });
  return true;
}
