import { marshHolds } from "./catalogueMarshFacts.js";

const ms = 25 * 1000 / 30;
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const equal = (a,b) => Math.abs(a.x-b.x) < 1e-5 && Math.abs(a.y-b.y) < 1e-5;

// Nature 007 R1, F66–91. Only a committed change of the actual root can
// supply a destination. Keep the same decoder, even on consecutive moves.
export function mirePosition(from, to, elapsed) {
  const x = Math.max(0,Math.min(1,elapsed / ms)), blend = x*x*(3-2*x);
  return x === 1 ? { ...to } : { x:from.x + (to.x-from.x)*blend, y:from.y + (to.y-from.y)*blend };
}

export function marshObserver({ zoneKey, place, now = Date.now, schedule }) {
  const clouds = new Map();
  let epoch, known;
  function reset() {
    known = epoch = null;
    clouds.clear();
  }

  // The host and Owlbear both support opting a local attachment out of
  // automatic POSITION changes. Only update that attachment, never its root.
  function follow(api, event, item, live) {
    const id = item.id, slot = { zoneId:event.zoneId, instance:event.lifecycleId, revision:0,
      center:{ ...item.position }, destination:{ ...item.position } };
    clouds.set(id,slot);
    const valid = revision => slot.revision === revision && clouds.get(id) === slot && live();
    slot.move = (items,instant) => {
      const root = place(items,slot.instance,zoneKey);
      const to = root?.preview?.start;
      if (root?.id !== slot.zoneId || !point(to)) {
        slot.revision++;
        slot.destination = slot.center;
        return;
      }
      if (equal(to,slot.destination) && (!instant || equal(to,slot.center))) return;
      const from = slot.center, revision = ++slot.revision, start = now();
      slot.destination = { ...to };
      const step = async () => {
        if (!valid(revision)) return;
        const elapsed = instant ? ms : now()-start;
        const at = mirePosition(from,slot.destination,elapsed);
        try {
          await api.scene.local.updateItems([id],drafts => {
            if (valid(revision) && drafts[0]?.id === id) {
              drafts[0].position = at;
              slot.center = at;
            }
          });
        } catch { return; }
        if (valid(revision) && elapsed < ms) schedule(step, Math.min(1000/30,ms-elapsed));
      };
      void step();
    };
    // A drag could have finished during decoder preparation. Restore that
    // position directly, unless a newer movement is already in progress.
    void api.scene.items.getItems([slot.zoneId]).then(items => {
      if (valid(0)) slot.move(items,true);
    }).catch(() => {});
    return () => clouds.delete(id);
  }

  function observe(items,current,undo = false,shown = []) {
    if (!Array.isArray(items)) return {};
    if (epoch != null && epoch !== current) reset();
    epoch = current;
    for (const slot of clouds.values()) slot.move(items,undo);
    const next = new Set(marshHolds(items,zoneKey).keys());
    const added = [...next].some(id => !known?.has(id));
    const observed = new Set(known);
    for (const id of shown) if (id.startsWith("ebony:")) observed.add(id);
    const removed = [...observed].filter(id => !next.has(id));
    known = next;
    return { added, removed };
  }

  // Adding a hold on the reminder starts it in phase with its compression.
  // Recovery is the fallback for a lost cue or a reconnected client.
  function stale(entries,shown) {
    const live = new Set(entries.map(entry => entry.lifecycleId));
    return [...shown.keys()].filter(id => id.startsWith("ebony:") && !live.has(id)).map(id => ({ id }));
  }
  return { reset, follow, observe, stale };
}
