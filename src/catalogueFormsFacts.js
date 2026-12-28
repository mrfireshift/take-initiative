import { ID } from "./constants.js";
import { MONSTER_TOKEN_SIZES } from "./tokenCellsCore.js";

const guise = "tasha-abito-ultraterreno-di-tasha";
const tenser = "xanathar-trasformazione-di-tenser";
const scale = "enlarge-reduce";
const mass = "xanathar-metamorfosi-di-massa";
const bodySpells = new Map([
  ["animal-shapes", "animal-shapes"], ["shapechange", "shapechange"],
  ["polymorph", "polymorph"], ["true-polymorph", "true-polymorph"], ["mass-polymorph", mass],
]);
const list = value => Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
const live = entry => !!entry && entry.active !== false && entry.castContext?.phase !== "prepare";
const choices = new Map([
  [guise, [["upper-planes", "upper-planes-benefits"], ["lower-planes", "lower-planes-benefits"]]],
  [scale, [["enlarge", "enlarged"], ["reduce", "reduced"]]],
]);

// The panel stores choice, the older casts can have choiceValue. Some saves
// only keep the chosen benefit. Never take it from an unrelated cast.
export function formChoice(spell, conditions) {
  const options = choices.get(spell?.spellId);
  if (!options || !live(spell) || !spell.instanceId) return "";
  const benefits = list(conditions).filter(c => live(c) && c.parentEffectId === spell.instanceId
    && (!c.spellId || c.spellId === spell.spellId) && (!c.sourceId || c.sourceId === spell.casterId));
  const effect = options.find(([, key]) => benefits.some(c => c.effectId === key));
  if (effect) return effect[0];
  const ctx = spell.castContext;
  return options.find(([key]) => key === ctx?.choice || key === ctx?.choiceValue)?.[0] || "";
}

// One authoritative subject per cast in this snapshot. A concentration entry
// does not prove a change of body. A tracking spell on its own can outlive
// the recipient's form (depleted replacement or temporary hit points).
function subjects(snapshot, id) {
  const subjects = new Map();
  const spells = list(snapshot?.spells);
  const conditions = list(snapshot?.conditions);
  for (const pill of conditions) {
    const body = pill?.mechanics?.transformation;
    const spellId = bodySpells.get(body?.kind);
    const lifecycleId = pill?.parentEffectId;
    if (!spellId || !body.form || !live(pill) || !pill.id || !lifecycleId || (pill.spellId && pill.spellId !== spellId)) continue;
    const spell = spells.find(s => s?.instanceId === lifecycleId);
    const casterId = pill.sourceId || spell?.casterId;
    if (!casterId || (spell && (!live(spell) || spell.spellId !== spellId || spell.casterId && spell.casterId !== casterId))) continue;
    if ((spellId === "animal-shapes" && id === casterId) || (spellId === "shapechange" && id !== casterId)) continue;
    subjects.set(lifecycleId, {
      spellId, casterId, lifecycleId, id, pillId: pill.id,
      span: MONSTER_TOKEN_SIZES[body.form.size]?.cells || 0,
      ...(spellId === "true-polymorph" ? { choice: "creature" } : {}),
    });
  }
  for (const spell of spells) {
    const spellId = spell?.spellId;
    if (![guise, tenser, scale].includes(spellId) || !live(spell) || !spell.instanceId || !spell.casterId) continue;
    if (spellId !== scale && id !== spell.casterId) continue;
    const choice = formChoice(spell, conditions);
    if (spellId !== tenser && !choice) continue;
    subjects.set(spell.instanceId, {
      id, spellId, casterId: spell.casterId, lifecycleId: spell.instanceId, choice,
    });
  }
  return subjects;
}

// The background owns this dispatch for both platforms. A single target per
// event lets each viewer see the transformations whose anchors are visible,
// even when another participant in the same cast is hidden.
export function formEvents(mutation, changes = mutation?.changes ?? mutation?.plan?.changes) {
  if (mutation?.status !== "applied" || mutation.duplicate || !Array.isArray(changes)) return [];
  const groups = new Map();
  function add(row, stage) {
    const key = stage + ":" + row.lifecycleId;
    if (!groups.has(key)) groups.set(key, { stage, actors: new Map() });
    groups.get(key).actors.set(row.id, row);
  }
  for (const change of changes) {
    if (!change?.id) continue;
    const before = subjects(change.before, change.id);
    const after = subjects(change.after, change.id);
    for (const [key, row] of before) {
      if (!after.has(key)) add(row, "end");
    }
    for (const [key, row] of after) {
      const prior = before.get(key);
      if (!prior) add(row, "start");
      else if (row.pillId !== prior.pillId && ["animal-shapes", "shapechange"].includes(row.spellId))
        add({ ...row, span: Math.max(row.span, prior.span) }, "change");
    }
  }
  const events = [];
  for (const { stage, actors } of groups.values()) {
    let index = 0;
    for (const { spellId, casterId, lifecycleId, id, pillId, choice, span } of actors.values()) {
      const row = { id, choice, span, index, count: actors.size };
      events.push({
        spellId, casterId, lifecycleId, targetIds: [id],
        eventId: [mutation.commandId || pillId || lifecycleId, "form", lifecycleId, stage, index].join(":"),
        mode: stage === "end" ? "end" : "start",
        // A twinned spell can also lose one body while keeping the other.
        partial: stage === "end" && ![guise, tenser, "shapechange"].includes(spellId),
        facts: { forms: [row], ...(stage === "change" ? { cue: stage } : {}) },
      });
      index++;
    }
  }
  return events;
}

// Use the attack's committed outcome, including a corrected attack roll.
// A melee spell attack can be classified as a monster's physical quick action.
export function tenserStrike(item, targetId, attack, attackId, action) {
  if (!item?.id || !targetId || !attackId || attack?.source !== "weapon" ||
    !["hit", "critical"].includes(attack.outcome) || !action?.id || action.source || action.spellAttack ||
    action.spell || action.cantrip || action.breath || action.save || action.monkWeapon === "unarmed" ||
    /^unarmed-style-/.test(action.id)) return null;
  const meta = item.metadata?.[ID + "/meta"];
  const spell = list(meta?.[ID + "/spells"]).find(s => live(s) && s.spellId === tenser && s.instanceId && s.casterId === item.id);
  if (!spell) return null;
  return {
    spellId: tenser, casterId: item.id, targetIds: [targetId], lifecycleId: spell.instanceId,
    eventId: attackId + ":tenser", persistent: false,
    facts: { cue: "hit", weaponHit: true, outcomes: { [targetId]: attack.outcome } },
  };
}
