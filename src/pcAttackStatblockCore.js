// The «Statblock» tab of the attack console (30/11): a plain copy of the stat block the monster's sheet shows at the
// bottom of its Stats tab («Statblock originale»), from the view the console already reads for its attacks
// (monsterStatblockTextCore.js). Pure.
import { ID } from "./constants.js";
import { monsterStatblockTextRef } from "./monsterStatblockTextCore.js";

const META_KEY = `${ID}/meta`;

// The sheet's rule (initiative-card-modal.js, renderStatblockText): an NPC's monster card with a stat block reference;
// the console is the GM's.
export function pcAttackHasStatblock(item) {
  const meta = item?.metadata?.[META_KEY] || {};
  return !!monsterStatblockTextRef({ isGM: true, attitude: meta.attitude, card: meta.initiativeCard || null });
}

// What the tab draws, as the sheet does: the header's rows ({ label, text }), then each section's title and entries
// ({ name, text }). null when the view is missing (the stat block is not in this browser).
export function pcAttackStatblockLines(view) {
  if (!view || typeof view !== "object") return null;
  const lines = [];
  for (const row of Array.isArray(view.header) ? view.header : []) {
    lines.push({ kind: "line", label: String(row?.label || ""), text: String(row?.text || "") });
  }
  for (const section of Array.isArray(view.sections) ? view.sections : []) {
    if (section?.title) lines.push({ kind: "title", text: String(section.title) });
    for (const entry of Array.isArray(section?.entries) ? section.entries : []) {
      lines.push({ kind: "entry", label: String(entry?.name || ""), text: String(entry?.text || "") });
    }
  }
  return lines;
}
