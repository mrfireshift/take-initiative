// ME-3 and ME-6 of take-initiative-vtt (contract 1.18): the background of the GM's window offers the VTT's host its answer
// to a transfer between floors (floorTransferCore.js). It gathers what the answer needs (the tracker's scene state, the
// speed check's snapshot of the turn from the tracker page, the token's meta, the cells of the two ends), announces the
// move in the plane as a relocation before saying yes, and writes the Combat Log's line once per rid when the host says
// the transfer happened (onTransfer). On Owlbear nobody takes it: no floors.
import OBR from "@owlbear-rodeo/sdk";
import { floors, onTransfer, provide } from "#platform";
import { ID } from "./constants.js";
import { appendCombatLogEvent } from "./combatLog.js";
import { suppressMovementHistory } from "./history.js";
import { answerFloorTransfer, floorTransferLogEvent } from "./floorTransferCore.js";
import { resolveSpeedCheckTurn } from "./speedCheckCore.js";

const META_KEY = ID + "/meta";
const STATE_KEY = ID + "/state";
const SPEED_STATE_CHANNEL = ID + "/speed-state";
const SNAPSHOT_WAIT_MS = 800;

let mounted = false;
let latestSnapshot = null;
let snapshotWaiters = [];
let stopSnapshots = null;
let stopTransfers = null;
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

export async function mountFloorTransfer() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM") return false;
  if (!provide("transfer", answer)) return false;
  mounted = true;
  stopSnapshots = OBR.broadcast.onMessage(SPEED_STATE_CHANNEL, (event) => {
    if (event?.data?.type === "speed-state") keepSnapshot(event.data.snapshot);
  });
  stopTransfers = onTransfer((event) => { void logTransfer(event).catch(() => {}); });
  // The page going away takes its answer with it: the host waits for the next one, then asks the GM.
  globalThis.addEventListener?.("pagehide", () => {
    provide("transfer", null);
    if (typeof stopSnapshots === "function") stopSnapshots();
    if (typeof stopTransfers === "function") stopTransfers();
    mounted = false;
  });
  return true;
}
