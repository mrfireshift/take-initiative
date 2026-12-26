// UI-16 of take-initiative-vtt (its docs/PIANO_INTERFACCIA.md, UI-D24 (a), contract 1.6): what the GM may copy in the
// VTT (Ctrl+C and Ctrl+V, Alt and drag). The host asks this rule with the selection and the attachments Owlbear's rule
// would copy with it: { id, layer, attachedTo?, metadata }. Pure.
//
// - Refused (standing on their own): a player character, a token assigned to a player, a recurring character
//   (FOLLOWS_CHARACTER_FIELD), a character with an identity (isActorIdentityCandidate with an actor profile: allies,
//   named NPCs, a boss without a stat block). A copy would share its identity, hit points and state.
// - Left out (attached): what Take Initiative draws itself (condition and concentration widgets, hit point bars, labels,
//   a boss's seam): it draws them again for the copy.
// - The copy keeps the original's data, as on Owlbear: a monster joins the tracker with its group's initiative, a member
//   of a shared pool joins the pool. The verdict's metadata stays empty.
import { ID } from "./constants.js";
import { ACTOR_META_KEY, FOLLOWS_CHARACTER_FIELD, actorProfileIdFromItem, isActorIdentityCandidate } from "./actorIdentityCore.js";
import { isTakeInitiativeTechnicalItem } from "./historyUndoCore.js";

const DRAWN_AGAIN_KEYS = Object.freeze([`${ID}/condWidgetOf`, `${ID}/concWidgetOf`, `${ID}/bossSeam`]);

const plainObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);

export function copyRefused(item) {
  const meta = item?.metadata?.[ACTOR_META_KEY];
  if (!plainObject(meta)) return false;
  if (meta.sceneClone) return true;
  if (String(meta.attitude || "").trim().toLowerCase() === "pc") return true;
  if (meta.assignedPlayer) return true;
  if (meta.initiativeCard?.[FOLLOWS_CHARACTER_FIELD] === true) return true;
  return isActorIdentityCandidate(item) && !!actorProfileIdFromItem(item);
}

export function copyLeftOut(item) {
  const metadata = plainObject(item?.metadata) ? item.metadata : {};
  return isTakeInitiativeTechnicalItem(item)
    || DRAWN_AGAIN_KEYS.some((key) => metadata[key] !== undefined && metadata[key] !== null);
}

export function vttCopyVerdict(candidates) {
  const list = Array.isArray(candidates) ? candidates.filter((candidate) => typeof candidate?.id === "string") : [];
  const refused = [], leftOut = [];
  for (const candidate of list) {
    if (candidate.attachedTo) { if (copyLeftOut(candidate)) leftOut.push(candidate.id); }
    else if (copyRefused(candidate)) refused.push(candidate.id);
  }
  return { refused, leftOut, metadata: {} };
}
