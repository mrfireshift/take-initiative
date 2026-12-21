const wild="barbaro-cammino-della-magia-selvaggia";
export const WILD_SURGE=wild+"-impeto-selvaggio";
export const UNSTABLE=wild+"-reazione-instabile";
export function hasRagingSurge(meta) {
  const active=meta.classFeatureState?.instances;
  return Array.isArray(active) && active.some(i=>i.featureId===WILD_SURGE && i.parentInstanceId
    && active.some(p=>p.featureId==="barbaro-ira" && p.instanceId===i.parentInstanceId));
}
export const CONTROLLED=wild+"-impeto-controllato";
export function controlledError(choice,dice,enabled) {
  if (!dice || (Array.isArray(dice) && dice.every(d=>!String(d??"").trim()))) return "";
  if (!enabled) return "Serve Impeto Controllato.";
  if (!Array.isArray(dice) || dice.length!==2 || dice.some(d=>! /^[1-8]$/.test(String(d))))
    return "Indica entrambi i d8 da 1 a 8.";
  if (!/^[1-8]$/.test(String(choice))) return "Seleziona un esito dell’Impeto.";
  const [a,b]=dice.map(String);
  return a===b || [a,b].includes(String(choice)) ? "" : "Scegli uno dei due esiti tirati.";
}
export const WILD_REPEAT=WILD_SURGE+"-ripeti";
const wildDetails={
  "1":"Scegli le creature visibili entro 9 m. Su TS Costituzione fallito subiscono 1d12 necrotici. Il d12 dei tuoi PF temporanei è separato.",
  "2":"Teletrasportati in uno spazio libero visibile entro 9 m. Durante l’Ira puoi ripetere con azione bonus.",
  "3":"Evoca lo spirito entro 1,5 m da una creatura visibile entro 9 m. A fine turno esplode. Ogni creatura entro 1,5 m effettua un TS Destrezza o subisce 1d6 da forza. Puoi ripetere con azione bonus.",
  "4":"Scegli un’arma impugnata. Fino alla fine dell’Ira infligge danni da forza, è leggera e da lancio (6/18 m). Se lascia la mano vi torna alla fine del turno.",
  "5":"Quando un attaccante ti colpisce con un tiro per colpire, le console gli applicano automaticamente 1d6 da forza. Per colpi fuori console applicalo al tavolo.",
  "8":"Un’altra creatura visibile entro 9 m. Su TS Costituzione fallito subisce 1d6 radianti ed è Accecata fino all’inizio del tuo prossimo turno. Puoi ripetere con azione bonus durante l’Ira.",
};
export const AWARENESS=wild+"-consapevolezza-magica";
export const BOLSTER=wild+"-magia-corroborante";
export const bolsterRecipientPool={id:BOLSTER+"-ricezione",name:"Ricevere uno slot da Magia Corroborante",
  capacity:{type:"fixed",value:1},refresh:[{event:"riposo_lungo",amount:"massimo"}]};
export const bolsterOptions=[
  {value:"bonus-d20",label:"1d3 · attacchi e prove"},
  ...[1,2,3].flatMap(level=>["slot","patto"].map(kind=>({value:kind+"-"+level,
    label:"Recupera slot "+(kind==="patto"?"del Patto ":"")+level+"°"}))),
];
export function bolsterChoice(choice,value) {
  if (choice==="bonus-d20") return {choiceId:choice};
  const match=/^(slot|patto)-([123])$/.exec(choice);
  if (!match) throw new Error("Scegli il beneficio.");
  return {choiceId:"recupero-slot",slotPact:match[1]==="patto",slotLevel:Number(match[2]),value};
}

export function withWildRules(feature) {
  if (feature.id===UNSTABLE) return {...feature,description:"Subito dopo un danno subito o un TS fallito in Ira, puoi usare la reazione per sostituire l’Impeto attuale con un nuovo tiro."};
  if (feature.id===CONTROLLED) return {...feature,description:"Quando determini l’Impeto puoi tirare due d8 e scegliere uno dei due esiti. Con un doppio puoi scegliere qualsiasi risultato."};
  if (feature.id===WILD_SURGE) return {...feature,choiceOptions:feature.choiceOptions.map(option=>{
    const lights=option.id==="6";
    if (!lights && option.id!=="7") return wildDetails[option.id]
      ? {...option,effectPlan:{...option.effectPlan,detail:wildDetails[option.id]}} : option;
    const detail=lights ? "+1 CA a te e agli alleati entro 3 m." : "Terreno difficile per i nemici entro 4,5 m.";
    const mechanics=lights ? {armorClass:{bonus:1}} : {};
    return {...option,effectPlan:{...option.effectPlan,kind:"aura",detail,mechanics,radiusMeters:lights?3:4.5,
      targetEffect:{conditionName:option.label,effectKind:lights?"buff":"debuff",detail,mechanics,
        targeting:{filter:lights?"friendly":"hostile",includeCaster:false}}}};
  })};
  if (feature.id===BOLSTER) return {...feature,defaultEnabled:true,
    description:"A contatto anche su di te. Aggiungi 1d3 agli attacchi e alle prove per 10 minuti oppure recupera uno slot speso entro il risultato di 1d3, una volta per riposo lungo di chi lo riceve.",
    choiceOptions:feature.choiceOptions.map(option=>option.id==="recupero-slot"
      ? {...option,effectPlan:{...option.effectPlan,detail:"Uno slot speso di livello fino al risultato di 1d3."}} : option)};
  if (feature.id!==AWARENESS) return feature;
  const detail="Fino alla fine del prossimo turno localizzi incantesimi e oggetti magici entro 18 m. Escludi la copertura totale e verifica gli oggetti al tavolo.";
  return {...feature,description:detail,trackingMode:"active",duration:{timing:"next-turn-end",rounds:null},
    effectPlan:{kind:"condition",conditionName:feature.name,detail},
    runtimeSupport:{status:"implemented",adapter:"condition",reason:null},missingForExecution:[]};
}

const schools={abjuration:"Abiurazione",conjuration:"Evocazione",divination:"Divinazione",
  enchantment:"Ammaliamento",evocation:"Invocazione",illusion:"Illusione",necromancy:"Necromanzia",transmutation:"Trasmutazione"};
export function magicSchool(spell) {
  const name=spell?.italianReference?.school || spell?.school;
  return schools[name?.toLowerCase()] || name || "scuola da verificare";
}

export function bolstered(instances) {
  // Normalized conditions can lack choiceId. Legacy slot recovery also used a timed pill.
  return Array.isArray(instances) && instances.some(c=>c?.active!==false && c?.effectId===BOLSTER
    && (c.choiceId ? c.choiceId==="bonus-d20" : c.condition==="Magia Corroborante: Bonus al d20"));
}

export function bolsteredTotal(total,roll) {
  if (total==null || String(total).trim()==="" || !Number.isInteger(Number(total))) return null;
  if (roll==null || roll==="") return Number(total);
  return [1,2,3].includes(Number(roll)) ? Number(total)+Number(roll) : null;
}
