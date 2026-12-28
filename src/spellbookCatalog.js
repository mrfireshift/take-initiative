// The spellbook read through the spell catalog: names, levels, what each spell can do from the card, and the
// spell quick actions that launch it. Loads spells-srd.js: import it only where the catalog is already loaded
// (the character sheet and the tracker), never from initiativeCards.js.
import { getQuickActionSpellOptions, getSpellCatalog, getSpellDefinition } from "./spells-srd.js";
import { ID } from "./constants.js";
import { theftGrants } from "./spellTheft.js";
import { PC_ATTACK_CANTRIPS } from "./pcAttackCantripCatalog.js";
import { PC_ATTACK_SPELLS, getPcAttackSpell } from "./pcAttackSpellCatalog.js";
import { QUICK_ACTION_VERSION, sanitizeQuickAction } from "./quickActionsCore.js";
import { SHAPECHANGER, THRALLS } from "./wizardOptions.js";
import { sanitizeSpellbook, spellbookAttackActionId, spellbookQuickActionId } from "./spellbookCore.js";
import { activeBardBook } from "./bardSpells.js";
import { wizardBookChoice } from "./wizardSpellUse.js";
import { spellbookCasters } from "./spellSlotCore.js";
import { spellPreparationClasses, spellPreparationLimit } from "./spellPreparationCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { subclassGrantedSpells } from "./subclassSpellsCatalog.js";
import { featGrantedSpells } from "./featCatalog.js";
import { pactSpells, warlockPact } from "./warlockPact.js";
import spellReferenceRuntime from "./spell-reference-it-runtime.json" with { type: "json" };

let launchOptionsById = null;

// How a spell quick action launches the spell: every catalog spell, recordOnly for the spells whose cast the plugin
// only records.
function launchOption(spellId) {
  if (!launchOptionsById) {
    launchOptionsById = new Map(getQuickActionSpellOptions().map((option) => [option.id, option]));
  }
  return launchOptionsById.get(spellId) || null;
}

// The cantrips the console has a say in: Create Bonfire is the spell panel's, whatever an action lists.
const ATTACK_CANTRIP_IDS = new Set(PC_ATTACK_CANTRIPS.filter((cantrip) => cantrip.delivery !== "panel").map((cantrip) => cantrip.spellId));
// The ones it resolves on their own: Booming Blade and Green-Flame Blade are woven into a melee weapon attack.
const PICKED_CANTRIP_IDS = new Set(PC_ATTACK_CANTRIPS.filter((cantrip) => !["panel", "weapon"].includes(cantrip.delivery)).map((cantrip) => cantrip.spellId));
const ATTACK_SPELL_IDS = new Set(PC_ATTACK_SPELLS.map((spell) => spell.spellId));

export function spellbookLevelTitle(level) {
  if (level === 0) return "Trucchetti";
  return Number.isInteger(level) && level > 0 ? `${level}° livello` : "Fuori catalogo";
}

// One spell of the book as the card shows it. An id the catalog no longer knows stays listed, so the GM can
// remove it, but it cannot be launched.
export function spellbookSpell(spellId) {
  const spell = getSpellDefinition(spellId);
  if (!spell) {
    return { id: spellId, label: spellId, level: null, concentration: false, launchable: false, automated: false, recordOnly: false, area: false, attackCantrip: false, attackSpell: false, targetMode: "selection", ritual: false };
  }
  const option = launchOption(spell.id);
  return {
    id: spell.id,
    label: spell.catalogLabel || spell.displayName || spell.name || spell.id,
    level: Number.isInteger(spell.level) ? spell.level : null,
    concentration: spell.concentration === true,
    launchable: !!option,
    automated: option?.automated === true,
    // The plugin records its cast, the slot it spends and a combat log entry; the table resolves it.
    recordOnly: option?.recordOnly === true,
    // A spell with a shape (sphere, cone...): it is placed on the map. The area console also hosts some
    // multi-target spells without a shape, such as Hold Person.
    area: !!spell.area,
    attackCantrip: ATTACK_CANTRIP_IDS.has(spell.id),
    // A leveled attack spell the attack console records with its slot (lotto L4).
    attackSpell: ATTACK_SPELL_IDS.has(spell.id),
    // A personal spell targets its caster; an area spell is placed in the panel, never on the caster.
    targetMode: spell.targetMode === "self" && option?.area !== true ? "self" : "selection",
    ritual: SRD_RITUAL_IDS.has(spell.id) || spell.italianReference?.ritual === true,
  };
}

