import { tokenSensesOf } from "./tokenSensesCore.js";
import { publicToken, visualOwner } from "./visualAudience.js";

// Resolve on this client only. A shared table without an assigned observer
// sees the optical effect. Nothing about a character's senses is broadcast.
export function seesThrough(items, { player, casterId, cell }) {
  const subject = items.find(t => t.id === casterId);
  if (!player || !subject?.position || !(cell > 0)) return false;
  return items.some(observer => {
    if (observer.layer !== "CHARACTER" || !observer.position || !publicToken(observer)
      || visualOwner(observer) !== player) return false;
    const senses = tokenSensesOf(observer, undefined, { excludeBlindsense: true });
    const reach = Math.max(senses?.blindsight || 0, senses?.blind ? 0 : senses?.truesight || 0);
    if (reach <= 0) return false;
    const distance = Math.hypot(observer.position.x - subject.position.x, observer.position.y - subject.position.y);
    return distance * 1.5 / cell <= reach + 1e-6;
  });
}
