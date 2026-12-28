import { damageTypeLabel } from "./damageTypes.js";
import { getPcAttackSpell } from "./pcAttackSpellCatalog.js";
import { spellDamageTypes } from "./spellDamageDefenseCore.js";
import { getSpellDefinition } from "./spells-srd.js";
import { AWAKENED_BOOK } from "./wizardScribe.js";
import { wizardOrigin } from "./wizardSpells.js";

// Only immediate casts whose single damage field goes through the panel's defenses.
// Zones, later ticks, separate attack rolls and mixed damage stay with the GM.
const immediate=new Set([
  "burning-hands","thunderwave","xanathar-catapulta","xanathar-scossa-tellurica",
  "shatter","legacy-tashas-mind-whip","xanathar-aculeo-mentale","xanathar-sciame-di-palle-di-neve-di-snilloc",
  "xanathar-vampa-di-aganazzar","fireball","lightning-bolt","xanathar-eruzione-terrestre",
  "xanathar-onda-di-marea","xanathar-passo-del-tuono","blight","cone-of-cold","xanathar-scossa-sinaptica",
  "xanathar-flusso-di-energia-negativa","chain-lightning","circle-of-death","disintegrate","freezing-sphere",
  "finger-of-death","feeblemind","sunburst","xanathar-orrido-avvizzimento-di-abi-dalzim","xanathar-urlo-psichico",
]);

// A damage type can be mentioned without being dealt by the spell (e.g. resistance).
const elements=["acid","cold","fire","lightning","thunder"];
const prismatic=["acid","cold","fire","lightning","poison"];
const mentioned=new Map([
  ["xanathar-assorbire-elementi",elements],["protection-from-energy",elements],["glyph-of-warding",elements],
  ["xanathar-anatema-elementale",elements],["xanathar-soffio-del-drago",prismatic],
  ["prismatic-spray",prismatic],["prismatic-wall",prismatic],["fire-shield",["cold","fire"]],
  ["xanathar-coltello-di-ghiaccio",["piercing"]],["xanathar-sfera-della-tempesta",["lightning"]],
  ["flaming-sphere",["fire"]],["cloudkill",["poison"]],["phb2014-nube-di-pugnali",["slashing"]],
  ["tasha-fortezza-della-mente",["psychic"]],["tasha-sudario-spirituale",["cold","necrotic","radiant"]],
  ["xanathar-lama-dombra",["psychic"]],["tasha-miscela-caustica-di-tasha",["acid"]],
  ["stoneskin",["bludgeoning","piercing","slashing"]],["mind-blank",["psychic"]],["weird",["psychic"]],
]);

export function wizardBookDamageOptions(card,spell,slotLevel) {
  if (!immediate.has(spell?.id)) return [];
  const types=spellDamageTypes(spell.id);
  return types.length===1 ? choicesForBook(card,spell,slotLevel,types) : [];
}

// Multi-ray casts in the attack console change once, before the first registration.
// Chromatic Orb already exposes six native choices. Offer only additional types.
export function wizardBookAttackOptions(card,id,slotLevel) {
  const attack=getPcAttackSpell(id);
  if (!attack || attack.fromActiveSpell || attack.leap) return [];
  return choicesForBook(card,getSpellDefinition(id),slotLevel,attack.types || [attack.type]);
}

function choicesForBook(card,spell,slotLevel,types) {
  if (!spell || !Number.isInteger(slotLevel) || slotLevel<spell.level ||
      !card?.characterBuild?.some(c=>c.classId==="mago" && c.subclassId==="mago-ordine-degli-scribi" && c.level>=2) ||
      (card.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes(AWAKENED_BOOK))) return [];
  const book=card.spellbook;
  const fromBook=id=>!book.manualIds?.includes(id) && wizardOrigin(card,id)?.uncertain===false;
  if (!types.length || !book?.spellIds?.includes(spell.id) || !fromBook(spell.id)) return [];
  const choices=new Map();
  for (const id of book.spellIds) {
    const donor=getSpellDefinition(id);
    if (id===spell.id || donor?.level!==slotLevel || !fromBook(id)) continue;
    const attack=getPcAttackSpell(id);
    const available=[...spellDamageTypes(id),...(attack?.types ?? [attack?.type]),...(mentioned.get(id) ?? [])];
    for (const type of available) {
      if (!type || types.includes(type) || choices.has(type)) continue;
      const name=donor.displayName || donor.name;
      const damage=damageTypeLabel(type);
      const title=damage[0].toUpperCase()+damage.slice(1);
      choices.set(type,{
        value:[spell.id,slotLevel,id,type].join("/"),
        label:!name || title.toLowerCase()===name.toLowerCase() ? title : title+" · "+name,
        transmutedType:{bookFrom:types[0],bookTo:type},
      });
    }
  }
  return [...choices.values()];
}
