// ME-3 and ME-6 of take-initiative-vtt (docs/PIANO_MULTIPIANO_EVOLUTIVO.md in the VTT, contract 1.18): Take Initiative's
// answer when a token takes a link from one floor to another (a stair, a ladder, a trapdoor, a portal, a lift, a
// passage). The GM's window of the VTT asks before the transfer, with the arrival already computed; the answer is pure
// here, the background (floorTransfer.js) gathers the context and hands it to the host.
// - A question without the shape of the contract is refused, with a reason the GM reads.
// - ME-6: in a fight, the actor of the turn pays the link's length in its own mode (movementCostForSegment: Prone and
//   climbing without a climbing speed add a foot per foot, the profile's difficult terrain multiplies). A link that does
//   not take the token's mode refuses it; without enough movement, with the movement limit on, it refuses too
//   («Mancano 1,5 m»). The GM's override pays what is left. Out of a fight, another token, a portal or a lift (no modes):
//   nothing to pay.
// - The cost is a patch of the token's speedCheckMovement (the tracker adopts it, applyPersistedMovementItem), which the
//   VTT writes in the same group as the transfer: its Ctrl+Z gives it back. No History entry (ME-D14 (a)); a Combat Log
//   line per rid (floorTransferLogEvent).
// - relocations(): the tokens whose position in the plane changes (an arrival at the end's centre, or on a free square),
//   which the background announces before the commit as relocations: the speed check does not charge them as walked and
//   the History does not record them (suppressMovementHistory, as for a teleport).
import { SPEED_CHECK_METERS_PER_CELL, movementCostForSegment, resolveSpeedCheckTurn } from "./speedCheckCore.js";

export const FLOOR_TRANSFER_LOG_KIND = "floor-transfer";
const META_KEY = "com.thebigpicture.initiative/meta";
const SPEED_FIELD = "speedCheckMovement";
const SPEED_VERSION = 2;

const LINK_KIND_LABELS = Object.freeze({
  stairs: "Scala",
  ladder: "Scala a pioli",
  trapdoor: "Botola",
  portal: "Portale",
  lift: "Ascensore",
  passage: "Passaggio",
});

const MODE_LABELS = Object.freeze({
  walk: "Camminare",
  climb: "Scalare",
  fly: "Volare",
  swim: "Nuotare",
  burrow: "Scavare",
});

export function metersText(value) {
  const rounded = Math.round((Number(value) || 0) * 100) / 100;
  return String(rounded).replace(".", ",");
}

const isPoint = (value) => !!value && typeof value === "object" && Number.isFinite(value.x) && Number.isFinite(value.y);
const isEnd = (value) => !!value && typeof value === "object" && typeof value.floor === "string" && typeof value.region === "string" && isPoint(value.position);
const kindLabel = (kind) => LINK_KIND_LABELS[kind] || "Collegamento";
const modeLabel = (mode) => MODE_LABELS[mode] || String(mode || "");

// Why a question cannot be answered, or null.
export function transferQueryProblem(query) {
  if (!query || typeof query !== "object") return "Richiesta di passaggio non valida.";
  if (typeof query.rid !== "string" || !query.rid) return "Richiesta di passaggio senza codice.";
  if (!Array.isArray(query.items) || !query.items.length || query.items.some((id) => typeof id !== "string" || !id)) return "Nessun token da spostare.";
  const link = query.link;
  if (!link || typeof link !== "object" || typeof link.id !== "string" || typeof link.kind !== "string" || !Number.isFinite(link.length)) return "Collegamento non valido.";
  if (!isEnd(query.from) || !isEnd(query.to)) return "Capi del collegamento non validi.";
  return null;
}

