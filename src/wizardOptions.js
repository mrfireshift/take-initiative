import { HYPNOTIC_GAZE, INSTINCTIVE_CHARM } from "./wizardEnchantment.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";

export const MASTER_TRANSMUTER="mago-scuola-di-trasmutazione-maestro-trasmutatore";
export const masterStonePool={
  id:MASTER_TRANSMUTER+"-usi",name:"Maestro Trasmutatore",owner:{classId:"mago"},
  capacity:{type:"fixed",value:1},maximumByClassLevel:{"14":1},
  refresh:[{event:"riposo_lungo",amount:"massimo"}],
};
export const transmutations=[
  {id:"object",label:"Trasformazione maggiore",note:"Manipola l’oggetto per 10 minuti. Risolvi la trasformazione al tavolo."},
  {id:"heal",label:"Panacea",note:"Seleziona chi tocchi per curare tutti i PF, le maledizioni, le malattie e i veleni."},
  {id:"life",label:"Ripristinare la vita",note:"Seleziona il morto che tocchi. Rianimare Morti senza slot. Verifica requisiti e componenti al tavolo."},
  {id:"youth",label:"Ripristinare la giovinezza",note:"Seleziona una creatura consenziente a contatto. Riduci l’età apparente di 3d10 anni, fino a un minimo di 13."},
];
export function stoneBlocker(meta,sourceId,requireStone=true) {
  const state=meta?.classFeatureState;
  if (state?.resources?.[masterStonePool.id]?.current===0) return "Pietra consumata. Puoi ricrearla dopo un riposo lungo.";
  if (!requireStone) return "";
  const active=state?.instances?.find(i=>i.featureId===TRANSMUTER_STONE && i.targetIds?.includes(sourceId));
  const effects=meta?.conditions?.instances ?? meta?.conditions;
  return active && Array.isArray(effects) && effects.some(c=>c?.active!==false && c?.effectId===TRANSMUTER_STONE &&
    c.sourceId===sourceId && c.parentEffectId===active.instanceId) ? "" : "Devi avere con te la tua Pietra del Trasmutatore.";
}
export const TRANSMUTER_STONE="mago-scuola-di-trasmutazione-pietra-del-trasmutatore";
export const SHAPECHANGER="mago-scuola-di-trasmutazione-mutaforma";
export const shapechangerPool={
  id:SHAPECHANGER+"-usi",name:"Mutaforma",owner:{classId:"mago"},
  capacity:{type:"fixed",value:1},maximumByClassLevel:{"10":1},
  refresh:["riposo_breve","riposo_lungo"].map(event=>({event,amount:"massimo"})),
};
export const THRALLS="mago-scuola-di-negromanzia-servitori-non-morti";
export const INURED="mago-scuola-di-negromanzia-impervio-alla-non-morte";
export function inuredToUndeath(card) {
  return !!card?.characterBuild?.some?.(c=>c.classId==="mago" && c.subclassId==="mago-scuola-di-negromanzia" && c.level>=10)
    && (!card.classFeaturesConfigured || !!card.enabledClassFeatureIds?.includes(INURED));
}

export const HARVEST="mago-scuola-di-negromanzia-raccolto-macabro";
export const harvestSpent=(meta,key)=>!!key && !!meta?.pcAttackState?.riderUses?.some?.(r=>r.turnKey===key && r.riderId===HARVEST);

export const IMPROVED_ILLUSION="mago-scuola-di-illusione-illusione-minore-migliorata";
export const SONG_VICTORY="mago-canto-della-lama-canzone-di-vittoria";
export const BLADESONG="mago-canto-della-lama-melodia-della-lama";
export const bladePool=Object.freeze({
  id:BLADESONG+"-usi",name:"Melodia della Lama",owner:{classId:"mago"},
  capacity:{type:"formula",expression:"bonus_competenza"},refresh:[{event:"riposo_lungo",amount:"massimo"}],
});

export function bladeEquipmentBlocked(card) {
  return card?.characterBuild?.some?.(c=>c.classId==="monaco" && card.monkEquipment==="shield" ||
    (c.classId==="barbaro" || c.subclassId==="chierico-dominio-della-forgia") && ["heavy","shield"].includes(card.barbarianEquipment));
}

