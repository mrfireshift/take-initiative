import { ID } from "./constants.js";
import { reactionTurnKey } from "./opportunityAttackCore.js";

export function castResumeLabel(phase, preparing = false) {
  if (phase === "asked") return preparing ? "Prepara senza reazione" : "Lancia senza reazione";
  if (phase === "proceed") return preparing ? "Riprendi preparazione" : "Riprendi lancio";
  if (phase === "cancelled" || phase === "waiting") return preparing ? "Prepara comunque" : "Lancia comunque";
  return "";
}

export function reactionTurn(state) {
  return JSON.stringify([reactionTurnKey(state), state?.order?.[state.current], state?.revision]);
}

// The pause belongs to this turn, even when the new actor has the same index.
// Costs and concentration are read again by the spell panel on resumption.
export async function canResumeCast(obr, turn, casterId, targetIds, reactorId) {
  const ids = [...new Set([casterId, ...(targetIds || []), reactorId].filter(Boolean))];
  try {
    const [meta, items, role] = await Promise.all([
      obr.scene.getMetadata(), obr.scene.items.getItems(ids), obr.player.getRole(),
    ]);
    return role === "GM" && !!casterId && turn === reactionTurn(meta?.[ID + "/state"])
      && ids.every(id => items.some(item => item.id === id));
  } catch {
    return false;
  }
}
