// A reaction that adds to the AC shows its shield when the attack is registered as missed, never at «Usa»: the console does not
// know the roll, and a blow that lands all the same has nothing to show.
import { featureScores } from "./featureScores.js";

// Kept on the console's draft from «Usa» to Registra.
export const reactionMissVisual = (candidate) => (featureScores.some((score) => score.onMiss && score.id === candidate?.featureId)
  ? { featureId: candidate.featureId, reactorId: candidate.reactorId, targetId: candidate.protectedId || candidate.reactorId } : null);

// On the creature defended, turned to the attacker; nothing if the GM passed to another target in the meantime.
export function missVisualEvent(kept, { outcome = "", targetId = "", attackerId = "", eventId = "" } = {}) {
  if (!kept || outcome !== "miss" || !attackerId || !eventId || kept.targetId !== targetId) return null;
  const id = `${eventId}:${kept.featureId}`;
  // A reaction whose own clips came at «Usa» shows here only those that answer the miss (Entropic Ward's luck).
  const answers = featureScores.some((score) => score.id === kept.featureId && score.phases.some((phase) => phase.when === "miss"));
  return { featureId: kept.featureId, casterId: kept.reactorId, targetIds: [targetId, attackerId], eventId: id, lifecycleId: id,
    facts: { fallen: targetId, ...(answers ? { cue: "miss" } : {}) } };
}

export function showMissVisual(kept, attack) {
  const event = missVisualEvent(kept, attack);
  if (event) void import("./embersMatchedVisualRenderer.js").then(({ emitMatchedClassFeatureVisual }) => emitMatchedClassFeatureVisual(event))
    .catch((error) => console.warn("[reaction] miss visual:", error?.message || error));
}
