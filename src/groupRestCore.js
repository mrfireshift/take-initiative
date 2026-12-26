import { SONG, songDie } from "./bardSongs.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { primalDead } from "./rangerPrimalDeath.js";
import { companionFeature, companionOf } from "./rangerCompanionLink.js";
import { ID } from "./constants.js";
import { quickHPStateOf } from "./quickHpCore.js";
import { isSpellBoardTokenItem } from "./spellBoardTokenTrackerCore.js";
import { FEATS_FIELD, sanitizeFeats } from "./featCatalog.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { DEATH_SAVE_DEAD_CONDITION } from "./deathSaveCore.js";
import { returnFromDeathCondition, returnFromDeathPill } from "./stabilizeSpellRules.js";
import { planMaxHpChange } from "./maxHpModifierCore.js";
import { TRANSFORMATION_REVERTED_FLAG, transformationHpPill, transformationStashOf } from "./transformationHpCore.js";
import { FOLLOWS_CHARACTER_FIELD } from "./actorIdentityCore.js";

// Lot U6' of the system UX audit, "Riposo del gruppo": the party's short and long rest in one command (PHB 2014,
// p. 186). The resources come back as on each character's sheet (classFeatureRuntime.js); on a long rest the HP go to
// their maximum and the temporary hit points end, on a short rest each character gets back the HP the GM writes (the
// Hit Dice rolled at the table).
const META_KEY = `${ID}/meta`;
const integer = (value) => Math.max(0, Math.floor(Number(value) || 0));
const text = (value) => String(value ?? "").trim();
// The creature's active pills, read from its metadata as reactionHpCore.js does (no SDK here).
const activePills = (meta) => {
  const value = meta?.conditions;
  const instances = Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
  return instances.filter((instance) => instance && instance.active !== false);
};

// The party: every player character on the scene, in initiative or not; not a spell's token or a linked token that
// shares another's hit points. sharedHp: the character is in a group of shared hit points (its source or a linked
// one), where the coordinator takes only damage, healing or temporary hit points (sharedHpCore.js): it rests without
// an HP write.
// Decision F4 of docs/STUDIO_CARICAMENTO_FUORI_INIZIATIVA.md (29/11): the party is the PCs and the recurring NPCs, the
// allies whose card follows them between scenes («PNG ricorrente»); never another ally, a neutral or an enemy.
export function isGroupRestMemberMeta(meta = {}) {
  const attitude = text(meta?.attitude);
  return attitude === "pc" || (attitude === "ally" && meta?.initiativeCard?.[FOLLOWS_CHARACTER_FIELD] === true);
}

// The rest panel can additionally offer a bonded animal, separately selectable.
// Do not change membership of the party overview, feats, or ordinary NPCs.
export function groupRestMembers(items = [], {companions=false}={}) {
  const list = Array.isArray(items) ? items : [];
  const bonds=new Map();
  if (companions) {
    const byId=new Map(list.map(i=>[i?.id,i]));
    for (const beast of list) {
      const meta=beast?.metadata?.[META_KEY];
      if (!meta || isGroupRestMemberMeta(meta)) continue;
      const pill=companionOf(meta);
      if (!pill?.sourceId || pill.targetId!==beast.id) continue;
      const ranger=byId.get(pill.sourceId);
      const owner=ranger?.metadata?.[META_KEY];
      if (isGroupRestMemberMeta(owner) && owner.classFeatureState?.instances?.some(i=>
        companionFeature(i.featureId) && i.featureId===pill.effectId && i.instanceId===pill.parentEffectId && i.targetIds?.includes(beast.id)))
        bonds.set(beast.id,ranger.name || "Ranger");
    }
  }
  const sources = new Set(list.map((item) => text(item?.metadata?.[META_KEY]?.sharedHpSourceId)).filter(Boolean));
  return list
    .filter((item) => item?.id && (isGroupRestMemberMeta(item.metadata?.[META_KEY]) || bonds.has(item.id)) && !isSpellBoardTokenItem(item)
      && !text(item.metadata?.[META_KEY]?.sharedHpSourceId))
    .map((item) => {
      const meta = item.metadata?.[META_KEY] || {};
      const tracked = Number.isFinite(Number(meta.hp)) && Number.isFinite(Number(meta.hpMax)) && Number(meta.hpMax) > 0;
      // Trasformazioni, decision G38 (docs/PIANO_TRASFORMAZIONI.md §5.9): a character in a form rests as itself: the rest
      // ends the form and starts from the HP its pill keeps.
      const form = tracked ? transformationHpPill(meta.conditions) : null;
      const own = form ? transformationStashOf(form) : null;
      const state = tracked ? quickHPStateOf(own ? { ...meta, ...own } : meta) : { hp: null, hpMax: null, tempHp: 0 };
      return {
        id: item.id,
        name: text(item.name) || "Personaggio",
        ...(bonds.has(item.id)?{companionOf:bonds.get(item.id)}:{}),
        tracked,
        hp: state.hp,
        hpMax: state.hpMax,
        tempHp: state.tempHp,
        // The stored values, which the write expects (the old encoding keeps temporary hit points above hpMax).
        rawHp: tracked ? Number(meta.hp) : null,
        rawHpMax: tracked ? Number(meta.hpMax) : null,
        sharedHp: sources.has(item.id),
        // PHB 2014, p. 186: a long rest needs at least 1 HP at its start; the dead do not rest at all.
        down: tracked && state.hp <= 0,
        dead: meta.rangerSummon ? primalDead(meta) : activePills(meta).some((instance) => text(instance.condition) === DEATH_SAVE_DEAD_CONDITION),
        // CAP-STABILIZE: the return from death of Raise Dead and Resurrection (stabilizeSpellRules.js).
        returnPill: returnFromDeathPill(meta),
        // CAP-MAXHP (decision M11): its pills, for those of the maximum that the rest outlasts.
        pills: activePills(meta).map((instance) => ({ ...instance })),
        ...(form ? { transformation: { id: text(form.id), label: text(form.displayLabel || form.condition) } } : {}),
      };
    })
    .sort((left, right) => left.name.localeCompare(right.name, "it"));
}

