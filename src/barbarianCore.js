import { bearAdvantage } from "./druidSpiritAura.js";
import { WATCHERS_WILL, mentalSaves } from "./paladinWatchers.js";
import { barbarianScoreView, sanitizeBarbarianScores } from "./characterDerivedStatsCore.js";
import { maxHpBonusOf } from "./maxHpModifierCore.js";
import { activeTransformation } from "./transformationFormsCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { samuraiExtraTurn } from "./samuraiTurn.js";
import { carryingTrinket } from "./phantom.js";
import { TRANCE } from "./sorcererOptions.js";
import { attackAdvantageBlock, TRANCE_ROLL_NOTE } from "./attackAdvantageBlock.js";
import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { hasRagingSurge, UNSTABLE } from "./barbarianWild.js";
import { hasReactionUsed, reactionBlocked } from "./reactionTrackerCore.js";
import { ZEALOUS, fanaticAvailable } from "./zealot.js";
import { GIANT, runeActive } from "./runeKnight.js";

// The players roll. A hazard can be seen even when its caster is hidden, or vice versa.
import { beastHas, BEAST_DEFENSE, abilities as beastAbilities } from "./revisedBond.js";
import { unsettlingPenalty } from "./bardOptions.js";
export function classSaveHints(meta,bear=false) {
  const hints = {};
  const card = meta?.initiativeCard;
  const level = card?.characterBuild?.find(c=>c.classId==="barbaro")?.level;
  const rage = runeActive(meta,"barbaro-ira") && card?.barbarianEquipment!=="heavy";
  const giant = runeActive(meta,GIANT);
  if (rage || giant || bear) hints.str = "vant. ("+[rage && "Ira", giant && "Potenza del Gigante",bear && "Spirito Orso"].filter(Boolean).join(", ")+")";
  if (level>=2 && (!card.classFeaturesConfigured || card.enabledClassFeatureIds?.includes("barbaro-percezione-del-pericolo"))) {
    const pills = meta.conditions?.instances ?? meta.conditions;
    if (!["Accecato","Assordato","Incapacitato","Morto"].some(c=>hasEffectiveCondition(pills,c)))
      hints.dex = "vant. se vedi l’effetto (Percezione del Pericolo)";
  }
  if (runeActive(meta,WATCHERS_WILL)) for (const ability of mentalSaves)
    hints[ability]="vant. (Volontà della Sentinella)";
  if (carryingTrinket(meta)) hints.con="vant. (Pegni dei Defunti)";
  const zeal=runeActive(meta,ZEALOUS),focus=fanaticAvailable(meta);
  const surge=level>=10 && card.characterBuild.some(c=>c.subclassId==="barbaro-cammino-della-magia-selvaggia")
    && (!card.classFeaturesConfigured || card.enabledClassFeatureIds?.includes(UNSTABLE)) && hasRagingSurge(meta)
    && !hasReactionUsed(meta.conditions) && !reactionBlocked(meta.conditions)
    && (meta.hp==null || meta.hp>0) && !hasEffectiveCondition(meta.conditions?.instances ?? meta.conditions,"Incapacitato");
  if (zeal || focus || surge) for (const ability of ["str","dex","con","int","wis","cha"]) {
    hints[ability]=[hints[ability],zeal && "vant. (Presenza Zelante)",focus && "se fallisci puoi ritirare (Concentrazione Fanatica)",
      surge && "se fallisci puoi cambiare Impeto (Reazione Instabile)"]
      .filter(Boolean).join(" · ");
  }
  if (beastHas(meta,BEAST_DEFENSE) && !hasEffectiveCondition(meta?.conditions?.instances ?? meta?.conditions,"Accecato"))
    for (const ability of beastAbilities) hints[ability]=[hints[ability],"Difesa della Bestia · vantaggio se vedi il Ranger"].filter(Boolean).join(" · ");
  if (runeActive(meta,TRANCE)) for (const ability of ["str","dex","con","int","wis","cha"])
    hints[ability]=[hints[ability],TRANCE_ROLL_NOTE].filter(Boolean).join(" · ");
  const penalty=unsettlingPenalty(meta);
  if (penalty) for (const ability of ["str","dex","con","int","wis","cha"])
    hints[ability]=[hints[ability],"−"+penalty+" al prossimo TS (Parole Inquietanti)"].filter(Boolean).join(" · ");
  return hints;
}

