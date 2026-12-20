// A monster's stat block in the character sheet's import (attacchi dei mostri, lotto 4): its actions become the card's
// attacks with the monster's fields (quickActionsCore.js), its Multiattack the card's monster profile, its hit points
// a value the tracker sets (lotto 5). The block's other keys (AC, abilities, saves, defenses) are the character sheet's
// (characterSheetImportCore.js), which calls this module. Names in Italian or English; what is not recognised is
// reported, never guessed. Distances in feet, as stat blocks print them ("10 ft", 10), or in metres ("3 m").
import { MAX_QUICK_ACTION_ATTACKS, MAX_QUICK_ACTION_ATTACK_NOTE, sanitizeQuickAction } from "./quickActionsCore.js";
import { MAX_MONSTER_MULTIATTACK, MONSTER_PROFILE_SOURCES } from "./monsterProfileCore.js";

// The conditions a failed save applies: the names of CONDITION_LIST (conditions.js), kept here so the import does not
// load the tracker's condition module; English and the usual Italian forms too.
const CONDITION_ALIASES = Object.freeze({
  Accecato: ["blinded", "accecata"],
  Affascinato: ["charmed", "affascinata"],
  Afferrato: ["grappled", "afferrata"],
  Assordato: ["deafened", "assordata"],
  Avvelenato: ["poisoned", "avvelenata"],
  Incapacitato: ["incapacitated", "incapacitata"],
  Invisibile: ["invisible"],
  Paralizzato: ["paralyzed", "paralysed", "paralizzata"],
  Pietrificato: ["petrified", "pietrificata"],
  "Privo di sensi": ["unconscious", "priva di sensi"],
  Prono: ["prone", "prona"],
  Spaventato: ["frightened", "spaventata"],
  Stordito: ["stunned", "stordita"],
  Trattenuto: ["restrained", "trattenuta"],
});
export const MONSTER_IMPORT_CONDITIONS = Object.freeze(Object.keys(CONDITION_ALIASES));

const AREA_ALIASES = Object.freeze({
  cone: ["cone", "cono"], line: ["line", "linea"], sphere: ["sphere", "sfera", "radius", "raggio", "emanation", "emanazione"],
  cube: ["cube", "cubo"], cylinder: ["cylinder", "cilindro"], target: ["target", "targets", "bersaglio", "bersagli", "creature", "creatura"],
});