const SRD_RITUAL_IDS = new Set(spellReferenceRuntime.ritualIds || []);

// The Italian reference of the SRD spells (466 KB): loaded on the first expanded spell, never with the catalog. With
// it, the texts of the supplement and PHB spells from the GM's private packs (compendio delle regole, fase 2): the
// bundle carries their facts only.
let spellReferenceSpells = null;
let spellReferenceLoading = null;
let privateTexts = new Map();

export function spellbookSpellReferenceLoaded() {
  return !!spellReferenceSpells;
}

// The packs this browser keeps; none when IndexedDB is unavailable or a pack cannot be read.
function loadPrivateTexts() {
  return Promise.all([import("./privatePackStore.js"), import("./privatePackCore.js")])
    .then(([store, core]) => store.createPrivatePackStore().all().then((packs) => core.privateSpellTexts(packs)))
    .catch(() => new Map());
}

export function loadSpellbookSpellReference() {
  spellReferenceLoading ||= Promise.all([import("./spellReferenceItData.js"), loadPrivateTexts()])
    .then(([module, texts]) => {
      privateTexts = texts;
      spellReferenceSpells = module.default?.spells || {};
    })
    .catch((error) => {
      spellReferenceLoading = null;
      throw error;
    });
  return spellReferenceLoading;
}

// The Italian text of a spell: the SRD reference file once loaded, or the reference a supplement spell carries with
// the text of its pack when the GM imported it.
function spellReference(spell) {
  const reference = spellReferenceSpells?.[spell?.id] || spell?.italianReference || null;
  if (!reference?.privateSource) return reference;
  const text = privateTexts.get(reference.privateTextId || spell.id);
  return text ? { ...reference, description: text.description, higherLevels: text.higherLevels } : reference;
}

// What the card shows when a spell is expanded: { school, castingTime, range, components, duration, description,
// higherLevels, missingText }; null for a spell without a reference, or before loadSpellbookSpellReference for an SRD
// spell. missingText is the manual whose private pack holds the text, when this browser has not imported it.
export function spellbookSpellDetails(spellId) {
  const reference = spellReference(getSpellDefinition(spellId));
  if (!reference) return null;
  const field = (name) => String(reference[name] ?? "").trim();
  return {
    school: field("school"),
    castingTime: field("castingTime"),
    range: field("range"),
    components: field("components"),
    duration: field("duration"),
    description: field("description"),
    higherLevels: field("higherLevels"),
    missingText: spellReferenceSpells && reference.privateSource && !field("description") ? reference.privateSource : "",
  };
}

