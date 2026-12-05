// A monster's stat block in a popover of its own, left on the GM's screen as a quick reference and folded to a pill
// (docs/STUDIO_POPOUT_STATBLOCK.md, 01/12). Pure: the popover's id and size, its live header from the token, and the list
// of the popouts left open in this browser, which a reload opens again (D4).
import { ID } from "./constants.js";
import { pcAttackTargetFacts } from "./pcAttackTargetFactsCore.js";
import { getSpellDefinition } from "./spells-srd.js";

const META_KEY = `${ID}/meta`;
export const STATBLOCK_POPOUT_PREFIX = `${ID}/statblock-popout/`;
export const STATBLOCK_POPOUT_WIDTH = 380;
export const STATBLOCK_POPOUT_HEIGHT = 560;
// D5: folded, the popover is a pill with the name, the AC and the HP.
export const STATBLOCK_POPOUT_PILL = Object.freeze({ width: 236, height: 40 });
export const STATBLOCK_POPOUTS_KEY = `${ID}/statblock-popouts`;
export const STATBLOCK_POPOUTS_MAX = 12;
// docs/STUDIO_ORDINE_RIQUADRI.md (02/12): a click on a stat block popout under another asks the background to bring it to
// the front; the popout last brought there (or opened) is remembered, so a click on it does nothing.
export const STATBLOCK_POPOUT_CHANNEL = `${ID}/statblock-popout`;
export const STATBLOCK_POPOUT_TOP_KEY = `${ID}/statblock-popout-top`;
// The wait between closing and opening again (ms): "0" in this key tries way B (no wait) in the room.
export const STATBLOCK_POPOUT_RAISE_WAIT_KEY = `${ID}/statblock-popout-raise-wait`;

// The wait to use: the key's number when it is one (0 to 2000 ms), else the default.
export function statblockPopoutRaiseWait(raw, fallback = 150) {
  const value = raw === null || raw === undefined || String(raw).trim() === "" ? NaN : Number(raw);
  return Number.isFinite(value) ? Math.max(0, Math.min(2000, Math.round(value))) : fallback;
}

const text = (value) => String(value ?? "").trim();
const finite = (value) => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))
  ? null : Number(value));

// One popover per monster (D2): opening the same monster again finds the one already open.
export function statblockPopoutId(itemId) {
  return `${STATBLOCK_POPOUT_PREFIX}${text(itemId)}`;
}

export function statblockPopoutUrl(itemId) {
  return `/statblock-popout.html?item=${encodeURIComponent(text(itemId))}`;
}

// Where a new popout opens: on the right of the map, each new one a little lower, away from the tracker's usual side.
export function statblockPopoutAnchor(index = 0, viewportWidth = 1200) {
  const step = 28 * Math.max(0, Math.min(8, Math.floor(Number(index) || 0)));
  const width = Number(viewportWidth) || 1200;
  return { left: Math.max(12, Math.round(width - STATBLOCK_POPOUT_WIDTH - 72 - step)), top: 72 + step };
}