export function classSaveNote(item,ability,items) {
  return classSaveHints(item?.metadata?.[ID+"/meta"],ability==="str" && bearAdvantage(item,items))[ability] || "";
}

// The baseline entered on the sheet excludes bonuses from spells. Match it before changing the token.
export function primalMaximum(meta) {
  const card=meta?.initiativeCard;
  if (!card?.barbarianScores?.baseMax || !Number.isInteger(meta.hpMax) || !Number.isInteger(meta.hp) ||
      meta.hp<0 || meta.hp>meta.hpMax || activeTransformation(meta) || meta.sharedHpSourceId) return null;
  const scores=sanitizeBarbarianScores(card,card.barbarianScores);
  const bonus=barbarianScoreView(card,scores).hpBonus;
  return bonus>0 && scores.baseMax===meta.hpMax-maxHpBonusOf(meta) ? meta.hpMax+bonus : null;
}

export const RECKLESS="barbaro-attacco-irruento";
const metaOf=item=>item?.metadata?.[ID+"/meta"] || {};
function ownTurn(item,state) {
  return !!item && (initiativeTurnCreatureId(state)===item.id || samuraiExtraTurn(item,state));
}

export function checkReckless(item,turn) {
  const meta=metaOf(item);
  if (!ownTurn(item,turn.state)) throw new Error("Attacco Irruento richiede il tuo turno.");
  if (meta.pcAttackState?.firstAttackTurn===turn.turnKey)
    throw new Error("Decidi al primo attacco del turno.");
  if (hasEffectiveCondition(meta.conditions?.instances ?? meta.conditions,"Incapacitato"))
    throw new Error("Non puoi attaccare mentre sei incapacitato.");
  if (runeActive(meta,RECKLESS)) throw new Error("Attacco Irruento già attivo.");
}

export function recklessTargetNote(item) {
  return !attackAdvantageBlock(item) && runeActive(metaOf(item),RECKLESS) ? "Attacco Irruento del bersaglio · vantaggio al tiro per colpire." : "";
}

function meleeWeapon(attack) {
  return attack?.range==="melee" && !attack.cantrip && !attack.spell && !attack.mode && !attack.save;
}

export function recklessNotes(source,target,attack,state) {
  const notes=[recklessTargetNote(target)].filter(Boolean);
  if (!attackAdvantageBlock(target) && meleeWeapon(attack) && (!attack.weaponAbility || attack.weaponAbility==="str") &&
      runeActive(metaOf(source),RECKLESS) && ownTurn(source,state))
    notes.push("Attacco Irruento · vantaggio"+(attack.weaponAbility ? "." : " se usi Forza."));
  return notes;
}

// The first component holds the weapon die. Do not multiply a greatsword's pair or any extra damage.
export function brutalDice(card,attack,component) {
  if (!meleeWeapon(attack) || attack.monkWeapon==="unarmed" || component!==attack.components?.[0]) return 0;
  if (card?.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes("barbaro-critico-brutale")) return 0;
  const level=card?.characterBuild?.find(c=>c.classId==="barbaro")?.level;
  return level>=17 ? 3 : level>=13 ? 2 : level>=9 ? 1 : 0;
}

const ASPECT="barbaro-cammino-del-combattente-totemico-aspetto-della-bestia-";
export function totemAspectNotes(profile,enabled) {
  const has=animal=>enabled.some(f=>f.id===ASPECT+animal);
  const notes=[];
  if (has("orso")) {
    const {str}=barbarianScoreView(profile,sanitizeBarbarianScores(profile,profile.barbarianScores));
    const load=str ? "Trasporto "+(15*str)+" kg, spinta, traino e sollevamento "+(30*str)+" kg"
      : "Trasporto 15 × For kg, spinta, traino e sollevamento 30 × For kg";
    notes.push("Orso · "+load+" per taglia Piccola o Media senza altri bonus. Vantaggio alle prove di Forza per spingere, tirare, sollevare o rompere oggetti.");
  }
  if (has("aquila"))
    notes.push("Aquila · distingui i dettagli a 1,5 km come a 30 m. Percezione senza svantaggio per luce fioca.");
  if (has("lupo"))
    notes.push("Lupo · segui tracce a passo veloce e viaggi furtivamente a passo normale.");
  return notes;
}
