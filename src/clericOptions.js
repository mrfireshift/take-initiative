export const EXTRA_CLERIC="chierico-incantesimi-aggiuntivi";
export const CLERIC_VERSATILITY="chierico-versatilita-dei-trucchetti";
export const extraClericSpells=Object.freeze([
  "phb2014-aura-di-vitalita","tasha-sudario-spirituale","phb2014-aura-di-vita","phb2014-aura-di-purezza",
  "tasha-evoca-celestiale","sunbeam","sunburst","phb2014-parola-del-potere-guarire",
]);

export const WAR_BLESSING="chierico-dominio-della-guerra-incanalare-divinita-benedizione-del-dio-della-guerra";
export const STORMBORN="chierico-dominio-della-tempesta-nato-dalla-tempesta";
export const stormFlight=state=>state?.instances?.some(i=>i.featureId===STORMBORN && i.active!==false)
  ? {modes:{fly:{copyFrom:"walk",atLeastWalkingSpeed:true}},label:"Nato dalla Tempesta"} : null;
export const TEMPEST_WRATH="chierico-dominio-della-tempesta-collera-della-tempesta";
export const DESTRUCTIVE_WRATH="chierico-dominio-della-tempesta-incanalare-divinita-collera-distruttiva";
export const WAR_PRIEST="chierico-dominio-della-guerra-sacerdote-di-guerra";
export const warPriestPool={id:WAR_PRIEST+"-usi",name:"Sacerdote di Guerra",
  owner:{classId:"chierico"},capacity:{type:"formula",expression:"max(1, modificatore_saggezza)",class_id:"chierico"},
  refresh:[{event:"riposo_lungo",amount:"massimo"}]};

export const GRAVE_PATH="chierico-dominio-della-tomba-incanalare-divinita-verso-la-tomba";
export function graveSide(attitude) {
  return ["pc","ally"].includes(attitude) ? "party" : attitude==="enemy" ? "enemy" : "";
}
export const GRAVE_SOUL="chierico-dominio-della-tomba-custode-delle-anime";
export const GRAVE_SENTINEL="chierico-dominio-della-tomba-sentinella-alla-porta-della-morte";
export const sentinelPool={...warPriestPool,id:GRAVE_SENTINEL+"-usi",name:"Sentinella alla Porta della Morte"};
export const GRAVE_EYES="chierico-dominio-della-tomba-occhi-della-tomba";
export const graveEyesPool={...warPriestPool,id:GRAVE_EYES+"-usi",name:"Occhi della Tomba"};
export const MORTALITY="chierico-dominio-della-tomba-cerchio-di-mortalita";
export const FORGE_BLESSING="chierico-dominio-della-forgia-benedizione-della-forgia";
export const FORGE_SOUL="chierico-dominio-della-forgia-anima-della-forgia";
export const FORGE_SAINT="chierico-dominio-della-forgia-santo-della-forgia-e-del-fuoco";
export const ARTISAN="chierico-dominio-della-forgia-incanalare-divinita-benedizione-dell-artigiano";
export const CORONA="chierico-dominio-della-luce-corona-di-luce";
export function inCorona(meta) {
  const effects=meta?.conditions?.instances ?? meta?.conditions;
  return Array.isArray(effects) && effects.some(e=>e?.active!==false && e?.effectId===CORONA+":area");
}
export function coronaNote(affected,types) {
  if (!affected || !types?.some(type=>type==="fire" || type==="radiant")) return "";
  return "Svantaggio al TS (Corona di Luce)";
}
export const DAWN="chierico-dominio-della-luce-incanalare-divinita-fulgore-dell-alba";
export const WARDING_FLARE="chierico-dominio-della-luce-lampo-di-interdizione";
export const IMPROVED_FLARE="chierico-dominio-della-luce-lampo-migliorato";
export const flarePool={...warPriestPool,id:WARDING_FLARE+"-usi",name:"Lampo di Interdizione"};
export const wrathPool={...warPriestPool,id:TEMPEST_WRATH+"-usi",name:"Collera della Tempesta"};

export const INTERVENTION="chierico-intervento-divino";
export const interventionPool={id:INTERVENTION+"-usi",name:"Intervento Divino",
  owner:{classId:"chierico"},capacity:{type:"fixed",value:1,class_id:"chierico"},
  refresh:[{event:"riposo_lungo",amount:"massimo"}]};