function key(value) {
  return String(value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function text(value) {
  return typeof value === "string" || typeof value === "number" ? String(value).replace(/\r\n?/g, "\n").trim() : "";
}

const CONDITION_BY_KEY = new Map(Object.entries(CONDITION_ALIASES).flatMap(([name, aliases]) => [name, ...aliases].map((alias) => [key(alias), name])));

// A condition's name in the tracker (English or Italian in, CONDITION_LIST's name out), or "".
export function monsterImportConditionName(value) {
  return CONDITION_BY_KEY.get(key(value)) || "";
}

// The pill of a failure that is no condition of the book (decision D12): the action's name, without its "(bonus action)".
export function monsterEffectPillName(label) {
  return String(label || "").replace(/\s*\((?:bonus action|azione bonus)\)\s*$/i, "").trim() || String(label || "");
}
const AREA_BY_KEY = new Map(Object.entries(AREA_ALIASES).flatMap(([shape, aliases]) => aliases.map((alias) => [key(alias), shape])));

// "+7", 7, "7" -> 7; else null.
function integer(value) {
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value) : null;
  const match = text(value).match(/^([+\-−]?)\s*(\d+)$/);
  if (!match) return null;
  return ["-", "−"].includes(match[1]) ? -Number(match[2]) : Number(match[2]);
}

// 10, "10 ft", "10 piedi" -> 10 feet; "3 m", "4,5 m" -> 10 and 15 feet (1,5 m every 5 feet); else null.
export function monsterImportFeet(value) {
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? Math.round(value) : null;
  const match = text(value).toLowerCase().replace(",", ".").match(/^(\d+(?:\.\d+)?)\s*(ft|feet|foot|piedi|piede|m|metri|metro)?\.?$/);
  if (!match) return null;
  const amount = Number(match[1]);
  return ["m", "metri", "metro"].includes(match[2]) ? Math.round((amount / 1.5) * 5) : Math.round(amount);
}

// "5", 5, "5-6", "5–6", "Ricarica 5–6" -> 5; else null.
function rechargeOf(value) {
  if (value === undefined || value === null || value === "") return null;
  const match = text(value).match(/(\d)(?:\s*[-–]\s*6)?\s*$/);
  return match ? Number(match[1]) : null;
}

// 3, "3", "3/day", "3/giorno" -> 3; else null.
function usesOf(value) {
  if (value === undefined || value === null || value === "") return null;
  const match = text(value).match(/^(\d+)\s*(?:\/\s*(?:day|giorno|g))?$/i);
  return match ? Number(match[1]) : null;
}

function isMultiattack(entry) {
  return /^(multiattack|multiattacco|attacco multiplo)$/i.test(text(entry?.name ?? entry?.label ?? entry?.nome));
}

/**
 * The actions of a monster's block (data.actions, or data.azioni): { attacks, multiattack, manual }. attacks are attack
 * drafts without an id, for the card editor; multiattack the text of data.multiattack or of a "Multiattack" action;
 * manual the names of the actions with neither damage nor save (for the table). resolveDamageType and resolveAbility
 * are the sheet import's (Italian or English names); unresolved collects what was not recognised.
 */
export function importedMonsterActions(data, { resolveDamageType, resolveAbility, unresolved = [] } = {}) {
  const source = Array.isArray(data?.actions ?? data?.azioni) ? data.actions ?? data.azioni : [];
  const attacks = [];
  const manual = [];
  let multiattack = text(data?.multiattack ?? data?.multiattacco);
  for (const entry of source) {
    if (!entry || typeof entry !== "object") {
      unresolved.push("un'azione non valida");
      continue;
    }
    const label = text(entry.name ?? entry.label ?? entry.nome).slice(0, 80);
    const note = text(entry.note ?? entry.nota ?? entry.text ?? entry.testo);
    if (isMultiattack(entry)) {
      if (!multiattack) multiattack = note;
      continue;
    }
    if (!label) {
      unresolved.push("un'azione senza nome");
      continue;
    }
    const result = monsterAttackDraft(entry, label, note, { resolveDamageType, resolveAbility, unresolved });
    if (result) attacks.push(result);
    else manual.push(label);
  }
  if (attacks.length > MAX_QUICK_ACTION_ATTACKS) unresolved.push(`${attacks.length - MAX_QUICK_ACTION_ATTACKS} azioni oltre il limite di ${MAX_QUICK_ACTION_ATTACKS} attacchi`);
  if (manual.length) unresolved.push(`azioni senza danni né tiro salvezza, da gestire al tavolo: ${manual.join(", ")}`);
  if (multiattack.length > MAX_MONSTER_MULTIATTACK) unresolved.push(`multiattacco tagliato a ${MAX_MONSTER_MULTIATTACK} caratteri`);
  return { attacks: attacks.slice(0, MAX_QUICK_ACTION_ATTACKS), multiattack: multiattack.slice(0, MAX_MONSTER_MULTIATTACK), manual };
}

// One action as an attack draft, or null when it has neither damage nor a save (nothing the console can register).
function monsterAttackDraft(entry, label, note, { resolveDamageType, resolveAbility, unresolved }) {
  const where = `«${label}»`;
  const rawDamage = Array.isArray(entry.damage ?? entry.danni ?? entry.components) ? entry.damage ?? entry.danni ?? entry.components : [];
  const components = [];
  for (const component of rawDamage) {
    const type = resolveDamageType(component?.type ?? component?.tipo);
    if (!type) {
      unresolved.push(`${where}: tipo di danno "${text(component?.type ?? component?.tipo)}"`);
      continue;
    }
    const formula = text(component.formula ?? component.dice ?? component.dadi).replace(/\s+/g, "");
    components.push({ type, ...(formula ? { formula } : {}) });
  }
  const save = entry.save ?? entry.ts;
  const attack = entry.attack ?? entry.attacco;
  const fields = { label, kind: "attack", id: "import", components };
  const hasAttack = !!attack && typeof attack === "object";
  // An attack whose hit asks for a save too (Ghoul, Giant Spider): the attack is registered, the save stays at the
  // table (phase 1b), in the action's note.
  if (hasAttack && save && typeof save === "object") unresolved.push(`${where}: il tiro salvezza al colpo resta da gestire al tavolo`);
  if (!hasAttack && save && typeof save === "object") {
    const ability = resolveAbility(save.ability ?? save.caratteristica);
    const dc = integer(save.dc ?? save.cd);
    if (!ability) unresolved.push(`${where}: caratteristica del tiro salvezza "${text(save.ability ?? save.caratteristica)}"`);
    if (dc === null) unresolved.push(`${where}: CD del tiro salvezza mancante`);
    Object.assign(fields, { save: ability, saveDC: dc, saveHalf: save.half === true || save.meta === true });
    const area = monsterArea(entry.area, where, unresolved);
    if (area) fields.area = area;
    const condition = text(entry.onFail?.condition ?? entry.seFallito?.condizione);
    // A failure that is no condition of the book ("dazed", "subtract 1d4…", decision D12 of
    // STUDIO_IMPORT_STATBLOCK_TESTO.md): a pill with the action's name, its text the pill's description.
    const effect = text(entry.onFail?.effect ?? entry.seFallito?.effetto);
    if (condition) {
      const name = CONDITION_BY_KEY.get(key(condition));
      if (name) fields.onFail = { condition: name, ...monsterFailureTiming(entry.onFail, where, unresolved) };
      else unresolved.push(`${where}: condizione "${condition}"`);
    } else if (effect) {
      fields.onFail = { condition: monsterEffectPillName(label), effect: effect.slice(0, 400), ...monsterFailureTiming(entry.onFail, where, unresolved) };
    }
    const immuneHours = integer(entry.immuneHours);
    if (immuneHours !== null && immuneHours > 0) fields.immuneHours = immuneHours;
  } else if (hasAttack) {
    const bonus = integer(attack.bonus ?? attack.toHit);
    if (bonus === null) unresolved.push(`${where}: bonus al tiro per colpire mancante`);
    const reach = monsterImportFeet(attack.reach ?? attack.portata);
    const range = attack.range && typeof attack.range === "object" ? attack.range : null;
    const normal = monsterImportFeet(range?.normal ?? range?.normale);
    const long = monsterImportFeet(range?.long ?? range?.lunga);
    const kind = key(attack.type ?? attack.tipo ?? (typeof attack.range === "string" ? attack.range : ""));
    Object.assign(fields, {
      range: ["ranged", "distanza", "a distanza"].includes(kind) || (!["melee", "mischia"].includes(kind) && normal !== null && reach === null) ? "ranged" : "melee",
      ...(bonus !== null ? { attackBonus: bonus } : {}),
      ...(reach !== null ? { reachFeet: reach } : {}),
      ...(normal !== null ? { rangeFeet: { normal, ...(long !== null ? { long } : {}) } } : {}),
      // A magic weapon or a spell attack (lotto M5): ✦ Magica in the console.
      ...(entry.spellAttack === true ? { spellAttack: true } : {}),
      ...(entry.magical === true || entry.magica === true ? { magical: true } : {}),
    });
    const onHit = monsterHitEffects(entry.onHit, where, unresolved, { resolveDamageType, resolveAbility });
    if (onHit) fields.onHit = onHit;
  } else if (!components.length) return null;
  const recharge = rechargeOf(entry.recharge ?? entry.ricarica);
  if (recharge !== null) fields.recharge = recharge;
  const uses = usesOf(entry.uses ?? entry.usi ?? entry.perDay);
  if (uses !== null) fields.uses = uses;
  if (note) fields.note = note.slice(0, MAX_QUICK_ACTION_ATTACK_NOTE);
  if (note.length > MAX_QUICK_ACTION_ATTACK_NOTE) unresolved.push(`${where}: nota tagliata a ${MAX_QUICK_ACTION_ATTACK_NOTE} caratteri`);
  const action = sanitizeQuickAction(fields);
  if (!action) {
    unresolved.push(`${where}: né danni validi né un tiro salvezza con condizione`);
    return null;
  }
  // A value the model drops (a DC 40, a recharge 7) is a value the block got wrong: the GM hears about it.
  for (const [field, labelText] of [["recharge", "ricarica"], ["uses", "usi al giorno"], ["attackBonus", "bonus al tiro"], ["saveDC", "CD del tiro salvezza"]]) {
    if (field === "saveDC" && !fields.save) continue;
    if (fields[field] !== undefined && fields[field] !== null && action[field] === undefined) unresolved.push(`${where}: ${labelText} non valido`);
  }
  const { id: _id, ...draft } = action;
  return draft;
}

// { shape, size, width, targets }: a cone, line, sphere, cube or cylinder of size feet, or up to targets creatures.
function monsterArea(value, where, unresolved) {
  if (!value || typeof value !== "object") return null;
  const raw = text(value.shape ?? value.forma);
  const shape = AREA_BY_KEY.get(key(raw));
  if (!shape) {
    unresolved.push(`${where}: forma dell'area "${raw}"`);
    return null;
  }
  if (shape === "target") return { shape, maxTargets: integer(value.targets ?? value.maxTargets ?? value.bersagli) ?? 1 };
  const sizeFeet = monsterImportFeet(value.size ?? value.sizeFeet ?? value.misura);
  if (sizeFeet === null) {
    unresolved.push(`${where}: misura dell'area mancante`);
    return null;
  }
  const widthFeet = monsterImportFeet(value.width ?? value.widthFeet ?? value.larghezza);
  // Where it starts and who it takes (fase 5, lotto 1): "self" or "point"; "of its choice".
  const origin = ({ self: "self", mostro: "self", point: "point", punto: "point" })[key(value.origin ?? value.origine)] || "";
  return { shape, sizeFeet, ...(shape === "line" && widthFeet !== null ? { widthFeet } : {}), ...(origin ? { origin } : {}),
    ...(value.choice === true || value.scelta === true ? { choice: true } : {}) };
}

// What a hit adds (fase 5, lotto 4), as the 5eTools adapter writes it: save { ability, dc, half, damage, conditions,
// duration, repeat }, grapple { escapeDC, conditions: the ones while held }, prone, pushFeet, conditions and their duration (the 2024 "has
// the Poisoned condition until …", fase 3 lotto 6). The plugin's names.
function monsterHitEffects(value, where, unresolved, { resolveDamageType, resolveAbility }) {
  if (!value || typeof value !== "object") return null;
  const save = value.save && typeof value.save === "object" ? value.save : null;
  const conditions = (Array.isArray(save?.conditions) ? save.conditions : []).map((entry) => {
    const name = CONDITION_BY_KEY.get(key(entry));
    if (!name) unresolved.push(`${where}: condizione al colpo "${text(entry)}"`);
    return name;
  }).filter(Boolean);
  const timing = save ? monsterFailureTiming({ duration: save.duration, repeat: save.repeat }, where, unresolved) : {};
  const savePart = save ? { ability: resolveAbility(save.ability), dc: integer(save.dc), ...(save.half === true ? { half: true } : {}),
    damage: (Array.isArray(save.damage) ? save.damage : []).map((entry) => ({ type: resolveDamageType(entry?.type), formula: text(entry?.formula) }))
      .filter((entry) => entry.type),
    ...(conditions.length ? { onFail: { condition: conditions[0], ...(conditions.length > 1 ? { also: conditions.slice(1) } : {}), ...timing } } : {}) } : null;
  const held = (Array.isArray(value.grapple?.conditions) ? value.grapple.conditions : []).map((entry) => CONDITION_BY_KEY.get(key(entry)));
  const escapeDC = integer(value.grapple?.escapeDC);
  // The conditions the hit gives by itself (fase 3, lotto 6), with their duration.
  const direct = (Array.isArray(value.conditions) ? value.conditions : []).map((entry) => {
    const name = CONDITION_BY_KEY.get(key(entry));
    if (!name) unresolved.push(`${where}: condizione al colpo "${text(entry)}"`);
    return name;
  }).filter(Boolean);
  const directTiming = direct.length ? monsterFailureTiming({ duration: value.duration }, where, unresolved) : {};
  const effects = {
    ...(savePart?.ability && savePart.dc ? { save: savePart } : {}),
    ...(direct.length ? { apply: { condition: direct[0], ...(direct.length > 1 ? { also: direct.slice(1) } : {}), ...directTiming } } : {}),
    ...(escapeDC ? { grapple: { escapeDC, ...(held.includes("Trattenuto") ? { restrained: true } : {}) } } : {}),
    ...(value.prone === true ? { prone: true } : {}),
    ...(integer(value.pushFeet) ? { pushFeet: integer(value.pushFeet) } : {}),
  };
  return Object.keys(effects).length ? effects : null;
}

// How long a failure lasts (fase 5, lotto 3): more conditions ("also"), "duration": { rounds } or { until, anchor },
// "repeat": { timing, ends } (only a repeated save that ends it is kept), as the 5eTools adapter writes them.
function monsterFailureTiming(value, where, unresolved) {
  const also = (Array.isArray(value?.also) ? value.also : []).map((entry) => {
    const name = CONDITION_BY_KEY.get(key(entry));
    if (!name) unresolved.push(`${where}: condizione "${text(entry)}"`);
    return name;
  }).filter(Boolean);
  const duration = value?.duration && typeof value.duration === "object" ? value.duration : {};
  const rounds = integer(duration.rounds ?? value?.rounds);
  const until = ["turn-end", "turn-start"].includes(duration.until) ? duration.until : "";
  const repeat = value?.repeat && typeof value.repeat === "object" ? value.repeat : null;
  return {
    ...(also.length ? { also } : {}),
    ...(rounds !== null && rounds > 0 ? { rounds } : {}),
    ...(until ? { until, anchor: duration.anchor === "source" ? "source" : "target" } : {}),
    ...(repeat?.ends === true && ["turn-end", "turn-start"].includes(repeat.timing) ? { repeat: repeat.timing } : {}),
  };
}

// The block's hit points, for the tracker (lotto 5): { average, formula }, or null.
export function importedMonsterHitPoints(data) {
  const value = data?.hitPoints ?? data?.hp ?? data?.puntiFerita ?? data?.pf;
  const source = value && typeof value === "object" ? value : { average: value };
  const average = integer(source.average ?? source.media ?? source.value);
  if (average === null || average < 1 || average > 9999) return null;
  const formula = text(source.formula ?? source.dadi).replace(/\s+/g, "").slice(0, 24);
  return { average, ...(formula ? { formula } : {}) };
}

// A block is a monster's when it says so ("kind": "monster") or carries a monster's actions.
export function isMonsterStatblock(data) {
  return key(data?.kind ?? data?.tipo) === "monster" || key(data?.kind ?? data?.tipo) === "mostro"
    || Array.isArray(data?.actions) || Array.isArray(data?.azioni);
}

// The monster the block came from ("Goblin|MM" for 5eTools), or "". A block with its full text (lotto 4b) and no ref is
// known by its name: "Capo goblin|testo".
export function monsterImportRef(data) {
  const ref = text(data?.ref).slice(0, 120);
  if (ref) return ref;
  const name = text(data?.name ?? data?.nome).slice(0, 80);
  return name && typeof data?.text === "string" && data.text.trim() ? `${name}|testo` : "";
}

export function monsterImportSource(data) {
  const source = key(data?.source ?? data?.fonte);
  return MONSTER_PROFILE_SOURCES.includes(source) ? source : "manual";
}
