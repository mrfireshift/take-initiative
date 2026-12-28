import { floors } from "#platform";

// New unattached tokens take the working floor. A pending ID isn't in
// snapshot.items yet. Check again in the coordinator before creating it.
export function placementFloor(referenceId,expected) {
  const snapshot=floors();
  if (!snapshot?.floors?.length) {
    if (expected) throw new Error("Piano non disponibile. Riprova.");
    return null;
  }
  const id=snapshot.items?.[referenceId] ?? snapshot.ground;
  const floor=snapshot.floors.find(f=>f.id===id);
  if (!floor || (expected && id!==expected)) throw new Error("Piano cambiato. Riprova.");
  if ((snapshot.current ?? snapshot.ground)!==id)
    throw new Error("Per evocare la creatura seleziona il piano «"+floor.name+"».");
  return id;
}

export function sameFloor(snapshot,a,b) {
  return (snapshot?.items?.[a] ?? snapshot?.ground)===(snapshot?.items?.[b] ?? snapshot?.ground);
}
