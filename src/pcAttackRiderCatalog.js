// Extra damage on a hit (phase 1 of PC attack tracking): a closed, curated table. The class feature catalog
// structures the dice of Sneak Attack only; every other value here is read from the printed text (PHB 2014,
// Xanathar, Tasha) and checked by test/pcAttackRiderCatalog.test.js against the catalog ids.
// Pure: no SDK, DOM or runtime state.
import { spellSlotMaximums } from "./spellSlotCore.js";
import { SWARM, BITES, MIGHTY } from "./rangerSwarm.js";
import { invocationRuleId } from "./warlockOptions.js";
import { getClassFeatureDefinition, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { activeClassFeatureInstances, characterClassLevel, resolveClassFeatureDice } from "./classFeatureCore.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";

export const PC_ATTACK_RIDER_CATALOG_VERSION = 1;

// Every rider needs an attack with a weapon (cantrips excluded) unless it says anyAttack: true (Hexblade's
// Curse adds to any damage roll against the target). type "weapon" means the damage type of the attack.
// limit.per: "turn" (any turn, reactions included) or "own-turn" (only the attacker's own turn).
// limit.scope: "attacker" (once for the attacker) or "target" (once for each creature hit).
const ONCE_PER_TURN = Object.freeze({ per: "turn", scope: "attacker" });
const ONCE_PER_OWN_TURN = Object.freeze({ per: "own-turn", scope: "attacker" });
const ONCE_PER_TURN_PER_TARGET = Object.freeze({ per: "turn", scope: "target" });
const DIVINE_STRIKE_DICE = Object.freeze({ table: Object.freeze({ 8: "1d8", 14: "2d8" }) });
// Divine Strike: "once on each of your turns" for every domain, whatever the Italian wording.
const divineStrike = (domain, type) => Object.freeze({
  id: `chierico-${domain}-colpo-divino`, label: "Colpo Divino", dice: DIVINE_STRIKE_DICE, type, limit: ONCE_PER_OWN_TURN,
});
const colossusSlayer = (id) => Object.freeze({
  id, label: "Sterminatore di Colossi", dice: Object.freeze({ fixed: "1d8" }), type: "weapon", limit: ONCE_PER_TURN,
  requires: Object.freeze({ targetBelowMax: true }),
});

export const PC_ATTACK_RIDERS = Object.freeze([
  Object.freeze({ id: "ladro-attacco-furtivo", label: "Attacco Furtivo", dice: Object.freeze({ catalog: true }), type: "weapon", limit: ONCE_PER_TURN }),
  divineStrike("dominio-della-guerra", "weapon"),
  divineStrike("dominio-dell-inganno", "poison"),
  divineStrike("dominio-della-natura", Object.freeze({ choice: Object.freeze(["cold", "fire", "lightning"]) })),
  divineStrike("dominio-della-tempesta", "thunder"),
  divineStrike("dominio-della-vita", "radiant"),
  divineStrike("dominio-della-forgia", "fire"),
  divineStrike("dominio-del-crepuscolo", "radiant"),
  divineStrike("dominio-dell-ordine", "psychic"),
  // auto: the rider applies to every hit it is available for (PHB 2014), so the console ticks it by itself; the GM may
  // untick it. Improved Divine Smite: every melee weapon hit.
  Object.freeze({ id: "paladino-punizione-divina-migliorata", label: "Punizione Divina Migliorata", dice: Object.freeze({ fixed: "1d8" }),
    type: "radiant", limit: null, auto: true, requires: Object.freeze({ range: "melee" }) }),
  colossusSlayer("ranger-cacciatore-preda-del-cacciatore-sterminatore-di-colossi"),
  colossusSlayer("ranger-revised-conclave-del-cacciatore-preda-del-cacciatore-sterminatore-di-colossi"),
  Object.freeze({id:BITES,label:"Sciame Riunito",dice:Object.freeze({table:Object.freeze({3:"1d6",11:"1d8"})}),
    type:"piercing",limit:ONCE_PER_OWN_TURN,anyAttack:true,requires:Object.freeze({attackRoll:true})}),
  Object.freeze({ id: "ranger-viandante-fatato-colpi-terribili", label: "Colpi Terribili", dice: Object.freeze({ table: Object.freeze({ 3: "1d4", 11: "1d6" }) }),
    type: "psychic", limit: ONCE_PER_TURN_PER_TARGET }),
  Object.freeze({ id: "barbaro-cammino-dello-zelota-furia-divina", label: "Furia Divina", dice: Object.freeze({ halfLevel: "1d6" }),
    type: Object.freeze({ choice: Object.freeze(["necrotic", "radiant"]) }), limit: ONCE_PER_OWN_TURN,
    requires: Object.freeze({ activeFeatureId: "barbaro-ira" }) }),
  Object.freeze({ id: "barbaro-ira", label: "Danno dell'Ira", dice: Object.freeze({ table: Object.freeze({ 1: "+2", 9: "+3", 16: "+4" }) }),
    type: "weapon", limit: null, requires: Object.freeze({ activeFeatureId: "barbaro-ira", range: "melee" }) }),
  Object.freeze({ id: "ranger-viandante-dell-orizzonte-combattente-planare", label: "Combattente Planare",
    dice: Object.freeze({table:Object.freeze({3:"1d8",11:"2d8"})}),type:"force",limit:null,
    requires:Object.freeze({targetCondition:"Combattente Planare"}) }),
  Object.freeze({ id: "ranger-uccisore-di-mostri-preda-dell-uccisore", label: "Preda dell'Uccisore", dice: Object.freeze({ fixed: "1d6" }),
    type: "weapon", limit: ONCE_PER_TURN_PER_TARGET, requires: Object.freeze({ targetCondition: "Preda dell'Uccisore" }) }),
  // Hexblade's Curse: every damage roll against the cursed target (auto, like Improved Divine Smite).
  Object.freeze({ id: "warlock-la-lama-del-sortilegio-maledizione-della-lama-del-sortilegio", label: "Maledizione della Lama del Sortilegio",
    dice: Object.freeze({ proficiency: true }), type: "weapon", limit: null, anyAttack: true, auto: true,
    requires: Object.freeze({ targetCondition: "Maledizione della Lama del Sortilegio" }) }),
  Object.freeze({ id: "warlock-suppliche-occulte-succhiavita", label: "Succhiavita", dice: Object.freeze({ ability: "cha", minimum: 1 }),
    type: "necrotic", limit: null, auto: true }),
  // Phase 3A: Giant's Might (Rune Knight) while active, once on the fighter's own turn: 1d6, 1d8 from 10th, 1d10 from 18th level.
  Object.freeze({ id: "guerriero-cavaliere-runico-potenza-del-gigante", label: "Potenza del Gigante",
    dice: Object.freeze({ table: Object.freeze({ 3: "1d6", 10: "1d8", 18: "1d10" }) }), type: "weapon", limit: ONCE_PER_OWN_TURN,
    requires: Object.freeze({ activeFeatureId: "guerriero-cavaliere-runico-potenza-del-gigante" }) }),
  // 3B-1: Dread Ambusher (Gloom Stalker): the extra attack of the first turn deals 1d8 more, while its pill is active.
  Object.freeze({ id: "ranger-cacciatore-delle-tenebre-imboscata-terrificante", label: "Imboscata Terrificante", dice: Object.freeze({ fixed: "1d8" }),
    type: "weapon", limit: ONCE_PER_OWN_TURN, requires: Object.freeze({ activeFeatureId: "ranger-cacciatore-delle-tenebre-imboscata-terrificante" }) }),
  // Call the Hunt (Path of the Beast): the creatures who joined the hunt get 1d6 once per turn. grantedByCondition: the
  // rider is offered to any attacker with the pill, whatever its own class features.
  Object.freeze({ id: "barbaro-cammino-della-bestia-chiamata-alla-caccia", label: "Chiamata alla Caccia", dice: Object.freeze({ fixed: "1d6" }),
    type: "weapon", anyAttack:true, requires:Object.freeze({attackRoll:true}), limit: ONCE_PER_OWN_TURN, grantedByCondition: "Chiamata alla Caccia" }),
  // Foe Slayer (revised ranger, 20th level): the Wisdom modifier to the damage, once on each of the ranger's turns.
  Object.freeze({ id: "ranger-revised-sterminatore-di-nemici", label: "Sterminatore di Nemici", dice: Object.freeze({ ability: "wis", minimum: 0 }),
    type: "weapon", limit: ONCE_PER_OWN_TURN }),
  // Phase 2: smites spend a spell slot. The GM picks its level, the dice follow it; pcAttackExecution.js spends
  // the slot in the attack's command (spellSlotSpendCore.js). Divine Smite: 2d8 at 1st level, +1d8 per level, at most 5d8, +1d8
  // against an undead or a fiend (a GM toggle: creature types are not tracked).
  Object.freeze({ id: "paladino-punizione-divina", label: "Punizione Divina", dice: Object.freeze({ slot: Object.freeze({ atFirst: 2, max: 5 }) }),
    type: "radiant", limit: null, requires: Object.freeze({ range: "melee" }), slot: Object.freeze({ choose: true }),
    bonus: Object.freeze({ label: "Non morto o immondo", dice: 1 }) }),
  // Eldritch Smite: a pact slot (its level follows the warlock level), 1d8 + 1d8 per slot level, once per
  // turn, and the GM may knock the target prone (Huge or smaller: the size is the GM's call).
  Object.freeze({ id: "warlock-suppliche-occulte-punizione-occulta", label: "Punizione Occulta", dice: Object.freeze({ slot: Object.freeze({ atFirst: 2 }) }),
    type: "force", limit: ONCE_PER_TURN, slot: Object.freeze({ pact: true }),
    onHit: Object.freeze({ condition: "Prono", label: "Prono (taglia Enorme o inferiore)" }) }),
  // C3: casters' riders on cantrips (spellOnly: never on a weapon). The catalog lists no class spell lists nor
  // the school of every cantrip, so only Agonizing Blast is limited to its spell; for the others the label
  // names their scope and the GM applies them where they belong.
  Object.freeze({ id: "warlock-suppliche-occulte-deflagrazione-agonizzante", label: "Deflagrazione Agonizzante",
    dice: Object.freeze({ ability: "cha", minimum: 0 }), type: "weapon", limit: null, spellOnly: true,
    spellIds: Object.freeze(["eldritch-blast"]), spellReason: "Solo per la Deflagrazione occulta." }),
  ...["conoscenza", "luce", "tomba", "pace"].map((domain) => Object.freeze({ id: `chierico-dominio-della-${domain}-incantesimi-potenti`,
    label: "Incantesimi Potenti (trucchetti da chierico)", dice: Object.freeze({ ability: "wis", minimum: 0 }), type: "weapon", limit: null, spellOnly: true })),
  Object.freeze({ id: "mago-scuola-di-invocazione-invocazione-potente", label: "Invocazione Potente (incantesimi di invocazione)",
    dice: Object.freeze({ ability: "int", minimum: 0 }), type: "weapon", limit: null, spellOnly: true }),
  Object.freeze({ id: "stregone-discendenza-draconica-affinita-elementale", label: "Affinità Elementale (tipo della discendenza)",
    dice: Object.freeze({ ability: "cha", minimum: 0 }), type: "weapon", limit: null, spellOnly: true }),
  // Species traits (speciesTraitCore.js), no use spent. Surprise Attack (bugbear): 2d6 of the attack's type on a hit with
  // an attack roll. Volo: on the bugbear's first turn in combat, once (the surprise is the GM's call); Mostri del
  // Multiverso: against a creature that has not taken a turn yet in this combat (read from the initiative order).
  Object.freeze({ id: "specie-bugbear-attacco-a-sorpresa", label: "Attacco a sorpresa (bersaglio sorpreso)", dice: Object.freeze({ fixed: "2d6" }),
    type: "weapon", limit: ONCE_PER_OWN_TURN, anyAttack: true, requires: Object.freeze({ attackRoll: true, firstRound: true }) }),
  Object.freeze({ id: "specie-bugbear-multiverso-attacco-a-sorpresa", label: "Attacco a sorpresa", dice: Object.freeze({ fixed: "2d6" }),
    type: "weapon", limit: null, anyAttack: true, requires: Object.freeze({ attackRoll: true, targetNotActed: true }) }),
  // Aasimar transformations: while active, once on each of the aasimar's turns, extra radiant or necrotic damage equal to
  // the level (Volo) or the proficiency bonus (Mostri del Multiverso), with an attack or a spell.
  ...[["specie-aasimar-anima-radiosa", "Anima radiosa", "radiant", "totalLevel"],
    ["specie-aasimar-consunzione-radiosa", "Consunzione radiosa", "radiant", "totalLevel"],
    ["specie-aasimar-sudario-necrotico", "Sudario necrotico", "necrotic", "totalLevel"],
    ["specie-aasimar-multiverso-rivelazione-celestiale-ali", "Anima radiosa", "radiant", "proficiency"],
    ["specie-aasimar-multiverso-rivelazione-celestiale-radiosita", "Consunzione radiosa", "radiant", "proficiency"],
    ["specie-aasimar-multiverso-rivelazione-celestiale-sudario", "Sudario necrotico", "necrotic", "proficiency"],
  ].map(([id, label, type, dice]) => Object.freeze({ id, label, dice: Object.freeze({ [dice]: true }), type, limit: ONCE_PER_OWN_TURN,
    anyAttack: true, requires: Object.freeze({ activeFeatureId: id }) })),
]);

// Spells whose pill adds damage to a hit (2014 texts): the console offers them only while the pill is there and reads
// the dice and the type from it, resolved at the cast for its slot ("2d4 acido" for Elemental Weapon at 5th level).
// pill: "target" for a pill on the creature hit, cast by the attacker (Hunter's Mark, Hex); "source" for a pill on the
// attacker (Divine Favor, Elemental Weapon, Spirit Shroud, Absorb Elements). auto: the rules add it to every hit it
// applies to; "melee" only to melee attacks (Spirit Shroud: a creature within 3 m, which the console does not measure).
// consumes: the pill goes with the hit (Absorb Elements: the first melee hit), and its spell with it.
const spellRider = (id, spellId, label, { pill, auraEffectId, anyAttack = false, requires = {}, auto = true, consumes = false, warning = "" }) => Object.freeze({
  id, spellId, label, pill, type: "spell", limit: null, auto, anyAttack, requires: Object.freeze({ ...requires }),
  ...(auraEffectId ? { auraEffectId } : {}),
  ...(consumes ? { consumes: true } : {}), ...(warning ? { warning } : {}),
});
export const PC_ATTACK_SPELL_RIDERS = Object.freeze([
  spellRider("incantesimo-marchio-del-cacciatore", "hunters-mark", "Marchio del Cacciatore", { pill: "target" }),
  spellRider("incantesimo-sortilegio", "phb2014-sortilegio", "Sortilegio", { pill: "target", anyAttack: true, requires: { attackRoll: true } }),
  spellRider("incantesimo-favore-divino", "divine-favor", "Favore Divino", { pill: "source" }),
  spellRider("incantesimo-manto-del-crociato", "legacy-crusaders-mantle", "Manto del Crociato", {
    pill: "source", auraEffectId: "crusaders-mantle-zone", requires: { attackRoll: true },
  }),
  spellRider("incantesimo-arma-elementale", "phb2014-arma-elementale", "Arma Elementale", { pill: "source" }),
  spellRider("incantesimo-sudario-spirituale", "tasha-sudario-spirituale", "Sudario Spirituale", { pill: "source", anyAttack: true,
    requires: { attackRoll: true }, auto: "melee", warning: "Solo se il bersaglio è entro 3 m." }),
  spellRider("incantesimo-assorbire-elementi", "xanathar-assorbire-elementi", "Assorbire Elementi", { pill: "source", anyAttack: true,
    requires: { attackRoll: true, range: "melee" }, consumes: true }),
]);

// Potent Cantrip (School of Evocation, 6th level): a creature that passes the save against a damaging cantrip
// takes half the damage instead of none. Not a rider: it changes what a passed save deals.
export const PC_ATTACK_POTENT_CANTRIP_FEATURE_ID = "mago-scuola-di-invocazione-trucchetto-potente";

export function pcAttackHasPotentCantrip(card = {}) {
  return getEnabledClassFeatures(card || {}).some((feature) => feature.id === PC_ATTACK_POTENT_CANTRIP_FEATURE_ID);
}

export const PC_ATTACK_SLOT_LEVELS = Object.freeze([1, 2, 3, 4, 5]);
// Pact Magic: every warlock slot has the same level (PHB 2014 warlock table).
const PACT_SLOT_LEVEL = Object.freeze({ 1: 1, 3: 2, 5: 3, 7: 4, 9: 5 });

const RIDER_BY_ID = new Map([...PC_ATTACK_RIDERS, ...PC_ATTACK_SPELL_RIDERS].map((rider) => [rider.id, rider]));

export function getPcAttackRider(id) {
  return RIDER_BY_ID.get(String(id || "")) || null;
}

function tableValue(table, level) {
  let value = null;
  for (const [minimum, entry] of Object.entries(table || {})) if (level >= Number(minimum)) value = entry;
  return value;
}

// The slot levels a smite may use: any level for Divine Smite (the console shows what is left), the pact
// slot level for Eldritch Smite. Empty for riders without a slot.
export function pcAttackRiderSlotLevels(rider, card = {}) {
  if (rider?.slot?.choose) {
    const {slots}=spellSlotMaximums(card.characterBuild);
    return [...PC_ATTACK_SLOT_LEVELS,...Object.keys(slots).map(Number).filter(n=>n>5 && slots[n]>0)];
  }
  if (rider?.slot?.pact) {
    const level = tableValue(PACT_SLOT_LEVEL, characterClassLevel(card?.characterBuild, "warlock"));
    return level ? [level] : [];
  }
  return [];
}

// The dice the GM rolls for this rider at the actor's level ("3d6", "1d6+5", "+2"), or null when unknown.
// A smite needs its slot level (and the undead/fiend bonus for Divine Smite).
export function pcAttackRiderDice(rider, card = {}, { slotLevel = null, bonus = false } = {}) {
  const feature = getClassFeatureDefinition(rider?.id);
  const build = card?.characterBuild;
  const level = feature?.classId ? characterClassLevel(build, feature.classId) : 0;
  const dice = rider?.dice || {};
  if (dice.slot) {
    if (!Number.isInteger(slotLevel) || slotLevel < 1) return null;
    // Both smites: 2d8 with a 1st-level slot, +1d8 for each level above.
    const count = Math.min(dice.slot.max ?? Infinity, dice.slot.atFirst + slotLevel - 1);
    return `${count + (bonus && rider.bonus ? rider.bonus.dice : 0)}d8`;
  }
  if (dice.catalog) return resolveClassFeatureDice(feature, build);
  if (dice.fixed) return dice.fixed;
  if (rider?.id===BITES && level>=11 && !getEnabledClassFeatures(card).some(f=>f.id===MIGHTY)) return "1d6";
  if (dice.table) return tableValue(dice.table, level);
  if (dice.halfLevel) return level ? `${dice.halfLevel}+${Math.floor(level / 2)}` : null;
  if (dice.proficiency) {
    const bonus = proficiencyBonusForLevel(totalCharacterLevel(build));
    return bonus ? `+${bonus}` : null;
  }
  // A species trait: the total character level (an aasimar's transformation, Volo).
  if (dice.totalLevel) {
    const total = totalCharacterLevel(build);
    return total ? `+${total}` : null;
  }
  if (dice.ability) {
    const modifier = abilityModifier(card?.abilityModifiers, dice.ability);
    return Number.isFinite(modifier) ? `+${Math.max(dice.minimum ?? modifier, modifier)}` : null;
  }
  return null;
}

// A critical hit doubles the dice, never the flat bonus: "3d6" → "6d6", "1d6+5" → "2d6+5", "+2" stays.
export function pcAttackCriticalDice(value, extraWeaponDice = 0) {
  let first = true;
  return String(value || "").replace(/(\d+)d(\d+)/giu, (match, count, sides) => {
    const dice = Number(count)*2 + (first ? extraWeaponDice : 0);
    first = false;
    return dice+"d"+sides;
  });
}

// The riders of this actor: the curated ones whose class feature is enabled in the Actor Profile.
export function pcAttackRidersForCard(card = {}) {
  const enabled = new Set(getEnabledClassFeatures(card || {}).map(invocationRuleId));
  return PC_ATTACK_RIDERS.filter((rider) => enabled.has(rider.id) && (rider.id!==BITES || enabled.has(SWARM)));
}

export function pcAttackRiderFeatureActive(meta = {}, featureId, round = null) {
  return activeClassFeatureInstances(meta?.classFeatureState, round).some((instance) => instance.featureId === featureId);
}