export const automaticIntervention=card=>card?.characterBuild?.some(c=>c.classId==="chierico" && c.level>=20);

export const DESTROY_UNDEAD="chierico-distruggere-non-morti";
export function destroyLimit(card) {
  const level=card?.characterBuild?.find(row=>row.classId==="chierico")?.level;
  return level>=17 ? 4 : level>=14 ? 3 : level>=11 ? 2 : level>=8 ? 1 : level>=5 ? 0.5 : null;
}

import { classSpellDC } from "./abilityModifiersCore.js";

export const READ_THOUGHTS="chierico-dominio-della-conoscenza-incanalare-divinita-lettura-del-pensiero";
export function thoughtSave(card) {
  const dc=classSpellDC(card,"wis");
  return "Una creatura visibile entro 18 m. TS Saggezza"+(dc?" CD "+dc:"")+". Se supera il tiro non puoi riprovare su di lei fino al tuo riposo lungo.";
}
export const NATURE_MASTER="chierico-dominio-della-natura-maestro-della-natura";
export const DUPLICITY="chierico-dominio-dell-inganno-incanalare-divinita-invocare-duplicato";
export const MOVE_COPY=DUPLICITY+"-move";
export const IMPROVED_DUPLICITY="chierico-dominio-dell-inganno-duplicato-migliorato";
export const TRICKSTER="chierico-dominio-dell-inganno-benedizione-dell-ingannatore";
export const TRICKERY_CLOAK="chierico-dominio-dell-inganno-incanalare-divinita-manto-di-ombre";
export const SHROUD="chierico-dominio-del-crepuscolo-sudario-del-crepuscolo";
export const SHROUD_NAME="Sudario del Crepuscolo";
export const SANCTUARY="chierico-dominio-del-crepuscolo-incanalare-divinita-santuario-del-crepuscolo";
export const TABLE_SANCTUARY="chierico-dominio-del-crepuscolo-incanalare-divinita-santuario-homebrew";
export const twilightSanctuary=id=>id===SANCTUARY || id===TABLE_SANCTUARY;
export function twilightCover(meta) {
  const effects=meta?.conditions?.instances ?? meta?.conditions;
  return Array.isArray(effects) && effects.some(c=>c?.active!==false &&
    (c?.effectId===SANCTUARY+":area" || c?.effectId===TABLE_SANCTUARY+":area") &&
    c.mechanics?.twilightSide && ((c.sourceId && c.targetId===c.sourceId) ||
      c.mechanics.twilightSide===graveSide(meta?.attitude)));
}
export const NIGHT_STEPS="chierico-dominio-del-crepuscolo-passi-nella-notte";
export const VIGILANT_BLESSING="chierico-dominio-del-crepuscolo-benedizione-vigile";
export const NIGHT_EYES="chierico-dominio-del-crepuscolo-occhi-della-notte";
export const BALM="chierico-dominio-della-pace-incanalare-divinita-balsamo-della-pace";
export const PEACE_BOND="chierico-dominio-della-pace-legame-incoraggiante";
export const PROTECTIVE_BOND="chierico-dominio-della-pace-legame-protettivo";
export const EXPANSIVE_BOND="chierico-dominio-della-pace-legame-espansivo";
export const ORDER_WRATH="chierico-dominio-dell-ordine-ira-dell-ordine";
export const ORDER_STRIKE="chierico-dominio-dell-ordine-colpo-divino";
export const AUTHORITY="chierico-dominio-dell-ordine-voce-dell-autorita";
export const ORDER_LAW="chierico-dominio-dell-ordine-incarnazione-della-legge";
export const ORDER_DEMAND="chierico-dominio-dell-ordine-incanalare-divinita-pretesa-dell-ordine";
export function orderSave(card) {
  const dc=classSpellDC(card,"wis");
  return "Creature scelte entro 9 m che ti vedono o ti sentono. TS Saggezza"+(dc?" CD "+dc:"")+". Seleziona chi fallisce.";
}
export const CHARM_NATURE="chierico-dominio-della-natura-incanalare-divinita-charme-su-animali-e-vegetali";
export function natureSave(card) {
  const dc=classSpellDC(card,"wis");
  return "Bestie e vegetali entro 9 m che ti vedono. TS Saggezza"+(dc?" CD "+dc:"")+". Seleziona chi fallisce.";
}
export const VISIONS="chierico-dominio-della-conoscenza-visioni-del-passato";
export const visionFocus=concentration=>Object.values(concentration || {}).map(row=>row.instanceId || row.spellId || row.name).sort().join("|");
export const PRESERVE_LIFE="chierico-dominio-della-vita-incanalare-divinita-preservare-vita";
// Short fallbacks only. classFeatureDescription gives precedence to the imported text.
const domainNotes=new Map([
  ["chierico-dominio-della-forgia-competenze-bonus","Ottieni competenza nelle armature pesanti e negli strumenti da fabbro."],
  ["chierico-dominio-dell-ordine-competenze-bonus","Ottieni competenza nelle armature pesanti e in Intimidire o Persuasione, a tua scelta."],
  ["chierico-dominio-del-crepuscolo-competenze-bonus","Ottieni competenza nelle armature pesanti e nelle armi da guerra."],
  ["chierico-dominio-della-pace-strumento-di-pace","Scegli una competenza tra Intuizione, Intrattenere e Persuasione."],
]);
for (const [domain,type] of [["della-forgia","da fuoco"],["dell-ordine","psichici"],["del-crepuscolo","radiosi"]])
  domainNotes.set("chierico-dominio-"+domain+"-colpo-divino",
    "Una volta nel tuo turno, quando colpisci con un’arma, puoi infliggere 1d8 danni "+type+" extra. Dal 14° livello da Chierico i danni extra sono 2d8.");
