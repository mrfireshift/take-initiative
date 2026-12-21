export const PSI="guerriero-guerriero-psionico";
export const POWER=PSI+"-potere-psionico", DICE=POWER+"-usi", RECOVER=POWER+"-recupero",
  FIELD=POWER+"-campo-protettivo", STRIKE=POWER+"-colpo-psionico", MIND=PSI+"-scudo-mentale";
export const psiDie=level=>level>=17?12:level>=11?10:level>=5?8:6;
export const psiPools=[{
  id:RECOVER,name:"Recupero psionico",capacity:{type:"fixed",value:1,class_id:"guerriero"},
  refresh:["riposo_breve","riposo_lungo"].map(event=>({event,amount:"massimo"})),
}];

export function withPsiRules(feature) {
  switch (feature.id) {
    case POWER: return {...feature,trackedResourcePoolIds:[DICE,RECOVER],
      description:"Dadi pari al doppio della competenza. Recuperi tutti i dadi al riposo lungo e uno con un’azione bonus una volta per riposo."};
    case FIELD: return {...feature,description:"Reazione quando tu o una creatura visibile entro 9 m subite danni. Sottrai un dado psionico + Intelligenza, minimo 1."};
    case MIND: return {...feature,description:"Resistenza ai danni psichici. A inizio turno puoi spendere un dado per terminare insieme tutti gli effetti che ti rendono affascinato o spaventato."};
    default: return feature;
  }
}