// The names on the creature: its conditions and the spells on it, a spell's effect by its spell's name («+5 CA» is
// Scudo), once each.
export function statblockPopoutEffectNames(meta) {
  const value = meta?.conditions;
  const instances = Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
  const spells = Array.isArray(meta?.[`${ID}/spells`]) ? meta[`${ID}/spells`] : [];
  const names = [];
  for (const instance of instances) {
    if (!instance || typeof instance !== "object" || instance.active === false) continue;
    const parent = text(instance.parentEffectId)
      ? spells.find((entry) => text(entry?.instanceId) === text(instance.parentEffectId)) : null;
    const spellId = text(instance.spellId) || text(parent?.spellId);
    const spell = spellId ? getSpellDefinition(spellId) : null;
    const name = text(spell?.displayName) || text(parent?.name) || text(instance.displayLabel) || text(instance.condition);
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

// D3: the header, live from the token. { name, hp: "PF 28/105" (+ «+5 temp»), armorClass: "CA 17" with the effects that
// can be counted, influence: "Influenzata da Scudo, +5" or "", effects: [names], pill: "Goblin · CA 15 · PF 7/7" }.
export function statblockPopoutHead(item) {
  const meta = item?.metadata?.[META_KEY];
  if (!item || !meta || typeof meta !== "object") return null;
  const name = text(item.name) || text(meta.initiativeCard?.name) || "Mostro";
  const hp = finite(meta.hp);
  const hpMax = finite(meta.hpMax);
  const tempHp = finite(meta.tempHp);
  const hpText = hp === null && hpMax === null ? "PF —"
    : `PF ${hp ?? "—"}/${hpMax ?? "—"}${tempHp !== null && tempHp > 0 ? ` (+${tempHp} temp.)` : ""}`;
  const facts = pcAttackTargetFacts({ targetItem: item, rollsToHit: true, attackBonus: null });
  const armorClass = facts?.main || "CA —";
  return {
    name,
    hp: hpText,
    armorClass,
    influence: facts?.influence || "",
    effects: statblockPopoutEffectNames(meta),
    pill: [name, armorClass, hpText].join(" · "),
  };
}

// The popouts left open in this browser, for this room: [{ itemId, minimized }], most recent last.
export function readStatblockPopouts(raw) {
  let value = raw;
  if (typeof raw === "string") {
    try { value = JSON.parse(raw); } catch { value = null; }
  }
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const list = [];
  for (const entry of value) {
    const itemId = text(entry?.itemId);
    if (!itemId || seen.has(itemId)) continue;
    seen.add(itemId);
    list.push({ itemId, minimized: entry?.minimized === true });
  }
  return list.slice(-STATBLOCK_POPOUTS_MAX);
}

export function withStatblockPopout(list, itemId, { minimized = false } = {}) {
  const id = text(itemId);
  const rest = readStatblockPopouts(list).filter((entry) => entry.itemId !== id);
  return id ? [...rest, { itemId: id, minimized: minimized === true }].slice(-STATBLOCK_POPOUTS_MAX) : rest;
}

// The same list with one popout's folded state changed, in place (the order is kept).
export function withStatblockPopoutMinimized(list, itemId, minimized) {
  const id = text(itemId);
  return readStatblockPopouts(list).map((entry) => (entry.itemId === id ? { ...entry, minimized: minimized === true } : entry));
}

export function withoutStatblockPopout(list, itemId) {
  const id = text(itemId);
  return readStatblockPopouts(list).filter((entry) => entry.itemId !== id);
}

export function statblockPopoutsStorageKey(roomId) {
  return `${STATBLOCK_POPOUTS_KEY}/${text(roomId) || "room"}`;
}

// ---- The stat block beside its token, from the middle button of the VTT (docs/STUDIO_STATBLOCK_CLIC_CENTRALE.md of
// take-initiative-vtt, SB-D6–SB-D10) ----

// SB-D10: the preview while the button is held, one window for every monster: no pill, no list, no reopening.
export const STATBLOCK_PEEK_ID = `${ID}/statblock-peek`;

export function statblockPeekUrl(itemId) {
  return `${statblockPopoutUrl(itemId)}&peek=1`;
}

// SB-D6: where a window of `size` goes beside the token's `box` (both in the viewport's pixels): on its right, else on
// its left when the right has no room, else on the side with more room; its bottom edge at the token's bottom edge,
// inside the viewport by `margin`.
export function statblockBesideToken(box, size, viewport, { gap = 8, margin = 12 } = {}) {
  const left = Number(box?.left) || 0;
  const top = Number(box?.top) || 0;
  const right = left + Math.max(0, Number(box?.width) || 0);
  const bottom = top + Math.max(0, Number(box?.height) || 0);
  const width = Math.max(1, Number(size?.width) || STATBLOCK_POPOUT_WIDTH);
  const height = Math.max(1, Number(size?.height) || STATBLOCK_POPOUT_HEIGHT);
  const viewportWidth = Math.max(width + 2 * margin, Number(viewport?.width) || 1200);
  const viewportHeight = Math.max(height + 2 * margin, Number(viewport?.height) || 800);
  const roomRight = viewportWidth - margin - (right + gap);
  const roomLeft = left - gap - margin;
  const onRight = roomRight >= width || (roomLeft < width && roomRight >= roomLeft);
  const x = onRight ? right + gap : left - gap - width;
  const clamp = (value, max) => Math.round(Math.max(margin, Math.min(value, max)));
  return { left: clamp(x, viewportWidth - margin - width), top: clamp(bottom - height, viewportHeight - margin - height) };
}

// SB-D7: what a phase of the middle button does in each mode. "hold": the preview opens at the press and closes at the
// release, or when the press became a move of the view (SB-D8); "click": the release opens the popout of SB-1.
export function statblockWheelStep(mode, phase) {
  if (mode === "click") return phase === "release" ? "open-popout" : null;
  if (phase === "press") return "open-peek";
  return phase === "release" || phase === "cancel" ? "close-peek" : null;
}
