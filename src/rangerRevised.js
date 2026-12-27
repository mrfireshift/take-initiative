import { animalStats } from "./revisedBond.js";
import { attackAdvantageBlock } from "./attackAdvantageBlock.js";
import { targetNotActedYet } from "./rogueAssassin.js";
import { ID } from "./constants.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { activeTransformation, creatureTypeOf } from "./transformationFormsCore.js";
import { revisedTraining } from "./rangerTraining.js";

const meta=item=>item?.metadata?.[ID+"/meta"];
export const UA_EXPLORER="ranger-revised-esploratore-nato";
export const explorerHint="Esploratore Nato · vantaggio nel primo turno contro chi non ha ancora agito.";

// Use the same initiative order as Assassin. Only the ranger's first entry
// counts, never an off-turn reaction or a second paragon turn.
export function explorerAdvantage(source,target,state) {
  const card=meta(source)?.initiativeCard;
  if (!source?.id || !target?.id || source.id===target.id || !state?.order?.length ||
      !card?.characterBuild?.some(c=>c.classId==="ranger-revised") ||
      !targetNotActedYet(state,target.id) || attackAdvantageBlock(target)) return false;
  const first=state.order.findIndex(id=>String(id).replace(/::p\d+$/u,"")===source.id);
  return first>=0 && first===Number(state.current) && getEnabledClassFeatures(card).some(f=>f.id===UA_EXPLORER);
}

function training(item) {
  const pet=animalStats(meta(item));
  if (pet) return pet.enemies;
  const card=meta(item)?.initiativeCard;
  if (!card?.characterBuild?.some(c=>c.classId==="ranger-revised")) return;
  return revisedTraining(card,getEnabledClassFeatures(card));
}

export function revisedCreatureType(item) {
  const data=meta(item);
  const form=activeTransformation(data);
  const raw=form ? form.form?.type : data?.creatureType || data?.creatureTypeName || data?.creatureTypeLabel || data?.initiativeCard?.monster?.type;
  if (raw?.type?.choose) return "";
  return creatureTypeOf(raw).type;
}

export function revisedWeaponBonus(source,target,attack) {
  if (!attack || attack.spellAttack || attack.cantrip || attack.spell || attack.save || attack.mode || attack.source || attack.breath) return 0;
  const data=training(source);
  if (!data?.enemies.length) return 0;
  const type=revisedCreatureType(target);
  return data.enemies.some(e=>e.type===type)?data.bonus:0;
}

// Saving throws are rolled at the table. Match the origin of the spell/ability,
// never the initial enemy or damage that only triggers a concentration check.
export const greaterEnemy=item=>training(item)?.greater || "";
export const greaterSaveHint="Nemico Prescelto Migliorato · vantaggio al TS contro incantesimi e capacità.";
export function greaterSaveNote(target,source) {
  const type=greaterEnemy(target);
  return type && type===revisedCreatureType(source)?greaterSaveHint:"";
}