for (const domain of ["della-pace","della-tomba"])
  domainNotes.set("chierico-dominio-"+domain+"-incantesimi-potenti",
    "Aggiungi il tuo modificatore di Saggezza ai danni dei trucchetti da Chierico.");

export function clericFeature(feature) {
  if (domainNotes.has(feature.id)) return {...feature,description:feature.description || domainNotes.get(feature.id)};
  if (feature.id===PROTECTIVE_BOND) return {...feature,description:"Quando un partecipante sta per subire danni, un altro entro 9 m può usare la reazione per teletrasportarsi in uno spazio libero entro 1,5 m da lui e subire i danni al suo posto."};
  if (feature.id===EXPANSIVE_BOND) return {...feature,description:"I benefici tra partecipanti funzionano entro 18 m. Chi prende i danni al posto di un altro tramite Legame Protettivo ha resistenza a quei danni."};
  if (feature.id===PEACE_BOND) {
    const detail="Per 10 minuti, una volta per turno, ogni partecipante entro 9 m da un altro può aggiungere 1d4 a un attacco, una prova o un TS. Legame Espansivo estende il beneficio a 18 m.";
    return {...feature,description:"Scegli creature consenzienti entro 9 m, te compreso, fino al bonus di competenza. Un nuovo legame chiude il precedente. "+detail,
      targeting:{...feature.targeting,proficiencyLimit:true},effectPlan:{...feature.effectPlan,detail}};
  }
  if (feature.id==="chierico-dominio-della-luce-trucchetto-bonus") return {...feature,grantedCantrip:"light",
    description:"Impari Luce se non la conosci già. Non conta per il tuo limite di trucchetti da Chierico."};
  if (feature.id===STORMBORN) return {...feature,quickActionEligible:false,automationLevel:"assistita",
    runtimeSupport:{status:"implemented",adapter:"stormborn",reason:null},trackingMode:"active",
    effectPlan:{kind:"none"},duration:{rounds:null},
    description:"All’aperto voli alla tua attuale velocità a piedi. Termina il beneficio quando entri in un edificio o nel sottosuolo."};
  if (feature.id==="chierico-dominio-della-tempesta-colpo-del-tuono-e-del-fulmine") return {...feature,
    description:"Quando infliggi danni da fulmine a una creatura di taglia Grande o inferiore puoi spingerla fino a 3 m lontano da te."};
  if (feature.id===FORGE_BLESSING) return {...feature,quickActionEligible:false,
    description:"Al termine del riposo lungo tocca un’armatura o un’arma semplice o da guerra non magica. Seleziona il portatore, oppure te stesso senza selezione. L’oggetto diventa magico fino al tuo prossimo riposo lungo o alla tua morte."};
  if (feature.id===GRAVE_PATH) return {...feature,description:"Maledici una creatura visibile entro 9 m fino alla fine del tuo prossimo turno. Il primo attacco tuo o di un alleato che la colpisce la rende vulnerabile a tutti i danni di quell’attacco e termina la maledizione."};
  if (feature.id===GRAVE_SOUL) return {...feature,quickActionEligible:false,
    description:"Quando muore un nemico visibile entro 9 m, selezionalo per curarti oppure seleziona anche un alleato entro 9 m. La cura equivale al numero dei Dadi Vita del nemico. Torna disponibile all’inizio del tuo turno."};
  if (feature.id===GRAVE_SENTINEL) return {...feature,quickActionEligible:false,
    description:"Quando tu o un alleato che vedi entro 9 m subite un critico, puoi usare la reazione per convertirlo in un colpo normale. Usi pari al modificatore di Saggezza, minimo uno per riposo lungo.",
    trackedResourcePoolIds:[sentinelPool.id],resourceCosts:[{poolId:sentinelPool.id,amount:1}]};
  if (feature.id===GRAVE_EYES) {
    const detail="Fino alla fine del tuo prossimo turno percepisci la posizione dei non morti entro 18 m. Escludi chi ha copertura totale o protezione dalla divinazione.";
    return {...feature,description:detail,activation:{primary:"azione"},automationLevel:"assistita",trackingMode:"active",
      targeting:{mode:"self",maxTargets:1,excludeSource:false},duration:{timing:"next-turn-end",rounds:null},
      effectPlan:{kind:"condition",conditionName:feature.name,detail},
      trackedResourcePoolIds:[graveEyesPool.id],resourceCosts:[{poolId:graveEyesPool.id,amount:1}],
      runtimeSupport:{status:"implemented",adapter:"condition",reason:null},quickActionEligible:true};
  }
  if (feature.id===MORTALITY) return {...feature,grantedCantrip:"spare-the-dying",activation:{primary:"passiva"},quickActionEligible:false,
    description:"Impari Salvare i Morenti come trucchetto aggiuntivo. Puoi lanciarlo anche come azione bonus ed entro 9 m. Usa il massimo dei dadi di cura degli incantesimi sulle creature a 0 PF."};
  if (feature.id===FORGE_SOUL) return {...feature,description:"Resistenza al fuoco. Se indossi un’armatura pesante, includi +1 nella CA della scheda."};
  if (feature.id===FORGE_SAINT) return {...feature,description:"Immunità al fuoco. Con armatura pesante hai resistenza ai danni contundenti, perforanti e taglienti da attacchi non magici."};
  if (feature.id===ARTISAN) return {...feature,quickActionEligible:false,activation:{...feature.activation,primary:"rituale_di_1_ora"},
    description:"Trasforma metallo di pari valore in un oggetto non magico contenente metallo, fino a 100 mo, entro 1,5 m. Puoi creare dieci munizioni o duplicare un oggetto che possiedi."};
  if (feature.id===CORONA) return {...feature,description:"Luce solare intensa entro 18 m e fioca per altri 9 m. I nemici nella luce intensa hanno svantaggio ai TS contro incantesimi che infliggono danni da fuoco o radiosi. Un’azione per congedarla."};
  if (feature.id===DAWN) return {...feature,quickActionEligible:false,
    breath:{shape:"sphere",damageType:"radiant",save:"con",half:true,dawn:true},
    description:"Mostra il simbolo sacro. Dissolvi l’oscurità magica entro 9 m. I nemici senza copertura totale subiscono 2d10 danni radiosi più il livello da Chierico, metà se superano il TS Costituzione."};
  if (feature.id===WARDING_FLARE) return {...feature,quickActionEligible:false,
    description:"Imponi svantaggio prima dell’esito a chi ti attacca, se lo vedi entro 9 m e può essere accecato. Usi pari al modificatore di Saggezza, minimo uno per riposo lungo.",
    trackedResourcePoolIds:[flarePool.id],resourceCosts:[{poolId:flarePool.id,amount:1}]};
  if (feature.id===IMPROVED_FLARE) return {...feature,description:"Puoi usare Lampo di Interdizione anche per proteggere un’altra creatura. Misura i 9 m da te all’attaccante."};
  if (feature.id===TEMPEST_WRATH) return {...feature,quickActionEligible:false,
    description:"Quando una creatura visibile entro 1,5 m ti colpisce, puoi reagire infliggendole 2d8 danni da fulmine o tuono. TS Destrezza per dimezzare. Usi pari al modificatore di Saggezza, minimo uno per riposo lungo.",
    trackedResourcePoolIds:[wrathPool.id],resourceCosts:[{poolId:wrathPool.id,amount:1}]};
  if (feature.id===DESTRUCTIVE_WRATH) return {...feature,description:"Quando tiri i danni da fulmine o tuono, puoi infliggere il massimo invece di tirare."};
  if (feature.id===WAR_BLESSING) return {...feature,description:"Quando una creatura entro 9 m effettua un tiro per colpire, usa la reazione per darle +10 al tiro. Decidi dopo il lancio del dado e prima dell’esito."};
  if (feature.id==="chierico-dominio-della-guerra-incanalare-divinita-colpo-guidato") return {...feature,description:"Aggiungi +10 al tuo tiro per colpire dopo aver visto il dado e prima di conoscere l’esito."};
  if (feature.id===WAR_PRIEST) return {...feature,automationLevel:"assistita",quickActionEligible:false,
    runtimeSupport:{status:"implemented",adapter:"war-priest",reason:null},
    description:"Quando usi l’azione Attacco, puoi effettuare un attacco con arma come azione bonus. In Attacchi scegli Sacerdote di Guerra. Usi per riposo lungo pari al modificatore di Saggezza, minimo uno.",
    trackedResourcePoolIds:[warPriestPool.id],resourceCosts:[{poolId:warPriestPool.id,amount:1}]};
  if (feature.id===DUPLICITY) return {...feature,quickActionEligible:false,
    description:"Seleziona le copie per animarle entro 9 m in spazi liberi visibili. Concentrazione 1 minuto. Muovi di 9 m entro 36 m come bonus. Lancia dalla copia con i tuoi sensi. Vantaggio se il bersaglio la vede ed è entro 1,5 m da entrambi."};
  if (feature.id===IMPROVED_DUPLICITY) return {...feature,description:"Crea fino a quattro copie. Una sola azione bonus permette di muoverne quante vuoi di 9 m ciascuna, entro 36 m da te."};
  if (feature.id===TRICKSTER) return {...feature,targeting:{...feature.targeting,rangeMeters:1.5},
    description:"Tocca un’altra creatura consenziente. Ha vantaggio alle prove di Destrezza (Furtività) per un’ora o fino alla prossima Benedizione dell’Ingannatore."};
  if (feature.id===TRICKERY_CLOAK) return {...feature,description:"Diventi invisibile fino alla fine del tuo prossimo turno. L’effetto termina prima se attacchi o lanci un incantesimo."};
  if (feature.id==="chierico-dominio-della-natura-accolito-della-natura") return {...feature,
    description:"Aggiungi dal libro un trucchetto da Druido come trucchetto extra da Chierico. Scegli sulla scheda una competenza tra Addestrare Animali, Natura e Sopravvivenza."};
  if (feature.id===NATURE_MASTER) return {...feature,description:"Con una sola azione bonus puoi ordinare a ciascuna creatura affascinata dal tuo Charme su Animali e Vegetali cosa fare nel prossimo turno."};
  if (feature.id===ORDER_WRATH) return {...feature,description:"Una volta nel tuo turno, quando infliggi danni con Colpo Divino, puoi maledire il bersaglio fino all’inizio del tuo prossimo turno. Il primo alleato che lo colpisce con un attacco infligge 2d8 danni psichici aggiuntivi e termina la maledizione."};
  if (feature.id===AUTHORITY) return {...feature,description:"Dopo aver lanciato una magia con slot su uno o più alleati, scegline uno. Può usare subito la reazione per un attacco con arma contro una creatura che vedi e indichi."};
  if (feature.id===ORDER_LAW) return {...feature,description:"Quando spendi uno slot per una magia di Ammaliamento da un’azione puoi lanciarla come azione bonus. Puoi scegliere al lancio. Usi pari al modificatore di Saggezza, minimo uno per riposo lungo."};
  if (feature.id===ORDER_DEMAND) return {...feature,targetRemovalMode:"single",
    description:"Mostra il simbolo sacro. Chi fallisce è affascinato fino alla fine del tuo prossimo turno o finché subisce danni. Puoi fargli lasciare ciò che ha in mano al fallimento."};
  if (feature.id===CHARM_NATURE) return {...feature,targetRemovalMode:"single",
    description:"Mostra il simbolo sacro e invoca la divinità. Le creature affascinate sono amichevoli verso di te e chi indichi. Il fascino dura un minuto e termina per chi subisce danni."};
  if (feature.id===READ_THOUGHTS) return {...feature,description:"Leggi i pensieri superficiali per un minuto entro 18 m. Da Attive puoi terminare la lettura con un’azione per lanciare Suggestione sullo stesso bersaglio entro 9 m, senza slot. Il TS fallisce automaticamente."};
  if (feature.id===VISIONS) return {...feature,activation:{primary:"meditazione"},automationLevel:"assistita",trackingMode:"instant",duration:{rounds:null},
    runtimeSupport:{status:"implemented",adapter:"visions",reason:null},
    description:"Medita su un oggetto o sul luogo in cui ti trovi. Concentrati per almeno un minuto e fino a un numero di minuti pari al tuo punteggio di Saggezza. Il DM descrive le visioni."};
  if (feature.id==="chierico-dominio-della-vita-discepolo-della-vita") return {...feature,
    description:"Quando un incantesimo di almeno 1° livello ripristina PF, ogni creatura curata recupera anche 2 PF più il livello dell’incantesimo."};
  if (feature.id==="chierico-dominio-della-vita-guaritore-benedetto") return {...feature,
    description:"Quando lanci un incantesimo di almeno 1° livello che ripristina PF a un’altra creatura, recuperi 2 PF più il livello dell’incantesimo."};
  if (feature.id==="chierico-dominio-della-vita-guarigione-suprema") return {...feature,
    description:"Quando tiri dadi per ripristinare PF con un incantesimo, usa il valore massimo di ciascun dado."};
  if (feature.id===SHROUD) return {...feature,description:"Tu e i tuoi alleati avete mezza copertura nel Santuario del Crepuscolo."};
  if (twilightSanctuary(feature.id)) return {...feature,missingForExecution:[],
    ...(feature.id===SANCTUARY ? {description:"Sfera di luce fioca di 9 m per 1 minuto. A fine turno puoi dare a una creatura nella sfera 1d6 + livello da Chierico PF temporanei o terminare un effetto che la rende affascinata o spaventata. La sfera termina se sei incapacitato o muori."} : {})};
  if (feature.id===NIGHT_STEPS) return {...feature,missingForExecution:[],
    description:"In luce fioca o al buio puoi ottenere per 1 minuto una velocità di volo pari a quella sul terreno."};
  if (feature.id===VIGILANT_BLESSING) return {...feature,automationLevel:"assistita",missingForExecution:[],
    description:"Tocca una creatura, anche te stesso. Ha vantaggio al prossimo tiro di iniziativa. Termina dopo il tiro o se usi di nuovo questa benedizione.",
    runtimeSupport:{status:"implemented",adapter:"condition",reason:null},quickActionEligible:false,
    targetMode:"selection",targeting:{mode:"single-target",rangeMeters:1.5,maxTargets:1,excludeSource:false},
    trackingMode:"active",duration:{rounds:null},effectPlan:{kind:"condition",conditionName:"Benedizione Vigile",
      detail:"Vantaggio al prossimo tiro di iniziativa. Rimuovi dopo il tiro."}};
  if (feature.id===NIGHT_EYES) return {...feature,quickActionEligible:false,automationLevel:"assistita",
    description:"Hai scurovisione fino a 90 m. Con un’azione condividila per un’ora con creature consenzienti visibili entro 3 m, fino al tuo modificatore di Saggezza (minimo una). Dopo il primo uso spendi uno slot. Recuperi l’uso gratuito al riposo lungo.",
    runtimeSupport:{status:"implemented",adapter:"night-eyes",reason:null},missingForExecution:[],
    targetMode:"selection",targeting:{mode:"single-target",rangeMeters:3,maxTargets:null,excludeSource:true},
    trackingMode:"active",duration:{rounds:600},targetRemovalMode:"single",
    trackedResourcePoolIds:[NIGHT_EYES+"-usi"],resourceCosts:[{poolId:NIGHT_EYES+"-usi",amount:1}],
    effectPlan:{kind:"condition",conditionName:"Occhi della Notte",detail:"Scurovisione fino a 90 m."}};
  if (feature.id===BALM) return {...feature,quickActionEligible:false,
    description:"Muoviti fino alla tua velocità senza provocare attacchi di opportunità. Puoi curare ogni altra creatura raggiunta entro 1,5 m una volta, per 2d6 + Saggezza PF (minimo 1)."};
  if (feature.id===PRESERVE_LIFE) return {...feature,quickActionEligible:false,
    description:"Distribuisci fino a 5 PF per livello da Chierico entro 9 m. Nessuno può superare metà dei PF massimi. Escludi costrutti e non morti.",
    runtimeSupport:{status:"implemented",adapter:"preserve-life",reason:null},targetMode:"selection",
    targeting:{mode:"single-target",maxTargets:null,rangeMeters:9,excludeSource:false}};
  if (feature.id===DESTROY_UNDEAD) return {...feature,
    description:"Se un non morto fallisce il TS contro Scacciare Non Morti viene distrutto se il suo GS non supera 1/2. Il limite sale a 1 all’8°, 2 all’11°, 3 al 14° e 4 al 17° da Chierico."};
  if (feature.id!==INTERVENTION) return feature;
  return {...feature,automationLevel:"assistita",runtimeSupport:{status:"implemented",adapter:"intervention",reason:null},
    description:"Chiedi aiuto alla divinità. Se il d100 non supera il livello da Chierico, il DM decide come interviene. Al 20° il successo è automatico. Riprova dopo sette giorni se riesci, dopo un riposo lungo se fallisci.",
    trackedResourcePoolIds:[interventionPool.id],resourceCosts:[{poolId:interventionPool.id,amount:1}]};
}

