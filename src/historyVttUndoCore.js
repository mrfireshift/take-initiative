// F3-D10 of take-initiative-vtt (its docs/PIANO_FASE_3.md): in the VTT, Ctrl+Z undoes the most recent thing, a gesture
// of the host on the map or an action of Take Initiative. Take Initiative offers the host its latest History entry that
// Ctrl+Z may undo; this picks it. Pure.
//
// - Moves and tokens added or removed on the map are the host's gestures: the host's own undo takes them back, and
//   Take Initiative follows as it does today («Movimento annullato»). Its entries for them stay in its History (Alt+Z
//   and the History window still reach them), but Ctrl+Z never gets them from here: one owner per change. A move that
//   only changed the height is not a gesture of the host: Ctrl+Z gets it from here.
// - The latest entry is undone as Alt+Z does (through, with the automatic consequences before it). An entry with
//   gesture entries after it is undone alone, so that those stay the host's.

const HOST_GESTURE_KINDS = new Set(["move", "scene-add", "scene-remove"]);

// A change of a move entry that only changed the height (the elevation menu, the arrows on a token in the VTT): the
// token stayed where it was. The host never wrote it, so its own undo cannot take it back.
function onlyElevationChange(change) {
  const movement = change?.movement;
  if (!movement || !Object.hasOwn(movement, "beforeElevation") || !Object.hasOwn(movement, "afterElevation")) return false;
  const before = change.beforePosition, after = change.afterPosition;
  return Boolean(before && after) && Number(before.x) === Number(after.x) && Number(before.y) === Number(after.y);
}

// Whether a History entry only records what a gesture on the map did (a move, tokens added or removed). A move entry
// made only of changes of height is Take Initiative's (FQ-D3 of take-initiative-vtt: the arrows' clicks reach Ctrl+Z).
export function isHostGestureEntry(entry) {
  const kind = String(entry?.kind || "");
  if (kind === "move") {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    return !(changes.length > 0 && changes.every(onlyElevationChange));
  }
  if (HOST_GESTURE_KINDS.has(kind)) return true;
  if (kind !== "scene") return false;
  const changes = Array.isArray(entry?.changes) ? entry.changes : [];
  return changes.length > 0 && changes.every((change) => (
    change && typeof change === "object"
    && (Object.hasOwn(change, "sceneBefore") || Object.hasOwn(change, "sceneAfter"))
  ));
}

// The entry Ctrl+Z may undo: { id, at, label, through }, or null.
export function vttUndoTarget(entries) {
  const list = Array.isArray(entries) ? entries : [];
  for (let index = list.length - 1; index >= 0; index -= 1) {
    const entry = list[index];
    if (!entry?.id || isHostGestureEntry(entry)) continue;
    const at = Number(entry.at);
    if (!Number.isFinite(at)) return null;
    return {
      id: String(entry.id),
      at,
      label: String(entry.label || "").trim() || "Take Initiative",
      through: index === list.length - 1,
    };
  }
  return null;
}
