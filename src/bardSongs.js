import { TERROR } from "./bardWhispers.js";
import { classSpellDC } from "./abilityModifiersCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";

export const COMBAT_INSPIRATION="bardo-collegio-del-valore-ispirazione-in-combattimento";
export const UNBREAKABLE="bardo-collegio-dell-incanto-maesta-inviolabile";
export const majestyPool={id:UNBREAKABLE+"-usi",name:"Maestà Inviolabile",capacity:{type:"fixed",value:1,class_id:"bardo"},
  maximumByClassLevel:{"14":1},refresh:[{event:"riposo_breve",amount:"massimo"},{event:"riposo_lungo",amount:"massimo"}]};
export const MAJESTY="bardo-collegio-dell-incanto-manto-di-maesta";
export const PERFORMANCE="bardo-collegio-dell-incanto-esibizione-estasiante";

export function bardSpellDC(profile) {
  return classSpellDC(profile,"cha");
}

export function bardRecovery(pool) {
  return [PERFORMANCE+"-usi",TERROR+"-usi"].includes(pool.id) ? {...pool,refresh:[
    {event:"riposo_breve",amount:"massimo"},{event:"riposo_lungo",amount:"massimo"},
  ]} : pool;
}

export function performanceNote(profile) {
  const dc=bardSpellDC(profile);
  const limit=Math.max(1,profile?.abilityModifiers?.cha ?? 1);
  return "Dopo almeno 1 minuto, fino a "+limit+" "+(limit===1?"umanoide":"umanoidi")+" entro 18 m. Serve aver visto e sentito tutta l’esibizione. TS Saggezza"+(dc?" CD "+dc:"")+".";
}

export const MANTLE="bardo-collegio-dell-incanto-manto-di-ispirazione";
export function mantleSummary(action) {
  const {amount,beneficiaries}=action.mantle;
  return amount+" PF temporanei a "+beneficiaries.join(", ")+(action.movers.length?
    " · Movimento senza AdO con reazione di "+action.movers.join(", "):"");
}

export const SONG="bardo-canto-di-riposo";
export const COUNTERCHARM="bardo-controfascino";
export const countercharmNote="Controfascino · vantaggio al TS se senti il Bardo.";
export const songDie=level=>level>=17?"d12":level>=13?"d10":level>=9?"d8":"d6";

export function withBardSongs(feature) {
  if (feature.id===UNBREAKABLE) {
    const description="Per 1 minuto o finché non sei incapacitato. Chi tenta di attaccarti per la prima volta nel turno deve superare un TS Carisma. Se fallisce cambia bersaglio o perde l’attacco. Se riesce ha svantaggio ai TS contro i tuoi incantesimi nel tuo prossimo turno.";
    return {...feature,description,effectPlan:{...feature.effectPlan,detail:description},
      resourceCosts:[{poolId:majestyPool.id,amount:1}],trackedResourcePoolIds:[majestyPool.id]};
  }
  if (feature.id===MAJESTY) return {...feature,description:"Concentrazione, fino a 1 minuto. Lanci Comando senza slot adesso e puoi ripeterlo con un’azione bonus in ciascun tuo turno. Chi è affascinato da te fallisce automaticamente il TS."};
  if (feature.id===PERFORMANCE) return {...feature,activation:{primary:"1 minuto"},
    description:"Chi fallisce è affascinato per 1 ora. Il fascino termina se subisce danni, se lo attacchi o se ti vede attaccare o danneggiare un alleato. Chi supera il tiro non si accorge del tentativo."};
  if (feature.id===MANTLE) return {...feature,description:"Spendi un’Ispirazione per dare PF temporanei a creature entro 18 m che vedi e che ti vedono, fino al tuo modificatore di Carisma (minimo una). Chi li riceve può usare la reazione per muoversi subito senza provocare attacchi di opportunità."};
  // It is the recipient who may react. The Bard has paid for this die when granting it.
  if (feature.id===COMBAT_INSPIRATION) return {...feature,activation:{primary:"passiva"},trackedResourcePoolIds:[],resourceCosts:[],
    description:"Chi riceve il tuo dado può aggiungerlo ai danni di un’arma. In alternativa può usare la propria reazione per aggiungerlo alla CA contro un attacco, dopo il tiro e prima di sapere se colpisce."};
  if (feature.id===SONG) return {...feature,description:"Al termine del riposo breve, tu e gli amici che ti sentono e spendono almeno un Dado Vita recuperate anche 1d6 PF. Il dado diventa d8 al 9°, d10 al 13° e d12 al 17°."};
  if (feature.id!==COUNTERCHARM) return feature;
  return {...feature,duration:{...feature.duration,endConditions:["incapacitato","terminazione_volontaria"]},
    description:"Fino alla fine del tuo prossimo turno, tu e gli amici entro 9 m che ti sentono avete vantaggio ai TS contro Affascinato e Spaventato. Puoi terminare prima. L’esibizione termina se sei incapacitato o ridotto al silenzio."};
}

// A deaf performer can still play. Only actual silence stops the performance.
export function silenced(instances) {
  return Array.isArray(instances) && instances.some(c=>c?.active!==false &&
    (["silence-zone","hallow-silence"].includes(c?.effectId) || c?.condition==="Silenziato"));
}

export function hearsCountercharm(meta) {
  const effects=meta?.conditions?.instances ?? meta?.conditions;
  if (!Array.isArray(effects) || !effects.some(c=>c?.active!==false &&
    (c?.effectId===COUNTERCHARM || c?.effectId===COUNTERCHARM+":area"))) return false;
  return !hasEffectiveCondition(effects,"Assordato") && !silenced(effects);
}
