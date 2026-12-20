// 5eTools' JSON of a monster (attacchi dei mostri, fase 2, lotto 1): read into the stat block format of phase 1
// (monsterStatblockImportCore.js, docs/IMPORT_SCHEDA.md), which the sheet's import then reads as any other block, so no
// rule lives twice. Pure. The plugin ships no 5eTools data: the GM brings it.
// The 2014 data by default: a 2024 block ({@atkr}, {@actSave}, the 2025 Monster Manual) is refused, as the plugin's
// rules are the 2014 ones, unless the GM turned on the 2024 stat blocks (fase 3, lotto 6: allow2024); even then they
// are played with the plugin's 2014 rules, and the report says so. What the adapter cannot read becomes the action's
// note or a line of the report, never a guess.
import { monsterImportConditionName } from "./monsterStatblockImportCore.js";
import { damageTypeLabel, nonmagicalDefenseText } from "./damageDefensesCore.js";
import { fiveToolsTokenPath } from "./fiveToolsArchiveCore.js";
import { spellSlotMaximums } from "./spellSlotCore.js";
import { FAILURE_SENTENCE, SAVE_HALF, fiveTools2024TagText, monsterActionAreaOrigin, monsterActionDuration, monsterHitEffects, monsterSave2024, monsterSaveEffects } from "./monsterActionHeuristicsCore.js";

const ABILITY_BY_NAME = Object.freeze({ strength: "str", dexterity: "dex", constitution: "con", intelligence: "int", wisdom: "wis", charisma: "cha" });
const SOURCES_2024 = new Set(["XMM", "XPHB", "XDMG"]);
const TAGS_2024 = /\{@(?:atkr|actSave|actSaveFail|actSaveSuccess|actSaveSuccessOrFail|actTrigger|actResponse)\b/;
const ATTACK_LABELS = Object.freeze({ mw: "Melee Weapon Attack", rw: "Ranged Weapon Attack", ms: "Melee Spell Attack", rs: "Ranged Spell Attack",
  "mw,rw": "Melee or Ranged Weapon Attack", "ms,rs": "Melee or Ranged Spell Attack" });
const MAX_NOTE = 280;
const DAMAGE = String.raw`(\d+) \(\{@damage ([^}]+)\}\) (\w+) damage|(\d+) (\w+) damage`;

// One monster, a list of monsters or a bestiary/homebrew file ({ "monster": [...] }): the monsters in it, or [].
export function fiveToolsMonsters(value) {
  const list = Array.isArray(value?.monster) ? value.monster : Array.isArray(value) ? value : value && typeof value === "object" ? [value] : [];
  return list.filter((monster) => monster && typeof monster === "object" && typeof monster.name === "string" && typeof monster.source === "string");
}

// 5eTools' data rather than the plugin's own block: a bestiary file, or monsters with a source and 5eTools' fields.
export function isFiveToolsData(value) {
  if (Array.isArray(value?.monster)) return true;
  const monsters = fiveToolsMonsters(value);
  return monsters.length > 0 && monsters.every((monster) => monster.kind === undefined
    && (Array.isArray(monster.ac) || Array.isArray(monster.action) || Array.isArray(monster.trait) || monster._copy || typeof monster.hp === "object"));
}

export function isFiveTools2024(monster) {
  return SOURCES_2024.has(String(monster?.source || "")) || TAGS_2024.test(JSON.stringify(monster || {}));
}

// 5eTools' inline tags as plain text: "{@condition frightened}" → "frightened", "{@dc 13}" → "DC 13", "{@hit 4}" → "+4".
export function fiveToolsPlainText(value) {
  return String(value ?? "").replace(/\{@(\w+)(?: ([^}]*))?\}/g, (_, tag, body = "") => {
    const parts = body.split("|");
    // The 2024 tags (fase 3, lotto 6), as the 2025 Monster Manual prints them.
    const printed2024 = fiveTools2024TagText(tag, parts);
    if (printed2024 !== null) return printed2024;
    if (tag === "atk") return `${ATTACK_LABELS[parts[0]] || "Attack"}:`;
    if (tag === "hit") return `${Number(parts[0]) >= 0 ? "+" : ""}${parts[0]}`;
    if (tag === "h") return "Hit: ";
    if (tag === "dc") return `DC ${parts[0]}`;
    if (tag === "recharge") return `(Recharge ${parts[0] ? `${parts[0]}–6` : "6"})`;
    // {@chance 50|50 percent|…}: the second part is what the book prints; {@quickref name|source|chapter|index|text}.
    if (tag === "chance") return parts[1] || `${parts[0]} percent`;
    if (tag === "quickref" || tag === "filter") return parts[4] || parts[0];
    return parts[2] || parts[0];
  }).replace(/\s+/g, " ").trim();
}

// An action's entries as one text: its strings, and the strings of its lists' items.
function entriesText(entries) {
  return (Array.isArray(entries) ? entries : [entries]).map((entry) => {
    if (typeof entry === "string") return entry;
    if (entry?.type === "list") return (entry.items || []).map((item) => (typeof item === "string" ? item : `${item.name || ""}. ${entriesText(item.entry ?? item.entries)}`)).join(" ");
    if (entry?.entries || entry?.entry) return entriesText(entry.entries ?? entry.entry);
    return "";
  }).filter(Boolean).join(" ");
}

function note(text) {
  const plain = fiveToolsPlainText(text).replace(/^[.,;]\s*/, "").trim();
  if (!plain || /^[.,;]?$/.test(plain)) return "";
  return plain.length > MAX_NOTE ? `${plain.slice(0, MAX_NOTE - 1).trimEnd()}…` : plain;
}

// The damage at the start of a hit: "19 (2d10 + 8) piercing damage plus 7 (2d6) fire damage"; also "1 piercing damage".
function hitDamage(text) {
  const components = [];
  let rest = text;
  // "17 (2d8 + 8) bludgeoning, or 19 (2d10 + 8) bludgeoning damage if used with two hands": the one-handed damage
  // without its "damage" (Zariel's Matalotok), the same groups as DAMAGE's first form.
  const first = rest.match(new RegExp(`^(?:${DAMAGE})`))
    || rest.match(/^(\d+) \(\{@damage ([^}]+)\}\) (\w+)(?=, or \d+ \(\{@damage [^}]+\}\) \3 damage if used with two hands\b)/);
  if (!first) return { components, rest };
  // The 2024 types are capitalized ("Slashing"): the plugin's are not.
  const push = (match) => components.push(match[2] ? { type: match[3].toLowerCase(), formula: match[2].replace(/\s+/g, "") } : { type: match[5].toLowerCase(), formula: match[4] });
  push(first);
  rest = rest.slice(first[0].length);
  // The two-handed damage between the first one and its "plus": left to the note, the "plus" still adds.
  const twoHands = rest.match(new RegExp(`^, or (?:${DAMAGE}) if used with two hands(?=, plus )`));
  if (twoHands) rest = rest.slice(twoHands[0].length);
  for (let next = rest.match(new RegExp(`^,? plus (?:${DAMAGE})`)); next && components.length < 3; next = rest.match(new RegExp(`^,? plus (?:${DAMAGE})`))) {
    // "plus 2 (1d4) Slashing damage if the attack roll had Advantage": a damage only sometimes, left to the note (fase 3,
    // lotto 6, decision D4).
    if (/^\s*if\b/i.test(rest.slice(next[0].length))) break;
    push(next);
    rest = rest.slice(next[0].length);
  }
  return { components, rest: twoHands ? `${twoHands[0]}${rest}` : rest };
}

// "to hit." with a dot (the girallon's Claw) reads as "to hit,".
// The feet spelled out too ("range 120 feet", the star spawn seer's Psychic Orb; statblock da testo, lotto ST3).
const ATTACK = /^\{@atk ([a-z,]+)\} \{@hit (-?\d+)\} to hit(?: \([^)]*\))?[,.] (?:reach (\d+) (?:ft\.|feet)(?: or ranged? (\d+)(?:\/(\d+))? (?:ft\.|feet))?|ranged? (\d+)(?:\/(\d+))? (?:ft\.|feet)).*?\{@h\}(.*)$/;
// The 2024 attack roll (fase 3, lotto 6): "{@atkr m} {@hit 4}, reach 5 ft.", "{@atkr m,r} {@hit 6}, reach 5 ft. or range 120
// ft.", "{@atkr r} {@hit 4}, range 80/320 ft."; a few still say "to hit" or add "(with Advantage if …)". The same groups as
// the 2014 one: "m" and "r" read as its codes.
// A few spell the feet out ("reach 5 feet") or drop the dot ("reach 5 ft or range 20/60 ft.").
const ATTACK_2024 = /^\{@atkr ([mr,]+)\} \{@hit (-?\d+)\}(?: to hit)?(?: \([^)]*\))?,? (?:reach (\d+) (?:ft\.?|feet)(?: or range (\d+)(?:\/(\d+))? (?:ft\.?|feet))?|range (\d+)(?:\/(\d+))? (?:ft\.?|feet)).*?\{@h\}(.*)$/;

