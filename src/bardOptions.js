import { proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";

export const ELOQUENCE="bardo-collegio-dell-eloquenza";
export const CONTAGIOUS=ELOQUENCE+"-ispirazione-contagiosa";
export const UNFAILING=ELOQUENCE+"-ispirazione-infallibile";
export const SPEECH=ELOQUENCE+"-linguaggio-universale";
export const UNSETTLING=ELOQUENCE+"-parole-inquietanti";

export function unsettlingPenalty(meta) {
  const pills=meta?.conditions?.instances ?? meta?.conditions;
  if (!Array.isArray(pills)) return 0;
  let amount=0;
  for (const effect of pills) {
    if (effect?.active===false || effect?.effectId!==UNSETTLING) continue;
    // Older pills and History retain the rolled condition even when choiceId is absent.
    const value=Number(/^value-([1-9]|1[012])$/.exec(effect.choiceId)?.[1]
      ?? /^Parole Inquietanti [−-]([1-9]|1[012])$/.exec(effect.condition)?.[1]);
    if (value>amount) amount=value;
  }
  return amount;
}

export const CREATION="bardo-collegio-della-creazione";
export const MOTE=CREATION+"-granello-di-potenziale";
export const CREATE_ITEM=CREATION+"-compimento-della-creazione";
export const ANIMATE_ITEM=CREATION+"-creazione-animata";
export const DANCING_DODGE=ANIMATE_ITEM+"-schivata";
export function dancingDodgeActive(meta) {
  const pills=meta?.conditions?.instances ?? meta?.conditions;
  return !!dancingSource(meta) && pills.some(c=>c?.active!==false && c?.effectId===DANCING_DODGE);
}

export function dancingSource(meta) {
  const pills=meta?.conditions?.instances ?? meta?.conditions;
  return Array.isArray(pills)?pills.find(c=>c?.active!==false && c?.effectId===ANIMATE_ITEM)?.sourceId || "":"";
}

export const creationMinimum=id=>id===ANIMATE_ITEM?3:2;
export const CRESCENDO=CREATION+"-crescendo-creativo";

export function creationSlots(slots,minimum=2) {
  return slots.filter(s=>s.level>=minimum && s.current>0).map(s=>({
    label:"Slot "+(s.pact?"del Patto ":"")+s.level+"° · "+s.current+" disponibili",
    value:s.poolId,slotLevel:s.level,slotPact:s.pact
  }));
}

export function creationPayment(options,value) {
  const selected=options.find(s=>s.value===value);
  return selected ? {slotLevel:selected.slotLevel,slotPact:selected.slotPact} : null;
}

export function creationUse(feature,card,daily,slots,level,pact) {
  const hours=proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild));
  const result=feature.id===ANIMATE_ITEM ? feature : {...feature,duration:{rounds:600*hours}};
  const minimum=creationMinimum(feature.id);
  if (daily && level==null && !pact) return result;
  const slot=creationSlots(slots,minimum).find(s=>s.slotLevel===level && s.slotPact===pact);
  if (daily || !slot) throw new Error("Controlla l’uso gratuito o scegli uno slot disponibile di almeno "+minimum+"° livello.");
  return {...result,resourceCosts:[{poolId:slot.value,amount:1}]};
}

