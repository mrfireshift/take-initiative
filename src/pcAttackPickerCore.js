import { isSecondBlade } from "./soulknife.js";
import { sanitizeQuickActions } from "./quickActionsCore.js";
import { pcAttackAction, pcAttackKiWeapon, pcAttackPactWeapon, pcAttackBreathActionsForCard, pcAttackCantripIds, pcAttackSpellIds } from "./pcAttackCore.js";
import { getPcAttackCantrip } from "./pcAttackCantripCatalog.js";
import { getPcAttackSpell } from "./pcAttackSpellCatalog.js";
import { spellbookAttackAction, spellbookAttackWaitsForCast, spellbookCantripAttackAction, spellbookGroupsForProfile, spellbookSpellAttackAction } from "./spellbookCatalog.js";
import { classFeatureDisplayNameWithParent, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { powerClass } from "./pcAttackPowerChoices.js";
import { TOUCH } from "./monkOptions.js";
import { pcAttackWeaponHint, pcAttackFeatureReactable, pcAttackFeatureSpendable, pcAttackFeatureUsable } from "./pcAttackFeatureFormCore.js";
import { isManualFeatureVisual } from "./featureScores.js";
import { spellbookAttackActionId, spellbookQuickActionId } from "./spellbookCore.js";
import { getSpellDefinition } from "./spells-srd.js";

// The attack console's picker: everything the actor can do with an attack or a spell on its turn, one entry each.
// Attacchi: the weapon attacks and the breath weapons. Trucchetti and Incantesimi: the spells of the book the actor
// can cast now (as the 🪄 menu lists them), or, without a book, the ones its attack actions offer. Capacità: the actor's
// class and subclass features at its level and its species traits (the breath weapons stay in Attacchi). The ⚡ quick
// actions stay on the ⚡ button and the character sheet, never in the console.
// mode: "attack" resolves in the console (actionId: the attack action that records it, the first one offering it);
// "launch" goes to the spell panel through the tracker, as the 🪄 menu does (actionId: the book's spell action);
// "weapon" is woven into a melee weapon attack (Booming Blade); "manual" is not automated, the table resolves it;
// "activate" is a feature the console runs itself, as the character sheet does (pcAttackFeatureFormCore.js); "reference"
// is a feature to read (passive, triggered, reference only, not automated yet).
export const PC_ATTACK_PICKER_TABS = Object.freeze([
  Object.freeze({ id: "attacks", label: "Attacchi" }),
  Object.freeze({ id: "cantrips", label: "Trucchetti" }),
  Object.freeze({ id: "spells", label: "Incantesimi" }),
  Object.freeze({ id: "features", label: "Capacità" }),
  // The turn's actions every creature has: Dash, Disengage, Dodge, Grapple and Shove (docs/STUDIO_AZIONI_DI_TURNO.md, D1).
  Object.freeze({ id: "actions", label: "Azioni" }),
]);

export function pcAttackPickerKey(actionId, spellId = "") {
  return spellId ? `${actionId}::${spellId}` : String(actionId || "");
}

// The cost of an attack in Attacchi: a monster's bonus action, imported with "(bonus action)" after its name
// (fiveToolsMonsterToStatblock, 5eTools and pasted text alike), or with "(azione bonus)" in a JSON written by hand or by an
// assistant (IMPORT_SCHEDA.md), is "azione bonus"; any other attack is an action ("").
export function pcAttackActionActivation(label) {
  return /\((?:bonus action|azione bonus)\)\s*$/i.test(String(label || "")) ? "azione bonus" : "";
}

const attackLabel = (spellId) => getPcAttackCantrip(spellId)?.name || getPcAttackSpell(spellId)?.name || spellId;

// [{ key, tab, actionId, spellId, label, mode, level, concentration, ritual, recordOnly, pinned }], grouped by tab.
// card: the actor's card (its quick actions, book, build and traits); a plain list of quick actions is read as one.
// activeSpellIds: what the actor keeps active with its concentration: Vampiric Touch is launched, then its touches recorded.
// grantedActions: the actions a spell gives the actor while its pill lasts (CAP-ORIGIN, spellGrantedActionsCore.js), in Attacchi.
export function pcAttackPickerEntries(card, { activeSpellIds = [], grantedActions = [] } = {}) {
  const profile = Array.isArray(card) ? { quickActions: card } : (card && typeof card === "object" ? card : {});
  const quickActions = sanitizeQuickActions(profile.quickActions, { limit: 64, attackLimit: 64 });
  // actions: the turn's actions and Grapple and Shove, the same for every creature, which the console adds itself.
  const entries = { attacks: [], cantrips: [], spells: [], features: [], actions: [] };
  const seen = new Set();
  const add = (tab, actionId, spellId, label, extra = {}) => {
    const unique = spellId ? `${tab}::${spellId}` : pcAttackPickerKey(actionId);
    if (seen.has(unique)) return;
    seen.add(unique);
    entries[tab].push({ key: pcAttackPickerKey(actionId || "book", spellId), tab, actionId, spellId, label, mode: "attack", level: null,
      concentration: false, ritual: false, recordOnly: false, pinned: false, ...extra });
  };
  const attackActions = quickActions.map(pcAttackAction).filter(Boolean);
  const addOffered = (action, explicitOnly) => {
    if (explicitOnly && !action.source?.spellIds?.length) return;
    const cantrip = action.source?.kind === "cantrip";
    for (const spellId of cantrip ? pcAttackCantripIds(action) : pcAttackSpellIds(action)) {
      add(cantrip ? "cantrips" : "spells", action.id, spellId, attackLabel(spellId), { level: cantrip ? 0 : getPcAttackSpell(spellId)?.level ?? null });
    }
  };
  // Trasformazioni, lotto W3a (docs/PIANO_TRASFORMAZIONI.md): in a form (spellGrantedActionsForItem's transformation) its
  // attacks take the place of the card's weapons and breath weapons, and the spells wait unless the form casts (Beast Spells).
  const transformation = grantedActions?.transformation || null;
  // A magic weapon (✦ Magica, lotto M5) says so in its entry.
  for (const action of transformation ? [] : attackActions) {
    if (["cantrip", "spell"].includes(action.source?.kind)) continue;
    const activation = pcAttackActionActivation(action.label);
    add("attacks", action.id, "", action.label || action.id, { ...(action.magical === true || pcAttackKiWeapon(action, profile) || pcAttackPactWeapon(action, profile) ? { magical: true } : {}), ...(activation ? { activation } : {}) });
  }
  for (const action of transformation ? [] : pcAttackBreathActionsForCard(profile)) add("attacks", action.id, "", action.label || action.id);
  for (const action of (Array.isArray(grantedActions) ? grantedActions : []).map(pcAttackAction).filter(Boolean)) {
    add("attacks", action.id, "", action.label || action.id, {
      ...(action.magical === true ? { magical: true } : {}),
      ...(isSecondBlade(action.id) ? { activation: "azione bonus" } : {}),
    });
  }
  entries.features = pcAttackFeatureEntries(profile);
  if (transformation && !transformation.canCast) return PC_ATTACK_PICKER_TABS.flatMap((tab) => entries[tab.id]);
  // A monster's innate spell with a recharge ("Entangling Plants (Recharge 5–6)", the Vine Blight): launched as the 🪄
  // menu does, with the card's own action, which spends the recharge (spellSlotSpendCore.js). Its other innate spells
  // stay on the ⚡ button.
  for (const action of quickActions) {
    if (action.kind !== "spell" || !action.recharge) continue;
    const spell = getSpellDefinition(action.spellId);
    add(spell?.level === 0 ? "cantrips" : "spells", action.id, action.spellId, action.label || spell?.displayName || action.spellId,
      { mode: "launch", level: (action.slotLevel || spell?.level) ?? null, concentration: spell?.concentration === true, recharge: action.recharge });
  }
  // Not the rituals of Ritual Caster's book (lot F3b-4 of docs/STUDIO_TALENTI.md): ten minutes longer, never a turn's cast
  // nor a readied one; the sheet and the 🪄 menu cast them.
  const book = spellbookGroupsForProfile(profile)
    .filter((group) => group.level !== null)
    .flatMap((group) => group.spells.filter((spell) => spell.prepared && !spell.ritualOnly).sort((left, right) => Number(right.pinned) - Number(left.pinned)));
  if (!book.length) {
    for (const action of attackActions) if (["cantrip", "spell"].includes(action.source?.kind)) addOffered(action, false);
    return PC_ATTACK_PICKER_TABS.flatMap((tab) => entries[tab.id]);
  }
  // A book's attack spell needs no action on the sheet: the console builds it from the book, once per kind.
  const builtCantrips = spellbookAttackAction(profile, spellbookAttackActionId("cantrip"));
  const builtSpells = spellbookAttackAction(profile, spellbookAttackActionId("spell"));
  for (const spell of book) {
    const tab = spell.level === 0 ? "cantrips" : "spells";
    const details = { level: spell.level, concentration: spell.concentration, ritual: spell.ritual, recordOnly: spell.recordOnly, pinned: spell.pinned };
    const attack = spell.level === 0 ? spellbookCantripAttackAction(quickActions, spell.id) || builtCantrips
      : spellbookSpellAttackAction(quickActions, spell.id) || builtSpells;
    const offered = attack && (spell.level === 0 ? pcAttackCantripIds(attack) : pcAttackSpellIds(attack)).includes(spell.id);
    if (offered && !spellbookAttackWaitsForCast(spell.id, activeSpellIds)) add(tab, attack.id, spell.id, attackLabel(spell.id), details);
    else if (getPcAttackCantrip(spell.id)?.delivery === "weapon") add(tab, "", spell.id, spell.label, { ...details, mode: "weapon" });
    else if (spell.launchable) add(tab, spellbookQuickActionId(spell.id), spell.id, spell.label, { ...details, mode: "launch" });
    else add(tab, "", spell.id, spell.label, { ...details, mode: "manual" });
  }
  // A list the attack action names itself (a species or feat cantrip) stays, even when the book does not hold it.
  for (const action of attackActions) if (["cantrip", "spell"].includes(action.source?.kind)) addOffered(action, true);
  return PC_ATTACK_PICKER_TABS.flatMap((tab) => entries[tab.id]);
}

// Capacità: the features the character sheet activates first ("Utilizzabili": not reference only, automated, auras
// included, and those with a cost the console spends by hand), then the others ("Altre capacità"), in catalog order. group: "usable" or
// "other"; activation: the catalog's (azione, azione bonus, reazione, passiva, innesco…); species: a species trait.
const ACTIVATION_LABELS = Object.freeze({
  azione: "azione", azione_bonus: "azione bonus", reazione: "reazione", passiva: "passiva", innesco: "innesco",
  azione_attacco: "con l'attacco", contenitore_opzioni: "",
});
const activationLabel = (value) => {
  const raw = String(value || "").trim();
  return Object.hasOwn(ACTIVATION_LABELS, raw) ? ACTIVATION_LABELS[raw] : raw.replaceAll("_", " ");
};

export function pcAttackFeatureEntries(profile) {
  const entries = getEnabledClassFeatures(profile).filter((feature) => !feature.breath).map((feature) => {
    // A cost the console spends by hand (Spendi), a reaction it marks (Usa reazione) or clips it shows (Mostra animazione)
    // count as usable too.
    const usable = feature.id!==TOUCH && !pcAttackWeaponHint(feature,profile?.quickActions) && (pcAttackFeatureUsable(feature) || pcAttackFeatureSpendable(feature) || pcAttackFeatureReactable(feature)
      || isManualFeatureVisual(feature.id));
    const owner=powerClass(feature.id);
    return { key: `feature::${feature.id}`, tab: "features", actionId: "", spellId: "", featureId: feature.id,
      label: classFeatureDisplayNameWithParent(feature)+(owner?" · "+owner:""), mode: usable ? "activate" : "reference", group: usable ? "usable" : "other",
      activation: activationLabel(feature.activation?.primary), species: !!(feature.speciesId || feature.giftId),
      level: null, concentration: false, ritual: false, recordOnly: false, pinned: false };
  });
  return [...entries.filter((entry) => entry.group === "usable"), ...entries.filter((entry) => entry.group === "other")];
}

// The entry the console shows for this action and spell: the exact one, else the action's first entry.
export function pcAttackPickerEntryFor(entries, actionId, spellId = "") {
  const list = Array.isArray(entries) ? entries : [];
  return list.find((entry) => entry.actionId === actionId && entry.spellId === (spellId || ""))
    || list.find((entry) => entry.actionId === actionId)
    || null;
}

// The entry the console opens with: the one asked for (the ⚔ or 🪄 menu), else the attacker's last attack, else the
// first weapon attack, else the first entry. tab: only within that tab (the GM switched tab). attackOnly: only the
// entries the console resolves (the runtime loads an attack action).
export function pcAttackPickerDefault(entries, { actionId = "", spellId = "", lastAttack = null, tab = "", attackOnly = false } = {}) {
  const list = (Array.isArray(entries) ? entries : [])
    .filter((entry) => (!tab || entry.tab === tab) && (!attackOnly || entry.mode === "attack"));
  if (actionId) {
    const requested = pcAttackPickerEntryFor(list, actionId, spellId);
    if (requested) return requested;
  }
  const last = lastAttack?.quickActionId ? pcAttackPickerEntryFor(list, lastAttack.quickActionId, lastAttack.spellId || "") : null;
  return last || list[0] || null;
}

// The tabs that have at least one entry.
export function pcAttackPickerTabs(entries) {
  const list = Array.isArray(entries) ? entries : [];
  return PC_ATTACK_PICKER_TABS.filter((tab) => list.some((entry) => entry.tab === tab.id));
}
