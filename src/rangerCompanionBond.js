import { animalLink } from "./revisedBond.js";
import { proficiencyBonusForLevel,totalCharacterLevel } from "./abilityModifiersCore.js";
import { maxHpBaseValues } from "./maxHpModifierCore.js";
import { normalizeMonsterSize, MONSTER_TOKEN_SIZES } from "./tokenSizeCore.js";
import { challengeRatingValue, creatureTypeOf } from "./transformationFormsCore.js";
import { COMPANION, companionOf, TRAINING } from "./rangerCompanion.js";

export function linkCompanion(pill,build,meta,view,enabled=null,key="",replaceId="") {
  if (!pill || !meta) throw new Error("Seleziona la bestia compagna.");
  if (animalLink(meta) || companionOf(meta) && companionOf(meta).id!==replaceId) throw new Error("Bestia già legata a un Ranger.");
  const monster=meta.initiativeCard?.monster;
  const line=view?.header?.find(row=>!row.label)?.text || "";
  const sizeWord=line.split(/\s/u)[0];
  const kind=normalizeMonsterSize(sizeWord)?line.slice(sizeWord.length).trim():line;
  const {type,swarm}=creatureTypeOf(meta.creatureType || meta.creatureTypeName || meta.creatureTypeLabel || monster?.type || kind);
  if (swarm || (type && type!=="beast")) throw new Error("Occorre una sola bestia, non uno sciame.");
  const size=MONSTER_TOKEN_SIZES[normalizeMonsterSize(monster?.tokenSize || sizeWord)];
  if (size?.cells>1) throw new Error("La bestia deve essere di taglia Media o inferiore.");
  const cr=challengeRatingValue(monster?.cr ?? meta.challengeRating ?? view?.header?.find(row=>row.label==="Challenge")?.text?.split(" ")[0]);
  if (cr!==null && cr>0.25) throw new Error("GS della bestia superiore a 1/4.");
  const level=build.find(row=>row.classId==="ranger").level;
  const bonus=proficiencyBonusForLevel(totalCharacterLevel(build));
  const base=Number(maxHpBaseValues(meta,meta).hpMax);
  const known=Number.isFinite(base) && base>0;
  const amount=known ? Math.max(0,4*level-base) : 0;
  const magical=level>=7 && (!enabled || enabled.has(TRAINING));
  const mechanics={...pill.mechanics};
  delete mechanics.maxHp;
  pill.mechanics={...mechanics,companion:{level,bonus,magical,...(key?{key}:{})},armorClass:{bonus},
    ...(amount?{maxHp:{amount,raisesCurrent:false,stack:COMPANION}}:{})};
  pill.effectDetail=[
    "CA, attacchi, danni, TS e abilità con competenza +"+bonus+".",
    known?"PF massimi di base "+Math.max(base,4*level)+".":"Verifica i PF massimi, almeno "+4*level+".",
    magical?"Attacchi magici.":"",
    "Agisce all’iniziativa del Ranger. Senza ordini usa Schivare.",
    !type || !size || cr===null?"Verifica al tavolo che sia una bestia fino a taglia Media e GS 1/4.":"",
  ].filter(Boolean).join(" ");
}
