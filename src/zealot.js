export const ZEALOT="barbaro-cammino-dello-zelota";
export const DIVINE_FURY=ZEALOT+"-furia-divina";
export const WARRIOR_GODS=ZEALOT+"-guerriero-degli-dei";
export const DIVINE_TYPES=["necrotic","radiant"];
export const zealotDamage=value=>DIVINE_TYPES.includes(value)?value:"";

export function divineRider(card,mandatory) {
  const type=zealotDamage(card.zealotDamage);
  const level=card.characterBuild.find(c=>c.classId==="barbaro").level;
  return {types:type?[type]:DIVINE_TYPES.slice(),auto:mandatory,mandatory,...(type?{rollBonus:Math.floor(level/2)}:{}),
    warning:type?"Inserisci solo i dadi. Il bonus è incluso nel conto.":"Inserisci il totale. Fissa il tipo in Statistiche per sommare il bonus automaticamente."};
}

export function divineRollBlocker(option,amount,critical) {
  if (option?.rollBonus==null) return "";
  const dice=critical?2:1;
  const roll=Number(amount)-option.rollBonus;
  return !Number.isInteger(roll) || roll<dice || roll>6*dice ? "Furia Divina · inserisci il tiro di "+dice+"d6." : "";
}

export const warriorSpellIds=new Set(["revivify","raise-dead","reincarnate","resurrection","true-resurrection"]);
export function warriorOfGods(card) {
  return card?.characterBuild?.some(c=>c.classId==="barbaro" && c.subclassId===ZEALOT && c.level>=3)
    && (!card.classFeaturesConfigured || card.enabledClassFeatureIds?.includes(WARRIOR_GODS));
}

export const FANATIC=ZEALOT+"-concentrazione-fanatica";
export const ZEALOUS=ZEALOT+"-presenza-zelante";

export function fanaticAvailable(meta) {
  const card=meta?.initiativeCard;
  if (!card?.characterBuild?.some(c=>c.classId==="barbaro" && c.subclassId===ZEALOT && c.level>=6)
    || (card.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes(FANATIC))) return false;
  const active=meta.classFeatureState?.instances;
  return Array.isArray(active) && active.some(i=>i.featureId==="barbaro-ira") && !active.some(i=>i.featureId===FANATIC);
}

export const BEYOND=ZEALOT+"-ira-imperitura";

export function beyondDeath(meta,instances=meta?.conditions?.instances ?? meta?.conditions) {
  const card=meta?.initiativeCard;
  return !!card?.characterBuild?.some(c=>c.classId==="barbaro" && c.subclassId===ZEALOT && c.level>=14)
    && (!card.classFeaturesConfigured || card.enabledClassFeatureIds?.includes(BEYOND))
    && Array.isArray(instances) && instances.some(c=>c?.active!==false && c?.type==="class-feature" && c.effectId==="barbaro-ira");
}