export function bladesongBonus(meta) {
  const pills=meta?.conditions?.instances ?? meta?.conditions,card=meta?.initiativeCard;
  if (!Array.isArray(pills) || !pills.some(c=>c?.effectId===BLADESONG && c.active!==false) || bladeEquipmentBlocked(card)) return 0;
  if (!card?.characterBuild?.some?.(c=>c.classId==="mago" && c.subclassId==="mago-canto-della-lama" && c.level>=2) ||
      (card.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes(BLADESONG))) return 0;
  const int=abilityModifier(card.abilityModifiers,"int");
  return int===null ? 0 : Math.max(1,int);
}

export const POWER_SURGE="mago-magia-della-guerra-impulso-di-potere";
export const surgePool=Object.freeze({
  id:POWER_SURGE+"-usi",name:"Impulso di Potere",owner:{classId:"mago"},
  capacity:{type:"formula",expression:"max(1, modificatore_intelligenza)"},
  refresh:[{event:"riposo_lungo",amount:1}],
  specialRefresh:[{event:"riposo_breve",minClassLevel:6,amount:1,onlyWhenEmpty:true}],
});

export function powerSurgeLevel(card) {
  if (card?.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes(POWER_SURGE)) return 0;
  return card?.characterBuild?.find?.(c=>c.classId==="mago" && c.subclassId==="mago-magia-della-guerra" && c.level>=6)?.level || 0;
}

export const DEFLECTING_SHROUD="mago-magia-della-guerra-sudario-di-deviazione";

export function shroudTrigger(meta,turnKey) {
  const effects=meta?.conditions?.instances ?? meta?.conditions;
  if (!turnKey || !Array.isArray(effects) || meta?.pcAttackState?.riderUses?.some?.(r=>
    r.turnKey===turnKey && r.riderId===DEFLECTING_SHROUD)) return "";
  return effects.find(e=>e?.effectId===ARCANE_DEFLECTION && e.active!==false &&
    e.appliedAt?.turnKey===turnKey)?.parentEffectId || "";
}

export const ARCANE_DEFLECTION="mago-magia-della-guerra-deviazione-arcana";
export const ILLUSORY_SELF="mago-scuola-di-illusione-sosia-illusorio";
export const TRANSPOSITION="mago-scuola-di-evocazione-trasposizione-benevola";
export const TRANSPOSITION_POOL=TRANSPOSITION+"-usi";
export function hasTransposition(card) {
  return !!card?.characterBuild?.some(c=>c.classId==="mago" && c.subclassId==="mago-scuola-di-evocazione" && c.level>=6)
    && (!card.classFeaturesConfigured || !!card.enabledClassFeatureIds?.includes(TRANSPOSITION));
}
export const DURABLE_SUMMONS="mago-scuola-di-evocazione-evocazioni-perduranti";
export const FOCUSED_CONJURATION="mago-scuola-di-evocazione-evocazione-focalizzata";
export const OVERCHANNEL="mago-scuola-di-invocazione-saturazione-magica";
export const overchannelPool=Object.freeze({
  id:"mago-saturazione-magica-usi",name:"Saturazione Magica",owner:{classId:"mago"},
  forgetOnReset:true,refresh:[{event:"riposo_lungo",amount:"massimo"}],
});
export function canOverchannel(card) {
  return !!card?.characterBuild?.some(c=>c.classId==="mago" && c.subclassId==="mago-scuola-di-invocazione" && c.level>=14) &&
    (!card.classFeaturesConfigured || !!card.enabledClassFeatureIds?.includes(OVERCHANNEL));
}

export const EMPOWERED_EVOCATION="mago-scuola-di-invocazione-invocazione-potente";
export const SCULPT="mago-scuola-di-invocazione-plasmare-incantesimi";
export const PROJECTED_WARD="mago-scuola-di-abiurazione-interdizione-proiettata";
export const ARCANE_WARD="mago-scuola-di-abiurazione-interdizione-arcana";
export const WARD_HP="mago-interdizione-arcana-pf";
export function wardPool(pool) {
  return pool.id===WARD_HP ? {...pool,name:"Interdizione Arcana",forgetOnReset:true,
    refresh:[{event:"riposo_lungo",amount:"fine"}]} : pool;
}
export function abjurerLevel(card,feature=ARCANE_WARD) {
  if (card?.classFeaturesConfigured===true && !card.enabledClassFeatureIds?.includes(feature)) return 0;
  return Number(card?.characterBuild?.find(c=>c.classId==="mago" && c.subclassId==="mago-scuola-di-abiurazione")?.level) || 0;
}

