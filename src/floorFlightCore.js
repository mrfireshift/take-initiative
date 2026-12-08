// ME-8 of take-initiative-vtt (docs/PIANO_MULTIPIANO_EVOLUTIVO.md in the VTT, contract 1.21, ME-D9 modified): the flight
// between floors. Pure: floorTransfer.js gathers the token's data.
//
// - Take Initiative writes a token's height as always (its History, its speed check, its Ctrl+Z). The GM's background
//   then asks the host's floorAt: when another floor is there under the token at its absolute height (its support or
//   its extent), it asks requestTransfer with reason "flight" and a patch, the same absolute height as an elevation
//   relative to the new floor, marked with `floorRebase` (a new value each time).
// - That second write is the host's («Volo», one step of its undo), not a move: the History and the speed check skip a
//   change where `floorRebase` changed, the host's undo of it included.
import { normalizeElevation } from "./distance3dCore.js";

export const FLOOR_REBASE_FIELD = "floorRebase";

const rebaseOf = (item, metaKey) => {
  const value = item?.metadata?.[metaKey]?.[FLOOR_REBASE_FIELD];
  return typeof value === "string" ? value : "";
};

// Whether a change of the token from `before` to `after` is the host's rewriting of its elevation on another floor (or
// the undo of one).
export function floorRebased(before, after, metaKey) {
  if (!before || !after || !metaKey) return false;
  return rebaseOf(before, metaKey) !== rebaseOf(after, metaKey);
}

const point = (item) => {
  const position = item?.position;
  return position && Number.isFinite(position.x) && Number.isFinite(position.y) ? `${position.x},${position.y}` : "";
};

// Whether a change asks the host's floorAt: a token (characters and mounts, not attached) whose elevation changed, or
// that moved at a height; never the rebase itself. `before` null: a token that just appeared, not a flight.
export function flightCandidate(before, after, metaKey) {
  if (!before || !after || !metaKey) return false;
  if (after.layer !== "CHARACTER" && after.layer !== "MOUNT") return false;
  if (after.attachedTo) return false;
  if (floorRebased(before, after, metaKey)) return false;
  const from = normalizeElevation(before.metadata?.[metaKey]?.elevation);
  const to = normalizeElevation(after.metadata?.[metaKey]?.elevation);
  if (from !== to) return true;
  return to !== 0 && point(before) !== point(after);
}

// The request of a flight: `target` is the host's floorAt ({ floor, base, current, height }), `before` and `after` the
// token's elevations around Take Initiative's write (relative to the floor it is still on), `meta` its whole meta now
// (a key of the patch is its whole value, as the answers of ME-6 and ME-7). null when the floor of reference does not
// change.
export function flightTransferRequest({ id, target, before, after, meta, metaKey, rid }) {
  if (!id || !target || typeof target.floor !== "string" || !metaKey || !rid) return null;
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return null;
  if (target.floor === target.current) return null;
  const height = Number(target.height);
  const base = Number(target.base);
  if (!Number.isFinite(height) || !Number.isFinite(base)) return null;
  const climbed = normalizeElevation(after) - normalizeElevation(before);
  return {
    items: [String(id)],
    to: target.floor,
    reason: "flight",
    from: normalizeElevation(height - climbed),
    patch: { [id]: { [metaKey]: { ...meta, elevation: normalizeElevation(height - base), [FLOOR_REBASE_FIELD]: String(rid) } } },
  };
}