// The mode the token takes the link in: its own when the link takes it; flying passes where one walks or climbs; walking
// climbs a ladder, climbing walks a stair. Otherwise a reason, and the link's first mode for an override.
export function linkTraversal(modes, snapshot) {
  const list = Array.isArray(modes) ? modes.filter((mode) => typeof mode === "string" && mode) : [];
  const own = snapshot?.climbing === true ? "climb" : String(snapshot?.activeMode || "walk");
  if (!list.length || list.includes(own)) return { mode: own };
  if (own === "fly" && list.includes("walk")) return { mode: "walk" };
  if (own === "fly" && list.includes("climb")) return { mode: "climb" };
  if (own === "walk" && list.includes("climb")) return { mode: "climb" };
  if (own === "climb" && list.includes("walk")) return { mode: "walk" };
  return { mode: list[0], reason: `Qui non si passa in modalità ${modeLabel(own)}.` };
}

// The meters the link costs in that mode, as the speed check charges a step of the same length.
export function linkCostMeters(length, mode, snapshot) {
  const cells = Math.max(0, Number(length) || 0) / SPEED_CHECK_METERS_PER_CELL;
  const prone = snapshot?.prone === true ? 1 : 0;
  const climbingWithoutSpeed = mode === "climb" && snapshot?.hasClimbingSpeed !== true && !snapshot?.secondStory ? 1 : 0;
  const { chargedCells } = movementCostForSegment({
    movedCells: cells,
    baseMultiplier: Math.max(1, (Number(snapshot?.movementCostMultiplier) || 1) - prone),
    extraCost: prone + climbingWithoutSpeed,
  });
  return Math.round(chargedCells * SPEED_CHECK_METERS_PER_CELL * 1000) / 1000;
}

// The token's speedCheckMovement after paying `meters`: on top of the same turn's, or a new one.
export function chargedMovementPayload(payload, { turnKey, meters, snapshot = null, fromCell = null, toCell = null, fromPosition = null, elevation = 0, moved = true } = {}) {
  const sameTurn = payload && typeof payload === "object" && String(payload.turnKey || "") === String(turnKey || "");
  const add = Math.max(0, Number(meters) || 0);
  if (sameTurn) {
    const totalMeters = Math.round((Math.max(0, Number(payload.totalMeters) || 0) + add) * 1000) / 1000;
    return { ...payload, totalMeters, ...(moved && isPoint(toCell) ? { lastCell: { x: toCell.x, y: toCell.y } } : {}) };
  }
  const base = Math.max(0, Number(snapshot?.turnKey === turnKey ? snapshot?.totalMeters : 0) || 0);
  return {
    version: SPEED_VERSION,
    turnKey: String(turnKey || ""),
    totalMeters: Math.round((base + add) * 1000) / 1000,
    activeMode: String(snapshot?.activeMode || "walk"),
    lastCell: isPoint(moved ? toCell : fromCell) ? { x: (moved ? toCell : fromCell).x, y: (moved ? toCell : fromCell).y } : null,
    startPosition: isPoint(fromPosition) ? { x: fromPosition.x, y: fromPosition.y } : null,
    startCell: isPoint(fromCell) ? { x: fromCell.x, y: fromCell.y } : null,
    startElevation: Number.isFinite(Number(elevation)) ? Number(elevation) : 0,
  };
}

