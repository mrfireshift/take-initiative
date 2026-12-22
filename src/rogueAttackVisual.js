import { isBlade, isSecondBlade } from "./soulknife.js";
import { rogue } from "./rogueScores.js";
import { bladeContact } from "./rogueFlight.js";

// One visible weapon for a confirmed attack. The primary condition retains the exact
// instance id used by planActivationPill, so removal and reconnect find its own loop.
export function rogueStrikes(cause, targetId) {
  const { action, assassin, riders = [], activations = [], targets = [] } = cause;
  if (!["hit", "critical"].includes(action?.attackOutcome)) return [];
  const sneak = riders.some(r => r.featureId === rogue.sneak && r.amount > 0);
  const blade = isBlade(action.id);
  const kind = cause.cause?.range === "ranged" ? (isSecondBlade(action.id) ? "second" : "ranged") : "melee";
  const main = targets.find(t => t.id === targetId);
  const rows = [];
  let contact = 0;
  if (main?.requestedDamage > 0) {
    const featureId = assassin?.surprised && assassin.save === "failed" ? rogue.death
      : assassin?.surprised && assassin.critical ? rogue.ambush
      : blade ? rogue.blades : sneak ? rogue.sneak : "";
    if (featureId) {
      contact = blade ? bladeContact(kind) : featureId === rogue.ambush ? 13 : 16;
      rows.push({ featureId, onId: targetId, ...(blade ? { visualFacts: { element: kind, sneak } } : {}) });
    }
  }
  for (const { featureId, effect, secondary, amount } of activations) {
    if (featureId === rogue.wails && sneak && secondary?.targetId) {
      const nextId = secondary.targetId;
      if (targets.some(t => t.id === nextId && t.requestedDamage > 0)) {
        rows.push({ featureId, onId: targetId, nextId, alsoIds: [nextId], wait: contact + 1,
          visualFacts: { both: amount > 0 }, accentOnly: true });
      } else if (amount > 0) {
        // Death's Friend can still reach the first victim when the second is immune.
        rows.push({ featureId, onId: targetId, wait: contact + 1, accentOnly: true });
      }
    }
    if (!effect?.applied) continue;
    if (featureId === rogue.opening || (featureId === rogue.rend && blade && sneak)) {
      rows.push({ featureId, onId: targetId, wait: contact + 1, accentOnly: !!contact });
    }
  }
  return rows;
}
