import { gateRotation } from "./catalogueBarrierFacts.js";

// The scene can report the removed wall before it delivers the matching
// spell end. Give the end signal until the contact frame to decide between
// a normal fade and the hard cut. A direct, unsignalled removal still fades.
export const barrierCutMs = 8 * 1000 / 30;
export function holdMissingWall(entry, items, schedule, live, leave) {
  if (items.some(t => t.id === entry.zoneId)) {
    entry.waitingForEnd = null;
    return false;
  }
  if (!entry.waitingForEnd) {
    const pending = {};
    entry.waitingForEnd = pending;
    schedule(() => {
      if (live() && !entry.leaving && entry.waitingForEnd === pending) leave(entry);
    },barrierCutMs);
  }
  return true;
}

// spatial-family/017/src/stage.py::pose, sweep F103–119. Each window
// rotates its own looping WebM, never the token or the zone geometry.
export function turnGate(local, entry, items, schedule, live, now = () => performance.now()) {
  const gate = entry.gate;
  const caster = items.find(t => t.id === gate?.casterId);
  if (!caster || !gate?.instanceId || !live() || entry.leaving) return;
  const to = gateRotation(caster,gate.instanceId,gate.far);
  if (gate.rotation === to) return;
  const from = gate.drawn ?? gate.rotation;
  const start = now();
  const version = (gate.version || 0) + 1;
  gate.rotation = to;
  gate.version = version;
  const active = () => live() && !entry.leaving && gate.version === version;
  const step = async () => {
    if (!active()) return;
    const time = now();
    const t = Math.max(0, Math.min(1, (time - start) * 30 / 16000));
    try {
      await local.updateItems([entry.itemId], drafts => {
        if (!active()) return;
        const item = drafts.find(t => t.id === entry.itemId);
        if (!item) return;
        gate.drawn = from + (to - from) * t * t * (3 - 2 * t);
        item.rotation = gate.drawn;
      });
    } catch (error) {
      if (active()) {
        gate.rotation = gate.drawn ?? from;
        console.warn("[spell] portale", error);
      }
      return;
    }
    if (t < 1 && active()) schedule(step, Math.max(1, 1000 / 30 - (now() - time)));
  };
  schedule(step,1000 / 30);
}
