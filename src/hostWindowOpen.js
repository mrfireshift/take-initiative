// L4-3 of the VTT's docs/PIANO_FASE_5.md: whether a window of Take Initiative's is open, as the host knows it (contract
// 1.27, capability windowManagement): true or false. null where the host does not tell (Owlbear, an older VTT): then the
// caller keeps its own way (a flag, a ping, a probe of the height), which Owlbear needs because it does not say.
import { hasCapability, windowState } from "#platform";

export function hostWindowOpen(id) {
  if (!hasCapability("windowManagement")) return null;
  return windowState(id) !== null;
}