// Ritual casting (PHB 2014): a wizard casts any ritual of the spellbook, even unprepared; a cleric or a druid the
// rituals it has prepared; a bard the rituals it knows. The other classes cannot, except the rituals of Ritual Caster's
// book (ritualOnly, lot F3b-4), whatever the class. spell: an entry of spellbookGroups.
export function spellbookRitualCastable(profile, spell) {
  if (!spell?.ritual || !spell.launchable || !spell.level) return false;
  if (spell.ritualOnly || totemRituals(profile).some(entry=>entry.spellId===spell.id)) return true;
  const pact = warlockPact(profile);
  if (pact.chain && spell.id === "find-familiar") return true;
  if (pact.book && (pactSpells(profile, spellbookSpell).some(g => g.spellId === spell.id)
    || (sanitizeSpellbook(profile.spellbook).spellIds.includes(spell.id)
      && (!pact.multiclass || pact.data.knownRituals?.includes(spell.id))))) return true;
  const classes = new Set((Array.isArray(profile?.characterBuild) ? profile.characterBuild : [])
    .filter((entry) => Number(entry?.level) > 0)
    .map((entry) => String(entry?.classId || "").trim()));
  if (spell.bookClass) {
    return spell.bookClass==="mago" || spell.bookClass==="bardo" ||
      (["chierico","druido"].includes(spell.bookClass) && spell.prepared);
  }
  // A shared book without an origin cannot certify that this ritual belongs to the wizard.
  if (classes.has("mago") && !spell.granted)
    return spellbookCasters(profile.characterBuild).length===1 && !!profile.spellbook?.spellIds?.includes(spell.id);
  if (classes.has("bardo") && !spell.granted && spellbookCasters(profile.characterBuild).length===1 &&
    profile.spellbook?.spellIds?.includes(spell.id)) return true;
  return (classes.has("chierico") || classes.has("druido")) && spell.prepared;
}

// The cantrip attack quick action that records this cantrip in the attack console, when the character has one: the
// sheet and the 🪄 menu open the console with it instead of casting the spell.
export function spellbookCantripAttackAction(quickActions, spellId) {
  if (!ATTACK_CANTRIP_IDS.has(spellId)) return null;
  return (Array.isArray(quickActions) ? quickActions : []).find((action) => (
    action?.kind === "attack"
    && action.source?.kind === "cantrip"
    && (!action.source.spellIds?.length || action.source.spellIds.includes(spellId))
  )) || null;
}

// The attack spell quick action that records this leveled spell in the attack console (lotto L4), when the character
// has one: like the cantrips, the sheet and the 🪄 menu open the console with it.
export function spellbookSpellAttackAction(quickActions, spellId) {
  if (!ATTACK_SPELL_IDS.has(spellId)) return null;
  return (Array.isArray(quickActions) ? quickActions : []).find((action) => (
    action?.kind === "attack"
    && action.source?.kind === "spell"
    && (!action.source.spellIds?.length || action.source.spellIds.includes(spellId))
  )) || null;
}

// The book grouped by level, cantrips first; spells outside the catalog last. preparing: the character prepares
// its spells (spellPreparationCore.js); then a spell of the book is prepared unless listed in unpreparedIds, and a
// cantrip always is. For the other casters every spell they know is ready. granted: the spells its subclasses give
// ([{ spellId, source }], subclassSpellsCatalog.js), listed with their source and always prepared. A grant with ritualOnly
// (Ritual Caster's ritual book, lot F3b-4 of docs/STUDIO_TALENTI.md) is cast only as a ritual: it never touches a spell
// the book holds or another source grants.
export function spellbookGroups(value, { preparing = false, granted = [] } = {}) {
  const { spellIds, pinnedIds, unpreparedIds = [], manualIds = [] } = sanitizeSpellbook(value);
  const pinned = new Set(pinnedIds);
  const manual = new Set(manualIds);
  const unprepared = new Set(preparing ? unpreparedIds : []);
  const grants = Array.isArray(granted) ? granted : [];
  const fullyGranted = new Set(grants.filter((entry) => !entry.ritualOnly).map((entry) => entry.spellId));
  const ritualOnly = new Set(grants.filter((entry) => entry.ritualOnly && !fullyGranted.has(entry.spellId) && !spellIds.includes(entry.spellId))
    .map((entry) => entry.spellId));
  const grantedBy = new Map(grants.filter((entry) => !entry.ritualOnly || ritualOnly.has(entry.spellId))
    .map((entry) => [entry.spellId, entry.source || "Sottoclasse"]));
  const groups = new Map();
  for (const spellId of [...spellIds, ...[...grantedBy.keys()].filter((id) => !spellIds.includes(id))]) {
    const entry = spellbookSpell(spellId);
    const spell = {
      ...entry,
      pinned: pinned.has(spellId),
      ...(manual.has(spellId) ? { manual: true } : {}),
      prepared: entry.level === 0 || grantedBy.has(spellId) || !unprepared.has(spellId),
      ...(grantedBy.has(spellId) ? { granted: grantedBy.get(spellId) } : {}),
      ...(ritualOnly.has(spellId) ? { ritualOnly: true } : {}),
    };
    const key = spell.level ?? 99;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(spell);
  }
  return Array.from(groups.entries())
    .sort(([left], [right]) => left - right)
    .map(([key, spells]) => ({
      level: key === 99 ? null : key,
      title: spellbookLevelTitle(key === 99 ? null : key),
      spells: spells.sort((left, right) => left.label.localeCompare(right.label, "it")),
    }));
}

