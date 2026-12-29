export const TWINNED="stregone-metamagia-incantesimo-raddoppiato";

// A single target in the panel is necessary but does not exclude objects,
// secondary effects on other creatures, or changing targets during the spell.
// The same resolution rules also cover targeted healing without a saving throw.
export function attackWithSaveRows(id) {
  return id==="phb2014-raggio-di-infermita" || id==="phb2014-dardo-stregato";
}
const saveSpells=new Set([
  "phb2014-raggio-di-infermita","ray-of-enfeeblement","phb2014-dardo-stregato",
  "xanathar-flusso-di-energia-negativa","phb2014-duello-obbligato","phb2014-allucinazione-di-forza",
  "power-word-kill","polymorph",
  "heal","phb2014-parola-del-potere-guarire","lesser-restoration","greater-restoration","spare-the-dying",
  "animal-friendship","banishment","bestow-curse","blindness-deafness","charm-person","command",
  "dominate-beast","dominate-monster","dominate-person","feeblemind","finger-of-death","flesh-to-stone",
  "geas","harm","hideous-laughter","hold-monster","hold-person","imprisonment","modify-memory",
  "phantasmal-killer","planar-binding","suggestion","legacy-tashas-mind-whip","xanathar-aculeo-mentale",
  "xanathar-anatema-elementale","xanathar-charme-sui-mostri","xanathar-immolazione","xanathar-incuti-paura",
  "vicious-mockery","xanathar-morsa-del-gelo","xanathar-nemici-in-abbondanza","xanathar-prigione-mentale",
  "xanathar-vincolo-della-terra","tasha-scheggia-della-mente","phb2014-sussurri-dissonanti",
]);
const directAttacks=new Set(["guiding-bolt","chill-touch","ray-of-frost"]);
const singleCreature=new Set([
  ...directAttacks,
  "eldritch-blast","inflict-wounds","poison-spray","sacred-flame","shocking-grasp",
  "xanathar-infestazione","xanathar-rintocco-dei-morti","phb2014-frusta-di-spine","phb2014-globo-cromatico",
  ...saveSpells,
  "cure-wounds","healing-word","regenerate",
  "irresistible-dance","maze","power-word-stun","xanathar-parola-del-potere-dolore",
  "message","sending","xanathar-legame-con-le-bestie","phb2014-telepatia",
  "contagion","warding-bond","barkskin","darkvision","death-ward","enhance-ability","fly","foresight","freedom-of-movement",
  "gaseous-form","greater-invisibility","guidance","haste","heroism","invisibility","jump",
  "longstrider","mage-armor","mind-blank","protection-from-energy","protection-from-evil-and-good",
  "protection-from-poison","resistance","sanctuary","shield-of-faith","spider-climb","stoneskin",
  "tongues","true-seeing","xanathar-abilita-potenziata","tasha-fortezza-della-mente","phb2014-morte-apparente",
]);

export function twinCost(spell,session,targeting,build) {
  // At character level 5 even one beam per creature is already possible.
  if (spell.id==="eldritch-blast") {
    const total=build?.reduce((sum,entry)=>sum+Number(entry.level),0);
    if (!Number.isInteger(total) || total<1 || total>=5 || session?.castContext?.characterLevel>=5) return null;
  }
  const level=spell.level===0 ? 0 : session?.slotLevel ?? spell.level;
  const limit=targeting?.limit;
  if (!singleCreature.has(spell.id) || !Number.isInteger(level) || level<spell.level || level>9 ||
      limit?.maximum!==1 || (limit.additionalPerSlotAbove>0 && level>(limit.baseSlot ?? spell.level))) return null;
  return Math.max(1,level);
}

export function twinContract(contract,{split=false}={}) {
  const {presentation}=contract;
  const {inputs,targeting}=presentation;
  const save=saveSpells.has(contract.spell.id) || (split && contract.spell.id==="phb2014-corona-di-follia");
  const attack=directAttacks.has(contract.spell.id);
  const contagion=contract.spell.id==="contagion";
  return {...contract,presentation:{...presentation,
    ...(attack?{outcomes:{...presentation.outcomes,options:[
      ...presentation.outcomes.options,{value:"critical",label:"Critico"}]}}:{}),
    // The disease has no initial damage roll. Use one physical attack result on each selected row.
    ...(contagion?{outcomes:{mode:"save",options:[
      {value:"failed",label:"Colpito"},{value:"immune",label:"Mancato"}]}}:{}),
    inputs:{...inputs,targets:{...inputs.targets,maximum:2},
      ...(contagion?{outcomes:{visible:true,required:true}}:{})},
    targeting:{...targeting,...(contagion?{twinnedContagion:true}:{}),...(attack || attackWithSaveRows(contract.spell.id)?{twinnedAttack:true}:{}),...(save?{twinnedSave:true}:{}),
      ...(save && targeting.spatialRules?.mode==="pairwise-distance"?{spatialRules:null}:{}),
      limit:{...targeting.limit,maximum:2,effectiveMaximum:2}}}};
}

// The ordinary attack fields gate the existing workflow. Per-creature rolls
// stay on the open cast and are discarded with it.
export function twinAttackSession(session,rolls,spellId) {
  const ids=session.targetIds || [];
  const saveRows=attackWithSaveRows(spellId);
  const attacks=Object.fromEntries(ids.map(id=>{
    const row=rolls.get(id) || {};
    if (!saveRows) return [id,row];
    const save=session.outcomes?.[id];
    const outcome=save==="immune" ? "miss" : ["failed","passed"].includes(save)
      ? row.outcome==="critical" ? "critical" : "hit" : "";
    return [id,{outcome,damage:row.damage}];
  }));
  const rows=Object.values(attacks);
  const hits=rows.filter(r=>r.outcome==="hit" || r.outcome==="critical");
  const ready=ids.length===2 && rows.length===2 && rows.every(r=>r.outcome==="miss" || hits.includes(r));
  const complete=ready && hits.every(r=>Number.isSafeInteger(r.damage) && r.damage>=0);
  return {...session,twinAttacks:attacks,
    attackOutcome:!saveRows && ready ? hits[0]?.outcome || "miss" : "",
    hpValues:{...session.hpValues,damage:complete ? hits[0]?.damage ?? 0 : null}};
}

export function pairedAttacks(spellId,ids,rolls,outcomes) {
  const saveRows=attackWithSaveRows(spellId);
  if ((!saveRows && !directAttacks.has(spellId)) || ids.length!==2 || ids[0]===ids[1]) return null;
  const attacks=ids.map(id=>{
    const row=rolls?.[id];
    if (saveRows && ((row?.outcome==="miss") !== (outcomes?.[id]==="immune"))) return null;
    if (row?.outcome==="miss") return {id,outcome:"miss",damage:0};
    if (!["hit","critical"].includes(row?.outcome) || !Number.isSafeInteger(row.damage) || row.damage<0) return null;
    return {id,outcome:row.outcome,damage:row.damage};
  });
  return attacks.every(Boolean) ? attacks : null;
}

// The pairwise restriction belongs to the spell's higher-slot option.
// Distance from the caster still applies to each of the two targets.
export function twinnedSaveRule(rule,enabled) {
  if (!enabled || (!saveSpells.has(rule?.spellId) && rule?.spellId!=="phb2014-corona-di-follia")) return rule;
  const targeting=rule.targeting;
  return {...rule,targeting:{...targeting,maximum:2,baseMaximum:2,additionalPerSlotAbove:0,
    ...(targeting.spatial?.mode==="pairwise-distance"?{spatial:null}:{})}};
}
