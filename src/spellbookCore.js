// The character's spellbook, stored in the Actor Profile (initiativeCard.spellbook).
// Pure data: no SDK and no spell catalog, so initiativeCards.js stays light for every page that reads a card.
// spellIds lists the spells the character knows or has prepared; pinnedIds, a subset of them, are the
// favourites shown at the top of the 🪄 menu of the tracker card. Spells from feats, species or items stay quick actions.

export const SPELLBOOK_FIELD = "spellbook";
export const MAX_SPELLBOOK_SPELLS = 64;
export const MAX_SPELLBOOK_PINNED = 12;

// A spellbook spell launched from the card or the 🪄 menu runs as a spell quick action with this id.
const SPELLBOOK_QUICK_ACTION_PREFIX = "book:";

function spellIdValue(value) {
  return String(value ?? "").trim().slice(0, 80).replace(/[^a-zA-Z0-9_-]/g, "");
}

function uniqueSpellIds(values, limit) {
  const ids = [];
  for (const value of Array.isArray(values) ? values : []) {
    const id = spellIdValue(value);
    if (!id || ids.includes(id)) continue;
    ids.push(id);
    if (ids.length >= limit) break;
  }
  return ids;
}

// Keep dormant choices when a boon is changed. Only the active pact grants spells.
function sanitizePact(value) {
  const data = {};
  for (const level of [6, 7, 8, 9]) {
    const id = spellIdValue(value?.arcana?.[level]);
    if (id) (data.arcana ??= {})[level] = id;
  }
  for (const [field, max] of [["cantrips", 3], ["rituals", 2], ["copies", 64], ["knownRituals", 64]]) {
    const ids = uniqueSpellIds(value?.[field], max);
    if (ids.length) data[field] = ids;
  }
  const name = s => typeof s === "string" ? s.trim().slice(0, 60) : "";
  for (const field of ["familiar", "wearer"]) {
    if (name(value?.[field])) data[field] = name(value[field]);
  }
  for (const field of ["writing", "protected"]) {
    const names = Array.isArray(value?.[field]) ? [...new Set(value[field].map(name).filter(Boolean))].slice(0, 6) : [];
    if (names.length) data[field] = names;
  }
  for (const link of Array.isArray(value?.links) ? value.links : []) {
    const field = link?.field;
    if (!["familiar", "wearer", "writing", "protected"].includes(field)) continue;
    const label = name(link.name);
    const id = typeof link.id === "string" ? link.id.trim() : "";
    if (!id || id.length > 128 || !label || ![data[field]].flat().includes(label)) continue;
    if (data.links?.some(l => l.field === field && (l.id === id || l.name === label))) continue;
    (data.links ??= []).push({ field, name:label, id });
  }
  return Object.keys(data).length ? data : null;
}

// unpreparedIds, a subset of spellIds, lists the spells a preparing caster (spellPreparationCore.js) has in the
// book but not prepared today: the default is prepared, so the field is stored only when it lists something and
// the books of the other casters keep their shape and their bytes in the Room registry.
export function sanitizeSpellbook(value) {
  const source = value && typeof value === "object" ? value : {};
  const spellIds = uniqueSpellIds(source.spellIds, MAX_SPELLBOOK_SPELLS);
  const known = new Set(spellIds);
  const pinnedIds = uniqueSpellIds(source.pinnedIds, MAX_SPELLBOOK_SPELLS)
    .filter((id) => known.has(id))
    .slice(0, MAX_SPELLBOOK_PINNED);
  const unpreparedIds = uniqueSpellIds(source.unpreparedIds, MAX_SPELLBOOK_SPELLS)
    .filter((id) => known.has(id));
  // manualIds, a subset of spellIds: the spells the GM marked "Aggiunto manualmente" (outside the class list, from a
  // feat, an item, a house rule). Only a label: they are prepared and counted like the others. Stored only when it
  // lists something, as unpreparedIds.
  const manualIds = uniqueSpellIds(source.manualIds, MAX_SPELLBOOK_SPELLS)
    .filter((id) => known.has(id));
  // Optional origin for a spell shared between class lists. Removing a spell drops its assignment.
  const casters = ["bardo","chierico","druido","guerriero","ladro","mago","paladino","ranger","ranger-revised","stregone","warlock"];
  const classBySpell = Object.fromEntries(spellIds.flatMap(id=>{
    const origin=source.classBySpell?.[id];
    return casters.includes(origin)?[[id,origin]]:[];
  }));
  const bardSecrets=Object.fromEntries(spellIds.flatMap(id=>{
    const tier=source.bardSecrets?.[id];
    return classBySpell[id]==="bardo" && [6,10,14,18].includes(tier) ? [[id,tier]] : [];
  }));
  // Numbered places keep the second signature spell on its own counter when the first is removed.
  const choices={};
  for (const key of ["mastery","signature"]) {
    const pair={};
    for (const n of [1,2]) {
      const id=source[key]?.[n];
      if (known.has(id) && pair[1]!==id) pair[n]=id;
    }
    if (Object.keys(pair).length) choices[key]=pair;
  }
  const pact = sanitizePact(source.pact);
  const sorcererOrigin=Object.fromEntries(Object.entries(source.sorcererOrigin || {}).slice(0,21)
    .filter(([id,value])=>typeof value==="string" && id && value && id!==value &&
      id===spellIdValue(id) && value===spellIdValue(value) && !Object.hasOwn(Object.prototype,id)));
  const affinity = spellIdValue(source.divineMagic?.affinity);
  const spellId = spellIdValue(source.divineMagic?.spellId);
  return {
    spellIds,
    pinnedIds,
    ...choices,
    ...(pact ? { pact } : {}),
    ...(Object.keys(sorcererOrigin).length ? {sorcererOrigin} : {}),
    ...(affinity && spellId ? { divineMagic: { affinity, spellId } } : {}),
    ...(Object.keys(bardSecrets).length ? { bardSecrets } : {}),
    ...(unpreparedIds.length ? { unpreparedIds } : {}),
    ...(manualIds.length ? { manualIds } : {}),
    ...(Object.keys(classBySpell).length ? { classBySpell } : {}),
  };
}

export function hasSpellbook(value) {
  const book = sanitizeSpellbook(value);
  return !!book.pact || !!book.sorcererOrigin || !!book.divineMagic || book.spellIds.length > 0;
}

export function spellbookQuickActionId(spellId) {
  const id = spellIdValue(spellId);
  return id ? `${SPELLBOOK_QUICK_ACTION_PREFIX}${id}` : "";
}

export function isSpellbookQuickAction(action) {
  return String(action?.id || "").startsWith(SPELLBOOK_QUICK_ACTION_PREFIX);
}

// The attack the console builds from the book for a card without its own (spellbookCatalog.js): addressed by kind, "cantrip"
// or "spell", never stored. Not a spellbook quick action, whose id launches a spell.
const SPELLBOOK_ATTACK_ACTION_PREFIX = "book-attack:";

export function spellbookAttackActionId(kind) {
  return `${SPELLBOOK_ATTACK_ACTION_PREFIX}${kind}`;
}

export function isSpellbookAttackActionId(actionId) {
  return String(actionId || "").startsWith(SPELLBOOK_ATTACK_ACTION_PREFIX);
}
