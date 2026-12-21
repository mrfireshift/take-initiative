export const KNIGHT="guerriero-cavaliere-runico";
export const CARVER=KNIGHT+"-intagliatore-di-rune";
export const COLOSSUS=KNIGHT+"-colosso-runico";
export const GIANT=KNIGHT+"-potenza-del-gigante";
export const RUNIC_SHIELD=KNIGHT+"-scudo-runico";
const rune=CARVER+"-runa-";
export const FIRE=rune+"del-fuoco", FROST=rune+"del-gelo", STONE=rune+"della-pietra",
  CLOUD=rune+"delle-nuvole", HILL=rune+"delle-colline", STORM=rune+"delle-tempeste";
const notes={
  [KNIGHT+"-competenze-bonus"]:"Competenza negli strumenti da fabbro e lingua Gigante.",
  [CARVER]:"Al riposo lungo incidi ogni runa su un diverso oggetto da portare o indossare. Segna gli oggetti nelle note e abilita le rune che porti. Puoi sostituirne una salendo di livello da Guerriero.",
  [GIANT]:"Vantaggio alle prove e ai TS di Forza. In Attacchi scegli il danno aggiuntivo una volta nel tuo turno. La taglia cambia se lo spazio lo consente.",
  [RUNIC_SHIELD]:"Quando un altro bersaglio visibile entro 18 m viene colpito, puoi far ripetere il d20 dell’attaccante. Usa il nuovo tiro.",
  [KNIGHT+"-statura-torreggiante"]:"Aggiungi 3d4 × 2,54 cm alla statura. Il dado di Potenza del Gigante diventa d8.",
  [KNIGHT+"-maestro-delle-rune"]:"Due usi separati per ciascuna runa, recuperati a ogni riposo.",
  [COLOSSUS]:"Il dado diventa d10. Se scegli la taglia Enorme, la portata aumenta di 1,5 m finché sei Enorme.",
  [FIRE]:"Competenza raddoppiata nelle prove con strumenti in cui sei competente. Sul colpo con arma in Attacchi aggiungi 2d6 fuoco e chiedi un TS Forza per le catene.",
  [FROST]:"Vantaggio a Addestrare Animali e Intimidire. Attiva per +2 a prove e TS su Forza e Costituzione per 10 minuti.",
  [STONE]:"Vantaggio a Intuizione e scurovisione 36 m. Reazione a fine turno di un bersaglio visibile entro 9 m. TS Saggezza.",
  [CLOUD]:"Vantaggio a Rapidità di Mano e Inganno. Reazione per deviare un colpo entro 9 m verso un altro bersaglio entro 9 m, escluso l’attaccante. Mantieni il tiro originale.",
  [HILL]:"Resistenza al veleno e vantaggio ai TS contro l’avvelenamento. Attiva per resistere ai danni contundenti, perforanti e taglienti per 1 minuto.",
  [STORM]:"Vantaggio a Arcano. Non puoi essere sorpreso se non sei incapacitato. Durante lo Stato Profetico usa la reazione per dare vantaggio o svantaggio entro 18 m.",
};

export function runePools(features) {
  return features.filter(f=>f.parentFeatureId===CARVER).map(f=>({
    id:f.id+"-usi",name:f.name,capacity:{type:"fixed",value:1,class_id:"guerriero"},
    maximumByClassLevel:Object.fromEntries(Array.from({length:20},(_,i)=>[i+1,i<14?1:2])),
    refresh:["riposo_breve","riposo_lungo"].map(event=>({event,amount:"massimo"})),
  }));
}
export function withRuneRules(feature) {
  if (!notes[feature.id]) return feature;
  const entry={...feature,description:notes[feature.id]};
  if (feature.parentFeatureId===CARVER) {
    const poolId=feature.id+"-usi";
    entry.resourceCosts=[{poolId,amount:1}];
    entry.trackedResourcePoolIds=[poolId];
    if (feature.effectPlan?.detail) entry.effectPlan={...feature.effectPlan,
      detail:feature.effectPlan.detail.replace(/ Uso per riposo breve da segnare al tavolo\.?/u,"")};
  }
  return entry;
}

export function runeActive(meta,id) {
  const pills=meta?.conditions?.instances ?? meta?.conditions;
  return Array.isArray(pills) && pills.some(c=>c?.active!==false && c?.effectId===id);
}

export function frostBonus(meta,ability,value) {
  return Number.isFinite(value) && ["str","con"].includes(ability) && runeActive(meta,FROST) ? value+2 : value;
}