export function creationFeature(feature) {
  if (feature.id===ELOQUENCE+"-arte-oratoria") return {...feature,activation:{primary:"passiva"},
    description:"Nelle prove di Carisma (Persuasione o Inganno) puoi considerare 10 un risultato del d20 pari o inferiore a 9."};
  if (feature.id===UNFAILING) return {...feature,activation:{primary:"passiva"},
    description:"Se la prova, l’attacco o il TS fallisce anche dopo aver aggiunto il tuo dado, la creatura può conservarlo."};
  if (feature.id===CONTAGIOUS) return {...feature,
    description:"Dopo un successo su prova, attacco o TS con il tuo dado entro 18 m, puoi usare la reazione per ispirare un’altra creatura che ti senta entro 18 m, diversa da te. In Attive scegli Trasmetti sul dado usato. Recuperi gli usi con un riposo lungo."};
  if (feature.id===SPEECH) {
    const description="Per un’ora le creature scelte entro 18 m comprendono ciò che dici, in qualsiasi lingua. Comprensione unidirezionale. Scegline fino al modificatore di Carisma (minimo una). Dopo il primo uso spendi uno slot.";
    return {...feature,description,effectPlan:{...feature.effectPlan,detail:description}};
  }
  if (feature.id===UNSETTLING) return {...feature,description:"Spendi un dado di Ispirazione. Una creatura che vedi entro 18 m sottrae il risultato al prossimo tiro salvezza prima dell’inizio del tuo prossimo turno."};
  if (feature.id===ANIMATE_ITEM) return {...feature,description:"Anima per un’ora un oggetto non magico entro 9 m, al massimo Grande, non indossato né trasportato. Scegli la sua pedina. Termina a 0 PF, alla tua morte o quando animi un altro oggetto. Dopo il primo uso spendi uno slot di almeno 3° livello."};
  if (feature.id===CREATE_ITEM) return {...feature,trackingMode:"active",
    description:"Crea su un sostegno adeguato entro 3 m un oggetto non magico di valore fino a 20 mo per livello da Bardo. Taglia massima Media, Grande dal 6°, Enorme dal 14°. Dura un numero di ore pari al bonus di competenza. Un nuovo uso sostituisce il precedente. Crescendo modifica valore e quantità. Dopo il primo uso spendi uno slot di almeno 2° livello."};
  if (feature.id===CRESCENDO) return {...feature,activation:{primary:"passiva"},
    description:"Compimento può creare e mantenere fino al modificatore di Carisma di oggetti (minimo due), senza limite di valore. Uno solo di taglia massima, gli altri Piccoli o Minuscoli. Scegli tu quali spariscono oltre il limite."};
  if (feature.id!==MOTE) return feature;
  return {...feature,activation:{primary:"passiva"},trackedResourcePoolIds:[],resourceCosts:[],
    description:"Puoi accompagnare il dado con un granello. Su una prova il destinatario può ritirarlo e scegliere. Su un attacco il granello può infliggere danni da tuono. Su un TS dà PF temporanei. Dura quanto il dado."};
}

export const EXTRA_BARD="bardo-incantesimi-aggiuntivi";
export const MAGICAL_INSPIRATION="bardo-ispirazione-magica";
export const BARD_VERSATILITY="bardo-versatilita-bardica";
export const extraBardSpells=Object.freeze([
  "color-spray","command","aid","enlarge-reduce","mirror-image",
  "tasha-fortezza-della-mente","mass-healing-word","slow","phantasmal-killer","telepathic-bond",
  "heroes-feast","tasha-sogno-del-velo-celeste","prismatic-spray","antipathy-sympathy","prismatic-wall",
]);
export const magicDieNote="Anche su cure o danni di un tuo incantesimo per un solo bersaglio.";

const optional={
  classId:"bardo",subclassId:"",collection:"privilegi",source:"tasha",
  sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",defaultEnabled:false,
  quickActionEligible:false,activation:{primary:"passiva"},trackingMode:"instant",targetMode:"self",
  automationLevel:"riferimento",runtimeSupport:{status:"not-automated",adapter:null,reason:"passive"},
  trackedResourcePoolIds:[],resourceCosts:[],
};
export const optionalBardFeatures=[
  {...optional,id:EXTRA_BARD,minimumLevel:1,name:"Incantesimi del Bardo aggiuntivi",
    description:"La lista del Bardo include i quindici incantesimi aggiuntivi di Tasha. Per usarli devi impararli."},
  {...optional,id:MAGICAL_INSPIRATION,minimumLevel:2,name:"Ispirazione Magica",
    description:"Chi riceve il tuo dado può spenderlo quando lancia un incantesimo. Aggiunge il risultato alle cure o ai danni per un solo bersaglio."},
  {...optional,id:BARD_VERSATILITY,minimumLevel:4,name:"Versatilità Bardica",
    description:"Al 4°, 8°, 12°, 16° e 19° da Bardo puoi sostituire un trucchetto da Bardo con un altro della lista oppure spostare una Maestria su un’altra abilità in cui sei competente e non hai già Maestria."},
];