export const SPELL_RESISTANCE="mago-scuola-di-abiurazione-resistenza-agli-incantesimi";
export const SPELL_SAVE_NOTE="TS con vantaggio · Abiurazione";
export const abjurerSave=card=>abjurerLevel(card,SPELL_RESISTANCE)>=14;
export const IMPROVED_ABJURATION="mago-scuola-di-abiurazione-abiurazione-migliorata";
export function improvedAbjuration(card) {
  if (abjurerLevel(card,IMPROVED_ABJURATION)<10) return 0;
  return proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild));
}

export const EXPERT_DIVINATION="mago-scuola-di-divinazione-divinazione-esperta";
export const PORTENT="mago-scuola-di-divinazione-portento";
export const PORTENT_DICE="mago-portento-dadi";
export function portentSpent(state,turnKey) {
  return !!turnKey && state?.resources?.[PORTENT_DICE]?.spentTurn===turnKey;
}
export const THIRD_EYE="mago-scuola-di-divinazione-terzo-occhio";
export const MASTERY="mago-maestria-negli-incantesimi";
export const SIGNATURE="mago-incantesimi-personali";
export const signaturePools=[1,2].map(n=>({
  id:"mago-incantesimo-personale-"+n+"-usi",name:"Incantesimo Personale "+n,
  owner:{classId:"mago"},capacity:{type:"fixed",value:1},maximumByClassLevel:{"20":1},
  refresh:["riposo_breve","riposo_lungo"].map(event=>({event,amount:"massimo"})),
}));

export const ARCANE_RECOVERY="mago-recupero-arcano";

export const EXTRA_WIZARD="mago-incantesimi-aggiuntivi";
export const WIZARD_FORMULAS="mago-formule-per-trucchetti";
const optional={
  classId:"mago",subclassId:"",collection:"privilegi",source:"tasha",
  sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",defaultEnabled:false,
  quickActionEligible:false,activation:{primary:"passiva"},trackingMode:"instant",targetMode:"self",
  automationLevel:"riferimento",runtimeSupport:{status:"not-automated",adapter:null,reason:"passive"},
  trackedResourcePoolIds:[],resourceCosts:[],
};
export const optionalWizardFeatures=[
  {...optional,id:WIZARD_FORMULAS,minimumLevel:3,name:"Formule per Trucchetti",
    description:"Al termine di un riposo lungo, consultando il libro, puoi sostituire un trucchetto da Mago con un altro della tua lista."},
  {...optional,id:EXTRA_WIZARD,minimumLevel:1,name:"Incantesimi del Mago aggiuntivi",
    description:"Puoi scegliere anche gli incantesimi aggiuntivi di Tasha quando impari un trucchetto o aggiungi un incantesimo al libro."},
];

