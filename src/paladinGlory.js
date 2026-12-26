const oath="paladino-giuramento-di-gloria-";
export const ATHLETE=oath+"incanalare-divinita-atleta-impareggiabile";
export const INSPIRING=oath+"incanalare-divinita-punizione-ispiratrice";
export const ALACRITY=oath+"aura-di-alacrita";
export const GLORIOUS=oath+"difesa-gloriosa";
export const LEGEND=oath+"leggenda-vivente";
export const MORTAL_BULWARK="paladino-giuramento-delle-sentinelle-baluardo-dei-mortali";

export const alacritySpeed={addMeters:3,appliesTo:["walk"],label:"Aura di Alacrità (+3 m)"};

export function withGlory(feature) {
  if (feature.id===INSPIRING) return {...feature,quickActionEligible:false,
    runtimeSupport:{status:"implemented",adapter:"inspiring-smite",reason:null}};
  if (feature.id!==ALACRITY) return feature;
  const effect=feature.effectPlan;
  const radiusByClassLevel={...effect.radiusByClassLevel,18:3,19:3,20:3};
  return {...feature,duration:{rounds:null,endConditions:["Incapacitato"]},
    effectPlan:{...effect,radiusByClassLevel,targetEffect:{...effect.targetEffect,
      targeting:{filter:"friendly",includeCaster:false},mechanics:{movement:alacritySpeed}}}};
}

// One creature may take the hit and then receive temporary HP. Keep both intents on one write.
export function inspiringHpUpdates(updates) {
  const result=[];
  for (const update of updates) {
    const prior=update.hpIntent?.mode==="temp" && result.find(row=>row.itemId===update.itemId);
    if (!prior) {result.push(update);continue;}
    prior.tempHp=update.tempHp;
    prior.hpIntents=[prior.hpIntent,update.hpIntent];
    delete prior.hpIntent;
  }
  return result;
}
