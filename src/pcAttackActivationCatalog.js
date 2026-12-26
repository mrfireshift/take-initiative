// Activations on a hit (phase 3A of PC attack tracking): the class features the attacker uses when an attack hits
// (maneuvers, Arcane Shot, Stunning Strike, runes…), committed with the attack as one command. A closed, curated
// table: the class feature catalog gives each feature its resource cost, pill, expiry and parent; the dice, the save
// and the limits not structured there are read from the printed text (PHB 2014, Xanathar, Tasha) and checked by
// test/pcAttackActivationCatalog.test.js against the catalog ids.
// Pure: no SDK, DOM or runtime state.
import { MORTAL_BULWARK } from "./paladinGlory.js";
import { INFECTION } from "./beastOptions.js";
import { STRIKE, psiDie } from "./psiWarrior.js";
import { invocationRuleId } from "./warlockOptions.js";
import { getClassFeatureDefinition, getClassFeatureResourcePool, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { characterClassLevel, resolveClassFeatureResourceDie } from "./classFeatureCore.js";
import { abilityModifier, abilitySaveDC, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { getPcAttackRider, pcAttackRiderDice } from "./pcAttackRiderCatalog.js";

export const PC_ATTACK_ACTIVATION_CATALOG_VERSION = 1;

// limit.per: "turn" (any turn) or "own-turn" (only the attacker's turn), counted per initiative turn like the riders.
// 3B-1: secondary: the die (or half the Sneak Attack dice) damages a second creature, rolled once; targetDamage says
// whether the target takes it too. preRoll: used on the attack roll itself (a bonus to hit), so also on a miss;
// rollBonus is what it adds to the roll.
// 3B-2: choices: the GM picks one effect, each with its own save and effect (Open Hand Technique). tempHp: the die is
// a total of temporary hit points shared among creatures the GM picks (Inspiring Smite). hint: a reminder shown in the
// console only (never recorded).
// 3C: mode: the arrow replaces the attack roll (Seeking Arrow: "save", one creature; Piercing Arrow: "area", every
// creature on its line), picked before the outcome. burst: the die also hits every creature within radiusFeet of the
// target (Bursting Arrow), without a save.
// group: activations of one group exclude each other in an attack (one maneuver per attack); a limited group is
// counted once for all its members (one Arcane Shot per turn, whatever the arrow).
const ONCE_PER_TURN = Object.freeze({ per: "turn" });
const ONCE_PER_OWN_TURN = Object.freeze({ per: "own-turn" });
const SUPERIORITY = Object.freeze({ pool: "guerriero-dadi-superiorita" });
const BARDIC_DIE = Object.freeze({ pool: "bardo-ispirazione-bardica-usi" });
const ARCANE_SHOT_DICE = Object.freeze({ classId: "guerriero", table: Object.freeze({ 3: "2d6", 18: "4d6" }) });
// The die of Martial Arts: not structured in the catalog (PHB 2014 monk table).
const MARTIAL_ARTS_DIE = Object.freeze({ 1: "1d4", 5: "1d6", 11: "1d8", 17: "1d10" });
const SIZE_NOTE = "Grande o inferiore";
// Until the end of the attacker's next turn (the boss engine's expiry: actorId is the attacker's id at commit).
const NEXT_ACTOR_TURN_END = Object.freeze({ mode: "turn-end", actor: "source", remaining: 1, anchor: "next-turn" });

const maneuver = (slug, fields) => Object.freeze({
  id: `guerriero-maestro-di-battaglia-manovre-${slug}`, group: "manovra", groupLabel: "una manovra per attacco",
  dice: SUPERIORITY, type: "weapon", dc: "str-or-dex", ...fields,
});
const arcaneShot = (slug, fields) => Object.freeze({
  id: `guerriero-arciere-arcano-tiro-arcano-freccia-${slug}`, group: "tiro-arcano", groupLabel: "un Tiro Arcano per turno",
  groupLimit: ONCE_PER_TURN, dice: ARCANE_SHOT_DICE, dc: "int", effect: Object.freeze({ pill: true }),
  requires: Object.freeze({ range: "ranged" }), ...fields,
});

const BASE_ACTIVATIONS = Object.freeze([
  // Battle Master: the superiority die adds to the damage; the save DC is 8 + proficiency + Strength or Dexterity.
  maneuver("attacco-minaccioso", { save: "wis", effect: Object.freeze({ pill: true }) }),
  maneuver("attacco-adescante", { save: "wis", effect: Object.freeze({ pill: true }) }),
  maneuver("colpo-distraente", { effect: Object.freeze({ pill: true }) }),
  maneuver("attacco-sbilanciante", { save: "str", size: SIZE_NOTE, effect: Object.freeze({ condition: "Prono" }) }),
  maneuver("attacco-con-spinta", { save: "str", size: SIZE_NOTE, effect: Object.freeze({ note: "Spinto fino a 4,5 m lontano dal guerriero." }) }),
  maneuver("attacco-disarmante", { save: "str", effect: Object.freeze({ note: "Lascia cadere un oggetto impugnato scelto dal guerriero." }) }),
  // Lot F2-3 of docs/STUDIO_TALENTI.md (decision M4): ally, the creature the fighter picks in the console; on a hit the
  // command puts «No AdO: <target>» on it and spends its reaction (pcAttackCore.js).
  maneuver("attacco-con-manovra", { ally: true, effect: Object.freeze({ note: "Un alleato può muoversi di metà velocità con la reazione senza provocare attacchi di opportunità dal bersaglio." }) }),
  maneuver("attacco-con-affondo", { preRoll:true, hint:"Aumenta la portata di 1,5 m per questo attacco.", requires: Object.freeze({ range: "melee", ownTurn: true }) }),
  maneuver("attacco-con-spazzata", { requires: Object.freeze({ range: "melee" }),
    secondary: Object.freeze({ targetDamage: false, note: "entro 1,5 m dal bersaglio, se il tiro per colpire la colpirebbe" }) }),
  maneuver("attacco-preciso", { dice: null, rollBonus: SUPERIORITY, preRoll: true }),
  // Riposte: the attack made with the reaction when a creature misses the fighter in melee.
  maneuver("replica", { preRoll:true, requires: Object.freeze({ range: "melee", reaction: true }) }),
  maneuver("attacco-con-finta", { preRoll:true, bonus:"feint", hint:"Azione bonus · vantaggio contro il bersaglio scelto entro 1,5 m.", requires: Object.freeze({ ownTurn: true }) }),
  maneuver("brace",{preRoll:true,hint:"Reazione quando entra nella portata dell’arma.",requires:{reaction:true,range:"melee"}}),
  maneuver("quick-toss",{preRoll:true,bonus:"toss",hint:"Azione bonus con un’arma da lancio.",requires:{range:"ranged",ownTurn:true}}),
  maneuver("grappling-strike",{dice:null,bonus:"grab",requires:{range:"melee",ownTurn:true},
    choices:[{id:"held",label:"Prova vinta",effect:{condition:"Afferrato"}},{id:"free",label:"Prova persa",effect:{note:"Presa fallita."}}]}),
  // Monk: Ki.
  Object.freeze({ id: "monaco-colpo-stordente", save: "con", dc: "wis", effect: Object.freeze({ pill: true }),
    requires: Object.freeze({ range: "melee" }) }),
  // Open Hand Technique: on each hit of Flurry of Blows, one of three effects (the flurry is the GM's call).
  Object.freeze({ id: "monaco-via-della-mano-aperta-tecnica-della-mano-aperta", dc: "wis", requires: Object.freeze({ range: "melee" }),
    hint: "Solo con gli attacchi della Raffica di Colpi.",
    choices: Object.freeze([
      Object.freeze({ id: "prone", label: "Prono", save: "dex", effect: Object.freeze({ condition: "Prono" }) }),
      Object.freeze({ id: "push", label: "Spinta", save: "str", effect: Object.freeze({ note: "Spinto fino a 4,5 m lontano dal monaco." }) }),
      Object.freeze({ id: "no-reactions", label: "Niente reazioni", effect: Object.freeze({ condition: "Niente reazioni", expiry: NEXT_ACTOR_TURN_END }) }),
    ]) }),
  // Quivering Palm: the vibrations on an unarmed strike (3 Ki). Ending them is an action of its own (the console's
  // «Termina le vibrazioni»), not an activation.
  Object.freeze({ id: "monaco-via-della-mano-aperta-palmo-tremante", effect: Object.freeze({ pill: true }), requires: Object.freeze({ range: "melee" }),
    hint: "Una sola creatura alla volta." }),
  Object.freeze({ id: "monaco-via-del-se-astrale-corpo-del-se-astrale", label:"Braccia Potenziate",
    dice:Object.freeze({martialArts:true}), type:"force", limit:Object.freeze({per:"own-turn"}) }),
  Object.freeze({ id: "monaco-via-della-misericordia-mano-del-dolore", dice: Object.freeze({ martialArts: true, plus: "wis" }),
    type: "necrotic", limit: ONCE_PER_TURN, requires: Object.freeze({ range: "melee" }) }),
  Object.freeze({ id: "monaco-via-del-kensei-tutt-uno-con-la-lama", label: "Colpo Abile", dice: Object.freeze({ martialArts: true }),
    type: "weapon", limit: ONCE_PER_TURN }),
  // Fangs of the Fire Snake: while it is active, 1 more Ki on a hit for 1d10 fire (the feature's own cost: 1 Ki).
  Object.freeze({ id: "monaco-via-dei-quattro-elementi-discipline-elementali-zanne-del-serpente-di-fuoco",
    label: "Zanne del Serpente di Fuoco (+1d10)", dice: Object.freeze({ fixed: "1d10" }), type: "fire", spendOnly: true,
    requires: Object.freeze({ activeFeatureId: "monaco-via-dei-quattro-elementi-discipline-elementali-zanne-del-serpente-di-fuoco" }) }),
  // Arcane Archer: once per turn, with an arrow from a shortbow or longbow; 2d6 (4d6 from 18th level), Banishing Arrow's damage only from 18th.
  arcaneShot("afferrante", { type: "poison" }),
  arcaneShot("ammaliante", { type: "psychic", save: "wis", ally: true }),
  arcaneShot("d-ombra", { type: "psychic", save: "wis" }),
  arcaneShot("indebolente", { type: "necrotic", save: "con" }),
  arcaneShot("esiliante", { type: "force", save: "cha", dice: Object.freeze({ classId: "guerriero", table: Object.freeze({ 18: "2d6" }) }) }),
  // Bursting Arrow: the target and every other creature within 3 m take 2d6 force (4d6 from 18th level), no save.
  arcaneShot("esplosiva", { type: "force", effect: null, burst: Object.freeze({ radiusFeet: 10 }) }),
  // Seeking and Piercing Arrow: no attack roll. A Dexterity save: the arrow's damage plus 1d6 (2d6 from 18th level),
  // half on a success. Seeking: one creature; Piercing: every creature on a 9 m line (picked by the GM).
  arcaneShot("cercatrice", { type: "force", save: "dex", effect: null, mode: "save",
    dice: Object.freeze({ classId: "guerriero", table: Object.freeze({ 3: "1d6", 18: "2d6" }) }) }),
  arcaneShot("perforante", { type: "piercing", save: "dex", effect: null, mode: "area", requires: Object.freeze({ range: "ranged" }),
    dice: Object.freeze({ classId: "guerriero", table: Object.freeze({ 3: "1d6", 18: "2d6" }) }) }),
  // Rune Knight: the fire rune's extra 2d6 fire on the hit; the save DC is 8 + proficiency + Constitution.
  Object.freeze({ id: "guerriero-cavaliere-runico-intagliatore-di-rune-runa-del-fuoco", dice: Object.freeze({ fixed: "2d6" }), type: "fire",
    save: "str", dc: "con", effect: Object.freeze({ pill: true }) }),
  Object.freeze({id:INFECTION,dc:"con",type:"psychic",dice:{fixed:"2d12"},noCriticalDouble:true,damageOnFailedSave:true,
    choices:[{id:"psychic",label:"Danni psichici",save:"wis"},
      {id:"strike",label:"Reazione del bersaglio · attacco in mischia",save:"wis"}]}),
  Object.freeze({ id: STRIKE, noCriticalDouble:true, hint:"Dopo i danni di un’arma entro 9 m", dice: Object.freeze({ psionic: true, plus: "int" }),
    type: "force", limit: ONCE_PER_OWN_TURN }),
  Object.freeze({ id:"guerriero-cavaliere-errante-carica-feroce", dc:"str", save:"str", limit:ONCE_PER_OWN_TURN,
    anyAttack:true, size:"Dopo 3 m in linea retta",effect:Object.freeze({condition:"Prono"}) }),
  Object.freeze({ id: "guerriero-cavaliere-errante-marchio-incrollabile", effect: Object.freeze({ pill: true }),
    requires: Object.freeze({ range: "melee" }) }),
  // Eldritch Strike is automatic on a weapon hit (pcAttackCore).
  // Hold the Line follows the opportunity attack, including Vigilant Defender.
  // Activating Mortal Bulwark already paid for the minute. The save on a damaging hit is optional and free.
  Object.freeze({id:MORTAL_BULWARK,label:"Baluardo dei Mortali · Esilio",anyAttack:true,cost:Object.freeze([]),
    save:"cha",dc:"cha",hint:"Fallimento sul piano natale? Scegli Nativo. Se supera il TS è immune per 24 ore."}),
  // Bard: Bardic Inspiration.
  Object.freeze({ id: "bardo-collegio-dei-sussurri-lame-psichiche", dice: Object.freeze({ classId: "bardo",
    table: Object.freeze({ 3: "2d6", 5: "3d6", 10: "5d6", 15: "8d6" }) }), type: "psychic", limit: ONCE_PER_OWN_TURN }),
  Object.freeze({ id: "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-difensivo", group: "virtuosismo",
    groupLabel: "un Virtuosismo per turno", groupLimit: ONCE_PER_OWN_TURN, dice: BARDIC_DIE, type: "weapon", effect: Object.freeze({ pill: true, self: true }) }),
  // Slashing Flourish: one roll of the die damages the target and another creature within 1.5 m of the bard.
  Object.freeze({ id: "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-tagliente", group: "virtuosismo",
    groupLabel: "un Virtuosismo per turno", groupLimit: ONCE_PER_OWN_TURN, dice: BARDIC_DIE, type: "weapon",
    cost: Object.freeze([Object.freeze({ poolId: "bardo-ispirazione-bardica-usi", amount: 1 })]),
    secondary: Object.freeze({ targetDamage: true, note: "visibile entro 1,5 m dal Bardo" }) }),
  Object.freeze({ id: "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-mobile", group: "virtuosismo",
    groupLabel: "un Virtuosismo per turno", groupLimit: ONCE_PER_OWN_TURN, dice: BARDIC_DIE, type: "weapon",
    cost: Object.freeze([Object.freeze({ poolId: "bardo-ispirazione-bardica-usi", amount: 1 })]),
    effect: Object.freeze({ note: "Controlla il percorso. Con la reazione seguilo fino alla velocità a piedi e termina entro 1,5 m da lui." }) }),
  // Barbarian: while raging.
  Object.freeze({ id: "barbaro-cammino-del-guardiano-ancestrale-protettori-ancestrali", anyAttack:true, effect: Object.freeze({ pill: true }),
    limit: ONCE_PER_OWN_TURN, requires: Object.freeze({ activeFeatureId: "barbaro-ira" }) }),
  Object.freeze({ id: "barbaro-cammino-del-combattente-totemico-sintonia-totemica-lupo", size: SIZE_NOTE, effect: Object.freeze({ pill: true }),
    requires: Object.freeze({ activeFeatureId: "barbaro-ira", range: "melee" }) }),
  // Cleric.
  Object.freeze({ id: "chierico-dominio-dell-ordine-ira-dell-ordine", effect: Object.freeze({ pill: true }), limit: ONCE_PER_OWN_TURN,
    requires: Object.freeze({ riderId: "chierico-dominio-dell-ordine-colpo-divino" }) }),
  Object.freeze({ id: "chierico-dominio-della-tempesta-colpo-del-tuono-e-del-fulmine", anyAttack: true, size: SIZE_NOTE,
    requires: Object.freeze({ damageType: "lightning" }), effect: Object.freeze({ note: "Spinto fino a 3 m lontano dal chierico." }) }),
  // Rogue.
  Object.freeze({ id:"ladro-lama-spirituale-squarciare-la-mente", save:"wis", dc:"dex",
    requires:Object.freeze({riderId:"ladro-attacco-furtivo"}),effect:Object.freeze({pill:true}) }),
  Object.freeze({ id: "ladro-esploratore-maestro-di-imboscate", effect: Object.freeze({ pill: true }), anyAttack: true,
    requires: Object.freeze({ firstRound: true }) }),
  // Wails from the Grave: right after Sneak Attack on the rogue's turn, half its dice (rounded up) as necrotic damage to
  // another creature within 9 m of the first.
  Object.freeze({ id: "ladro-fantasma-lamenti-dalla-tomba", noCriticalDouble: true, dice: Object.freeze({ halfSneak: true }), type: "necrotic",
    requires: Object.freeze({ riderId: "ladro-attacco-furtivo", ownTurn: true }),
    secondary: Object.freeze({ targetDamage: false, note: "visibile, entro 9 m dalla prima creatura" }) }),
  // Inspiring Smite (Oath of Glory): right after a Divine Smite, 2d8 + paladin level temporary hit points shared among
  // creatures within 9 m (the paladin included).
  Object.freeze({ id: "paladino-giuramento-di-gloria-incanalare-divinita-punizione-ispiratrice", anyAttack: false,
    dice: Object.freeze({ fixed: "2d8", plusClassLevel: "paladino" }), tempHp: true, requires: Object.freeze({ riderId: "paladino-punizione-divina" }) }),
  // Guided Strike (War Domain, Conquest): +10 to an attack roll, decided after seeing the roll.
  Object.freeze({ id: "chierico-dominio-della-guerra-incanalare-divinita-colpo-guidato", anyAttack: true, preRoll: true, rollBonus: Object.freeze({ fixed: "+10" }) }),
  Object.freeze({ id: "paladino-giuramento-di-conquista-incanalare-divinita-colpo-guidato", anyAttack: true, preRoll: true, rollBonus: Object.freeze({ fixed: "+10" }) }),
  // Warlock.
  Object.freeze({ id: "warlock-l-immondo-scagliare-all-inferno", anyAttack: true, effect: Object.freeze({ pill: true }),
    note: "Una volta per riposo lungo: l'uso non è conteggiato." }),
  Object.freeze({ id: "warlock-suppliche-occulte-lancia-della-letargia", spellIds: Object.freeze(["eldritch-blast"]),
    limit: ONCE_PER_OWN_TURN, effect: Object.freeze({ pill: true }) }),
  Object.freeze({ id: "warlock-suppliche-occulte-deflagrazione-respingente", spellIds: Object.freeze(["eldritch-blast"]),
    effect: Object.freeze({ note: "Spinto di 3 m in linea retta lontano dal warlock." }) }),
  Object.freeze({ id: "warlock-suppliche-occulte-stretta-di-hadar", spellIds: Object.freeze(["eldritch-blast"]), limit: ONCE_PER_OWN_TURN,
    effect: Object.freeze({ note: "Tirato di 3 m in linea retta verso il warlock." }) }),
  // Species traits (speciesTraitCore.js): their use is the trait's own pool. Fury of the Small (goblin, Volo and Mostri
  // del Multiverso): extra damage of the attack's type equal to the level or to the proficiency bonus (then once per
  // turn), with an attack or a spell, against a creature larger than the goblin (sizes are the GM's call).
  Object.freeze({ id: "specie-goblin-furia-dei-piccoli", dice: Object.freeze({ totalLevel: true }), type: "weapon", anyAttack: true,
    size: "contro una creatura più grande del goblin" }),
  Object.freeze({ id: "specie-goblin-multiverso-furia-dei-piccoli", dice: Object.freeze({ proficiency: true }), type: "weapon", anyAttack: true,
    limit: ONCE_PER_TURN, size: "contro una creatura più grande del goblin" }),
  // Astral Spark (giff): force damage equal to the proficiency bonus on a hit with a simple or martial weapon.
  Object.freeze({ id: "specie-giff-scintilla-astrale", dice: Object.freeze({ proficiency: true }), type: "force" }),
  // Vampiric Bite (dhampir): on a hit with the bite (not a construct nor an undead: the GM's call), the use spent; the
  // dhampir regains the piercing damage dealt, or keeps it as a bonus to its next check or attack roll (pcAttackCore.js).
  Object.freeze({ id: "specie-dhampir-morso-vampirico-potenziamento", hint: "Solo con il morso, non contro costrutti o non morti.",
    choices: Object.freeze([
      Object.freeze({ id: "cura", label: "Cura", effect: Object.freeze({ casterHeal: "piercing" }) }),
      Object.freeze({ id: "bonus", label: "Bonus", effect: Object.freeze({ selfBonus: "piercing" }) }),
    ]) }),
  ...["lucertoloide","lucertoloide-multiverso"].map(species=>Object.freeze({
    id:"specie-"+species+"-fauci-fameliche", biteId:"specie-"+species+"-morso", preRoll:true,
    hint:"Azione bonus. Spendi un uso anche se manchi. PF temporanei solo se colpisci.",
    requires:Object.freeze({range:"melee"}),
  })),
  // Savage Attacks (half-orc, a passive trait: no use): on a critical hit in melee, one more die of the weapon, added to
  // the critical's extra dice and not doubled again.
  Object.freeze({ id: "specie-mezzorco-attacchi-selvaggi", dice: Object.freeze({ weaponDie: true }), type: "weapon", noCriticalDouble: true,
    requires: Object.freeze({ range: "melee", critical: true }) }),
  // Feats (featCatalog.js, lot F1 of docs/STUDIO_TALENTI.md): the sheet's feats enable their records.
  // Great Weapon Master and Sharpshooter (decision D9): −5 to the roll, chosen before it, so also on a miss, and +10 to the
  // damage if it hits. Whether the weapon is heavy, or the attack a ranged one with a weapon the attacker is proficient
  // with, the table knows: the console does not read the weapons' properties.
  Object.freeze({ id: "talento-maestro-d-armi-possenti", label: "Maestro d'Armi Possenti (−5/+10)", preRoll: true,
    rollBonus: Object.freeze({ fixed: "-5" }), dice: Object.freeze({ fixed: "+10" }), type: "weapon", requires: Object.freeze({ range: "melee" }),
    hint: "Solo con un'arma pesante in cui sei competente." }),
  Object.freeze({ id: "talento-tiratore-scelto", label: "Tiratore Scelto (−5/+10)", preRoll: true,
    rollBonus: Object.freeze({ fixed: "-5" }), dice: Object.freeze({ fixed: "+10" }), type: "weapon", requires: Object.freeze({ range: "ranged" }),
    hint: "Solo con un'arma a distanza in cui sei competente." }),
  // Piercer: on a critical with piercing damage, one more damage die, added to the critical's and not doubled again.
  Object.freeze({ id: "talento-stile-penetrante", dice: Object.freeze({ weaponDie: true }), type: "weapon", noCriticalDouble: true,
    requires: Object.freeze({ critical: true, damageType: "piercing" }) }),
  // Orcish Fury: one more die of the weapon on a hit, its use back with a short or long rest (the feat's pool).
  Object.freeze({ id: "talento-furia-orchesca", dice: Object.freeze({ weaponDie: true }), type: "weapon" }),
  // Slasher and Crusher: once per turn on a hit of their type; the critical's part has no limit.
  Object.freeze({ id: "talento-bisturi-da-battaglia", limit: ONCE_PER_TURN, requires: Object.freeze({ damageType: "slashing" }),
    effect: Object.freeze({ pill: true }) }),
  Object.freeze({ id: "talento-bisturi-da-battaglia-critico", requires: Object.freeze({ damageType: "slashing", critical: true }),
    effect: Object.freeze({ pill: true }) }),
  Object.freeze({ id: "talento-martello-vivente", limit: ONCE_PER_TURN, requires: Object.freeze({ damageType: "bludgeoning" }),
    size: "al massimo una taglia più grande di te", effect: Object.freeze({ note: "Spostato di 1,5 m in uno spazio libero." }) }),
  Object.freeze({ id: "talento-martello-vivente-critico", requires: Object.freeze({ damageType: "bludgeoning", critical: true }),
    effect: Object.freeze({ pill: true }) }),
  // Sentinel (lot F6-2, decision K1): speed 0 until the end of the target's turn, on a melee hit made with the reaction,
  // off the attacker's turn. The console cannot tell an opportunity attack from another reaction's: the GM ticks it.
  Object.freeze({ id: "talento-sentinella-velocita-zero", requires: Object.freeze({ range: "melee", reaction: true }),
    effect: Object.freeze({ pill: true }), hint: "Solo con un attacco di opportunità." }),
  // Charger (lot F8-1 of docs/STUDIO_TALENTI.md, decision P1): +5 on a melee hit of its own turn, the bonus attack after a Dash
  // taken with the action; the 3 m in a straight line stay at the table. Without a Dash of the console in this turn, a warning
  // (dashWarning), not a block: the movement panel's Dash does not reach the console.
  Object.freeze({ id: "talento-carica", label: "Carica (+5)", dice: Object.freeze({ fixed: "+5" }), type: "weapon",
    requires: Object.freeze({ range: "melee", ownTurn: true }), dashWarning: true,
    hint: "Azione bonus dopo lo Scatto con l'azione e almeno 3 m in linea retta." }),
  // Poisoner (lot F7-1, decision N3): the potent poison on a weapon's hit, ticked by the GM (the coating is not counted). A
  // Constitution save DC 14: on a failure 2d8 poison and Poisoned until the end of the attacker's next turn; on a success
  // nothing, not even the damage (damageOnFailedSave).
  Object.freeze({ id: "talento-maestria-dei-veleni-veleno-potente", label: "Veleno potente", dice: Object.freeze({ fixed: "2d8" }),
    type: "poison", save: "con", dc: 14, damageOnFailedSave: true,
    effect: Object.freeze({ condition: "Avvelenato", expiry: NEXT_ACTOR_TURN_END }) }),
]);

// Martial Adept (lot F9-3 of docs/STUDIO_TALENTI.md, decision D14): each maneuver again for the feat's card,
// "talento-adepto-marziale-<maneuver>", with its d6 instead of the Battle Master's die; its cost, the feat's die, comes
// from the card. Same group: still one maneuver per attack.
import { TECHNIQUE_PREFIX } from "./classProgression.js";
const MANEUVER_PREFIX = "guerriero-maestro-di-battaglia-manovre-";
const MARTIAL_ADEPT_DIE = Object.freeze({ fixed: "1d6" });
const martialAdeptManeuver = (activation) => Object.freeze({ ...activation, id: `talento-adepto-marziale-${activation.id.slice(MANEUVER_PREFIX.length)}`,
  ...(activation.dice ? { dice: MARTIAL_ADEPT_DIE } : {}), ...(activation.rollBonus ? { rollBonus: MARTIAL_ADEPT_DIE } : {}) });

export const PC_ATTACK_ACTIVATIONS = Object.freeze([...BASE_ACTIVATIONS,
  ...BASE_ACTIVATIONS.filter((activation) => activation.id.startsWith(MANEUVER_PREFIX)).map(martialAdeptManeuver),
  ...BASE_ACTIVATIONS.filter(a=>a.id.startsWith(MANEUVER_PREFIX)).map(a=>Object.freeze({
    ...martialAdeptManeuver(a),id:TECHNIQUE_PREFIX+a.id.slice(MANEUVER_PREFIX.length),
  }))]); // Resolve feature names only after the catalog has finished loading.

const ACTIVATION_BY_ID = new Map(PC_ATTACK_ACTIVATIONS.map((activation) => [activation.id, activation]));

export function getPcAttackActivation(id) {
  return ACTIVATION_BY_ID.get(String(id || "")) || null;
}

// The activations of this actor: the curated ones whose class feature is enabled in the Actor Profile. The modes
// (an arrow that replaces the attack roll) are picked apart, before the outcome: see pcAttackModesForCard.
export function pcAttackActivationsForCard(card = {}) {
  const enabled = new Set(getEnabledClassFeatures(card || {}).map(invocationRuleId));
  return PC_ATTACK_ACTIVATIONS.filter((activation) => enabled.has(activation.id) && !activation.mode);
}

export function pcAttackModesForCard(card = {}) {
  const enabled = new Set(getEnabledClassFeatures(card || {}).map((feature) => feature.id));
  return PC_ATTACK_ACTIVATIONS.filter((activation) => enabled.has(activation.id) && activation.mode);
}

export function pcAttackActivationLabel(activation) {
  if (activation?.id?.startsWith(TECHNIQUE_PREFIX)) return "Tecnica Superiore · "+getClassFeatureDefinition(activation.id).name;
  return activation?.label || getClassFeatureDefinition(activation?.id)?.name || activation?.id || "";
}

// The resource costs an activation spends: the catalog's, or the curated one where the catalog has none.
export function pcAttackActivationCosts(activation) {
  const costs = activation?.cost || getClassFeatureDefinition(activation?.id)?.resourceCosts;
  return (Array.isArray(costs) ? costs : []).filter((cost) => cost?.poolId && Number(cost.amount) > 0);
}

export function martialArtsDie(build) {
  return tableValue(MARTIAL_ARTS_DIE, characterClassLevel(build, "monaco"));
}

function tableValue(table, level) {
  let value = null;
  for (const [minimum, entry] of Object.entries(table || {})) if (level >= Number(minimum)) value = entry;
  return value;
}

const signed = (value) => (value >= 0 ? `+${value}` : String(value));

// The dice the GM rolls for this activation at the actor's level ("1d8", "2d6", "1d6+3"), or null (no damage, or
// unknown: the level or a modifier is missing from the Actor Profile). spec: another dice field (rollBonus).
export function pcAttackActivationDice(activation, card = {}, spec = activation?.dice) {
  const dice = spec;
  if (!dice) return null;
  const build = card?.characterBuild;
  const withModifier = (base, ability) => {
    if (!base) return null;
    if (!ability) return base;
    const modifier = abilityModifier(card?.abilityModifiers, ability);
    return Number.isFinite(modifier) ? `${base}${signed(modifier)}` : null;
  };
  if (dice.fixed && dice.plusClassLevel) {
    const level = characterClassLevel(build, dice.plusClassLevel);
    return level ? `${dice.fixed}+${level}` : null;
  }
  if (dice.fixed) return dice.fixed;
  // Half the Sneak Attack dice at the rogue's level, rounded up ("5d6" → "3d6").
  if (dice.halfSneak) {
    const sneak = pcAttackRiderDice(getPcAttackRider("ladro-attacco-furtivo"), card);
    const match = /^(\d+)d(\d+)$/u.exec(String(sneak || ""));
    return match ? `${Math.ceil(Number(match[1]) / 2)}d${match[2]}` : null;
  }
  if (dice.pool) {
    const die = resolveClassFeatureResourceDie(getClassFeatureResourcePool(dice.pool), build);
    return die ? `1${die}` : null;
  }
  if (dice.martialArts) return withModifier(martialArtsDie(build), dice.plus);
  if (dice.psionic) return withModifier("1d"+psiDie(characterClassLevel(build, "guerriero")), dice.plus);
  if (dice.table) return tableValue(dice.table, characterClassLevel(build, dice.classId));
  // Species traits: the total character level, or the proficiency bonus, as a flat bonus. weaponDie: from the attack
  // (pcAttackCore.js reads the weapon's formula).
  if (dice.totalLevel) {
    const level = totalCharacterLevel(build);
    return level ? `+${level}` : null;
  }
  if (dice.proficiency) {
    const bonus = proficiencyBonusForLevel(totalCharacterLevel(build));
    return bonus ? `+${bonus}` : null;
  }
  return null;
}

// Whether this activation adds a damage component at the actor's level: a table without a value yet means no damage
// (Banishing Arrow before 18th level); a die with a missing modifier still deals damage (the GM enters the total).
export function pcAttackActivationDealsDamage(activation, card = {}) {
  const dice = activation?.dice;
  if (!dice) return false;
  if (dice.table && !dice.martialArts && !dice.psionic) return !!tableValue(dice.table, characterClassLevel(card?.characterBuild, dice.classId));
  return true;
}

// What the activation does to the target (or, with effect.self, to the attacker): the pill of the class feature,
// a standard condition, or a note for an effect the map shows (a push, a dropped weapon).
// spec: a choice's effect (Open Hand Technique); a condition may carry its expiry (otherwise removed by hand).
export function pcAttackActivationEffect(activation, spec = activation?.effect) {
  const effect = spec;
  if (!effect) return null;
  if (effect.pill) {
    const plan = getClassFeatureDefinition(activation.id)?.effectPlan;
    return plan?.conditionName ? { kind: "pill", label: plan.conditionName, self: effect.self === true } : null;
  }
  if (effect.condition) return { kind: "condition", label: effect.condition, ...(effect.expiry ? { expiry: { ...effect.expiry } } : {}) };
  // Vampiric Bite: the attacker regains the damage dealt (of that type), or keeps it as a bonus pill (pcAttackCore.js).
  if (effect.casterHeal) return { kind: "caster-heal", label: "Recuperi PF pari ai danni perforanti inflitti.", damageType: effect.casterHeal };
  if (effect.selfBonus) return { kind: "self-bonus", label: "Bonus pari ai danni perforanti alla prossima prova o tiro per colpire.",
    damageType: effect.selfBonus };
  return effect.note ? { kind: "note", label: effect.note } : null;
}

// What a pre-roll activation adds to the attack roll: "+1d10" (Precision Attack), "+10" (Guided Strike), "-5" (Great
// Weapon Master), or null.
export function pcAttackActivationRollBonus(activation, card = {}) {
  if (!activation?.rollBonus) return null;
  const value = pcAttackActivationDice(activation, card, activation.rollBonus);
  return value ? (/^[+-]/u.test(value) ? value : `+${value}`) : null;
}

// The save DC of this activation (8 + proficiency + the feature's ability; maneuvers: the better of Strength and
// Dexterity), or null when the Actor Profile lacks the level or the modifier. save: a choice's save.
export function pcAttackActivationSaveDC(activation, card = {}, save = activation?.save) {
  if (!save) return null;
  // A fixed DC (Poisoner's potent poison: 14).
  if (Number.isInteger(activation.dc)) return activation.dc;
  if (activation.dc === "str-or-dex") {
    const values = ["str", "dex"].map((ability) => abilitySaveDC(card, ability)).filter(Number.isFinite);
    return values.length ? Math.max(...values) : null;
  }
  return abilitySaveDC(card, activation.dc);
}

// The key a limited use is counted under: the group's for a limited group (Arcane Shot), else the activation's.
export function pcAttackActivationLimitKey(activation) {
  return activation?.groupLimit ? `group:${activation.group}` : activation?.id || "";
}

export function pcAttackActivationLimit(activation) {
  return activation?.groupLimit || activation?.limit || null;
}
