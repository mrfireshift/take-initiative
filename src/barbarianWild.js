const wild="barbaro-cammino-della-magia-selvaggia";
export const AWARENESS=wild+"-consapevolezza-magica";
export function withWildRules(feature) {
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
