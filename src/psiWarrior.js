import { SHROUD_NAME, twilightCover } from "./clericOptions.js";
import { STEP_SWARM } from "./rangerSwarm.js";
export const PSI="guerriero-guerriero-psionico";
export const POWER=PSI+"-potere-psionico", DICE=POWER+"-usi", RECOVER=POWER+"-recupero",
  FIELD=POWER+"-campo-protettivo", STRIKE=POWER+"-colpo-psionico", MIND=PSI+"-scudo-mentale";
export const TELEKINETIC_MASTER=PSI+"-maestro-della-telecinesi";
export const BULWARK=PSI+"-baluardo-della-forza";
export function hasBulwark(meta) {
  const pills=meta?.conditions?.instances??meta?.conditions;
  return Array.isArray(pills) && pills.some(c=>c?.active!==false && c?.effectId===BULWARK);
}

export const grantsHalfCover=id=>id===BULWARK || id===STEP_SWARM;
export function halfCoverSource(meta) {
  if (hasBulwark(meta)) return "Baluardo della Forza";
  const pills=meta?.conditions?.instances??meta?.conditions;
  return Array.isArray(pills) && pills.some(c=>c?.active!==false && c?.effectId===STEP_SWARM)?"Sciame Possente":twilightCover(meta)?SHROUD_NAME:"";
}
export const coverSave=(meta,ability,value)=>ability==="dex" && Number.isFinite(value) && halfCoverSource(meta)?value+2:value;
export const ADEPT=PSI+"-adepto-telecinetico";
export const LEAP=ADEPT+"-balzo", THRUST=ADEPT+"-spinta", MOVING=POWER+"-movimento-telecinetico";
export function leapRange(card,manual) {
  const walk=Number(card?.speed??manual);
  return Number.isFinite(walk) && walk>0 ? 2*walk : 0;
}
export const withThrust=activation=>({...activation,dc:"int",choices:[
  {id:"solo",label:"Solo danno"},
  {id:"prone",label:"Spinta · a terra",save:"str",effect:{condition:"Prono"}},
  {id:"push",label:"Spinta · fino a 3 m",save:"str",effect:{note:"Sposta il bersaglio fino a 3 m in orizzontale."}},
]});
export const psiDie=level=>level>=17?12:level>=11?10:level>=5?8:6;
export const psiPools=[[BULWARK+"-usi","Baluardo della Forza"],[RECOVER,"Recupero psionico"],[MOVING+"-usi","Movimento Telecinetico"],[LEAP+"-usi","Balzo Psionico"]]
  .map(([id,name])=>({
  id,name,capacity:{type:"fixed",value:1,class_id:"guerriero"},
  refresh:(id===BULWARK+"-usi"?["riposo_lungo"]:["riposo_breve","riposo_lungo"]).map(event=>({event,amount:"massimo"})),
}));

export function withPsiRules(feature) {
  switch (feature.id) {
    case TELEKINETIC_MASTER: return {...feature,activation:{primary:"azione"},quickActionEligible:true,
      innateSpell:{spellId:"telekinesis",slotLevel:5,self:false,ability:"int"},
      runtimeSupport:{status:"implemented",adapter:"resource-only"},
      description:"Telecinesi senza componenti, usando Intelligenza. Un lancio per riposo lungo, poi un dado psionico per lancio. Mentre mantieni la concentrazione puoi effettuare un attacco con arma come azione bonus in ciascun tuo turno."};
    case BULWARK: return {...feature,trackedResourcePoolIds:[BULWARK+"-usi"],targetRemovalMode:"single",
      description:"Seleziona creature visibili entro 9 m, fino al modificatore di Intelligenza (minimo una). Puoi includere te stesso. Azione bonus una volta per riposo lungo, poi un dado psionico per uso.",
      effectPlan:{...feature.effectPlan,detail:"Mezza copertura per un minuto o fino all’incapacità del Guerriero. +2 a CA e TS Destrezza. Vale solo la copertura migliore.",
        mechanics:{armorClass:{bonus:2},cover:"half"}}};
    case POWER: return {...feature,trackedResourcePoolIds:[DICE,RECOVER],
      description:"Dadi pari al doppio della competenza. Recuperi tutti i dadi al riposo lungo e uno con un’azione bonus una volta per riposo."};
    case STRIKE: return {...feature,description:"Una volta nel tuo turno, dopo aver inflitto danni con un’arma entro 9 m. Aggiungi un dado psionico + Intelligenza come danni da forza, anche sul critico."};
    case MOVING: return {...feature,trackedResourcePoolIds:[MOVING+"-usi"],
      description:"Sposta fino a 9 m un’altra creatura consenziente o un oggetto libero fino a Grande, visibile entro 9 m. Un uso per riposo, poi un dado per uso. Per un oggetto Minuscolo da o verso la mano puoi registrare solo il costo."};
    case ADEPT: return {...feature,trackedResourcePoolIds:[LEAP+"-usi"],description:"Balzo come azione bonus per volare al doppio della velocità fino a fine turno. Un uso per riposo, poi un dado per uso. Dopo il danno di Colpo Psionico puoi chiedere un TS Forza per far cadere il bersaglio prono o spostarlo fino a 3 m in orizzontale."};
    case FIELD: return {...feature,description:"Reazione quando tu o una creatura visibile entro 9 m subite danni. Sottrai un dado psionico + Intelligenza, minimo 1."};
    case MIND: return {...feature,description:"Resistenza ai danni psichici. A inizio turno puoi spendere un dado per terminare insieme tutti gli effetti che ti rendono affascinato o spaventato."};
    default: return feature;
  }
}