// launchMode "auto" applies the spell when nothing needs the GM (it falls back to the panel otherwise);
// "review" always opens the panel, where slot level, targets and choices are set. cost "free" casts it without a
// slot, as a ritual.
export function spellbookQuickAction(spellId, { launchMode = "auto", cost = "slot" } = {}) {
  const spell = spellbookSpell(spellId);
  if (!spell.launchable) return null;
  return sanitizeQuickAction({
    version: QUICK_ACTION_VERSION,
    id: spellbookQuickActionId(spell.id),
    label: spell.label,
    kind: "spell",
    spellId: spell.id,
    targetMode: spell.targetMode,
    slotLevel: null,
    turns: null,
    applyAutomations: true,
    launchMode,
    cost,
  });
}

// BA6a. Keep a second class's normal cast available when the same spell is in its book.
function totemRituals(profile) {
  const path="barbaro-cammino-del-combattente-totemico";
  if (!Array.isArray(profile?.characterBuild) || !profile.characterBuild.some(c=>c?.subclassId===path && c.level>=3)) return [];
  return getEnabledClassFeatures(profile).flatMap(feature=>{
    const spells=feature.id===path+"-cercatore-di-spiriti"?["speak-with-animals","phb2014-percezione-delle-bestie"]:
      feature.id===path+"-viandante-spirituale"?["commune-with-nature"]:[];
    return spells.map(spellId=>({spellId,source:feature.name,ritualOnly:true}));
  });
}

// A school can add a spell to the book without preparing it. Derive a
// missing entry on read. Saving the preparation writes an ordinary spell.
export function wizardSchoolBook(profile,book=profile?.spellbook) {
  const wizard=profile?.characterBuild?.find?.(c=>c.classId==="mago");
  const school=wizard?.subclassId;
  const grant=school==="mago-scuola-di-negromanzia" && wizard.level>=6 ? THRALLS
    : school==="mago-scuola-di-trasmutazione" && wizard.level>=10 ? SHAPECHANGER : null;
  if (!grant) return book;
  const id=grant===THRALLS ? "animate-dead" : "polymorph";
  if (book?.spellIds?.includes(id) || !getEnabledClassFeatures(profile).some(f=>f.id===grant)) return book;
  const clean=sanitizeSpellbook(book);
  return sanitizeSpellbook({...clean,spellIds:[...clean.spellIds,id],unpreparedIds:[...(clean.unpreparedIds || []),id],
    classBySpell:{...clean.classBySpell,[id]:"mago"}});
}