export const CLERIC_HARNESS="chierico-sfruttare-il-potere-divino";
export const CLERIC_CHANNEL="chierico-incanalare-divinita-usi";
export const clericHarnessPool={
  id:CLERIC_HARNESS+"-usi",name:"Sfruttare il Potere Divino",owner:{classId:"chierico"},
  capacity:{type:"by_level",class_id:"chierico"},
  maximumByClassLevel:Object.fromEntries(Array.from({length:19},(_,i)=>[i+2,i>=16?3:i>=4?2:1])),
  refresh:[{event:"riposo_lungo",amount:"massimo"}],
};

const optional={
  classId:"chierico",subclassId:"",collection:"privilegi",source:"tasha",
  sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",defaultEnabled:false,
  quickActionEligible:false,activation:{primary:"passiva"},trackingMode:"instant",targetMode:"self",
  automationLevel:"riferimento",runtimeSupport:{status:"not-automated",adapter:null,reason:"passive"},
  trackedResourcePoolIds:[],resourceCosts:[],
};
export const BLESSED_STRIKES="chierico-colpi-benedetti";
export function clericReplacement(available) {
  const domain=available.find(f=>f.classId==="chierico" && f.subclassId &&
    (f.id.endsWith("-colpo-divino") || f.id.endsWith("-incantesimi-potenti")));
  return available.flatMap(f=>f.id!==BLESSED_STRIKES ? [f] : domain ?
    [{...f,replacesFeatureId:domain.id,description:"Sostituisce "+domain.name+". "+f.description}] : []);
}

