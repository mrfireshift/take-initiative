import { rangerSpellOption } from "./rangerSpellOptions.js";

export const DEFT="ranger-deft-explorer";
export const TIRELESS=DEFT+"-instancabile";
export const tirelessPool={id:TIRELESS+"-usi",classId:"ranger",name:"Instancabile",
  capacity:{type:"formula",expression:"bonus_competenza"},refresh:[{event:"riposo_lungo",amount:"massimo"}]};
export const optionalRangerFeatures=[
  rangerSpellOption,
  {...rangerSpellOption,id:DEFT,name:"Esploratore Esperto",minimumLevel:1,
    replacesFeatureId:"ranger-esploratore-nato",
    description:"Sostituisce Esploratore Nato. Scegli un’abilità competente da raddoppiare e due lingue. Dal 6° aggiungi 1,5 m al passo e puoi nuotare e scalare alla stessa velocità. Al 10° ottieni Instancabile."},
  {...rangerSpellOption,id:TIRELESS,name:"Instancabile",minimumLevel:10,grantedByFeatureId:DEFT,
    description:"Con un’azione ottieni 1d8 + Saggezza PF temporanei, almeno 1. Ogni riposo breve riduce di uno l’indebolimento.",
    activation:{primary:"azione"},automationLevel:"assistita",
    runtimeSupport:{status:"implemented",adapter:"resource-only",reason:null},
    trackedResourcePoolIds:[tirelessPool.id],resourceCosts:[{poolId:tirelessPool.id,amount:1}],
    effectPlan:{kind:"none",temporaryHp:{applyTo:"source",amount:{die:"1d8",plusAbility:"wis",minimum:1}}}},
];

// In an imported profile with both boxes checked the explicit optional choice takes precedence.
export function rangerReplacedIds(available,enabled) {
  return new Set(available.filter(f=>f.replacesFeatureId && enabled.has(f.id)).map(f=>f.replacesFeatureId));
}