// The book of a profile, with its prepared spells when the character prepares them.
export function spellbookGroupsForProfile(profile) {
  const casters=spellbookCasters(profile?.characterBuild);
  const preparing=spellPreparationClasses(profile?.characterBuild);
  const book=wizardSchoolBook(profile,activeBardBook(profile));
  const groups=spellbookGroups(book, {
    preparing: preparing.length>0,
    // The subclass's spells, and those a feat lets cast with the slots too (Fey Touched's Misty Step: lot F3a).
    granted: [...theftGrants(profile), ...subclassGrantedSpells(profile), ...featGrantedSpells(profile), ...pactSpells(profile, spellbookSpell), ...totemRituals(profile)],
  });
  const origins=book?.classBySpell;
  if (origins) for (const {spells} of groups) for (const spell of spells) {
    const origin=origins[spell.id];
    if (spell.granted || !casters.includes(origin)) continue;
    spell.bookClass=origin;
    if (!preparing.some(c=>c.classId===origin)) {
      spell.known=true;
      spell.prepared=true;
    }
  }
  if (profile?.spellbook?.mastery || profile?.spellbook?.signature) {
    for (const spell of groups.flatMap(group=>group.spells)) {
      if (spell.granted) continue;
      const choice=wizardBookChoice(profile,spell.id,spell.level);
      if (choice?.mastery) spell.mastery=true;
      if (choice?.signature) {
        spell.signature=choice.signature;
        spell.prepared=true;
      }
    }
  }
  return groups;
}

// The attack the console resolves a book's spells with when the card has no action for them: built from the book and never
// stored, as a breath weapon from its trait. kind by id (spellbookAttackActionId); only what the character can cast today; null
// when the book has none. The attack core's sanitizer reads it like an action saved by hand.
export function spellbookAttackAction(profile, actionId) {
  const kind = ["cantrip", "spell"].find((entry) => spellbookAttackActionId(entry) === actionId);
  if (!kind) return null;
  const table = kind === "cantrip" ? PICKED_CANTRIP_IDS : ATTACK_SPELL_IDS;
  const spellIds = spellbookGroupsForProfile(profile).flatMap((group) => group.spells)
    .filter((spell) => spell.prepared && table.has(spell.id)).map((spell) => spell.id);
  if (!spellIds.length) return null;
  return sanitizeQuickAction({ version: QUICK_ACTION_VERSION, id: actionId, kind: "attack",
    label: kind === "cantrip" ? "Trucchetto" : "Incantesimi d'attacco", source: { kind, spellIds } });
}

// The action that records this spell of the book in the console: the card's own, else the one built from the book.
export function spellbookAttackActionFor(profile, spellId) {
  const own = spellbookCantripAttackAction(profile?.quickActions, spellId) || spellbookSpellAttackAction(profile?.quickActions, spellId);
  if (own) return own;
  const kind = PICKED_CANTRIP_IDS.has(spellId) ? "cantrip" : ATTACK_SPELL_IDS.has(spellId) ? "spell" : "";
  const built = kind ? spellbookAttackAction(profile, spellbookAttackActionId(kind)) : null;
  return built?.source?.spellIds?.includes(spellId) ? built : null;
}

// The release of a readied spell (lot T6d of docs/STUDIO_AZIONI_DI_TURNO.md, decision P6): in the attack console when
// the character records the spell there (the card's action or the book's), as the sheet casts it; null sends it to the
// spell panel (lot T6c). Vampiric Touch (its touches follow a cast of the spell panel) and the cantrips woven into a
// weapon attack stay in the panel. profile: the token's initiativeCard.
export function readiedReleaseAttackAction(profile, spellId) {
  const id = String(spellId || "").trim();
  if (getPcAttackSpell(id)?.fromActiveSpell) return null;
  if (ATTACK_CANTRIP_IDS.has(id) && !PICKED_CANTRIP_IDS.has(id)) return null;
  return spellbookAttackActionFor(profile, id);
}

// The spells a caster keeps active with its concentration (its token's metadata).
export function spellbookActiveSpellIds(meta) {
  const entries = meta?.[`${ID}/concentration`];
  return entries && typeof entries === "object" ? Object.values(entries).map((entry) => entry?.spellId).filter(Boolean) : [];
}