function attackAction(name, text, extra, { magicWeapons = false } = {}) {
  const match = text.match(ATTACK) || text.match(ATTACK_2024);
  if (!match) return null;
  const [, codes, bonus, reach, meleeRange, meleeLong, range, long, printed] = match;
  // "13 ({@damage 3d6 + 3} necrotic damage)": the parenthesis closed after the type (the deathlock mastermind's Claw).
  // "Hit: The target takes 55 ({@damage 10d10}) piercing damage" (the mind flayer's Extract Brain, statblock da testo,
  // lotto ST3): the damage opens the hit, as the other attacks print it.
  const hit = printed.replace(/(\d+) \(\{@damage ([^}]+)\} (\w+) damage\)/g, "$1 ({@damage $2}) $3 damage")
    .replace(/^(?:The target|The creature|It) takes (?=\d+ \(\{@damage )/i, "");
  const ranged = !reach;
  const normal = Number(range || meleeRange) || null;
  const longRange = Number(long || meleeLong) || null;
  // Magical (lotto M5, ✦ Magica in the console): a spell attack ("ms", "rs"), or a weapon attack ("mw", "rw") of a monster
  // whose weapon attacks are magical. The 2024 codes ("m", "r") say neither.
  const kinds = codes.split(",");
  const magical = kinds.some((code) => code.endsWith("s")) || (magicWeapons && kinds.some((code) => code.endsWith("w")));
  const base = { name, attack: { bonus: Number(bonus), type: ranged || !codes.includes("m") ? "ranged" : "melee",
    ...(reach ? { reach: Number(reach) } : {}), ...(normal ? { range: { normal, ...(longRange ? { long: longRange } : {}) } } : {}) },
    ...(kinds.includes("rs") ? { spellAttack: true } : {}),
    ...(magical ? { magical: true } : {}), ...extra };
  // "9 (2d6 + 2) piercing damage in melee or 5 (1d6 + 2) piercing damage at range": two actions.
  const split = hit.match(new RegExp(`^(?:${DAMAGE}) in melee or (?:${DAMAGE}) at range\\.?(.*)$`));
  if (split && reach && normal) {
    const separator = " in melee or ";
    const melee = hitDamage(hit.slice(0, hit.indexOf(separator)));
    const far = hitDamage(hit.slice(hit.indexOf(separator) + separator.length).replace(/ at range\.?.*$/, ""));
    const rest = note(split[split.length - 1]);
    const status = /\{@dc \d+\}|\{@condition /.test(split[split.length - 1]) ? "partial" : "full";
    return [
      { ...base, name: `${name} (melee)`, attack: { bonus: Number(bonus), type: "melee", reach: Number(reach) }, damage: melee.components, ...(rest ? { note: rest } : {}), status },
      { ...base, name: `${name} (ranged)`, attack: { bonus: Number(bonus), type: "ranged", range: { normal, ...(longRange ? { long: longRange } : {}) } },
        damage: far.components, ...(rest ? { note: rest } : {}), status },
    ];
  }
  const { components, rest } = hitDamage(hit);
  // What the hit does beyond its damage, read by rule (fase 5, lotto 4): the console registers it, and its sentences
  // (the second save and its repeat, the grapple, prone) leave the note; what is left there stays at the table.
  const onHit = monsterHitEffects(rest);
  // A sentence for some targets only ("other than an elf or undead", "If the target is a Large or smaller creature")
  // keeps its words in the note: the table checks the target.
  const forSomeTargets = (sentence) => /\bother than\b|\bIf the target is (?:a|an) (?!creature\b)\w+/i.test(sentence);
  // A 2024 save in the hit (fase 3, lotto 6): what precedes it is read as below, what it leaves is its own note.
  const plainRest = fiveToolsPlainText(rest);
  const save2024 = onHit.save ? monsterSave2024(plainRest) : null;
  const readText = save2024 ? plainRest.slice(0, plainRest.length - plainRest.slice(plainRest.search(/\b\w+ Saving Throw: DC \d+/)).length) : plainRest;
  // Only the plain lead-in leaves ("If the target is a creature, it is subjected to the following effect."); "a creature
  // that isn't an Undead or elf" stays.
  const leadIn = /^(?:\W*and |If the target is a creature, )?(?:it|the target) (?:is (?:also )?subjected to the following effect|must make the following saving throw)\.?$/i;
  const remainder = note([...sentencesOf(readText).filter((sentence) => !(save2024 && leadIn.test(sentence.trim()))).filter((sentence) => forSomeTargets(sentence) || (
    !(onHit.save && /\bDC \d+ \w+ saving throw\b|\brepeat the saving throw\b/i.test(sentence))
    && !(onHit.grapple && /\bgrappled(?: condition)? \(escape DC \d+\)/i.test(sentence))
    // What lasts while held leaves the note only when the card plays it all (restrained): "blinded and restrained" stays.
    && !(onHit.grapple && /\bgrapple ends\b|\bWhile Grappled\b/i.test(sentence) && (onHit.grapple.conditions || []).every((condition) => condition === "restrained"))
    && !(onHit.prone && /\bknocked prone\b|\bhas the Prone condition\b/i.test(sentence))
    // The conditions the hit gives by itself (2024 "has the Poisoned condition…"), never one only in some cases.
    && !(onHit.conditions && /\bha(?:s|ve) the \w+(?:(?:,| and|, and) \w+)* conditions?\b/i.test(sentence) && !/^While\b/i.test(sentence.trim())
      && !/\bmoved\b|\battack roll\b|\balready\b|\b0 Hit Points\b|\bswallow/i.test(sentence)))), ...(save2024?.note ? [save2024.note] : [])].join(" "));
  const status = !components.length ? "manual"
    : /\{@dc \d+\}|\{@condition /.test(rest) && !(onHit.save || onHit.grapple || onHit.prone || onHit.conditions) ? "partial" : "full";
  return [{ ...base, damage: components, ...(remainder ? { note: remainder } : {}), ...(Object.keys(onHit).length ? { onHit } : {}), status }];
}

// The sentences of a save that tell what a failure does: the one with the DC and those of FAILURE_SENTENCE ("On a failed
// save", "On a failure", "A target takes 7 (2d6) fire damage on a failed save", lotto ST3). Damage told only for a success
// (the banshee's Wail) is never read as a failure's.
// A sentence can open with a parenthesis ("(A dazed creature can move or take one action on its turn, not both.)").
const sentencesOf = (text) => text.split(/(?<=\.)\s+(?=\(?[A-Z{])/);
const OUTCOME_SENTENCE = /^On a (?:fail(?:ed save|ure)|success(?:ful save)?)/;
// "The creature takes 10 (3d6) bludgeoning damage on a failure, and half as much damage on a success" (Werewolf Brawler).
const FAILURE_DAMAGE_SENTENCE = /^(?!.*\brepeats? the sav).*?\bon a (?:failed (?:save|saving throw)|failure)\b/i;
function failureText(text) {
  const sentences = sentencesOf(text);
  const start = sentences.findIndex((sentence) => /\{@dc \d+\}/.test(sentence));
  if (start < 0) return "";
  // Up to the next save: a second DC (the Ice Devil's frigid air) is not this one's, unless it is inside a failure's own
  // sentence ("On a failure, the target takes … (… a DC 15 Constitution saving throw each time …)").
  const next = sentences.findIndex((sentence, index) => index > start && /\{@dc \d+\}/.test(sentence) && !/^On a fail/i.test(sentence));
  // From the DC on: the damage before it in the same sentence comes anyway ("The target takes 14 (4d6) psychic damage, and
  // it must make a DC 16 Intelligence saving throw", the hydroloth's Steal Memory), never only on a failure.
  const first = sentences[start].slice(sentences[start].search(/\{@dc \d+\}/));
  return [first, ...sentences.slice(start + 1, next < 0 ? undefined : next).filter((sentence) => FAILURE_SENTENCE.test(sentence))].join(" ");
}

// The DC's sentence when damage comes before the DC ("On a hit, the target takes an extra 18 (4d8) lightning damage, and
// the target must succeed on a DC 13 Constitution saving throw…"): not a failure's, so it stays in the note.
function damageBeforeSave(text) {
  const sentence = sentencesOf(text).find((entry) => /\{@dc \d+\}/.test(entry)) || "";
  return /\(\{@damage [^}]+\}\) \w+ damage/.test(sentence.slice(0, sentence.search(/\{@dc \d+\}/))) ? sentence : "";
}

// What the console does not automate in a save: the sentences after the DC's, but its outcomes (a repeated save, an
// immunity for 24 hours) and the sentence with a failure's damage, which the action registers.
function saveRemainder(text) {
  const sentences = sentencesOf(text);
  const start = sentences.findIndex((sentence) => /\{@dc \d+\}/.test(sentence));
  return note(sentences.slice(start + 1).filter((sentence) => !OUTCOME_SENTENCE.test(sentence)
    && !(FAILURE_DAMAGE_SENTENCE.test(sentence) && /\(\{@damage [^}]+\}\) \w+ damage/.test(sentence))).join(" "));
}

function saveArea(text) {
  let match = text.match(/(\d+)-foot(?:-long)? (cone|line|cube)/);
  if (match) {
    const width = match[2] === "line" ? text.match(/(\d+) feet wide/) : null;
    return { shape: match[2], size: Number(match[1]), ...(width ? { width: Number(width[1]) } : {}) };
  }
  // "a 5-foot-wide, 100-foot-long beam" (statblock da testo, lotto ST3).
  match = text.match(/(\d+)-foot-wide, (\d+)-foot-long (?:beam|line)\b/);
  if (match) return { shape: "line", size: Number(match[2]), width: Number(match[1]) };
  // "10-foot radius sphere" without its hyphen too (lotto ST3).
  match = text.match(/(\d+)-foot[- ]radius (sphere|cylinder)/) || text.match(/(\d+)-foot (sphere|cylinder)/);
  if (match) return { shape: match[2], size: Number(match[1]) };
  // "Each creature within a 5-foot radius of Anastrasya", "in a 5-foot radius around him" (lotto ST3).
  match = text.match(/\b(?:within|in) a (\d+)-foot radius\b/);
  if (match) return { shape: "sphere", size: Number(match[1]) };
  // "chooses up to three creatures it can see within 60 feet of it": the creatures to choose among, around the monster.
  match = text.match(/\bup to (?:one|two|three|four|five|six|\d+) (?:creatures|targets)\b[^.]*? within (\d+) feet of\b/i);
  if (match) return { shape: "sphere", size: Number(match[1]) };
  // Whole words: the "all" of "magically", "wall" or "smaller" is not "all creatures".
  match = text.match(/\b(?:[Ee]ach|[Aa]ll|[Ee]very)\b[^.]*? within (\d+) (?:feet|ft\.) of/);
  if (match) return { shape: "sphere", size: Number(match[1]) };
  return null;
}

// The 2024 area (fase 3, lotto 6): "each creature in a 60-foot Cone", "a 90-foot-long, 5-foot-wide Line", "a 20-foot-radius
// Sphere", "a 20-foot-radius, 40-foot-high Cylinder"; an Emanation is the monster's own sphere.
function saveArea2024(targets) {
  const line = targets.match(/(\d+)-foot-long, (\d+)-foot-wide Line\b/i);
  if (line) return { shape: "line", size: Number(line[1]), width: Number(line[2]) };
  const match = targets.match(/(\d+)-foot(?:-radius)?(?:, \d+-foot-high)? (Cone|Cube|Sphere|Cylinder|Emanation)\b/i);
  if (!match) return null;
  const shape = match[2].toLowerCase();
  return shape === "emanation" ? { shape: "sphere", size: Number(match[1]), origin: "self" } : { shape, size: Number(match[1]) };
}

// The 2024 save action: "{@actSave dex} {@dc 21}, each creature in a 60-foot Cone. {@actSaveFail} … {@actSaveSuccess} Half
// damage." The same fields as the 2014 one; what is left is the note.
function saveAction2024(name, text, extra) {
  const read = monsterSave2024(text);
  if (!read) return null;
  const condition = read.conditions[0] || "";
  const area = saveArea2024(read.targets);
  const { origin, choice } = area && !area.origin ? monsterActionAreaOrigin(read.targets, area.shape) : {};
  // Neither damage nor a condition of the book (decision D12 of STUDIO_IMPORT_STATBLOCK_TESTO.md): the save, and on a
  // failure a pill with the action's name and its text.
  const effect = !read.damage.length && !condition && !/{@damage /.test(text) ? failureEffect(text, monsterActionDuration(read.failure || ""), read.repeat) : null;
  if (!read.damage.length && !condition && !effect) return [{ name, status: "manual", text }];
  const onFail = effect || (condition ? { condition, ...(read.conditions.length > 1 ? { also: read.conditions.slice(1) } : {}),
    ...(read.duration ? { duration: read.duration } : {}), ...(read.repeat ? { repeat: read.repeat } : {}),
    ...(read.endsOnDamage ? { endsOnDamage: true } : {}) } : null);
  const remainder = note([read.before, read.note].filter(Boolean).join(" "));
  return [{ name, save: { ability: read.ability, dc: read.dc, half: read.half },
    ...(area ? { area: { ...area, ...(origin ? { origin } : {}), ...(choice ? { choice: true } : {}) } } : {}), ...(onFail ? { onFail } : {}),
    ...(read.immuneHours ? { immuneHours: read.immuneHours } : {}),
    damage: read.damage, ...extra, ...(remainder ? { note: remainder } : {}), status: "full" }];
}

// An action that only casts a spell (decision D11 of STUDIO_IMPORT_STATBLOCK_TESTO.md): "Morgantha casts lightning bolt.",
// "Ludmilla casts command (DC 15), targeting …", "Offalia casts cause fear at 2nd level.", "Van Richten uses his hat of
// disguise to cast disguise self.": { spell: { name, perDay, level }, dc, hit, extra } for the card's innate spells, with
// the uses of the action's name ("(2/day)"); the sheet's import finds the spell in the plugin's books and names those it
// cannot. Never a choice ("longstrider, darkvision, or cordon of arrows", "a spell it knows"), a spell cast on a condition
// ("If Ludmilla is concentrating on grease, she casts web"), nor numbers of its own the spell would not roll ("dealing 10
// (3d6) piercing damage on a hit", "takes 18 (4d8) thunder damage instead"): those stay at the table. An extra damage
// ("A target takes an additional 5 (2d4) psychic damage if it fails the saving throw") and a recharge are said in extra.
const CAST_ACTION = new RegExp(String.raw`^(?:The [\w'’ -]+?|[A-Z][\w'’-]*(?: [A-Z][\w'’-]*){0,3}) (?:casts(?: or uses)?|uses (?:his|her|its|their) [\w'’ -]+? to cast) ([a-z][a-z'’ /-]{1,40}?)(?: \((?:\{@dc (\d+)\}|DC (\d+)|(?:\{@hit (\d+)\}|\+(\d+)) to hit)\))?(?: at (\d)(?:st|nd|rd|th) level)?(?=[.,;]|$| with | without | using | targeting | in a | on | as | from | requiring )`);
function castSpellAction(action, entry) {
  const text = fiveToolsPlainText(entriesText(action?.entries)).trim();
  const tagged = entriesText(action?.entries);
  const match = text.match(CAST_ACTION) || fiveToolsPlainText(tagged).match(CAST_ACTION);
  if (!match) return null;
  const name = match[1].trim();
  // A choice, or a sentence that is not one spell: the table's.
  const sentence = text.slice(match.index, text.indexOf(".", match.index + match[0].length) + 1 || undefined);
  if (/^(?:a|an|one|the|any|some)\b/i.test(name) || /\bor\b/.test(name) || /,\s*[a-z][^.]*\bor\b/.test(sentence.slice(match[0].length))) return null;
  // Numbers of its own the spell would not roll (an attack's damage, "instead"): the table's; an "additional" damage is said.
  const damages = [...tagged.matchAll(/\{@damage ([^}]+)\}\)? ?(\w+)? damage/g)];
  const additional = /\badditional \d+ \(\{@damage /.test(tagged);
  if (damages.length && !additional) return null;
  if (/\{@hit /.test(tagged) && !/\(\{@hit \d+\} to hit\)/.test(tagged)) return null;
  const actionName = fiveToolsPlainText(String(action?.name || ""));
  const perDay = Number(actionName.match(/\((\d+)\/day/i)?.[1]) || 0;
  // "Entangling Plants (Recharge 5–6)": the spell's own recharge, counted by the console as an attack's.
  const recharge = Number(actionName.match(/\(Recharge (\d)(?:[–-]6)?\)/i)?.[1]) || 0;
  const level = Number(match[6]) || 0;
  // What the action says beyond the cast ("targeting up to two creatures…", "A target that succeeds … is dazed instead"),
  // but its extra damage, said apart.
  const rest = `${text.slice(match.index + match[0].length).replace(/^[^.]*\./, "")}`.split(/(?<=\.)\s+/)
    .filter((part) => part.trim() && !/\badditional \d+ \(\d+d\d+/.test(part));
  const extra = [
    ...(additional ? [`il danno in più (${damages.map((damage) => `${damage[1].replace(/\s+/g, "")}${damage[2] ? ` ${damageTypeLabel(damage[2]) || damage[2]}` : ""}`).join(", ")}) resta da aggiungere al tavolo`] : []),
    ...(rest.length || /^[,;]| with | targeting | in a | on /.test(text.slice(match.index + match[0].length, match.index + match[0].length + 12)) ? ["il resto del testo resta al tavolo"] : []),
    ...(!recharge && /\{@recharge|\bRecharge\b/i.test(String(action?.name || "")) ? ["la ricarica resta da gestire al tavolo"] : []),
  ];
  return { spell: { name, ...(perDay ? { perDay } : {}), ...(!perDay && recharge ? { recharge } : {}), ...(level ? { level } : {}) }, dc: Number(match[2] || match[3]) || null,
    hit: Number(match[4] || match[5]) || null, extra, entry: entry.name };
}

// The card's spellcasting with the spells its actions cast (decision D11): their innate spells after the card's own, and
// the DC and bonus of the actions' text when the card has none.
function withCastSpells(spellcasting, casts, report) {
  if (!casts.length) return spellcasting;
  const out = { ...spellcasting };
  // A spell the card prepares already ("Cast Spell. Ezmerelda casts zephyr strike."): cast with its slots, no innate copy.
  const prepared = new Set(asList(out.spells).map((spell) => String(spell?.name || "").toLowerCase()));
  for (const cast of casts) {
    if (prepared.has(cast.spell.name.toLowerCase())) report[cast.reportAt] = `${cast.entry}: ${cast.spell.name}, tra gli incantesimi preparati (con gli slot)`;
  }
  casts = casts.filter((cast) => !prepared.has(cast.spell.name.toLowerCase()));
  if (!casts.length) return out;
  const known = new Set(asList(out.innateSpells).map((spell) => String(spell?.name || "").toLowerCase()));
  out.innateSpells = [...asList(out.innateSpells), ...casts.map((cast) => cast.spell).filter((spell) => !known.has(spell.name.toLowerCase()) && known.add(spell.name.toLowerCase()))];
  for (const cast of casts) {
    if (cast.dc !== null && out.spellSaveDC === undefined) out.spellSaveDC = cast.dc;
    else if (cast.dc !== null && cast.dc !== out.spellSaveDC) report.push(`${cast.entry}: CD ${cast.dc}, sulla scheda ${out.spellSaveDC}`);
    if (cast.hit !== null && out.spellAttackBonus === undefined) out.spellAttackBonus = cast.hit;
  }
  // No DC on the card nor in the actions' text: the GM writes it in the sheet (CD incantesimi) before a spell with a save.
  if (out.spellSaveDC === undefined) report.push(`incantesimi delle azioni (${casts.map((cast) => cast.spell.name).join(", ")}): la scheda non dice CD né bonus, da scrivere in Statistiche`);
  return out;
}

// A failure the plugin cannot apply as damage or as a condition of the book: { effect, duration, repeat }, the action's
// text for the pill the console puts on whoever fails (decision D12, lotto ST3), with the duration and the repeated save
// its failure says.
const FAILURE_EFFECT_LENGTH = 400;
function failureEffect(text, duration, repeat) {
  const plain = fiveToolsPlainText(text).trim();
  const effect = plain.length > FAILURE_EFFECT_LENGTH ? `${plain.slice(0, FAILURE_EFFECT_LENGTH - 1).trimEnd()}…` : plain;
  return { effect, ...(duration ? { duration } : {}), ...(repeat ? { repeat } : {}) };
}

function saveAction(name, text, extra) {
  if (/\{@actSave /.test(text)) return saveAction2024(name, text, extra);
  const dc = text.match(/\{@dc (\d+)\} (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/);
  if (!dc) return null;
  const failure = failureText(text);
  const components = [...failure.matchAll(new RegExp(String.raw`(\d+) \(\{@damage ([^}]+)\}\) (\w+) damage`, "g"))].slice(0, 3)
    .map((match) => ({ type: match[3], formula: match[2].replace(/\s+/g, "") }));
  // "or be frightened", "or become", "or fall unconscious", "or be magically charmed", "and be stunned".
  const tagged = failure.match(/(?:\b(?:or|and) (?:be|become|fall|is|are)|\bis|\bbecomes)(?: \w+ly)? \{@condition ([^}|]+)/);
  // The rules of phase 5 (lotto 0): every condition, its duration, the repeated save, the 24-hour immunity, where the
  // area starts. The first condition stays in `condition`, as the console reads it today.
  const effects = monsterSaveEffects(text);
  // The note keeps what no field holds (fase 5, lotto 3): the repeated save that ends the effect and the 24-hour
  // immunity are fields now, their sentences leave it.
  const noteOf = ({ repeat, immuneHours }) => note([damageBeforeSave(text), ...sentencesOf(saveRemainder(text) || "").filter((sentence) =>
    !(repeat?.ends && /\brepeat the saving throw at the (?:end|start) of each of/i.test(sentence))
    && !(immuneHours && /\bimmune to\b[^.]*\bfor the next \d+ hours/i.test(fiveToolsPlainText(sentence))))].filter(Boolean).join(" "));
  const condition = effects.conditions[0] || tagged?.[1] || "";
  const area = saveArea(text);
  const { origin, choice } = area ? monsterActionAreaOrigin(text, area.shape) : {};
  // Neither damage nor a condition of the book (decision D12 of STUDIO_IMPORT_STATBLOCK_TESTO.md): the save, and on a
  // failure a pill with the action's name and its text ("dazed", "subtract 1d4 from its next attack roll").
  const effect = !components.length && !condition && !/{@damage /.test(text) ? failureEffect(text, monsterActionDuration(failure), effects.repeat) : null;
  if (!components.length && !condition && !effect) return [{ name, status: "manual", text }];
  const onFail = effect || (condition ? { condition, ...(effects.conditions.length > 1 ? { also: effects.conditions.slice(1) } : {}),
    ...(effects.duration ? { duration: effects.duration } : {}), ...(effects.repeat ? { repeat: effects.repeat } : {}),
    ...(effects.endsOnDamage ? { endsOnDamage: true } : {}) } : null);
  return [{ name, save: { ability: ABILITY_BY_NAME[dc[2].toLowerCase()], dc: Number(dc[1]), half: SAVE_HALF.test(text) },
    ...(area ? { area: { ...area, ...(origin ? { origin } : {}), ...(choice ? { choice: true } : {}) } } : {}), ...(onFail ? { onFail } : {}),
    ...(effects.immuneHours ? { immuneHours: effects.immuneHours } : {}),
    damage: components, ...extra, ...(noteOf(effects) ? { note: noteOf(effects) } : {}), status: "full" }];
}

// One 5eTools action: zero, one or two stat block actions (a thrown weapon with two damages), each with its status:
// "full" (registered as printed), "partial" (a save or condition on the hit, left in the note), "manual" (the table's).
// magicWeapons: the monster's weapon attacks are magical (a trait says so: Magic Weapons, Angelic Weapons).
export function fiveToolsActions(action, { suffix = "", magicWeapons = false } = {}) {
  const rawName = String(action?.name || "");
  const recharge = rawName.match(/\{@recharge(?: (\d))?\}/);
  const perDay = rawName.match(/\((\d+)\/Day(?:[^)]*)?\)/i);
  const name = `${fiveToolsPlainText(rawName.replace(/\{@recharge[^}]*\}/, "").replace(/\((\d+)\/Day[^)]*\)/i, "")).replace(/\s+/g, " ").trim()}${suffix}`;
  const extra = { ...(recharge ? { recharge: Number(recharge[1] || 6) } : {}), ...(perDay ? { uses: Number(perDay[1]) } : {}) };
  const entries = Array.isArray(action?.entries) ? action.entries : [];
  const list = entries.find((entry) => entry?.type === "list" && entry.items?.every((item) => item?.name));
  // A list whose items carry no save nor attack of their own, under a sentence with the DC (the Demogorgon's Gaze: "If the
  // target fails the save, the target suffers one of the following effects"): one action, its items the failure's text.
  const ownRoll = (item) => /\{@(?:dc|hit|atk) /.test(entriesText(item?.entry ?? item?.entries));
  const sharedSave = list && !list.items.some(ownRoll) && entries.some((entry) => typeof entry === "string" && /\{@dc \d+\}/.test(entry));
  // "Breath Weapons": one action for each breath, the same recharge.
  if (list && !sharedSave) return list.items.flatMap((item) => fiveToolsActions({ name: item.name, entries: [entriesText(item.entry ?? item.entries)] }, { magicWeapons })
    .map((entry) => ({ ...entry, ...extra })));
  const text = entriesText(action?.entries);
  return attackAction(name, text, extra, { magicWeapons }) || saveAction(name, text, extra) || [{ name, status: "manual", text }];
}

const NONMAGICAL_DEFENSE_TYPES = new Set(["bludgeoning", "piercing", "slashing"]);
const DEFENSE_FIELD_LABELS = Object.freeze({ resist: "resistenza", immune: "immunità", vulnerable: "vulnerabilità" });

// A defense that holds only against nonmagical weapons ("from nonmagical attacks", "that aren't silvered", "that is
// nonmagical"): an ordinary one on the sheet, ignored in the console for a magic weapon. Never with another condition
// ("while in dim light or darkness"), never on what a weapon cannot deal. Returns { except } or null.
function nonmagicalDefense(note, types, field) {
  if (field === "vulnerable" || !/\bnonmagical\b/i.test(note) || /\bwhile\b/i.test(note)) return null;
  if (!types.every((type) => NONMAGICAL_DEFENSE_TYPES.has(type))) return null;
  return { except: ["silvered", "adamantine"].filter((material) => new RegExp(`\\b${material}\\b`, "i").test(note)) };
}

// nonmagical collects the types of those defenses and the materials that get through them.
function defenses(list, field, report, nonmagical) {
  const plain = [];
  for (const entry of Array.isArray(list) ? list : []) {
    if (typeof entry === "string") plain.push(entry);
    else if (entry && typeof entry === "object") {
      const types = Array.isArray(entry[field]) ? entry[field].filter((type) => typeof type === "string") : [];
      const note = fiveToolsPlainText(entry.note || "");
      const onlyNonmagical = types.length ? nonmagicalDefense(note, types, field) : null;
      if (onlyNonmagical) {
        plain.push(...types);
        nonmagical.types.push(...types);
        nonmagical.except.push(...onlyNonmagical.except);
        report.push(`${DEFENSE_FIELD_LABELS[field]} ai danni ${nonmagicalDefenseText(onlyNonmagical.except)}: ${types.map(damageTypeLabel).join(", ")} (per un'arma magica, ✦ Magica nella console${onlyNonmagical.except.length ? "; per un'arma di quel materiale, ignorala con un clic" : ""})`);
      } else if (types.length) report.push(`${DEFENSE_FIELD_LABELS[field]} condizionale non importata: ${types.join(", ")}${note ? ` (${note})` : ""}`);
      else if (entry.special) report.push(`difesa speciale: ${fiveToolsPlainText(entry.special)}`);
    }
  }
  return plain;
}

// A monster derived from another (fase 2, lotto 2): `_copy` names its base (name and source) and `_mod` its changes.
// The base comes from the monsters the GM loaded together (pool), a derived base is resolved in turn. The copy's own
// fields replace the base's; the changes 5eTools data use on monsters are applied, the others reported.
// A monster's spells (fase 4, lotto 4). The plugin's catalog is the SRD's: the spells named after a wizard in the
// Monster Manual have their SRD name there; any other name stays as it is, and the sheet's import reports it if unknown.
const SPELL_NAME_ALIASES = Object.freeze({
  "bigby's hand": "Arcane Hand", "drawmij's instant summons": "Instant Summons", "evard's black tentacles": "Black Tentacles",
  "leomund's secret chest": "Secret Chest", "leomund's tiny hut": "Tiny Hut", "melf's acid arrow": "Acid Arrow",
  "mordenkainen's faithful hound": "Faithful Hound", "mordenkainen's magnificent mansion": "Magnificent Mansion",
  "mordenkainen's private sanctum": "Private Sanctum", "mordenkainen's sword": "Arcane Sword", "nystul's magic aura": "Arcanist's Magic Aura",
  "otiluke's freezing sphere": "Freezing Sphere", "otiluke's resilient sphere": "Resilient Sphere", "otto's irresistible dance": "Irresistible Dance",
  "rary's telepathic bond": "Telepathic Bond", "tasha's hideous laughter": "Hideous Laughter", "tenser's floating disk": "Floating Disk",
});
// "The mage has the following wizard spells prepared": the class whose slots the plugin keeps (decision D5).
const SPELLCASTING_CLASSES = Object.freeze({ bard: "bardo", cleric: "chierico", druid: "druido", paladin: "paladino", ranger: "ranger",
  sorcerer: "stregone", warlock: "warlock", wizard: "mago" });
const ORDINAL_LEVEL = /\b(\d{1,2})(?:st|nd|rd|th)-level spellcaster/i;

// One spell of a list: "{@spell levitate} (self only)", "{@spell mage armor}*", "{@spell invisibility|PHB}" → its name.
export function fiveToolsSpellName(value) {
  // A spell the stat block does not print ({ entry, hidden: true }) is still one the monster casts.
  const entry = value && typeof value === "object" ? value.entry : value;
  const tagged = String(entry ?? "").match(/\{@spell ([^}|]+)/);
  const name = (tagged ? tagged[1] : fiveToolsPlainText(entry).replace(/\*+$/, "").replace(/\s*\(.*\)\s*$/, "")).replace(/\s+/g, " ").trim();
  return SPELL_NAME_ALIASES[name.toLowerCase()] || name;
}

// The level a 2024 stat block casts a spell at (fase 3, lotto 6): "{@spell Fireball|XPHB} (level 5 version)" → 5, or null.
export function fiveToolsSpellLevel(value) {
  const entry = value && typeof value === "object" ? value.entry : value;
  const level = Number(String(entry ?? "").match(/\(level (\d) version\)/i)?.[1]);
  return level >= 1 && level <= 9 ? level : null;
}

// How many times a day a monster casts a spell of a hidden "at will" list, the spells its header names
// (STUDIO_IMPORT_STATBLOCK_TESTO.md §12.4, the mephits): the "(1/Day)" of the block's name ("Innate Spellcasting (1/Day).
// The mephit can innately cast sleep"), when the block has no daily list, or the header's "up to three times per day" or
// "once per day" right after the spell's name. 0 is at will.
const USES_PER_DAY_WORDS = Object.freeze({ once: 1, twice: 2, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 });
function hiddenWillUses(block, spell) {
  const byName = Number(fiveToolsPlainText(block.name || "").match(/\((\d+)\/Day\)/i)?.[1]);
  if (byName >= 1 && !block.daily) return byName;
  const entry = spell && typeof spell === "object" ? spell.entry : spell;
  const name = (String(entry ?? "").match(/\{@spell ([^}|]+)/)?.[1] || fiveToolsPlainText(entry)).replace(/\*+$/, "").trim().toLowerCase();
  const text = fiveToolsPlainText(entriesText(block.headerEntries)).toLowerCase();
  const at = name ? text.indexOf(name) : -1;
  if (at < 0) return 0;
  const uses = text.slice(at + name.length).match(/^\s*(?:\([^)]*\)\s*)?(?:up to )?(once|twice|\d+|one|two|three|four|five|six)(?: times)? (?:per|a|each) day\b/);
  return uses ? USES_PER_DAY_WORDS[uses[1]] || Number(uses[1]) || 0 : 0;
}

// The spellcasting of a monster as the plugin's stat block reads it: { spellSaveDC, spellAttackBonus, classes, spells,
// innateSpells }. The block with slots gives the class and level (their slots are the plugin's, as a character's) and
// the book, all prepared; "at will" and "X/day" give the innate spells, cast without slots. What the plugin cannot keep
// goes to the report.
function fiveToolsSpellcasting(monster, report) {
  // A coven's magic (the 2024 hags' "Coven Magic") only works with the coven: the table's, never the card's.
  const coven = (block) => /\bCoven\b/i.test(fiveToolsPlainText(block.name || ""));
  for (const block of Array.isArray(monster.spellcasting) ? monster.spellcasting : []) {
    if (block && typeof block === "object" && coven(block)) report.push(`${fiveToolsPlainText(block.name)}: incantesimi della congrega da gestire al tavolo`);
  }
  const blocks = (Array.isArray(monster.spellcasting) ? monster.spellcasting : []).filter((block) => block && typeof block === "object" && !coven(block));
  if (!blocks.length) return {};
  const out = { spells: [], innateSpells: [] };
  const header = (block) => entriesText(block.headerEntries);
  const numberAfter = (text, tag) => {
    const match = String(text).match(new RegExp(String.raw`\{@${tag} (-?\d+)\}`));
    return match ? Number(match[1]) : null;
  };
  // The DC and bonus of the card: the block with slots first, as its are the ones a caster's spells use.
  const ordered = [...blocks.filter((block) => block.spells), ...blocks.filter((block) => !block.spells)];
  for (const block of ordered) {
    const dc = numberAfter(header(block), "dc");
    const hit = numberAfter(header(block), "hit");
    if (out.spellSaveDC === undefined && dc !== null) out.spellSaveDC = dc;
    else if (dc !== null && dc !== out.spellSaveDC) report.push(`${fiveToolsPlainText(block.name || "Spellcasting")}: CD ${dc}, sulla scheda ${out.spellSaveDC}`);
    if (out.spellAttackBonus === undefined && hit !== null) out.spellAttackBonus = hit;
  }
  for (const block of ordered) {
    const name = fiveToolsPlainText(block.name || "Spellcasting");
    if (block.spells && typeof block.spells === "object") {
      for (const level of Object.values(block.spells)) for (const spell of asList(level?.spells)) out.spells.push({ name: fiveToolsSpellName(spell) });
      const text = header(block);
      const level = Number(text.match(ORDINAL_LEVEL)?.[1]);
      const englishClass = Object.keys(SPELLCASTING_CLASSES).find((key) => new RegExp(String.raw`\b${key} spells\b`, "i").test(text));
      if (!out.classes && englishClass && level >= 1 && level <= 20) {
        out.classes = [{ class: englishClass, level }];
        const slotsReport = fiveToolsSlotMismatch(block.spells, [{ classId: SPELLCASTING_CLASSES[englishClass], level }]);
        if (slotsReport) report.push(`${name}: slot dello statblock ${slotsReport.statblock}, quelli del plugin per ${englishClass} ${level} ${slotsReport.plugin}`);
      } else if (!out.classes) {
        report.push(`${name}: incantatore senza classe, gli slot restano al tavolo`);
      }
    }
    // The 2024 "(level 5 version)" is the level the quick action casts it at.
    const innate = (spell, perDay) => {
      const level = fiveToolsSpellLevel(spell);
      return { name: fiveToolsSpellName(spell), ...(perDay ? { perDay } : {}), ...(level ? { level } : {}) };
    };
    // A list the stat block does not print, named by the header, is cast as often as the block's name or the header says.
    const hiddenWill = asList(block.hidden).includes("will");
    for (const spell of asList(block.will)) out.innateSpells.push(innate(spell, hiddenWill ? hiddenWillUses(block, spell) : 0));
    // As the stat block prints them, the most uses first ("3/day each", then "1/day each"). The 2024 "1/Long Rest"
    // (restLong) is the same: the uses come back at the long rest.
    const daily = Object.entries({ ...(block.daily && typeof block.daily === "object" ? block.daily : {}),
      ...(block.restLong && typeof block.restLong === "object" ? block.restLong : {}) })
      .sort(([left], [right]) => Number.parseInt(right, 10) - Number.parseInt(left, 10));
    for (const [key, list] of daily) {
      const perDay = Number.parseInt(key, 10);
      if (!(perDay >= 1)) continue;
      const spells = asList(list).map(fiveToolsSpellName);
      for (const spell of asList(list)) out.innateSpells.push(innate(spell, perDay));
      // "3/day" without "each": one pool for all of them; the plugin gives each one its own uses.
      if (!key.endsWith("e") && spells.length > 1) report.push(`${perDay}/giorno in comune tra ${spells.join(", ")}: ognuno ha i suoi usi, il totale si tiene al tavolo`);
    }
    // "Entangling Plants {@recharge 5}" (the 2024 Vine Blight): { recharge: { "5": [spell] } }, each one an innate spell
    // with its recharge, which the console counts as an attack's (spent when cast, back at the table's d6 or a rest).
    const recharges = block.recharge && typeof block.recharge === "object" ? Object.entries(block.recharge) : [];
    for (const [key, list] of recharges) {
      const recharge = Number.parseInt(key, 10);
      if (recharge >= 2 && recharge <= 6) for (const spell of asList(list)) out.innateSpells.push({ ...innate(spell, 0), recharge });
    }
    for (const field of ["weekly", "rest", ...(recharges.every(([key]) => Number.parseInt(key, 10) >= 2 && Number.parseInt(key, 10) <= 6) ? [] : ["recharge"]), "charges"]) {
      if (block[field]) report.push(`${name}: incantesimi a uso ${field === "weekly" ? "settimanale" : field === "rest" ? "per riposo" : "a ricarica"} da gestire al tavolo`);
    }
  }
  return Object.fromEntries(Object.entries(out).filter(([, value]) => value !== undefined && !(Array.isArray(value) && !value.length)));
}

// The tracker's Leggendario mode (lotto 5): { actions, resistances } from the legendary actions (3 unless the stat block
// says otherwise) and "Legendary Resistance (N/Day)", or null without legendary actions.
function fiveToolsLegendary(monster, report) {
  const resistance = (Array.isArray(monster.trait) ? monster.trait : [])
    .map((trait) => fiveToolsPlainText(trait?.name || "")).find((name) => /^Legendary Resistance\b/i.test(name)) || "";
  const resistances = Number(resistance.match(/\((\d+)\/Day/i)?.[1]) || 0;
  if (!Array.isArray(monster.legendary) || !monster.legendary.length) {
    if (resistance) report.push(`${resistance} senza azioni leggendarie: le resistenze si tengono al tavolo`);
    return null;
  }
  if (/in this form/i.test(resistance)) report.push(`${resistance}: il contatore vale per la forma importata`);
  const actions = Math.floor(Number(monster.legendaryActions)) || 3;
  // The 2024 lair (fase 3, lotto 6, decision D5): the card keeps the numbers out of it, the report tells the lair's ones,
  // changed from the tracker when the fight is there.
  const lairActions = Math.floor(Number(monster.legendaryActionsLair)) || 0;
  const lairResistances = Number(resistance.match(/\bor (\d+)\/Day in Lair\b/i)?.[1]) || 0;
  if (lairActions || lairResistances) {
    report.push(`nella tana: ${[lairActions ? `${lairActions} azioni leggendarie` : "", lairResistances ? `${lairResistances} resistenze leggendarie` : ""]
      .filter(Boolean).join(" e ")} (sulla scheda i numeri fuori dalla tana: si cambiano dal tracker)`);
  }
  return { actions: Math.max(1, Math.min(5, actions)), resistances: Math.max(0, Math.min(5, resistances)) };
}

// The speeds beyond walking (velocità dei mostri, lotto 1), for the movement modes: "(hover)" is one of them; a speed only
// in a form or a case ("(owl form only)", "(hover, Graystaff magic)") is not, and goes to the report, as a walking speed
// with a condition (which stays the card's speed), the alternate ones and a speed to choose.
const SPEED_MODE_LABELS = Object.freeze({ walk: "camminare", fly: "volare", swim: "nuotare", climb: "scalare", burrow: "scavare" });
function fiveToolsSpeeds(monster, report) {
  const speed = monster.speed && typeof monster.speed === "object" ? monster.speed : {};
  const speeds = {};
  let hover = speed.canHover === true;
  for (const [mode, label] of Object.entries(SPEED_MODE_LABELS)) {
    const value = speed[mode];
    const feet = Number(value && typeof value === "object" ? value.number : value);
    if (!(feet > 0)) continue;
    const condition = value && typeof value === "object" ? fiveToolsPlainText(value.condition || "").trim() : "";
    const hovering = /^\(?hover\)?$/i.test(condition);
    if (hovering) hover = true;
    if (condition && !hovering) report.push(`velocità da gestire al tavolo: ${label} ${feet} ft ${condition}`);
    else if (mode !== "walk") speeds[mode] = `${feet} ft`;
  }
  for (const [mode, list] of Object.entries(speed.alternate && typeof speed.alternate === "object" ? speed.alternate : {})) {
    for (const entry of asList(list)) report.push(`velocità da gestire al tavolo: ${SPEED_MODE_LABELS[mode] || mode} ${Number(entry?.number) || 0} ft ${fiveToolsPlainText(entry?.condition || "").trim()}`.trim());
  }
  if (speed.choose) {
    const from = asList(speed.choose.from).map((mode) => SPEED_MODE_LABELS[mode] || mode).join(" o ");
    report.push(`velocità da gestire al tavolo: ${from} ${Number(speed.choose.amount) || 0} ft ${fiveToolsPlainText(speed.choose.note || "").trim()}`.trim());
  }
  if (!Object.keys(speeds).length) return null;
  return { ...speeds, ...(hover && speeds.fly ? { hover: true } : {}) };
}

// The stat block's slots against the plugin's for the class: "" when they are the same.
function fiveToolsSlotMismatch(levels, characterBuild) {
  const { slots, pact } = spellSlotMaximums(characterBuild);
  const plugin = pact ? `${pact.count}×${pact.level}°` : Object.entries(slots).map(([level, count]) => `${count}×${level}°`).join(" ");
  const statblock = Object.entries(levels).filter(([, level]) => Number(level?.slots) > 0)
    .map(([level, entry]) => `${entry.slots}×${level}°`).join(" ");
  return statblock && statblock !== plugin ? { statblock, plugin: plugin || "nessuno" } : null;
}

// The stat block as 5eTools prints it, for the GM to read (fase 4, lotto 4b): { header: [{ label, text }], sections:
// [{ title, entries: [{ name, text }] }] }, in English, the tags made plain. Pure; nothing here is guessed or translated.
const SIZE_NAMES = Object.freeze({ T: "Tiny", S: "Small", M: "Medium", L: "Large", H: "Huge", G: "Gargantuan" });
const ALIGNMENT_NAMES = Object.freeze({ L: "lawful", N: "neutral", C: "chaotic", G: "good", E: "evil", U: "unaligned", A: "any alignment" });
const ABILITY_ORDER = Object.freeze(["str", "dex", "con", "int", "wis", "cha"]);
const SPELL_LEVEL_NAMES = Object.freeze(["Cantrips", "1st level", "2nd level", "3rd level", "4th level", "5th level", "6th level", "7th level", "8th level", "9th level"]);

function plainList(value) {
  return asList(value).map((entry) => {
    if (typeof entry === "string") return fiveToolsPlainText(entry);
    if (entry?.special) return fiveToolsPlainText(entry.special);
    const inner = Object.entries(entry || {}).find(([, list]) => Array.isArray(list))?.[1];
    return [fiveToolsPlainText(entry?.preNote || ""), inner ? plainList(inner) : "", fiveToolsPlainText(entry?.note || "")].filter(Boolean).join(" ");
  }).filter(Boolean).join(", ");
}

// The damage defenses and condition immunities as the book prints them (STUDIO_IMPORT_STATBLOCK_TESTO.md, D10): the
// plain ones joined by commas, a group with its own note after a semicolon, its types joined with "and" ("cold;
// bludgeoning, piercing, and slashing from nonmagical attacks"), so a reader always knows which types the note is for.
function defenseList(value) {
  const parts = [];
  let plain = [];
  const flush = () => {
    if (plain.length) parts.push(plain.join(", "));
    plain = [];
  };
  for (const entry of asList(value)) {
    if (typeof entry === "string") {
      plain.push(fiveToolsPlainText(entry));
      continue;
    }
    if (!entry || typeof entry !== "object") continue;
    flush();
    if (entry.special) {
      parts.push(fiveToolsPlainText(entry.special));
      continue;
    }
    const inner = asList(Object.entries(entry).find(([, list]) => Array.isArray(list))?.[1])
      .map((item) => (typeof item === "string" ? fiveToolsPlainText(item) : defenseList([item]))).filter(Boolean);
    const types = inner.length < 3 ? inner.join(" and ") : `${inner.slice(0, -1).join(", ")}, and ${inner.at(-1)}`;
    parts.push([fiveToolsPlainText(entry.preNote || ""), types, fiveToolsPlainText(entry.note || "")].filter(Boolean).join(" "));
  }
  flush();
  return parts.filter(Boolean).join("; ");
}

// The proficiency bonus of a challenge rating ("1/2", "17", { cr: "17" }): +2 up to 4, +1 every 4 more.
function crProficiencyBonus(cr) {
  const raw = typeof cr === "object" && cr ? cr.cr : cr;
  const value = String(raw || "0").includes("/") ? 0 : Number(raw) || 0;
  return value <= 4 ? 2 : Math.min(9, 2 + Math.ceil((value - 4) / 4));
}

function fiveToolsHeader(monster) {
  const rows = [];
  const add = (label, text) => { if (text) rows.push({ label, text }); };
  const type = typeof monster.type === "string" ? monster.type
    : monster.type?.type ? `${typeof monster.type.type === "string" ? monster.type.type : plainList(monster.type.type?.choose)}${monster.type.tags?.length ? ` (${monster.type.tags.map((tag) => (typeof tag === "string" ? tag : [tag?.prefixHidden ? "" : tag?.prefix, tag?.tag].filter(Boolean).join(" "))).join(", ")})` : ""}` : "";
  const alignment = asList(monster.alignment).every((entry) => typeof entry === "string")
    ? asList(monster.alignment).map((code) => ALIGNMENT_NAMES[code] || "").filter(Boolean).join(" ") : "";
  add("", [asList(monster.size).map((code) => SIZE_NAMES[code] || code).join(" or "), type].filter(Boolean).join(" ") + (alignment ? `, ${alignment}` : ""));
  // "12 (15 with mage armor)": an alternative AC in braces follows the one before it.
  add("Armor Class", asList(monster.ac).map((entry) => {
    if (typeof entry === "number") return String(entry);
    const text = `${entry?.ac ?? ""}${entry?.from ? ` (${entry.from.map(fiveToolsPlainText).join(", ")})` : ""}${entry?.condition ? ` ${fiveToolsPlainText(entry.condition)}` : ""}`;
    return entry?.braces ? `(${text})` : text;
  }).join(", ").replace(/, \(/g, " ("));
  // A 2024 stat block prints its Initiative: Dexterity modifier plus its proficiency bonus times the multiplier.
  if (isFiveTools2024(monster) && Number.isFinite(monster.dex)) {
    const bonus = Math.floor((monster.dex - 10) / 2) + (Number(monster.initiative?.proficiency) || 0) * crProficiencyBonus(monster.cr);
    add("Initiative", `${bonus >= 0 ? "+" : "−"}${Math.abs(bonus)} (${10 + bonus})`);
  }
  add("Hit Points", monster.hp ? (Number.isFinite(monster.hp.average) ? `${monster.hp.average}${monster.hp.formula ? ` (${monster.hp.formula})` : ""}` : fiveToolsPlainText(monster.hp.special || "")) : "");
  add("Speed", Object.entries(monster.speed && typeof monster.speed === "object" ? monster.speed : {}).filter(([mode]) => mode !== "canHover")
    .map(([mode, value]) => {
      const feet = typeof value === "object" ? `${value?.number ?? ""} ft.${value?.condition ? ` ${fiveToolsPlainText(value.condition)}` : ""}` : `${value} ft.`;
      return mode === "walk" ? feet : `${mode} ${feet}`;
    }).join(", "));
  if (ABILITY_ORDER.some((key) => Number.isFinite(monster[key]))) {
    add("", ABILITY_ORDER.map((key) => {
      const score = Number(monster[key]);
      const modifier = Math.floor((score - 10) / 2);
      // No break inside a score: "CHA 12 (+1)" stays on one line.
      return Number.isFinite(score) ? `${key.toUpperCase()} ${score} (${modifier >= 0 ? "+" : "−"}${Math.abs(modifier)})` : "";
    }).filter(Boolean).join("  "));
  }
  const bonuses = (value) => Object.entries(value && typeof value === "object" ? value : {})
    .filter(([, bonus]) => typeof bonus === "string" || typeof bonus === "number")
    .map(([key, bonus]) => `${key.length === 3 ? key[0].toUpperCase() + key.slice(1) : key.replace(/^\w/, (letter) => letter.toUpperCase())} ${bonus}`).join(", ");
  add("Saving Throws", bonuses(monster.save));
  add("Skills", bonuses(monster.skill));
  add("Damage Vulnerabilities", defenseList(monster.vulnerable));
  add("Damage Resistances", defenseList(monster.resist));
  add("Damage Immunities", defenseList(monster.immune));
  add("Condition Immunities", defenseList(monster.conditionImmune));
  add("Senses", [plainList(monster.senses), Number.isFinite(monster.passive) ? `passive Perception ${monster.passive}` : ""].filter(Boolean).join(", "));
  add("Languages", plainList(monster.languages) || (monster.languages === null ? "—" : ""));
  add("Challenge", typeof monster.cr === "string" ? monster.cr : monster.cr?.cr ? `${monster.cr.cr}${monster.cr.lair ? ` (${monster.cr.lair} in lair)` : ""}` : "");
  return rows;
}

function spellcastingText(block) {
  const list = (spells) => asList(spells).filter((entry) => !(entry && typeof entry === "object" && entry.hidden))
    .map((entry) => fiveToolsPlainText(entry && typeof entry === "object" ? entry.entry : entry)).filter(Boolean).join(", ");
  const lines = [entriesText(block.headerEntries)];
  // A list the stat block does not print ("hidden": the spell is named in the header, as the 2024 Misty Step).
  const shown = (key) => !asList(block.hidden).includes(key);
  for (const [level, entry] of Object.entries(shown("spells") && block.spells && typeof block.spells === "object" ? block.spells : {})) {
    const slots = Number(entry?.slots) > 0 ? ` (${entry.slots} slot${entry.slots === 1 ? "" : "s"}${entry.lower ? `, level ${level}` : ""})` : level === "0" ? " (at will)" : "";
    lines.push(`${SPELL_LEVEL_NAMES[Number(level)] || `Level ${level}`}${slots}: ${list(entry?.spells)}`);
  }
  if (block.will && shown("will")) lines.push(`At will: ${list(block.will)}`);
  const daily = Object.entries(shown("daily") && block.daily && typeof block.daily === "object" ? block.daily : {})
    .sort(([left], [right]) => Number.parseInt(right, 10) - Number.parseInt(left, 10));
  for (const [key, spells] of daily) lines.push(`${Number.parseInt(key, 10)}/day${key.endsWith("e") ? " each" : ""}: ${list(spells)}`);
  for (const [key, label] of [["weekly", "week"], ["rest", "rest"]]) {
    for (const [count, spells] of Object.entries(shown(key) && block[key] && typeof block[key] === "object" ? block[key] : {})) {
      lines.push(`${Number.parseInt(count, 10)}/${label}${count.endsWith("e") ? " each" : ""}: ${list(spells)}`);
    }
  }
  if (block.footerEntries) lines.push(entriesText(block.footerEntries));
  return lines.map(fiveToolsPlainText).filter(Boolean).join("\n");
}

export function fiveToolsStatblockSections(monster) {
  if (!monster || typeof monster !== "object") return { header: [], sections: [] };
  const named = (list) => asList(list).filter((entry) => entry && typeof entry === "object")
    .map((entry) => ({ name: fiveToolsPlainText(entry.name || ""), text: fiveToolsPlainText(entriesText(entry.entries ?? entry.entry)) }))
    .filter((entry) => entry.name || entry.text);
  const shortName = String(monster.shortName === true ? monster.name : monster.shortName || monster.name || "").toLowerCase();
  const rules2024 = isFiveTools2024(monster);
  const uses = monster.legendaryActions || 3;
  // The 2025 Monster Manual's opening of the legendary actions, with the uses in the lair (fase 3, lotto 6).
  const legendaryIntro = monster.legendaryHeader ? fiveToolsPlainText(entriesText(monster.legendaryHeader))
    : rules2024
      ? `Legendary Action Uses: ${uses}${monster.legendaryActionsLair ? ` (${monster.legendaryActionsLair} in Lair)` : ""}. Immediately after another creature's turn, the ${shortName} can expend a use to take one of the following actions. The ${shortName} regains all expended uses at the start of each of its turns.`
      : `The ${shortName} can take ${uses} legendary actions, choosing from the options below. Only one legendary action option can be used at a time and only at the end of another creature's turn. The ${shortName} regains spent legendary actions at the start of its turn.`;
  // A 2024 spellcasting is an action, a bonus action, a reaction or a legendary action (displayAs): it stands there.
  const spellcasting = (place) => asList(monster.spellcasting).filter((block) => block && typeof block === "object" && (block.displayAs || "trait") === place)
    .map((block) => ({ name: fiveToolsPlainText(block.name || "Spellcasting"), text: spellcastingText(block) }));
  // The paragraph that opens a section ("The vampire can take up to three reactions per round"), as a nameless entry.
  const opening = (value) => (value ? [{ name: "", text: fiveToolsPlainText(entriesText(value)) }].filter((entry) => entry.text) : []);
  const sections = [
    { title: "", entries: [...named(monster.trait), ...spellcasting("trait")] },
    { title: "Actions", entries: [...opening(monster.actionHeader), ...named(monster.action), ...spellcasting("action")] },
    { title: "Bonus Actions", entries: [...opening(monster.bonusHeader), ...named(monster.bonus), ...spellcasting("bonus")] },
    { title: "Reactions", entries: [...opening(monster.reactionHeader), ...named(monster.reaction), ...spellcasting("reaction")] },
    { title: "Legendary Actions", entries: monster.legendary || spellcasting("legendary").length
      ? [{ name: "", text: legendaryIntro }, ...named(monster.legendary), ...spellcasting("legendary")] : [] },
    { title: "Mythic Actions", entries: monster.mythic ? [...(monster.mythicHeader ? [{ name: "", text: fiveToolsPlainText(entriesText(monster.mythicHeader)) }] : []), ...named(monster.mythic)] : [] },
  ].filter((section) => section.entries.length);
  return { header: fiveToolsHeader(monster), sections };
}

const MOD_TEXT_PROPS = Object.freeze(["trait", "action", "bonus", "reaction", "legendary", "mythic", "spellcasting"]);
const MOD_ARRAY_MODES = new Set(["prependArr", "appendArr", "insertArr", "removeArr", "replaceArr", "replaceOrAppendArr", "appendIfNotExistsArr"]);
const monsterKey = (name, source) => `${String(name || "").trim().toLowerCase()}|${String(source || "").trim().toLowerCase()}`;
const clone = (value) => (value === undefined ? value : JSON.parse(JSON.stringify(value)));
const asList = (value) => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);

// The text of entries, never the names of the actions: "the goliath" becomes "Aruk" in what the actions say.
function replaceText(value, pattern, replacement) {
  if (typeof value === "string") return value.replace(pattern, replacement);
  if (Array.isArray(value)) return value.map((entry) => replaceText(entry, pattern, replacement));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, key === "name" ? entry : replaceText(entry, pattern, replacement)]));
  }
  return value;
}

function arrayMod(list, op, report, where) {
  const current = asList(list);
  const items = asList(op.items).map(clone);
  const byName = (target) => (entry) => typeof target === "string" && String(entry?.name ?? entry) === target;
  const indexOf = (target) => (typeof target === "object" && Number.isInteger(target?.index) ? target.index
    : target && typeof target === "object" && target.regex ? current.findIndex((entry) => new RegExp(target.regex, target.flags || "").test(String(entry?.name ?? entry)))
      : current.findIndex(byName(target)));
  switch (op.mode) {
    case "prependArr": return [...items, ...current];
    case "appendArr": return [...current, ...items];
    case "insertArr": return [...current.slice(0, op.index ?? current.length), ...items, ...current.slice(op.index ?? current.length)];
    case "appendIfNotExistsArr": return [...current, ...items.filter((item) => !current.some((entry) => String(entry?.name ?? entry) === String(item?.name ?? item)))];
    case "removeArr": {
      const names = asList(op.names);
      return current.filter((entry) => !names.includes(String(entry?.name ?? entry))
        && !asList(op.items).some((item) => JSON.stringify(item) === JSON.stringify(entry)));
    }
    case "replaceArr":
    case "replaceOrAppendArr": {
      const index = indexOf(op.replace);
      if (index < 0) {
        if (op.mode === "replaceOrAppendArr") return [...current, ...items];
        report.push(`${where}: «${typeof op.replace === "string" ? op.replace : "voce"}» da sostituire non trovata`);
        return current;
      }
      return [...current.slice(0, index), ...items, ...current.slice(index + 1)];
    }
    default: return current;
  }
}

function applyMods(monster, mods, report) {
  const result = monster;
  for (const [prop, ops] of Object.entries(mods || {})) {
    for (const op of asList(ops)) {
      const mode = typeof op === "string" ? op : op?.mode;
      const targets = prop === "*" ? MOD_TEXT_PROPS.filter((name) => result[name] !== undefined) : [prop];
      if (mode === "remove" && prop !== "*" && prop !== "_") delete result[prop];
      else if (mode === "replaceTxt" && op.replace) {
        const pattern = new RegExp(op.replace, `g${String(op.flags || "").replace(/g/g, "")}`);
        for (const name of targets) if (result[name] !== undefined) result[name] = replaceText(result[name], pattern, op.with ?? "");
      } else if (MOD_ARRAY_MODES.has(mode) && prop !== "*" && prop !== "_") result[prop] = arrayMod(result[prop], op, report, prop);
      else report.push(`modifica di 5eTools ignorata: ${mode || "?"}${prop === "_" || prop === "*" ? "" : ` (${prop})`}`);
    }
  }
  return result;
}

/**
 * The monster with its `_copy` resolved: { monster, report, error }. pool: every monster loaded with it (files,
 * pasted blocks). A missing base names the book to load; a chain deeper than 5, or a loop, is refused.
 */
export function resolveFiveToolsMonster(monster, pool = [], seen = new Set(), { allow2024 = false } = {}) {
  if (!monster?._copy) return { monster, report: [], error: "" };
  const { name, source, _mod: mods, _templates: templates, ...copyRest } = monster._copy;
  const key = monsterKey(name, source);
  if (seen.has(key) || seen.size >= 5) return { monster: null, report: [], error: `${monster.name}: catena di mostri derivati non risolvibile.` };
  const base = pool.find((entry) => monsterKey(entry?.name, entry?.source) === key);
  // missingSource: the book to load (or download from the archive, fase 3) for the base.
  if (!base) return { monster: null, report: [], missingSource: String(source || ""), error: `${monster.name} deriva da ${name} (${source}): carica anche il bestiario ${source}.` };
  // The merged monster carries the copy's own source: a 2024 base is caught here, before it.
  if (!allow2024 && isFiveTools2024(base)) return { monster: null, report: [], error: `${monster.name} deriva da ${name} (${source}), un mostro delle regole 2024: il plugin usa quelle del 2014.` };
  const resolvedBase = resolveFiveToolsMonster(base, pool, new Set([...seen, key]), { allow2024 });
  if (resolvedBase.error) return { monster: null, report: [], ...(resolvedBase.missingSource ? { missingSource: resolvedBase.missingSource } : {}), error: resolvedBase.error };
  const report = [`derivato da ${name} (${source})`, ...resolvedBase.report.filter((line) => !line.startsWith("derivato da"))];
  const { _copy: _ignored, ...own } = monster;
  const merged = { ...clone(resolvedBase.monster), ...clone(copyRest), ...clone(own) };
  delete merged._copy;
  applyMods(merged, mods, report);
  if (asList(templates).length) report.push(`modelli di 5eTools ignorati: ${asList(templates).map((entry) => entry?.name).filter(Boolean).join(", ")}`);
  return { monster: merged, report, error: "" };
}

/**
 * A 5eTools monster as a stat block of phase 1: { block, report, error }. block goes to the sheet's import as it is;
 * report lists, in Italian, what stays at the table (traits, legendary actions, spells, conditional defenses, the
 * actions with neither damage nor save) and, for a derived monster, its base; error refuses the monster (2024 data, a
 * derived monster whose base is not in pool, the monsters loaded with it).
 */
export function fiveToolsMonsterToStatblock(input, { pool = [], allow2024 = false } = {}) {
  if (!input || typeof input !== "object" || typeof input.name !== "string") return { block: null, report: [], error: "Non è un mostro di 5eTools." };
  if (!allow2024 && isFiveTools2024(input)) return { block: null, report: [], error: `${input.name} (${input.source}) è un mostro delle regole 2024: il plugin usa quelle del 2014.` };
  const resolved = resolveFiveToolsMonster(input, pool, new Set(), { allow2024 });
  if (resolved.error) return { block: null, report: [], ...(resolved.missingSource ? { missingSource: resolved.missingSource } : {}), error: resolved.error };
  const monster = resolved.monster;
  // A 2024 monster, or one derived from it (decision D2): played with the plugin's 2014 rules, said first.
  const rules2024 = isFiveTools2024(input) || isFiveTools2024(monster);
  const report = [...(rules2024 ? ["regole 2024: condizioni e regole del tracker restano quelle del 2014"] : []), ...resolved.report];
  const actions = [];
  const counts = { full: 0, partial: 0, manual: 0 };
  const casts = [];
  let multiattack = "";
  // "The pit fiend's weapon attacks are magical." (Magic Weapons, Angelic Weapons): its weapon attacks are marked so.
  const magicWeapons = (Array.isArray(monster.trait) ? monster.trait : []).some((trait) => /\bweapon attacks are magical\b/i.test(entriesText(trait?.entries)));
  for (const [list, suffix] of [[monster.action, ""], [monster.bonus, " (bonus action)"]]) {
    for (const action of Array.isArray(list) ? list : []) {
      if (/^Multiattack/i.test(String(action?.name || ""))) {
        multiattack = note(entriesText(action.entries));
        continue;
      }
      for (const entry of fiveToolsActions(action, { suffix, magicWeapons })) {
        // An action that only casts a spell (decision D11): an innate spell of the card, never the table's.
        const cast = entry.status === "manual" ? castSpellAction(action, entry) : null;
        if (cast) {
          casts.push({ ...cast, reportAt: report.length });
          report.push(`${entry.name}: incantesimo innato ${cast.spell.name}${cast.spell.perDay ? ` (${cast.spell.perDay}/giorno)` : ""}${cast.extra.length ? `; ${cast.extra.join("; ")}` : ""}`);
          continue;
        }
        counts[entry.status] += 1;
        if (entry.status === "manual") report.push(`da gestire al tavolo: ${entry.name}`);
        else if (entry.status === "partial") report.push(`${entry.name}: il tiro salvezza o la condizione al colpo resta nella nota`);
        if (entry.status === "manual") continue;
        const { status: _status, ...rest } = entry;
        actions.push(rest);
      }
    }
  }
  const magicNames = actions.filter((entry) => entry.magical).map((entry) => entry.name);
  if (magicNames.length) report.push(`attacchi magici, già segnati ✦ nella console: ${magicNames.join(", ")}`);
  const ac = Array.isArray(monster.ac) ? monster.ac[0] : monster.ac;
  const armorClass = typeof ac === "number" ? ac : Number(ac?.ac) || null;
  const walk = typeof monster.speed?.walk === "object" ? monster.speed.walk.number : monster.speed?.walk;
  const speeds = fiveToolsSpeeds(monster, report);
  const abilities = Object.fromEntries(["str", "dex", "con", "int", "wis", "cha"].filter((key) => Number.isFinite(monster[key])).map((key) => [key, monster[key]]));
  const savingThrows = monster.save && typeof monster.save === "object" ? { ...monster.save } : null;
  const nonmagical = { types: [], except: [] };
  const damageDefenses = {
    resistances: defenses(monster.resist, "resist", report, nonmagical),
    immunities: defenses(monster.immune, "immune", report, nonmagical),
    vulnerabilities: defenses(monster.vulnerable, "vulnerable", report, nonmagical),
    ...(nonmagical.types.length ? { nonmagical: [...new Set(nonmagical.types)] } : {}),
    ...(nonmagical.except.length ? { nonmagicalExcept: [...new Set(nonmagical.except)] } : {}),
  };
  const conditionImmune = (Array.isArray(monster.conditionImmune) ? monster.conditionImmune : [])
    .flatMap((entry) => (typeof entry === "string" ? [entry] : Array.isArray(entry?.conditionImmune) ? entry.conditionImmune : []))
    .map((entry) => (entry === "exhaustion" ? "indebolimento" : monsterImportConditionName(entry).toLocaleLowerCase("it") || entry));
  const traits = (Array.isArray(monster.trait) ? monster.trait : []).map((trait) => fiveToolsPlainText(trait?.name || "")).filter(Boolean);
  const notes = [traits.length ? `Tratti: ${traits.join(", ")}.` : "", conditionImmune.length ? `Immune a: ${conditionImmune.join(", ")}.` : ""].filter(Boolean).join(" ");
  // Traits, reactions and legendary actions are read in the console's Capacità tab (fase 4, lotto 5).
  if (traits.length) report.push(`tratti da leggere nella console (Capacità): ${traits.join(", ")}`);
  const legendary = fiveToolsLegendary(monster, report);
  const spellcasting = withCastSpells(fiveToolsSpellcasting(monster, report), casts, report);
  if (Array.isArray(monster.reaction) && monster.reaction.length) report.push(`reazioni da leggere nella console (Capacità): ${monster.reaction.map((entry) => fiveToolsPlainText(entry?.name || "")).join(", ")}`);
  if (monster.hp && !Number.isFinite(monster.hp.average)) report.push(`punti ferita speciali: ${fiveToolsPlainText(monster.hp.special || "")}`);
  const portrait = fiveToolsTokenPath({ ...monster, name: input.name, source: input.source });
  // The monster as read, kept in the GM's browser for its full stat block (lotto 4b).
  const resolvedMonster = { ...monster, name: input.name, source: input.source };
  const block = {
    kind: "monster", source: "5etools", ref: `${input.name}|${input.source}`, name: monster.name,
    // Its token image in 5eTools' image mirror (fase 4, lotto 3): the path; the sheet adds the mirror's address.
    ...(portrait ? { portrait: { fiveTools: portrait } } : {}),
    // Its size for the token on the map; of two ("Small or Medium", in the book's order) the first.
    ...(SIZE_NAMES[asList(monster.size)[0]] ? { size: SIZE_NAMES[asList(monster.size)[0]].toLowerCase() } : {}),
    ...(armorClass ? { armorClass } : {}),
    ...spellcasting,
    ...(legendary ? { legendary } : {}),
    // The console's «Immune» and Evasion (fase 5, lotto 2): the conditions it is immune to, an Evasion trait.
    ...(conditionImmune.length ? { conditionImmunities: conditionImmune } : {}),
    ...(traits.some((name) => /^Evasion$/i.test(name)) ? { evasion: true } : {}),
    ...(Number.isFinite(monster.hp?.average) ? { hitPoints: { average: monster.hp.average, ...(monster.hp.formula ? { formula: monster.hp.formula } : {}) } } : {}),
    ...(Number.isFinite(walk) && walk > 0 ? { speed: `${walk} ft` } : {}),
    ...(speeds ? { speeds } : {}),
    ...(Object.keys(abilities).length ? { abilities } : {}),
    ...(savingThrows ? { savingThrows } : {}),
    ...(Number.isFinite(monster.passive) ? { passivePerception: monster.passive } : {}),
    ...([damageDefenses.resistances, damageDefenses.immunities, damageDefenses.vulnerabilities].some((list) => list.length) ? { damageDefenses } : {}),
    ...(multiattack ? { multiattack } : {}),
    ...(notes ? { notes: notes.length > MAX_NOTE ? `${notes.slice(0, MAX_NOTE - 1).trimEnd()}…` : notes } : {}),
    actions,
  };
  return { block, report, counts, monster: resolvedMonster, error: "" };
}

// The monsters of everything the GM loaded in the sheet (files and pasted blocks, fase 2, lotto 3): one entry per name
// and source, the last one loaded winning, sorted by name. The 2024 monsters are counted and left out of the list
// (decision D6), unless the 2024 stat blocks are on (fase 3, lotto 6: allow2024); the derived monsters still find a
// base among all the loaded ones (pool).
export function fiveToolsCollection(inputs = [], { allow2024 = false } = {}) {
  const byKey = new Map();
  for (const input of inputs) for (const monster of fiveToolsMonsters(input)) byKey.set(monsterKey(monster.name, monster.source), monster);
  const pool = [...byKey.values()];
  const modern = allow2024 ? [] : pool.filter(isFiveTools2024);
  const monsters = pool.filter((monster) => allow2024 || !isFiveTools2024(monster))
    .sort((left, right) => left.name.localeCompare(right.name, "en") || left.source.localeCompare(right.source));
  return { pool, monsters, excluded2024: modern.length, sources: [...new Set(monsters.map((monster) => monster.source))].sort() };
}

// "Goblin Warrior (XMM) · 2024": the picker's entry, a 2024 monster marked as such.
export function fiveToolsMonsterLabel(monster) {
  return `${monster?.name || ""} (${monster?.source || ""})${monster?._copy ? " · derivato" : ""}${isFiveTools2024(monster) ? " · 2024" : ""}`;
}

// The monsters whose name or source holds every word of the query (case and accents aside), at most `limit`.
export function fiveToolsSearch(monsters = [], query = "", limit = 200) {
  const plain = (value) => String(value || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const words = plain(query).split(/\s+/).filter(Boolean);
  return monsters.filter((monster) => words.every((word) => plain(`${monster.name} ${monster.source}`).includes(word))).slice(0, limit);
}

// The line over the sections: where the monster comes from and how much of it the console registers.
export function fiveToolsImportSummary({ block, counts } = {}, monster = {}) {
  const parts = [`${counts?.full || 0} ${counts?.full === 1 ? "azione registrabile" : "azioni registrabili"}`];
  if (counts?.partial) parts.push(`${counts.partial} con il tiro salvezza al colpo nella nota`);
  if (counts?.manual) parts.push(`${counts.manual} da gestire al tavolo`);
  return `Da 5eTools (${monster.source || "?"}): ${block?.name || monster.name || ""}, ${parts.join(", ")}.`;
}