export function wizardFeature(feature) {
  if (feature.id==="mago-magia-della-guerra-magia-durevole") return {...feature,
    description:"Mentre mantieni la concentrazione su un incantesimo, ottieni +2 alla CA e a tutti i tiri salvezza."};
  if (feature.id==="mago-magia-della-guerra-ingegno-tattico") return {...feature,
    description:"Puoi aggiungere il tuo modificatore di Intelligenza all’iniziativa."};
  if (feature.id===MASTER_TRANSMUTER) return {...feature,quickActionEligible:true,
    description:"Con un’azione consumi la tua pietra per ottenere un beneficio. Puoi crearne un’altra solo dopo un riposo lungo.",
    choiceOptions:transmutations,trackingMode:"instant",duration:{rounds:null},
    runtimeSupport:{status:"implemented",adapter:"resource-only"},missingForExecution:[],
    trackedResourcePoolIds:[masterStonePool.id],resourceCosts:[{poolId:masterStonePool.id,amount:1}]};
  if (feature.id==="mago-scuola-di-negromanzia-comandare-non-morti") return {...feature,
    description:"Se fallisce il tiro, il non morto ti obbedisce fino al prossimo uso del comando. Se lo supera, non puoi più usare il comando su di lui."};
  if (feature.id===TRANSMUTER_STONE) return {...feature,
    description:"Impieghi 8 ore per creare una pietra, sostituendo la precedente. Scegli il beneficio per chi la porta. Se la porti tu, puoi cambiarlo quando lanci una Trasmutazione di 1° livello o superiore.",
    choiceOptions:[...feature.choiceOptions,...[
      ["darkvision","Scurovisione","Scurovisione entro 18 m."],
      ["speed","Velocità","Velocità aumentata di 3 m se non sei ingombrato."],
      ["constitution","TS Costituzione","Competenza nei tiri salvezza su Costituzione."],
    ].map(([id,label,detail])=>({id,label,effectPlan:{kind:"condition",conditionName:feature.name,
      displayLabel:feature.name+" · "+label,detail}}))]};
  if (feature.id===SHAPECHANGER) return {...feature,
    innateSpell:{spellId:"polymorph",slotLevel:4,self:true,ability:"int"},
    activation:{primary:"azione"},quickActionEligible:true,trackingMode:"instant",automationLevel:"assistita",
    runtimeSupport:{status:"implemented",adapter:"resource-only"},missingForExecution:[],
    trackedResourcePoolIds:[shapechangerPool.id],resourceCosts:[{poolId:shapechangerPool.id,amount:1}],
    description:"Aggiungi Metamorfosi al libro se manca. Una volta per riposo breve o lungo puoi lanciarla senza slot solo su di te, scegliendo una bestia di GS 1 o inferiore."};
  if (feature.id===THRALLS) return {...feature,description:"Aggiungi Animare Morti al libro se manca. Quando lo lanci puoi animare un cadavere o un cumulo di ossa in più. I non morti creati con la tua Negromanzia aumentano i PF massimi del tuo livello da Mago e aggiungono il tuo bonus di competenza ai danni delle armi."};
  if (feature.id===INURED) return {...feature,description:"Hai resistenza ai danni necrotici e il tuo massimo di punti ferita non può essere ridotto."};
  if (feature.id===HARVEST) return {...feature,quickActionEligible:false,description:"Una volta per turno, se uccidi con un incantesimo di 1° livello o superiore, seleziona la vittima. Recuperi PF pari al doppio del livello del lancio, o al triplo per Negromanzia. Sono esclusi costrutti e non morti."};
  if (feature.id===IMPROVED_ILLUSION) return {...feature,description:"Impari Illusione Minore o, se la conosci già, un altro trucchetto da Mago a scelta, in aggiunta a quelli normali. Con Illusione Minore puoi creare insieme un suono e un’immagine."};
  if (feature.id==="mago-scuola-di-illusione-illusioni-duttili") return {...feature,description:"Se vedi una tua illusione di durata pari o superiore a 1 minuto, puoi usare un’azione per cambiarla entro i limiti dell’incantesimo."};
  if (feature.id==="mago-scuola-di-illusione-realta-illusoria") return {...feature,description:"Durante una tua illusione di 1° livello o superiore, con un’azione bonus puoi rendere reale per 1 minuto un oggetto inanimato e non magico dell’illusione. Non può infliggere danni né nuocere direttamente."};
  if (feature.id==="mago-scuola-di-ammaliamento-alterare-ricordi") return {...feature,description:"Quando affascini con un ammaliamento puoi nasconderlo a una delle creature affascinate. Una volta prima della fine, con un’azione puoi farle dimenticare parte di quel periodo se fallisce un TS su Intelligenza contro la tua CD da Mago. Il limite è 1 + modificatore di Carisma ore (minimo 1), entro la durata dell’incantesimo."};
  if (feature.id==="mago-scuola-di-ammaliamento-ammaliamento-condiviso") return {...feature,description:"Quando lanci un ammaliamento di 1° livello o superiore su una sola creatura puoi scegliere un secondo bersaglio."};
  if (feature.id==="mago-canto-della-lama-arte-della-guerra-e-del-canto") return {...feature,
    description:"Ottieni competenza nelle armature leggere, in un’arma da mischia a una mano a tua scelta e, se ti manca, in Intrattenere."};
  if (feature.id==="mago-canto-della-lama-attacco-extra") return {...feature,
    description:"Con l’azione Attacco nel tuo turno puoi attaccare due volte. Puoi sostituire uno dei due attacchi con un tuo trucchetto."};
  if (feature.id==="mago-canto-della-lama-canzone-di-difesa") return {...feature,
    description:"Mentre la Melodia è attiva, quando subisci danni puoi usare la reazione e spendere uno slot per ridurli di 5 per ogni livello dello slot."};
  if (feature.id===SONG_VICTORY) return {...feature,quickActionEligible:false,
    description:"Mentre la Melodia è attiva puoi aggiungere il tuo modificatore di Intelligenza (minimo +1) ai danni degli attacchi in mischia con arma."};
  if (feature.id===BLADESONG) {
    const detail="Per 1 minuto ottieni +3 m al passo, vantaggio ad Acrobazia e il modificatore di Intelligenza (minimo +1) alla CA e ai TS per mantenere la concentrazione.";
    return {...feature,trackedResourcePoolIds:[bladePool.id],resourceCosts:[{poolId:bladePool.id,amount:1}],
      description:detail+" Niente armature medie o pesanti né scudo. Termina se diventi incapacitato o attacchi con un’arma a due mani. Puoi interromperla liberamente.",
      effectPlan:{...feature.effectPlan,detail}};
  }
  if (feature.id===POWER_SURGE) return {...feature,automationLevel:"assistita",trackedResourcePoolIds:[surgePool.id],
    description:"Ottieni un impulso per ogni incantesimo che interrompi con Controincantesimo o Dissolvi Magie. Una volta per turno puoi spenderne uno per infliggere a un bersaglio danneggiato da un tuo incantesimo da Mago danni da forza aggiuntivi pari a metà del tuo livello da Mago."};
  if (feature.id===DEFLECTING_SHROUD) return {...feature,automationLevel:"assistita",
    description:"Quando usi Deviazione Arcana puoi colpire fino a tre creature entro 18 m. Ciascuna subisce danni da forza pari a metà del tuo livello da Mago."};
  if (feature.id===ARCANE_DEFLECTION) return {...feature,
    description:"Quando vieni colpito ottieni +2 alla CA contro quel colpo, oppure aggiungi +4 a un tiro salvezza fallito. Fino alla fine del tuo prossimo turno puoi lanciare solo trucchetti."};
  if (feature.id===ILLUSORY_SELF) return {...feature,description:"Quando una creatura tira per colpirti puoi interporre un duplicato illusorio. L’attacco ti manca e il duplicato scompare. Recuperi l’uso con un riposo breve o lungo."};
  if (feature.id===INSTINCTIVE_CHARM) return {...feature,description:"Prima del tiro contro di te, se vedi l’attaccante entro 9 m e c’è un altro bersaglio a portata, puoi deviare l’attacco. Se fallisce il TS attacca la creatura più vicina, esclusi te e lui. A parità sceglie lui. Se supera il TS è immune fino al tuo riposo lungo."};
  if (feature.id===HYPNOTIC_GAZE) return {...feature,quickActionEligible:false,description:"Con un’azione puoi affascinare una creatura fino alla fine del tuo prossimo turno. Se fallisce il TS è incapacitata e ha velocità 0. Puoi mantenerla così con un’azione a ogni turno. Termina se subisce danni, se ti allontani oltre 1,5 m o se non può più né vederti né sentirti. Dopo un successo o alla fine dell’effetto, attendi il riposo lungo per riprovare sulla stessa creatura."};
  if (feature.id===TRANSPOSITION) return {...feature,quickActionEligible:false,description:"Teletrasportati in uno spazio libero visibile entro 9 m oppure scambia posto con una creatura consenziente di taglia Piccola o Media entro la stessa distanza. Recuperi l’uso al riposo lungo o quando lanci un incantesimo di Evocazione di 1° livello o superiore."};
  if (feature.id===FOCUSED_CONJURATION) return {...feature,quickActionEligible:false,
    description:"Quando subisci danni mantieni la concentrazione sugli incantesimi della scuola di Evocazione senza tirare."};
  if (feature.id===DURABLE_SUMMONS) return {...feature,quickActionEligible:false,
    description:"Quando evochi o crei creature con un incantesimo di Evocazione, selezionale sulla mappa per dare a ciascuna 30 PF temporanei."};
  if (feature.id==="mago-scuola-di-invocazione-trucchetto-potente") return {...feature,description:"Se una creatura supera il tiro salvezza contro un tuo trucchetto, subisce comunque metà dei danni del trucchetto e nessun effetto aggiuntivo."};
  if (feature.id===OVERCHANNEL) return {...feature,description:"Quando lanci un incantesimo da Mago tra il 1° e il 5° livello puoi infliggere il massimo dei danni. La prima volta è gratuita. Dopo ogni ulteriore lancio subisci 2d12 danni necrotici per livello dell’incantesimo, più 1d12 per livello a ogni nuovo uso, ignorando resistenza e immunità. Il conteggio riparte dopo un riposo lungo."};
  if (feature.id===EMPOWERED_EVOCATION) return {...feature,description:"Quando lanci un incantesimo da Mago della scuola di Invocazione, puoi aggiungere il tuo modificatore di Intelligenza (minimo +1) a un singolo tiro di danno."};
  if (feature.id===SCULPT) return {...feature,description:"Quando lanci un incantesimo di Invocazione puoi proteggere altre creature che vedi, fino a una più il livello dell’incantesimo. Superano automaticamente i suoi tiri salvezza e non subiscono danni se il successo li dimezzerebbe."};
  if (feature.id===PROJECTED_WARD) return {...feature,description:"Quando una creatura che vedi entro 9 m subisce danni, puoi usare la reazione per farli assorbire dalla tua Interdizione Arcana. La creatura subisce solo i danni in eccesso."};
  if (feature.id===ARCANE_WARD) return {...feature,trackedResourcePoolIds:[WARD_HP],
    description:"Quando lanci un’abiurazione di almeno 1° livello puoi creare una protezione con PF pari al doppio del livello da Mago più il modificatore di Intelligenza. Assorbe i danni prima di te. Ogni successiva abiurazione di almeno 1° le restituisce il doppio del livello dell’incantesimo in PF. Anche a zero resta fino al riposo lungo."};
  if (feature.id===SPELL_RESISTANCE) return {...feature,description:"Hai vantaggio ai tiri salvezza contro gli incantesimi e resistenza ai danni che infliggono."};
  if (feature.id===IMPROVED_ABJURATION) return {...feature,description:"Quando un incantesimo di abiurazione richiede una tua prova di caratteristica, aggiungi il bonus di competenza al tiro. Vale anche per Controincantesimo e Dissolvi Magie."};
  if (feature.id===EXPERT_DIVINATION) return {...feature,description:"Quando lanci una divinazione con uno slot di 2° o superiore, recuperi uno slot speso di livello inferiore, al massimo di 5°."};
  if (feature.id===PORTENT) return {...feature,description:"Al termine del riposo lungo tira e annota due d20, tre dal 14° livello. Prima di un tiro per colpire, di una prova o di un tiro salvezza tuo o di una creatura che vedi, puoi sostituire il d20 con uno dei risultati. Ogni risultato vale una volta, al massimo uno per turno."};
  if (feature.id===THIRD_EYE) return {...feature,description:"Con un’azione scegli un beneficio fino a quando sei incapacitato o completi un riposo breve o lungo. Puoi vedere al buio o nel Piano Etereo entro 18 m, leggere ogni lingua o vedere creature e oggetti invisibili in linea di vista entro 3 m."};
  if (feature.id===MASTERY) return {...feature,description:"Scegli dal libro un incantesimo di 1° e uno di 2°. Finché li prepari puoi lanciarli al livello base senza slot. Puoi cambiarne uno o entrambi dopo 8 ore di studio."};
  if (feature.id===SIGNATURE) return {...feature,description:"Scegli dal libro due incantesimi di 3°. Sono sempre preparati, senza contare nel limite. Puoi lanciare ciascuno al 3° senza slot una volta per riposo breve o lungo."};
  if (feature.id!==ARCANE_RECOVERY) return feature;
  return {...feature,description:"Una volta al giorno, al termine di un riposo breve, puoi recuperare slot spesi fino al 5° livello. La somma dei livelli recuperati non può superare metà del tuo livello da Mago, arrotondata per eccesso."};
}