// The decision for the host (TransferDecision of the contract) and what the Combat Log will say of it.
// context: { sceneState (the tracker's scene state), snapshot (the speed check's of the turn), meta (the token's
// Take Initiative meta), fromCell, toCell, elevation }.
export function decideFloorTransfer(query, context = {}) {
  const problem = transferQueryProblem(query);
  if (problem) return { decision: { accept: false, reason: problem }, log: null };
  const { sceneState = null, snapshot = null, meta = null, fromCell = null, toCell = null, elevation = 0 } = context || {};
  const link = query.link;
  const free = (inFight) => ({
    decision: { accept: true, charge: null },
    log: { inFight, kind: link.kind, meters: 0, mode: null, modeLabel: "", override: query.override === true },
  });
  const inFight = !!sceneState && Array.isArray(sceneState.order) && sceneState.order.some(Boolean);
  if (!inFight) return free(false);
  const { actorId, turnKey } = resolveSpeedCheckTurn(sceneState);
  const tokenId = query.items[0];
  if (!actorId || actorId !== tokenId || query.items.length !== 1) return free(true);
  if (!Array.isArray(link.modes)) return free(true);
  if (!snapshot || snapshot.enabled !== true || snapshot.available !== true
    || String(snapshot.turnKey || "") !== turnKey || String(snapshot.itemId || "") !== tokenId) return free(true);

  const traversal = linkTraversal(link.modes, snapshot);
  const cost = linkCostMeters(link.length, traversal.mode, snapshot);
  const remaining = Math.max(0, Number(snapshot.remainingMeters) || 0);
  const limited = snapshot.movementLimited === true;
  let reason = traversal.reason || null;
  if (!reason && snapshot.blocked === true && cost > 0) reason = "Non può muoversi.";
  if (!reason && limited && cost > remaining + 0.0001) reason = `Mancano ${metersText(cost - remaining)} m.`;
  if (reason && query.override !== true) {
    return { decision: { accept: false, reason }, log: null };
  }
  const meters = snapshot.blocked === true ? 0 : (reason && limited ? Math.min(cost, remaining) : cost);
  const log = {
    inFight: true,
    kind: link.kind,
    meters,
    mode: traversal.mode,
    modeLabel: modeLabel(traversal.mode),
    override: query.override === true && !!reason,
    ...(reason ? { reason } : {}),
  };
  if (!(meters > 0)) return { decision: { accept: true, charge: null }, log };
  const moved = !(query.from.position.x === query.to.position.x && query.from.position.y === query.to.position.y);
  const payload = chargedMovementPayload(meta?.[SPEED_FIELD], {
    turnKey, meters, snapshot, fromCell, toCell, fromPosition: query.from.position, elevation, moved,
  });
  return {
    decision: {
      accept: true,
      charge: { meters, mode: traversal.mode },
      patch: { [tokenId]: { [META_KEY]: { ...(meta && typeof meta === "object" ? meta : {}), [SPEED_FIELD]: payload } } },
    },
    log,
  };
}

// The tokens that change place in the plane: [{ id, position }] (one per item of the question).
export function transferRelocations(query) {
  if (transferQueryProblem(query)) return [];
  const { from, to } = query;
  if (from.position.x === to.position.x && from.position.y === to.position.y) return [];
  return query.items.map((id) => ({ id, position: { x: to.position.x, y: to.position.y } }));
}

// The answer, with the relocations announced through `relocate` (suppressMovementHistory) before it says yes.
export function answerFloorTransfer(query, relocate, context = {}) {
  const answer = decideFloorTransfer(query, context);
  if (answer.decision.accept) {
    for (const { id, position } of transferRelocations(query)) relocate(id, position, 5000, { relocation: true });
  }
  return answer;
}

// The Combat Log's line of a transfer that happened (onTransfer), or null out of a fight.
export function floorTransferLogEvent(event, log, { name = "", floorName = "" } = {}) {
  if (!event || !log?.inFight) return null;
  const tokenId = Array.isArray(event.items) ? event.items[0] : "";
  const label = [
    kindLabel(log.kind),
    floorName ? ` → ${floorName}` : "",
    log.meters > 0 ? ` ${metersText(log.meters)} m` : "",
    log.mode && log.mode !== "walk" && log.meters > 0 ? ` (${log.modeLabel})` : "",
    log.override ? " · deroga" : "",
  ].join("");
  return {
    kind: FLOOR_TRANSFER_LOG_KIND,
    label,
    targets: tokenId ? [{ id: tokenId, name: name || "Token" }] : [],
    payload: {
      floorTransfer: {
        rid: String(event.rid || ""),
        link: String(event.linkId || ""),
        toFloor: String(event.to?.floor || ""),
        toFloorName: floorName,
        meters: log.meters,
        mode: log.mode,
        override: log.override === true,
      },
    },
  };
}