export const optionalClericFeatures=[
  {...optional,id:BLESSED_STRIKES,minimumLevel:8,name:"Colpi Benedetti",
    description:"Quando una creatura subisce danni da un tuo trucchetto o attacco con arma, puoi infliggerle 1d8 danni radiosi extra. Puoi usarlo di nuovo all’inizio del tuo prossimo turno."},
  {...optional,id:CLERIC_HARNESS,minimumLevel:2,name:clericHarnessPool.name,activation:{primary:"azione_bonus"},
    description:"Tocca il simbolo sacro e recita una preghiera. Spendi un uso di Incanalare Divinità per recuperare uno slot fino a metà del bonus di competenza, arrotondata per eccesso. Recuperi gli usi di questa opzione con il riposo lungo.",
    targeting:{mode:"self",rangeMeters:null,maxTargets:1,excludeSource:false},
    automationLevel:"assistita",runtimeSupport:{status:"implemented",adapter:"harness",reason:null},
    trackedResourcePoolIds:[clericHarnessPool.id,CLERIC_CHANNEL],
    resourceCosts:[{poolId:clericHarnessPool.id,amount:1},{poolId:CLERIC_CHANNEL,amount:1}]},
  {...optional,id:EXTRA_CLERIC,minimumLevel:1,name:"Incantesimi del Chierico aggiuntivi",
    description:"La lista del Chierico include gli otto incantesimi aggiuntivi di Tasha. Per usarli devi prepararli."},
  {...optional,id:CLERIC_VERSATILITY,minimumLevel:4,name:"Versatilità dei Trucchetti",
    description:"Al 4°, 8°, 12°, 16° e 19° da Chierico puoi sostituire un trucchetto appreso con Incantesimi di questa classe con un altro della lista del Chierico."},
];
