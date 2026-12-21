import { SOUL_POWER, SOUL_DICE, SOUL_RECOVER, KNACK, PSYCHIC_WHISPERS, VEIL, GUIDED, REND, PSI_TELEPORT } from "./soulknife.js";
import { GHOST_WALK, ghostPool } from "./phantom.js";
const sub="ladro-indagatore-";
export const DETAILS=sub+"occhio-per-i-dettagli";
export const EYE=sub+"occhio-infallibile";
export const EAR=sub+"orecchio-per-l-inganno";
export const STEADY_EYE=sub+"occhio-di-lince";

export const eyePool={id:EYE+"-usi",name:"Occhio Infallibile",classId:"ladro",
  capacity:{type:"formula",expression:"max(1, modificatore_saggezza)"},
  refresh:[{event:"riposo_lungo",amount:"massimo"}]};

export const ELEGANT="ladro-spadaccino-manovra-elegante";
export function withRogueRules(feature) {
  if (feature.id===PSYCHIC_WHISPERS) return {...feature,quickActionEligible:false,trackingMode:"active",
    targetMode:"selection",targeting:{mode:"single-target",maxTargets:null,excludeSource:true},targetRemovalMode:"single",
    runtimeSupport:{status:"implemented",adapter:"condition",reason:null},missingForExecution:[],
    effectPlan:{kind:"condition",conditionName:feature.name,effectKind:"buff",
      detail:"Telepatia con la Lama Spirituale entro 1,5 km. Rimuovi la condizione per scollegarti."}};
  if ([GUIDED,REND,VEIL,PSI_TELEPORT].includes(feature.id)) return {...feature,quickActionEligible:false};
  if (feature.id===SOUL_POWER) return {...feature,trackedResourcePoolIds:[SOUL_DICE,SOUL_RECOVER],
    description:"Dadi pari al doppio della competenza. Li ripristini al riposo lungo e ne recuperi uno con un’azione bonus una volta per riposo."};
  if (feature.id===KNACK) return {...feature,quickActionEligible:false,
    description:"Dopo una prova fallita con competenza usa il calcolatore nella scheda. Spendi il dado solo se la prova riesce."};
  if (feature.id===GHOST_WALK) return {...feature,resourceCosts:[{poolId:ghostPool.id,amount:1}],
    trackedResourcePoolIds:[ghostPool.id],effectPlan:{...feature.effectPlan,
      detail:"Volo stazionario 3 m per 10 minuti. Gli attacchi contro di te hanno svantaggio. Attraversi oggetti e creature come terreno difficile. Se termini il turno al loro interno subisci 1d10 danni da forza."}};
  if (feature.id===ELEGANT) return {...feature,quickActionEligible:true,trackingMode:"active",
    effectPlan:{kind:"condition",conditionName:feature.name,effectKind:"buff",
      detail:"Vantaggio alla prossima prova di Acrobazia o Atletica entro fine turno. Dopo una prova al tavolo rimuovi l’effetto."},
    duration:{rounds:null,timing:"turn-end"},runtimeSupport:{status:"implemented",adapter:"condition",reason:null},
    automationLevel:"assistita",missingForExecution:[]};
  if (feature.id!==EYE) return feature;
  return {...feature,trackingMode:"instant",effectPlan:{kind:"none"},
    description:"Se non sei accecato o assordato, percepisci gli inganni magici e i mutaforma trasformati entro 9 m. Il GM conferma la presenza senza svelarne la natura.",
    trackedResourcePoolIds:[eyePool.id],resourceCosts:[{poolId:eyePool.id,amount:1}],
    runtimeSupport:{status:"implemented",adapter:"resource-only",reason:null},missingForExecution:[]};
}

const mastermind="ladro-pianificatore-";
export const TACTICS=mastermind+"maestro-di-tattiche";
export const INTRIGUE=mastermind+"maestro-di-intrighi";
export const MANIPULATOR=mastermind+"manipolatore-intuitivo";
export const DECEIT=mastermind+"anima-ingannevole";

export function deceitNote(id) {
  if (id==="detect-thoughts") return "Anima Ingannevole · serve il consenso del Ladro. Per simulare pensieri opponi Inganno a Intuizione.";
  if (id==="zone-of-truth") return "Anima Ingannevole · nessuna costrizione magica a dire la verità. Verifica al tavolo il divieto di mentire.";
  return "";
}

export const DUELIST="ladro-spadaccino-maestro-duellante";
export const AUDACITY="ladro-spadaccino-audacia-del-fanfarone";
export function rogueRecovery(pool) {
  return pool.id===DUELIST+"-usi"?{...pool,refresh:[
    {event:"riposo_breve",amount:"massimo"},{event:"riposo_lungo",amount:"massimo"},
  ]}:pool;
}