// The HP writes of the rest ("hp:set" updates for the coordinator), for the members chosen. A long rest: HP to their
// maximum, temporary hit points to 0. A short rest: recovered[id] more HP, up to the maximum. Each write carries a
// "rest" intent: losing the temporary hit points that way is no damage (effectsMutations.js, hpWriteIsRest).
export function planGroupRestHpWrites({ members = [], longRest = false, recovered = {}, eventId = "group-rest" } = {}) {
  const updates = [];
  for (const member of Array.isArray(members) ? members : []) {
    if (!member?.tracked || member.sharedHp || !groupRestBenefits(member, longRest)) continue;
    const hp = integer(member.hp);
    const hpMax = integer(member.hpMax);
    const tempHp = integer(member.tempHp);
    // CAP-MAXHP, decision M11: a pill of the maximum the rest outlasts ends in the same command; the HP count on the
    // maximum that comes back, and the write says so (maxHpAware), so the coordinator does not move it again.
    const ending = new Set(groupRestEndingPillIds(member, longRest));
    const restored = ending.size ? planMaxHpChange({
      beforeInstances: member.pills,
      afterInstances: (member.pills || []).filter((pill) => !ending.has(text(pill?.id))),
      state: { hp, hpMax },
    }) : null;
    const maxAfter = restored ? restored.hpMax : hpMax;
    const nextHp = longRest ? maxAfter : Math.min(maxAfter, (restored ? restored.hp : hp) + integer(recovered?.[member.id]));
    const nextTemp = longRest ? 0 : tempHp;
    // A character in a form gets its own HP written even when the rest changes none of them (G38).
    if (nextHp === hp && nextTemp === tempHp && maxAfter === hpMax && !member.transformation) continue;
    updates.push({
      itemId: member.id,
      hp: nextHp,
      hpMax: maxAfter,
      tempHp: nextTemp,
      ...(restored ? { maxHpAware: true } : {}),
      hpIntent: { mode: "rest", amount: nextHp - hp, eventId },
      expectedHP: { present: true, value: member.rawHp ?? hp },
      expectedHPMax: { present: true, value: member.rawHpMax ?? hpMax },
    });
  }
  return updates;
}

// CAP-MAXHP, decision M11: the pills of the maximum the rest outlasts (mechanics.maxHp.restEnds): "short" ends with
// any rest of the party (Harm's hour), "long" only with a long one (Aid's 8 hours); Heroes' Feast's 24 hours stay. Time
// passes for every member who rests, the ones at 0 HP too; not for the dead.
export function groupRestEndingPills(member, longRest = false) {
  if (member?.dead) return [];
  return (Array.isArray(member?.pills) ? member.pills : []).filter((pill) => {
    const restEnds = text(pill?.mechanics?.maxHp?.restEnds);
    return pill?.active !== false && (restEnds === "short" || (longRest && restEnds === "long"));
  });
}

export function groupRestEndingPillIds(member, longRest = false) {
  return groupRestEndingPills(member, longRest).map((pill) => text(pill.id)).filter(Boolean);
}

// The removals of those pills, in the rest's own command. A form ends too (G38), with the mark: the rest writes the HP
// (planGroupRestHpWrites), and the coordinator does not put the stash back over them.
export function planGroupRestPillEndings({ members = [], longRest = false } = {}) {
  const removals = (Array.isArray(members) ? members : []).flatMap((member) => [
    ...groupRestEndingPillIds(member, longRest).map((instanceId) => ({ itemId: member.id, instanceId })),
    ...(member?.transformation?.id && groupRestBenefits(member, longRest)
      ? [{ itemId: member.id, instanceId: member.transformation.id, [TRANSFORMATION_REVERTED_FLAG]: true }] : []),
  ]);
  return removals.length ? [{ type: "condition:remove-instances", removals }] : [];
}

