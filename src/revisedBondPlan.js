import { proficiencyBonusForLevel,totalCharacterLevel } from "./abilityModifiersCore.js";
import { creatureTypeOf } from "./transformationFormsCore.js";
import { companionOf } from "./rangerCompanionLink.js";
import { revisedTraining } from "./rangerTraining.js";
import { ANIMAL, BOND_UA, UA_BEAST, skills, animalLink, abilities, milestones } from "./revisedBond.js";

export function animalGrowth(profile,features,meta,config={}) {
  const level=profile.characterBuild?.find(c=>c.classId==="ranger-revised" && c.subclassId===UA_BEAST)?.level;
  const has=id=>features.some(f=>f.id===id);
  if (!(level>=3) || !has(ANIMAL) || !has(BOND_UA)) throw new Error("Verifica Compagno Animale e Legame del Compagno.");
  const bonus=proficiencyBonusForLevel(totalCharacterLevel(profile.characterBuild));
  const die=Number(config.die),base=Number(config.base);
  const trained=config.trained;
  if (![4,6,8,10,12,20].includes(die) || !Number.isInteger(base) || base<2 || base>9)
    throw new Error("Indica dado vita e competenza originale.");
  if (!Array.isArray(trained) || trained.length!==2 || new Set(trained).size!==2 || !trained.every(k=>Object.hasOwn(skills,k)))
    throw new Error("Scegli due abilità diverse.");
  const rolls=config.rolls || [],asi=config.asi || [],scores=config.scores || [];
  if (!Array.isArray(rolls) || rolls.length>17 || rolls.some(n=>!Number.isInteger(n) || n<1 || n>die))
    throw new Error("Verifica i tiri dei dadi vita, senza Costituzione.");
  if (!Array.isArray(scores) || scores.length>6 || scores.some(n=>!Number.isInteger(n) || n<1 || n>30))
    throw new Error("Verifica i punteggi originali.");
  const mods=meta.initiativeCard?.abilityModifiers || {};
  const increases=Object.fromEntries(abilities.map(a=>[a,0]));
  const count=milestones.filter(l=>l<=level).length;
  if (!Array.isArray(asi) || asi.length>10 || asi.some(a=>a && !abilities.includes(a))) throw new Error("Verifica gli aumenti.");
  for (const a of asi.slice(0,2*count)) if (a) increases[a]++;
  const change={};
  for (const [i,a] of abilities.entries()) {
    if (!increases[a]) continue;
    const score=scores[i];
    if (!Number.isInteger(score) || score<1 || score+increases[a]>20 ||
        (Number.isFinite(mods[a]) && Math.floor(score/2)-5!==mods[a])) throw new Error("Verifica il punteggio originale e il limite 20 · "+a);
    change[a]=Math.floor((score+increases[a])/2)-Math.floor(score/2);
  }
  const con=mods.con;
  if (level>3 && !Number.isInteger(con)) throw new Error("Registra il modificatore di Costituzione della bestia.");
  const originalDice=Number(config.originalDice || 0);
  if (!Number.isInteger(originalDice) || originalDice<0 || originalDice>100 || change.con && !originalDice)
    throw new Error("Per aumentare la Costituzione indica quanti dadi vita aveva la bestia.");
  const gain=Array.from({length:level-3},(_,i)=>Math.max(1,(rolls[i] ?? (die/2+1))+con+(change.con||0)))
    .reduce((a,b)=>a+b,originalDice*(change.con||0));
  const enemies=revisedTraining(profile,features);
  const attackAbility=config.attackAbility==="dex"?"dex":"str";
  const normalized={die,base,trained,rolls,asi,scores,originalDice,attackAbility};
  return {level,bonus,gain,config:normalized,change,attackDelta:bonus-base+(change[attackAbility]||0),
    damage:bonus+(change[attackAbility]||0),enemies:enemies?{bonus:enemies.bonus,greater:enemies.greater,enemies:enemies.enemies.map(({type})=>({type}))}:null,
    features:features.filter(f=>f.id.startsWith(UA_BEAST+"-")).map(f=>f.id)};
}

export function linkAnimal(pill,profile,features,meta,config,previous=null) {
  if (!pill || !meta || companionOf(meta) || (animalLink(meta) && animalLink(meta).id!==previous?.id))
    throw new Error("Seleziona una bestia libera.");
  const raw=meta.creatureType || meta.creatureTypeName || meta.creatureTypeLabel || meta.initiativeCard?.monster?.type;
  const {type,swarm}=creatureTypeOf(raw);
  if (swarm || (type && type!=="beast")) throw new Error("Serve una singola bestia.");
  const data=animalGrowth(profile,features,meta,config);
  pill.mechanics={uaBeast:data,armorClass:{bonus:data.bonus+(data.change.dex||0)},
    ...(data.gain?{maxHp:{amount:data.gain,raisesCurrent:false,stack:ANIMAL}}:{})};
  const trained=data.config.trained.map(name=>{
    const a=skills[name],mod=meta.initiativeCard?.abilityModifiers?.[a];
    return name+" "+(Number.isFinite(mod)?mod+data.bonus+(data.change[a]||0):"da verificare");
  });
  pill.effectDetail="Iniziativa autonoma, niente Multiattacco. Competenza +"+data.bonus+" anche a CA, danni e tutti i TS. "+
    trained.join(" · ")+". +"+(data.level-3)+" DV, +"+data.gain+" PF massimi. In viaggio puoi muoverti furtivamente col Ranger a passo normale.";
}
