// MP-3 of the VTT (docs/PIANO_MULTIPIANO.md): the base of an item's floor, which the distances in 3D add to its
// elevation. Only in the VTT a scene has floors (#platform floors()); on Owlbear, and in the VTT on a scene without
// floors, every base is 0 and nothing changes. Pure.

// The base of the floor an item is on: its own floor, the ground floor when it has none or the floor is unknown, 0
// without a snapshot. In the unit of Take Initiative's elevation.
export function floorBaseOf(snapshot, itemId) {
  const list = Array.isArray(snapshot?.floors) ? snapshot.floors : [];
  if (!list.length) return 0;
  const own = typeof itemId === "string" ? snapshot.items?.[itemId] : undefined;
  const floor = list.find((entry) => entry?.id === own) ?? list.find((entry) => entry?.id === snapshot.ground);
  const base = Number(floor?.base);
  return Number.isFinite(base) ? base : 0;
}

// MP-7: the base of the floor the window works on (contract 1.10, the snapshot's `current`), where an area laid on a
// point stands: the ground floor's without one, 0 without a snapshot.
export function currentFloorBase(snapshot) {
  const list = Array.isArray(snapshot?.floors) ? snapshot.floors : [];
  const floor = list.find((entry) => entry?.id === snapshot?.current) ?? list.find((entry) => entry?.id === snapshot?.ground);
  const base = Number(floor?.base);
  return Number.isFinite(base) ? base : 0;
}

// Save hints can run before a map is mounted. Reuse the map's floor cache when present.
// Importing the host here would pull the actor archive into class feature initialisation.
let sceneFloors;
export function bindSceneFloors(heights) { sceneFloors=heights; }
export function sceneFloorBase(itemId) { return sceneFloors?.baseOf(itemId) ?? 0; }

// The floors kept up to date: read once the host answers, then refreshed by its changes. Before a host answers (or on
// Owlbear) each call asks again. read: () => snapshot | null; listen: (listener) => unsubscribe.
export function createFloorHeights({ read, listen }) {
  let snapshot = null;
  let listening = false;
  const current = () => {
    if (listening) return snapshot;
    const now = read();
    if (!now) return null;
    snapshot = now;
    listening = true;
    listen((next) => { snapshot = next ?? null; });
    return snapshot;
  };
  return {
    baseOf: (itemId) => floorBaseOf(current(), itemId),
  };
}