// CAP-STABILIZE: each long rest takes 1 from the return from death's penalty, in the rest's own command: the pill makes
// way for one with the new value, none at 0. Nothing for a member the rest does not benefit.
export function planGroupRestReturnFromDeath({ members = [], longRest = false } = {}) {
  if (!longRest) return [];
  return (Array.isArray(members) ? members : []).flatMap((member) => {
    const pill = member?.returnPill;
    if (!pill || !groupRestBenefits(member, longRest)) return [];
    const next = integer(pill.mechanics?.returnFromDeathPenalty) - 1;
    return [
      { type: "condition:remove-instances", removals: [{ itemId: member.id, instanceId: text(pill.id) }] },
      ...(next > 0 ? [{ type: "condition:add", targetIds: [member.id], ...returnFromDeathCondition(next) }] : []),
    ];
  });
}

// Whether the member gains anything from this rest: not the dead, and on a long rest not one at 0 HP.
export function groupRestBenefits(member, longRest = false) {
  return !member?.dead && !(longRest && member?.down);
}

// What the rest did to one member, for the panel's summary: "PF 30 → 45", "PF temporanei tolti", the resources.
export function groupRestMemberSummary(member, update, { resourcesRestored = false, longRest = false } = {}) {
  if (member?.dead) return "morto: nessun riposo";
  if (longRest && member?.down) return "a 0 PF: nessun beneficio dal riposo lungo";
  const parts = [];
  if (update && update.hp !== integer(member?.hp)) parts.push(`PF ${integer(member?.hp)} → ${update.hp}`);
  if (update && integer(member?.tempHp) > 0 && update.tempHp === 0) parts.push("PF temporanei tolti");
  if (longRest && member?.returnPill) {
    const next = integer(member.returnPill.mechanics?.returnFromDeathPenalty) - 1;
    parts.push(next > 0 ? `ritorno dalla morte −${next}` : "ritorno dalla morte finito");
  }
  // CAP-MAXHP, decision M11: what the rest ended of the maximum (Aid, Harm).
  for (const pill of groupRestEndingPills(member, longRest)) parts.push(`${text(pill.condition) || "effetto"} finito`);
  // G38: the form ends before the rest.
  if (member?.transformation) parts.push(`${member.transformation.label || "forma"}: torna alla sua forma`);
  if (resourcesRestored) parts.push("risorse ripristinate");
  if (member?.sharedHp) parts.push("PF condivisi: da aggiornare a mano");
  return parts.length ? parts.join(" · ") : "nulla da ripristinare";
}

// Lot F5-3 of docs/STUDIO_TALENTI.md (decision H6): what two feats change in a short rest, as notes for the GM, who
// still writes the hit points recovered. Durable: at least twice the Constitution modifier per Hit Die (at least 2),
// under its character. Chef: the food of a short rest, 1d8 more to each one who eats it and spends Hit Dice, up to
// 4 + the chef's proficiency bonus creatures. { byId: { [id]: note }, party: [{ id, note }] }, for the party's characters.
export function groupRestFeatNotes(items = []) {
  const byId = {};
  const party = [];
  for (const item of Array.isArray(items) ? items : []) {
    const meta = item?.metadata?.[META_KEY] || {};
    if (!item?.id || text(meta.attitude) !== "pc") continue;
    const card = meta.initiativeCard || {};
    const feats = new Set(sanitizeFeats(card[FEATS_FIELD]).map((entry) => entry.id));
    if (feats.has("tenace")) {
      const con = abilityModifier(card.abilityModifiers, "con");
      byId[item.id] = con === null ? "Tenace: almeno 2 × Costituzione PF per Dado Vita (minimo 2)."
        : `Tenace: almeno ${Math.max(2, 2 * con)} PF per Dado Vita.`;
    }
    const bard=card.characterBuild?.find?.(c=>c.classId==="bardo" && c.level>=2);
    if (bard && getEnabledClassFeatures(card).some(f=>f.id===SONG)) {
      const die=songDie(bard.level);
      party.push({id:item.id,song:Number(die.slice(1)),
        note:"Canto di Riposo ("+(text(item.name) || "Bardo")+") · chi lo sente e spende Dadi Vita include 1"+die+" PF in più nel totale."});
    }
    if (feats.has("cuoco")) {
      const proficiency = proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild));
      party.push({ id: item.id, note: `Cuoco (${text(item.name) || "Personaggio"}): chi ha mangiato il suo cibo e spende Dadi Vita recupera 1d8 PF in più${proficiency ? `, fino a ${4 + proficiency} creature` : ""}.` });
    }
  }
  return { byId, party };
}
