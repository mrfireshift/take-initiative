export const REINFORCEMENTS="ranger-viandante-fatato-rinforzi-fatati";
export const MISTY_WANDERER="ranger-viandante-fatato-viandante-velato";

export function withFeyMagic(feature) {
  const summon=feature.id===REINFORCEMENTS;
  if (!summon && feature.id!==MISTY_WANDERER) return feature;
  return {...feature,quickActionEligible:true,activation:{primary:summon?"azione":"azione_bonus"},
    innateSpell:{spellId:summon?"tasha-evoca-folletto":"misty-step",slotLevel:summon?3:2,
      self:summon,ability:"wis",rangerFreeCast:feature.name,
      note:summon?"Nessun componente materiale. Puoi scegliere 1 minuto senza concentrazione."
        :"Puoi portare una creatura consenziente visibile entro 1,5 m."}};
}
