export const PSI="guerriero-guerriero-psionico";
export const POWER=PSI+"-potere-psionico", DICE=POWER+"-usi", RECOVER=POWER+"-recupero",
  FIELD=POWER+"-campo-protettivo", STRIKE=POWER+"-colpo-psionico", MIND=PSI+"-scudo-mentale";
export const ADEPT=PSI+"-adepto-telecinetico";
export const withThrust=activation=>({...activation,dc:"int",choices:[
  {id:"solo",label:"Solo danno"},
  {id:"prone",label:"Spinta · a terra",save:"str",effect:{condition:"Prono"}},
  {id:"push",label:"Spinta · fino a 3 m",save:"str",effect:{note:"Sposta il bersaglio fino a 3 m in orizzontale."}},
]});
export const psiDie=level=>level>=17?12:level>=11?10:level>=5?8:6;
export const psiPools=[{
  id:RECOVER,name:"Recupero psionico",capacity:{type:"fixed",value:1,class_id:"guerriero"},
  refresh:["riposo_breve","riposo_lungo"].map(event=>({event,amount:"massimo"})),
}];

export function withPsiRules(feature) {
  switch (feature.id) {
    case POWER: return {...feature,trackedResourcePoolIds:[DICE,RECOVER],
      description:"Dadi pari al doppio della competenza. Recuperi tutti i dadi al riposo lungo e uno con un’azione bonus una volta per riposo."};
    case STRIKE: return {...feature,description:"Una volta nel tuo turno, dopo aver inflitto danni con un’arma entro 9 m. Aggiungi un dado psionico + Intelligenza come danni da forza, anche sul critico."};
    case ADEPT: return {...feature,description:"Balzo come azione bonus per volare al doppio della velocità fino a fine turno. Dopo il danno di Colpo Psionico puoi chiedere un TS Forza per far cadere il bersaglio prono o spostarlo fino a 3 m in orizzontale."};
    case FIELD: return {...feature,description:"Reazione quando tu o una creatura visibile entro 9 m subite danni. Sottrai un dado psionico + Intelligenza, minimo 1."};
    case MIND: return {...feature,description:"Resistenza ai danni psichici. A inizio turno puoi spendere un dado per terminare insieme tutti gli effetti che ti rendono affascinato o spaventato."};
    default: return feature;
  }
}