// A spell cast from the panel whose attacks the console records (Vampiric Touch): until it is active there is nothing to record,
// only a cast to launch.
export function spellbookAttackWaitsForCast(spellId, activeSpellIds = []) {
  return getPcAttackSpell(spellId)?.fromActiveSpell === true && !activeSpellIds.includes(spellId);
}

// How many spells the character has prepared, against its limit: { preparing, prepared, limit, classes }.
// Cantrips and the spells of the subclass do not count; limit is null when a modifier is missing on the sheet.
export function spellbookPreparation(profile) {
  const classes = spellPreparationClasses(profile?.characterBuild, profile?.abilityModifiers);
  if (!classes.length) return { preparing: false, prepared: 0, limit: null, classes };
  const spells = spellbookGroupsForProfile(profile)
    .flatMap((group) => group.spells)
    .filter((spell) => spell.level && spell.prepared && !spell.granted && !spell.known && !spell.signature);
  const shared = spellbookCasters(profile.characterBuild).length>1;
  const detail = {};
  if (shared) {
    for (const entry of classes) entry.prepared=spells.filter(s=>s.bookClass===entry.classId).length;
    detail.unassigned=spells.filter(s=>!s.bookClass).length;
    detail.over=classes.some(c=>c.limit!==null && c.prepared>c.limit);
  }
  return {
    preparing: true,
    ...detail,
    prepared: spells.length,
    limit: spellPreparationLimit(profile?.characterBuild, profile?.abilityModifiers),
    classes,
  };
}

// The spells the card can cast now, by level, favourites first in each level, then by name: launchable and,
// for a character who prepares, prepared.
function launchableBookGroups(profile) {
  return spellbookGroupsForProfile(profile)
    .map((group) => ({
      ...group,
      spells: group.spells.filter((spell) => spell.launchable && spell.prepared)
        .sort((left, right) => Number(right.pinned) - Number(left.pinned)),
    }))
    .filter((group) => group.spells.length);
}

// The tracker card's actions: the profile's own, then every launchable spell of the book, which the 🪄 launcher
// lists (trackerQuickActions.js tells them apart by their id).
export function spellbookTrackerQuickActions(profile) {
  const quickActions = Array.isArray(profile?.quickActions) ? profile.quickActions : [];
  // A ritual of Ritual Caster's book (lot F3b-4) is cast as a ritual, with no slot, and says so.
  const bookActions = launchableBookGroups(profile)
    .flatMap((group) => group.spells.map((spell) => {
      if (!spell.ritualOnly) return spellbookQuickAction(spell.id);
      const action = spellbookQuickAction(spell.id, { cost: "free" });
      return action ? { ...action, label: `${action.label} (rituale)` } : null;
    }))
    .filter(Boolean);
  return bookActions.length ? [...quickActions, ...bookActions] : quickActions;
}

// The sections of the 🪄 menu: the favourites at its top, then one submenu per level ({ title, actionIds }).
export function spellbookMenuSections(profile) {
  const groups = launchableBookGroups(profile);
  const favourites = groups.flatMap((group) => group.spells.filter((spell) => spell.pinned));
  return [
    ...(favourites.length ? [{
      title: "Preferiti",
      inline: true,
      actionIds: favourites.map((spell) => spellbookQuickActionId(spell.id)),
    }] : []),
    ...groups.map((group) => ({
      title: group.title,
      actionIds: group.spells.map((spell) => spellbookQuickActionId(spell.id)),
    })),
  ];
}

let searchOptions = null;

// Every catalog spell, for the editor's search field.
export function spellbookSearchOptions() {
  if (!searchOptions) {
    searchOptions = getSpellCatalog()
      .map((spell) => ({
        id: spell.id,
        label: spell.catalogLabel || spell.displayName || spell.name || spell.id,
        level: spell.level,
      }))
      .sort((left, right) => left.label.localeCompare(right.label, "it"));
  }
  return searchOptions;
}
