// The book is a focus. Only a shortened ritual spends the book's use.
// The mind's manifestation and the spells projected through it have separate costs.
import { spellSlotStatus } from "./spellSlotCore.js";
import { proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";

const prefix="mago-ordine-degli-scribi-";
export const AWAKENED_BOOK=prefix+"libro-degli-incantesimi-risvegliato";
export const MANIFEST_MIND=prefix+"mente-manifesta";
export const ONE_WORD=prefix+"comunione-con-il-testo";
export const SCRIVENER=prefix+"scrivano-arcano";
const daily=(id,name)=>({id,name,owner:{classId:"mago"},capacity:{type:"fixed",value:1},
  refresh:[{event:"riposo_lungo",amount:"massimo"}]});
export const mindPool=daily(MANIFEST_MIND+"-manifestazioni","Manifestazione gratuita");
export const scrollPool=daily(SCRIVENER+"-usi","Pergamena dello Scrivano");

export function scribePool(pool) {
  if (pool.id===AWAKENED_BOOK+"-usi") return {...pool,...daily(pool.id,"Rituale rapido")};
  if (pool.id===MANIFEST_MIND+"-usi") return {...pool,name:"Lanci dalla Mente"};
  return pool;
}

export function scribeFeature(feature) {
  switch(feature.id) {
    case prefix+"calamo-incantato":
      return {...feature,description:"Con una mano libera evochi un calamo che scrive senza inchiostro. Copi gli incantesimi in 2 minuti per livello. Con un’azione bonus puoi cancellare ciò che hai scritto entro 1,5 m. Il calamo svanisce se lo ricrei o muori."};
    case AWAKENED_BOOK:
      return {...feature,description:"Tenendo il libro puoi usarlo come focus da Mago. Per un lancio da Mago con slot puoi usare un tipo di danno citato in un altro incantesimo del libro di livello pari allo slot. Una volta per riposo lungo puoi lanciare un rituale da Mago senza aggiungere 10 minuti. Puoi sostituire il libro durante un riposo breve."};
    case MANIFEST_MIND:
      return {...feature,trackedResourcePoolIds:[MANIFEST_MIND+"-usi",mindPool.id],
        description:"Con il libro addosso, come azione bonus manifesti la Mente entro 18 m, la muovi fino a 9 m o la congedi. Dopo la prima manifestazione spendi uno slot. Nel tuo turno puoi lanciare dalla sua posizione usando i suoi sensi. La Mente svanisce oltre 90 m, con Dissolvi Magie, alla distruzione del libro o alla tua morte."};
    case SCRIVENER:
      return {...feature,automationLevel:"assistita",trackingMode:"instant",activation:{primary:"azione"},
        trackedResourcePoolIds:[scrollPool.id],resourceCosts:[{poolId:scrollPool.id,amount:1}],
        runtimeSupport:{status:"implemented",adapter:"resource-only"},missingForExecution:[],
        description:"Al termine del riposo lungo puoi copiare su una pergamena un incantesimo del libro di 1° o 2° che richieda un’azione. Solo tu puoi leggerla. Lancialo senza slot a un livello superiore. La pergamena svanisce dopo il lancio o al prossimo riposo lungo. Con il calamo dimezzi tempi e costi delle altre pergamene."};
    case ONE_WORD:
      return {...feature,description:"Con il libro hai vantaggio ad Arcano. Quando subisci danni puoi sacrificarne la Mente con una reazione per annullarli. Tira 3d6 e sospendi per 1d6 riposi lunghi incantesimi del libro di livello totale almeno pari al risultato. Non puoi lanciarli neppure da altre fonti. Se non bastano, scendi a 0 PF."};
    default:return feature;
  }
}

export const liveMind=state=>state?.instances?.find(i=>i.featureId===MANIFEST_MIND);
export const scribeLabel=id=>id===AWAKENED_BOOK?"Abbrevia rituale":id===MANIFEST_MIND?"Registra lancio":
  id===ONE_WORD?"Sacrifica Mente":id===SCRIVENER?"Usa pergamena":"";
export function scribeAvailable(id,state,card) {
  const maximum=id===MANIFEST_MIND ? proficiencyBonusForLevel(totalCharacterLevel(card?.characterBuild)) : 1;
  return (state?.resources?.[id+"-usi"]?.current ?? maximum)>0 &&
    (![MANIFEST_MIND,ONE_WORD].includes(id) || !!liveMind(state));
}

export function mindChoices(card,state) {
  if (liveMind(state)) return [];
  if ((state?.resources?.[mindPool.id]?.current ?? 1)>0) return [{poolId:mindPool.id,label:"Manifestazione gratuita"}];
  return spellSlotStatus(card.characterBuild,state?.resources).filter(s=>s.current>0).map(s=>({
    poolId:s.poolId,label:(s.pact?"Patto":"Slot")+" · "+s.level+"°",
  }));
}

export function manifestUse(feature,card,state,payment) {
  const option=mindChoices(card,state).find(s=>s.poolId===payment);
  if (!option) throw new Error("Controlla la manifestazione della Mente e lo slot scelto.");
  return {...feature,activation:{primary:"azione_bonus"},trackingMode:"active",resourceCosts:[{poolId:payment,amount:1}]};
}

export function scribeAction(id,state,card,{bonusBlocked=false,offTurn=false,reactionBlocked=false,incapacitated=false}={}) {
  if (!scribeLabel(id) || incapacitated) return null;
  if (id===MANIFEST_MIND && !liveMind(state)) {
    if (bonusBlocked || offTurn) return null;
    const choices=mindChoices(card,state);
    return choices.length ? {label:"Manifesta",choices,mode:"manifest"} : null;
  }
  if (!scribeAvailable(id,state,card) || id===MANIFEST_MIND && offTurn || id===ONE_WORD && reactionBlocked) return null;
  return {label:scribeLabel(id),choices:[],mode:"use"};
}
