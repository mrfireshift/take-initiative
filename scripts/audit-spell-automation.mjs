import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import phb2014Data from "../src/spells-phb2014-extra.json" with { type: "json" };
import referenceData from "../src/spell-reference-it.json" with { type: "json" };
import supplementData from "../src/spells-supplements-runtime.json" with { type: "json" };
import { readPrivateSpellTexts } from "./privateSources.mjs";
import {
  getAreaSaveRuleChoices,
  getSpellCatalog,
  getTrackableSpellOptions,
} from "../src/spells-srd.js";
import { ID } from "../src/constants.js";
import {
  buildSpellApplicationIntent,
  buildSpellApplicationPlan,
} from "../src/spellApplicationPlanCore.js";
import { getSpellOverviewActions } from "../src/spellActiveActionCore.js";
import { getSpellAreaRules } from "../src/spellAreaRules.js";
import { getSpellCastPhaseOptions } from "../src/spellCastPhaseCore.js";
import { callLightningTurnPromptPayloads } from "../src/callLightningTurnPromptCore.js";
import {
  getSpellSaveWorkflowChoiceOptions,
  getSpellSaveWorkflowRule,
} from "../src/spellSaveWorkflowRules.js";
import { SPELL_STATIC_ZONE_META_KEY } from "../src/spellStaticZoneCore.js";
import {
  buildSpellUnifiedAreaCommand,
  getSpellUnifiedAreaEligibility,
} from "../src/spellUnifiedAreaAdapter.js";
import {
  buildSpellUnifiedLifecycleRequest,
  getSpellUnifiedLifecycleEligibility,
} from "../src/spellUnifiedLifecycleAdapter.js";
import {
  buildSpellUnifiedPanelContract,
  createSpellPanelSession,
  getSpellUnifiedActiveActionDeclarations,
} from "../src/spellUnifiedPanelCore.js";
import { buildSpellUnifiedCatalogEntries } from "../src/spellUnifiedPanelCatalogCore.js";
import { blinkCastContextForState } from "../src/blinkRules.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const JSON_OUTPUT = path.join(ROOT, "data", "spell-automation-audit.json");
const MARKDOWN_OUTPUT = path.join(ROOT, "docs", "AUDIT_AUTOMAZIONE_INCANTESIMI.md");
const META_KEY = `${ID}/meta`;
const SPELLS_KEY = `${ID}/spells`;

const INTEGRATION_ISSUE_LABELS = Object.freeze({
  UNIFIED_CATALOG_MISSING: "incantesimo non esposto nella console unificata",
  CONTRACT_MISSING: "contratto della console unificata non costruibile",
  CAST_PATH_INVALID: "nessun percorso di cast valido nella console unificata",
  CAST_NO_MUTATIONS: "il cast non produce alcuna mutazione significativa",
  PERSISTENCE_UNDECLARED: "l'azione successiva richiede un'istanza che il cast non dichiara persistente",
  ACTIVE_ACTION_UNREACHABLE: "azione successiva dichiarata ma non raggiungibile dalla UI",
  ACTIVE_ACTION_REMINDER_ONLY: "azioni raggiungibili soltanto tramite reminder, senza fallback nella scheda attiva",
});

const AUTOMATION_LEVELS = Object.freeze(["FULL", "PARTIAL", "TRACK_ONLY", "MANUAL"]);
const COVERAGE_STATUSES = Object.freeze(["ACCEPTED", "CLOSED", "GAP", "UNREVIEWED"]);
const TARGET_AUTOMATION_LEVELS = Object.freeze(["FULL", "PARTIAL", "TRACK_ONLY", "MANUAL", "UNREVIEWED"]);
const UI_EXPOSURES = Object.freeze(["UNIFIED", "TRACKER_ONLY", "REFERENCE_ONLY", "NONE"]);
const TARGET_UI_EXPOSURES = Object.freeze(["UNIFIED", "TRACKER_ONLY", "REFERENCE_ONLY", "NONE", "UNREVIEWED"]);
const SMOKE_CATEGORIES = Object.freeze(["CAST", "CONCENTRATION", "AREA_GEOMETRY", "PERSISTENCE", "TURN_TRIGGER", "ACTIVE_ACTION", "CLEANUP"]);
const VERIFICATION_EVIDENCE = Object.freeze(["STRUCTURAL", "UNIT_TEST", "RUNTIME_SMOKE"]);

const CONDITIONS = Object.freeze([
  "Accecato",
  "Affascinato",
  "Afferrato",
  "Assordato",
  "Avvelenato",
  "Incapacitato",
  "Invisibile",
  "Paralizzato",
  "Pietrificato",
  "Privo di sensi",
  "Prono",
  "Spaventato",
  "Stordito",
  "Trattenuto",
  "Indebolimento",
]);

const EXTERNAL_MOVEMENT_SPELL_IDS = new Set([
  "longstrider",
  "ray-of-frost",
  "haste",
  "slow",
  "hypnotic-pattern",
]);

const INTENTIONALLY_MANUAL_SPELL_IDS = new Set([
  "xanathar-disperdere",
  "xanathar-metamorfosi-di-massa",
  "wish",
]);

const CURATED_AUDIT_EXCLUSION_SPELL_IDS = new Set([
  "alter-self",
  "feather-fall",
  "water-walk",
  "meld-into-stone",
  "gaseous-form",
  "project-image",
  "silent-image",
  "hunters-mark",
  "modify-memory",
  "phb2014-sortilegio",
  "zone-of-truth",
]);

const GAP_LABELS = Object.freeze({
  TEXT_MISSING: "testo regolamentare locale mancante",
  TRACKING_MISSING: "tracking persistente assente",
  AREA_GEOMETRY_MISSING: "geometria d'area assente",
  AREA_VARIANT_GEOMETRY: "varianti geometriche dell'area incomplete",
  AREA_MEMBERSHIP_MARKER: "pill di appartenenza all'area assente",
  AREA_LIFECYCLE_MISSING: "lifecycle persistente dell'area assente",
  ZONE_TRIGGER_MISSING: "trigger spaziali o di turno assenti",
  SAVE_WORKFLOW_MISSING: "workflow batch/area del tiro salvezza assente",
  STATUS_MISSING: "condizione o stato RAW non rappresentato",
  MOVEMENT_MECHANICS_MISSING: "meccanica di movimento assente",
  TURN_EFFECT_MISSING: "effetto ricorrente di turno assente",
  ACTIVE_PHASE_MISSING: "azione o fase successiva al lancio assente",
  CHOICE_WORKFLOW_MISSING: "varianti rilevanti non modellate",
  LINGERING_EFFECT_MISSING: "effetto persistente di una spell istantanea assente",
  DIRECTIONAL_MOVEMENT_COST: "costo di movimento direzionale non calcolato",
  AREA_SMOKE_TEST: "smoke test geometrico e lifecycle ancora richiesto",
  CHILD_ZONE_GEOMETRY: "sottozona figlia non modellata",
  MODE_SPECIFIC_RUNTIME: "runtime specifico delle modalità incompleto",
  HOT_SIDE_GEOMETRY: "lato caldo e fascia adiacente non modellati",
  CROSSING_DETECTION: "attraversamento continuo non rilevato",
  SLOT_SCALING: "progressione con lo slot non applicata al trigger",
  LAYER_STATE_MACHINE: "strati distruttibili e stato per strato assenti",
  ENTRY_EXIT_FALL: "ingresso, sospensione e caduta finale non risolti",
  ROUND_STATE_MACHINE: "progressione degli effetti per round assente",
  PROJECTILE_BOUNDARY: "vincoli a proiettili e attraversamento assenti",
  MOVABLE_ZONE_RUNTIME: "movimento manuale della zona non risolto",
  MULTI_SAVE_SEQUENCE: "sequenza di più TS e uscita dalla condizione incompleta",
  VARIANT_ZONE_RUNTIME: "varianti della zona e relativi trigger incomplete",
  BOUNDARY_REJECTION: "barriera e interruzione al contatto non risolte",
  AURA_PASSIVE_RUNTIME: "effetti passivi dell'aura incompleti",
  AURA_HEAL_ACTION: "azione di cura entro l'aura assente",
  DELAYED_DAMAGE: "danno differito non tracciato",
  REPEATED_ACTION: "azione ripetibile della spell assente",
  RESOURCE_STATE: "contatore o risorsa interna della spell assente",
  MULTI_SAVE_STATE: "stato di successi/fallimenti multipli assente",
  CONDITIONAL_TRIGGER: "trigger condizionale durante la durata assente",
  RETARGET_ACTION: "azione di trasferimento a un nuovo bersaglio assente",
  POST_EXPIRY_EFFECT: "conseguenza alla fine della spell assente",
  MOBILE_ZONE_ACTION: "azione di spostamento della zona assente",
  MOVEMENT_IMMUNITY: "eccezioni e immunità ai costi di movimento assenti",
  ENDING_DETONATION: "detonazione e accumulo alla terminazione assenti",
  RANDOM_TURN_STATE: "stato casuale ricorrente di turno assente",
  RANDOM_RESULT_STATE: "esito casuale e relativo stato non rappresentati",
  PASSIVE_RULES_MISSING: "regole passive e limitazioni della spell incomplete",
});

const CURATED_REVIEW = Object.freeze({
  "animal-shapes": {
    gaps: ["REPEATED_ACTION", "CHOICE_WORKFLOW_MISSING"],
    note: "Manca l'azione dei turni successivi che cambia nuovamente, anche in modo diverso per ciascun bersaglio, le forme e i blocchi statistiche associati.",
  },
  "mislead": {
    gaps: ["STATUS_MISSING", "REPEATED_ACTION"],
    note: "Mancano Invisibile sul caster, l'entità illusoria mobile e le azioni successive per muoverla e alternare l'uso dei sensi.",
  },
  "xanathar-modellare-acqua": {
    gaps: [],
    note: "La manipolazione libera e il congelamento/animazione dell'acqua hanno gestione ambientale manuale al tavolo; l'assenza di automazione o geometria dedicata non costituisce un RAW gap del tracker.",
  },
  "xanathar-modellare-terra": {
    gaps: [],
    note: "Le modalità del cubo di terra e la gestione del terreno difficile/normale hanno gestione ambientale manuale al tavolo; l'assenza di automazione non costituisce un RAW gap del tracker.",
  },
  "xanathar-muro-dacqua": {
    gaps: [],
    note: "Decisione T3: la zona dà il terreno difficile; svantaggio a distanza e fuoco dimezzato sono una nota, le sezioni congelate restano al tavolo (CAP-STRUCTURE).",
  },
  "speak-with-plants": {
    gaps: [],
    note: "Decisione T6: pill e aura di 9 m; rendere normale o difficile il terreno vegetale è una decisione del momento, al tavolo.",
  },
  "shapechange": {
    gaps: ["REPEATED_ACTION", "CHOICE_WORKFLOW_MISSING"],
    note: "Mancano la forma e i PF correnti come stato dell'istanza e l'azione che sostituisce la forma nei turni successivi rispettando i limiti RAW.",
  },
  "xanathar-debilitazione": {
    gaps: ["REPEATED_ACTION", "CONDITIONAL_TRIGGER"],
    note: "Dopo il fallimento iniziale, ogni azione del caster ripete automaticamente i danni e cura la metà; altre azioni, gittata o copertura terminano la spell.",
  },
  "xanathar-interdizione-primordiale": {
    gaps: ["CONDITIONAL_TRIGGER", "POST_EXPIRY_EFFECT"],
    note: "Una reazione al danno trasforma tutte le resistenze nell'immunità al tipo scelto fino alla fine del turno successivo.",
  },
  blink: {
    gaps: [],
    note: "Il d20 resta fisico al tavolo; il runtime conserva l'istanza parent, lo stato Materiale/Etereo e il punto di scomparsa, propone il turno-end e compone il ritorno assistito al turno-start o prima del cleanup terminale. Il ritorno usa un picker puntuale diretto sulla mappa, senza creare aree, normalizza il punto al centro della footprint del token e applica subito token:teleport. Distanza RAW, LOS, occupazione, scelta casuale fra spazi equidistanti e interazioni planari restano manuali accettati. Il dismissal RAW è un'Azione; History/Undo resta condivisa anche dopo il tick di round. Non vengono introdotti RNG, condition o engine planari.",
  },
  "tasha-sudario-spirituale": {
    gaps: [],
    note: "Decisione curata sul RAW locale: il bonus damage/hit e il rider anti-guarigione restano manuali; il tracker automatizza/assiste un'unica aura mobile di 3 m condivisa da bonus damage e slow, pill dinamiche sui nemici con +Xd8 scalato, candidato a inizio turno, scelta di un solo bersaglio, slow -3 m, expiry e marker anti-guarigione senza gate globale. Il marker è disponibile anche dal popup del turno del caster con selezione del bersaglio già colpito.",
  },
  "control-water": {
    gaps: [],
    note: "Le quattro azioni sono esposte, ma la massa controllata e il vortice richiedono geometrie distinte; trascinamento, onda ricorrente e prove di uscita non sono completi.",
  },
  earthquake: {
    gaps: [],
    note: "Zona madre, terreno difficile e reminder principali esistono; crepe e strutture non sono entità spaziali indipendenti con risoluzione atomica.",
  },
  "prismatic-wall": {
    gaps: [],
    note: "Decisione curata sul RAW locale: la copertura è chiusa; le interazioni dichiaratamente manuali sono elencate nella voce PASS.",
  },
  "reverse-gravity": {
    gaps: ["ENTRY_EXIT_FALL", "ZONE_TRIGGER_MISSING"],
    note: "La geometria non basta: servono salita, collisione, sospensione e caduta coordinata quando termina la spell.",
  },
  "storm-of-vengeance": {
    gaps: ["ROUND_STATE_MACHINE", "STATUS_MISSING", "MOVEMENT_MECHANICS_MISSING"],
    note: "L'area esiste, ma i round 1-10 cambiano danni, TS, Assordato, terreno difficile e oscuramento.",
  },
  "xanathar-trasmutare-roccia": {
    gaps: [],
    note: "Decisione T4: tre varianti; solo il fango lascia la zona con costo ×4 e TS all'ingresso e a fine turno, il fango dal soffitto infligge 4d8.",
  },
});

const CURATED_COVERAGE_STATUS = Object.freeze({
  "antilife-shell": "CLOSED",
  "delayed-blast-fireball": "CLOSED",
  "compulsion": "CLOSED",
  "dominate-beast": "CLOSED",
  "dominate-monster": "CLOSED",
  "dominate-person": "CLOSED",
  telekinesis: "ACCEPTED",
  "prismatic-spray": "ACCEPTED",
  "prismatic-wall": "ACCEPTED",
  "wind-wall": "ACCEPTED",
  "xanathar-lama-dombra": "CLOSED",
  "flame-blade": "CLOSED",
  "phb2014-aura-di-vita": "CLOSED",
  "legacy-crusaders-mantle": "CLOSED",
  "phb2014-aura-di-vitalita": "CLOSED",
  "holy-aura": "CLOSED",
  "tasha-sudario-spirituale": "CLOSED",
  "xanathar-scossa-tellurica": "CLOSED",
  "phb2014-percezione-delle-bestie": "CLOSED",
  "dimension-door": "CLOSED",
});

const CURATED_AUTOMATION_LEVEL = Object.freeze({
  "antilife-shell": "PARTIAL",
  "delayed-blast-fireball": "PARTIAL",
  "compulsion": "PARTIAL",
  "dominate-beast": "PARTIAL",
  "dominate-monster": "PARTIAL",
  "dominate-person": "PARTIAL",
  telekinesis: "FULL",
  "prismatic-spray": "FULL",
  "prismatic-wall": "PARTIAL",
  "wind-wall": "PARTIAL",
  "phb2014-aura-di-vita": "PARTIAL",
  "xanathar-turbine": "FULL",
  "blink": "FULL",
  "holy-aura": "PARTIAL",
  "tasha-sudario-spirituale": "PARTIAL",
  "xanathar-scossa-tellurica": "PARTIAL",
  "phb2014-percezione-delle-bestie": "PARTIAL",
  "dimension-door": "PARTIAL",
});

const CURATED_COMPLETE = Object.freeze({
  "legacy-crusaders-mantle": "Manto del Crociato segue l'incantatore per 10 round in concentrazione. L'aura di 9 m include l'incantatore e le creature non ostili. La console attacchi propone una sola volta per colpo con arma il d4 radioso, raddoppiato sul critico. Il totale si conferma al tavolo.",
  "antilife-shell": "PASS: Guscio Anti-vita è PARTIAL/CLOSED per decisione di prodotto: automatici spell instance persistente sul caster, concentrazione, durata 1 ora, aura mobile di 3 m centrata e seguita dal caster, confine visuale e cleanup condiviso. Manuali accettati: esclusione di costrutti/non morti, attraversamento/crossing, protrusion, validazione reach/proiettili e terminazione quando il caster forza il passaggio; nessuna Condition artificiale, reminder o active action.",
  "delayed-blast-fireball": "PASS: Palla di Fuoco Ritardata è PARTIAL/CLOSED per decisione di prodotto. Il punto entro 45 m crea la perla come istanza persistente in concentrazione fino a 1 minuto; il contesto canonico conserva posizione corrente, slot, CD e accumulo 0..10d6. Ogni fine turno del caster incrementa l'istanza prima della scadenza sullo stesso boundary; terminazione volontaria, fallimento del TS di concentrazione, sostituzione della concentrazione e expiry passano dal terminal-resolution gateway, che sospende il cleanup fino alla detonazione. La detonazione ricalcola al momento il raggio di 6 m e i bersagli correnti, raccoglie un solo totale manuale dei dadi, applica TS Destrezza full/half e fuoco nella normale area transaction con History/Undo e idempotenza per instanceId/requestId. Restano manuali e accettati il contatto automatico, il lancio/collisione della perla e il fuoco sugli oggetti; lo spostamento usa gli strumenti scena esistenti e non una nuova action economy. La copertura della spell è quindi chiusa senza introdurre una nuova automazione per queste interazioni da tavolo.",
  "dominate-beast": "PASS: Dominare Bestie è PARTIAL/CLOSED per decisione di prodotto. Il cast conserva bersaglio, concentrazione, durata/scaling RAW, Affascinato e l'identità esatta della parent spell instance; il TS iniziale resta manuale al tavolo. Quando il bersaglio subisce danno, il runtime emette una sola volta per evento il reminder del nuovo TS Saggezza: successo rimuove il dominio, la child condition e la concentrazione del solo parent target-scoped; fallimento lascia invariato lo stato. Ordini, comportamento del bersaglio, controllo preciso, uso dell'azione del caster e altre conseguenze narrative/tattiche restano manuali. Confine: damage-triggered save reminder only; precise control remains manual.",
  "dominate-monster": "PASS: Dominare Mostri è PARTIAL/CLOSED per decisione di prodotto. Il cast conserva bersaglio, concentrazione, durata/scaling RAW, Affascinato e l'identità esatta della parent spell instance; il TS iniziale resta manuale al tavolo. Quando il bersaglio subisce danno, il runtime emette una sola volta per evento il reminder del nuovo TS Saggezza: successo rimuove il dominio, la child condition e la concentrazione del solo parent target-scoped; fallimento lascia invariato lo stato. Ordini, comportamento del bersaglio, controllo preciso, uso dell'azione del caster e altre conseguenze narrative/tattiche restano manuali. Confine: damage-triggered save reminder only; precise control remains manual.",
  "dominate-person": "PASS: Dominare Persone è PARTIAL/CLOSED per decisione di prodotto. Il cast conserva bersaglio, concentrazione, durata/scaling RAW, Affascinato e l'identità esatta della parent spell instance; il TS iniziale resta manuale al tavolo. Quando il bersaglio subisce danno, il runtime emette una sola volta per evento il reminder del nuovo TS Saggezza: successo rimuove il dominio, la child condition e la concentrazione del solo parent target-scoped; fallimento lascia invariato lo stato. Ordini, comportamento del bersaglio, controllo preciso, uso dell'azione del caster e altre conseguenze narrative/tattiche restano manuali. Confine: damage-triggered save reminder only; precise control remains manual.",
  "compulsion": "PASS: Compulsione è PARTIAL/CLOSED per decisione di prodotto. Il workflow unificato espone il TS Saggezza per più creature entro 9 m, conserva soltanto i fallimenti come istanze di condizione target-scoped e concentrazione, mostra il movimento imposto e genera sul movimento del bersaglio nel proprio turno un reminder del nuovo TS Saggezza con rimozione al successo. Restano manuali e accettati: visibilità e capacità di sentire, immunità al fascino, direzione scelta dal caster con azione bonus, movimento fisico, terreno ovviamente pericoloso e attacchi di opportunità. Il reminder non valida direzione o quantità del movimento; non viene introdotta una nuova primitive di movimento o action economy.",
  "tasha-sudario-spirituale": "PASS: Sudario Spirituale è PARTIAL/CLOSED per decisione di prodotto. Automatici/assisted: cast con scelta del tipo e scaling del bonus damage già tracciati, un'unica aura mobile di 3 m condivisa da bonus damage e slow, centrata e seguita dal caster, caster escluso dai candidati, pill dinamiche sui nemici entro l'aura con quantità `+Xd8` scalata, trigger a inizio turno una-volta-per-turno, reminder per una sola creatura candidata e scelta GM [Applica -3 m]/[Ignora], child slow con `parentEffectId` esatto, modifica di movimento -3 m, expiry all'inizio del prossimo turno del caster senza cleanup all'uscita, reload/reconcile, stale checks, concentrazione, cleanup e History/Undo shared. L'affordance GM `Segna bersaglio colpito` applica il child marker `No recupero PF` fino al prossimo turno del caster ed è raggiungibile anche dal popup automatico del turno del caster con selezione del bersaglio; il marker rende il divieto RAW evidente in summary/detail, ma non implementa un healing gate globale. Manuali e accettati: hit/attack interception, applicazione del bonus damage, verifica dei 3 m dell'attacco, scelta/verifica della visibilità del target dello slow e enforcement anti-guarigione. Non vengono introdotti attack-interception framework, LOS engine o global healing gate.",
  "holy-aura": "PASS: Aura Sacra è PARTIAL/CLOSED per decisione di prodotto. Il placement al lancio usa il raggio di 9 m e include il caster tra le creature selezionabili; la lista dei protetti resta fissa al lancio e riceve una sola condizione con vantaggio ai TS e svantaggio agli attacchi contro il bersaglio, collegata a concentrazione, cleanup e History/Undo. Restano manuali e accettati la luce bright/dim, l'enforcement dei modificatori ai tiri, la classificazione immondo/non morto, il requisito di attacco in mischia e il trigger TS Costituzione → Accecato, perché il tracker non è authority di ogni attack roll. Non serve membership dinamica per modificare i protetti: il RAW fissa la scelta al lancio.",
  telekinesis: "PASS: Telecinesi è FULL/ACCEPTED nel perimetro OBR creature-only. Il cast dal pannello unificato crea una sola parent spell instance persistente con concentrazione fino a 10 minuti, target creatura entro 18 m, stato della contesa, bersaglio corrente e identity di attivazione. Dal turno successivo del caster, `telekinesis-maintain` e `telekinesis-retarget` sono esposti come azioni, una volta per turno, con popup di contesa; l'esito manuale aggiorna la stessa istanza, applica la Condition canonica Trattenuto sulla vittoria e ne gestisce la scadenza, mentre cleanup, reconcile e History/Undo restano instance-scoped. Movimento e sospensione/sollevamento restano manuali; la modalità oggetto è fuori perimetro perché il workflow OBR non dispone di token oggetto. Non vengono introdotti motori di movimento o fisica, Condition artificiali o store paralleli.",
  "prismatic-wall": "PASS: Muro Prismatico è PARTIAL/ACCEPTED per decisione di prodotto. Automatici: cast, placement persistente per una sola parent instance, forme muro/sfera nel subset line/circle del geometry runtime, durata 10 minuti senza concentrazione, esenzioni per-instance, hot zone visibile e membership di prossimità entro 6 m con TS Costituzione e Accecato per 1 minuto, apertura automatica del popup quando il movimento attraversa la parete, comando GM di risoluzione con i sette TS Destrezza, danni 10d6 separati con full/half e tipi RAW, Indaco con 3 successi/3 fallimenti, Viola con TS differito al turno del caster, gestione ordinata degli strati con conferma manuale del requisito, summaryParts, cleanup, stale checks, idempotenza e History/Undo. Manuali accettati: requisito «può vedere il muro», dichiarazione e conseguenze del crossing nel popup, riconoscimento dei danni/venti/spell che distruggono gli strati, enforcement dei passivi, blocco/rollback del movimento, proiettili e trasferimento planare effettivo. Non vengono introdotti un boundary-crossing engine generico, una layer-state-machine generica o un planar engine.",
  "prismatic-spray": "PASS: Spruzzo Prismatico è FULL/ACCEPTED. Il cono shared da 18 m, i TS Destrezza indipendenti, il risultato fisico d8 per bersaglio, il doppio raggio 8, i totali manuali 10d6, i cinque tipi di danno, Trattenuto/Accecato/Pietrificato canonici, il progresso Indaco 3 successi/3 fallimenti e il TS Viola al prossimo turno del caster confluiscono nella singola risoluzione area e nei reminder/History shared. Restano intenzionalmente manuali soltanto il tiro fisico del d8 e il trasferimento materiale fra piani; non servono primitive random o movimento planare.",
  "wind-wall": "PASS: Muro di Vento è PARTIAL/ACCEPTED per decisione di prodotto. Automatici: placement lineare supportato, targeting iniziale sulla sagoma, TS Forza indipendente, danno iniziale 3d8 contundenti con metà al successo, zona statica persistente, concentrazione fino a 1 minuto, durata, History/Undo e cleanup shared. Manuali accettati: forme continue non lineari, deviazione dei proiettili, attraversamento di creature o oggetti volanti Piccoli o inferiori, forma gassosa, dispersione di gas/fumo/nebbia, materiali leggeri e ogni interazione di crossing; nessuna Condition artificiale, trigger successivo, projectile/collision/crossing engine, active action o reminder.",
  "xanathar-lama-dombra": "PASS: Lama d'Ombra è intenzionalmente TRACK_ONLY/CLOSED. Il tracker conserva la spell instance persistente, la concentrazione fino a 1 minuto, la durata, lo slot/cast context e il danno sintetico scalato; arma da mischia semplice, competenza, dissipazione dopo drop/lancio e ricomparsa con azione bonus restano manuali al tavolo, senza active action, prompt, popup o reminder.",
  "flame-blade": "PASS: Lama Infuocata è intenzionalmente TRACK_ONLY/CLOSED. Il tracker conserva la spell instance persistente, la concentrazione fino a 10 minuti, la durata, lo slot/cast context e il danno sintetico scalato; attacco, azione, drop/rievocazione e luce restano manuali al tavolo, senza active action, prompt, popup o reminder.",
  "phb2014-aura-di-vitalita": "PASS: Aura di Vitalità è FULL/CLOSED. Riusa l'aura mobile, il calcolo shared dei membri, il controllo di istanza padre e la validazione della membership al commit. Il popup principale del turno del caster, disponibile anche nel turno del cast, espone l'azione bonus con un solo bersaglio corrente incluso il caster; il pannello Incantesimi resta fallback. Il totale manuale di 2d6 passa dalla mutazione HP/history condivisa; non consuma spell, slot o concentrazione e non usa dadi virtuali.",
  "phb2014-aura-di-vita": "PASS: Aura di Vita è PARTIAL/CLOSED per decisione di prodotto. Riusa aura mobile, membership non ostile, trigger di inizio turno e cleanup shared. Il recupero di 1 PF è un reminder manuale con la resolution di cura esistente, che conserva i controlli vivente/0 PF e le mutazioni canoniche; resistenza necrotica e protezione del massimo PF restano micropill/detail di tracking perché nel runtime non esiste un motore shared per applicarle. Queste proprietà manuali sono accettate e non richiedono ulteriori azioni di automazione.",
  "xanathar-turbine": "PASS: Turbine è FULL/ACCEPTED. Cast, placement e zona cilindrica persistente usano i contratti shared con gittata 90 m e concentrazione fino a 1 minuto; il root viene spostato manualmente dal GM sul tabellone, senza azione o comandi di conferma/annullamento dedicati. Il runtime rileva ingresso e attraversamento swept una volta per turno e deduplica per istanza; i CHARACTER Trattenuti restano top-level e seguono il root con lo stesso delta XY. La catena TS Destrezza → gate Grande o inferiore → TS Forza applica 10d6, Trattenuto scoped alla specifica istanza, quota canonica +1,5 m con cap 9 m, azione di fuga e cleanup parent-scoped con History/Undo. Restano manuali e accettati oggetti non assicurati, tiro/direzione/lancio casuale e adjudication della caduta/fall damage.",
  "blink": "PASS: Intermittenza è FULL/ACCEPTED. Il cast conserva Self, 1 minuto, nessuna concentrazione e lo stato iniziale Materiale nella parent spell instance. Alla fine di ogni turno del caster il framework shared consegna un prompt con le scelte RAW 1–10 / 11+ senza tirare dadi; il fallimento salva departurePosition e porta semanticamente l'istanza sul Piano Etereo senza spostare il token. All'inizio del turno successivo il GM sceglie direttamente la destinazione sulla mappa tramite il picker puntuale condiviso, senza creare aree; il punto viene normalizzato al centro della footprint e token:teleport è applicato subito. Distanza RAW, LOS, occupazione, scelta casuale fra spazi equidistanti e interazioni planari restano manuali accettati. La generalizzazione minima del terminal gateway consente il ritorno prima del cleanup per expiry, rimozione e dismissal; il dismissal RAW è un'Azione. Reload/reconcile, stale checks, exact instanceId e Undo restano persistiti e condivisi, incluso dopo il tick di round. Non vengono introdotti RNG, condition o engine planari.",
  "xanathar-investitura-del-vento": "PASS: Investitura del Vento è accettata. Il self-buff persistente, il volo, il cubo di vento come active action ripetibile, la geometria, il TS, il danno, la spinta e il prompt di turno sono esposti attraverso i contratti runtime esistenti; i limiti e le conseguenze gestite manualmente restano nel riferimento RAW.",
  "xanathar-investitura-della-pietra": "PASS: Investitura della Pietra è accettata. Il self-buff persistente e Scossa tellurica come active action ripetibile usano il lifecycle e il prompt condivisi; il raggio fisso sul caster, il TS, Prono e il riferimento alle interazioni con terreno e roccia restano coerenti con il contratto runtime e con la gestione manuale al tavolo.",
  "phb2014-percezione-delle-bestie": "PASS: Percezione delle Bestie è PARTIAL/CLOSED (polish, lotto 4). Il tracker conserva l'incantesimo in concentrazione e l'etichetta dei sensi. Accecato e Assordato valgono solo mentre il caster percepisce tramite la bestia, cosa che richiede un'azione e si interrompe con un'altra senza finire l'incantesimo: restano condizioni a mano, non un effetto del lancio.",
  "xanathar-scossa-tellurica": "PASS: Scossa Tellurica è PARTIAL/CLOSED. Il workflow area-save espone il danno contundente 1d6 sui fallimenti, zero sui successi e scaling di +1d6 per slot sopra il 1°. Prono resta collegato ai fallimenti. Il terreno difficile su pietra o terra smossa e lo sgombero restano un reminder/manuale ambientale: la spell è istantanea e non crea una zona persistente o un attachment di scena.",
  "dimension-door": "PASS: Porta Dimensionale è PARTIAL/CLOSED per decisione di prodotto. Il workflow unificato espone il caster, un punto di arrivo entro 150 m e un passeggero opzionale; il comando serializzabile porta destinazione, passeggero, offset relativo e contesto di scena in una singola area transaction. Il plugin verifica l'identità del caster, il limite di un passeggero, il layer CHARACTER, l'esclusione del caster e l'adiacenza a griglia (laterale o diagonale, non sovrapposta) quando sono disponibili footprint affidabili; se il footprint non è misurabile, il selettore non offre passeggeri e resta valido il cast caster-only. La regola RAW aggiuntiva di 1,5 m, la gittata e l'adiacenza restano GM-assisted quando la scena non fornisce misure autorevoli. Il passeggero viene collocato alla destinazione del caster più l'offset di partenza, così non si sovrappone al caster. Consenso, capacità di trasporto, visibilità/visualizzazione/descrizione del punto e occupazione del luogo d'arrivo restano decisioni del GM; il plugin non raccoglie un esito destinazione e non applica automaticamente il danno RAW da luogo occupato. Caster e passeggero usano side effect token:teleport condivisi, un solo owner History/Undo, recovery durevole e matched VFX cosmetico; retry e restart non duplicano il movimento.",
  "xanathar-anatema-elementale": "PASS: il workflow batch del TS Costituzione, la scelta condivisa del tipo, il limite con slot superiori e la validazione pairwise entro 9 m sono operativi. Il danno aggiuntivo e la rimozione della resistenza restano manuali per scelta di perimetro: il plugin non dispone degli strumenti per automatizzarli.",
  "xanathar-gabbia-dellanima": "PASS: Gabbia dell'Anima è intenzionalmente TRACK_ONLY/ACCEPTED. Il registro conserva l'anima intrappolata per 8 ore senza concentrazione e il riferimento RAW ricorda il limite complessivo di sei utilizzi e le quattro modalità (Rubare Vita, Interrogare Anima, Esperienza in Prestito e Occhi dei Morti); consumo e conseguenze restano manuali, senza workflow di reazione, risorsa, cura, vantaggio, interrogazione, sensore o concentrazione figlia.",
  "wall-of-fire": "PASS: il placement obbligatorio espone muro lineare o circolare ad anello e conserva il lato caldo scelto; il corpo, la fascia adiacente di 3 m e l'attraversamento continuo alimentano trigger distinti con deduplicazione una-volta-per-turno. Il danno iniziale e persistente usa input manuale con scaling 5d8 +1d8 per slot sopra il 4°; il plugin non automatizza il tiro o l'applicazione dei danni.",
  "incendiary-cloud": "PASS: il placement obbligatorio crea la zona statica della nube e il workflow condiviso copre TS iniziale, 10d8 fuoco con metà al successo, ingresso, fine turno, scaling dello slot, fan-out indipendente per bersaglio, reminder resolution, membership, mutation e cleanup di concentrazione. Il movimento della nube resta manuale RAW: non esistono prompt di turn-start, drift automatico o swept-area trigger; il movimento della creatura dentro la nube continua a usare il trigger di ingresso.",
  "xanathar-arma-sacra": "PASS: il cast persistente e il congedo dell'arma sono esposti nel popup condiviso al turno del caster e restano disponibili nel pannello Incantesimi come fallback; l'esplosione mantiene il placement previsto dalla situazione dell'arma, risolve TS Costituzione e 4d8 radiosi con metà al successo. Il fallimento applica Accecato come Condition nativa con durata di 1 minuto e TS Costituzione a fine turno, indipendente dalla concentrazione; fan-out, reminder resolution e cleanup restano sul workflow shared.",
  "xanathar-controllare-venti": "PASS: la zona persistente espone nel popup del turno del caster le quattro modalità RAW (Folate, Corrente Discendente, Corrente Ascendente, Sospendi), con il pannello Incantesimi come fallback. Le pill membership sintetiche si aggiornano immediatamente al cambio di modalità; Corrente Discendente limita il reminder TS Forza alle creature con velocità di volo effettiva. Reconcile membership, trigger di ingresso/inizio turno, cleanup, reload e assenza di swept-area trigger sul cambio modalità usano i contratti shared.",
  "eyebite": "PASS: il cast persistente e il popup condiviso del turno del caster espongono le quattro scelte RAW; ogni bersaglio mantiene il proprio esito del TS Saggezza e un bersaglio che supera il tiro viene escluso da questa istanza. Privo di sensi, Spaventato e Nauseato usano gli effetti e i reminder shared con cleanup legato alla concentrazione, mentre il pannello resta il fallback operativo.",
  "confusion": "PASS: il workflow area-save multi-target, lo scaling della geometria, gli esiti indipendenti, l'effetto persistente per bersaglio e il cleanup target-scoped/concentrazione sono auditati e approvati. La tabella RAW d10 (movimento/direzione casuali, nessun movimento o azione, attacco in mischia casuale, oppure turno normale) è rappresentata nel detail e nel reminder turn-start come tiro fisico manuale: nessun dice roller, action enforcement o automazione del risultato; il TS Saggezza resta il reminder di fine turno.",
  "slow": "PASS: il workflow area-save multi-target, il limite massimo di 6 bersagli, gli esiti indipendenti, la singola condizione persistente e il cleanup target-scoped/concentrazione sono auditati e approvati. Velocità dimezzata, CA -2, TS Destrezza -2, niente reazioni e vincolo azione o bonus action sono visibili nelle summary pills; il limite di un attacco e la regola del lancio da 1 azione con d20/ritardo al turno successivo restano nel detail, senza action-economy enforcement, attack limiter o spell interception.",
  "fear": "PASS: il cono di 9 m, il targeting area multi-target, gli esiti indipendenti e il TS Saggezza iniziale sono auditati e approvati. Il fallimento applica Spaventato e forced-flight alla stessa parent spell target-scoped; il reminder turn-start ricorda Scatto e allontanamento dal caster lungo il percorso più sicuro, mentre il drop iniziale e la verifica di linea di vista restano manuali/informativi. Il TS Saggezza ricorrente vale solo se il caster non è in vista; successo, concentrazione e cleanup preservano l'identità per bersaglio, senza inventory/drop system, movimento, pathfinding o motore LOS.",
  "flesh-to-stone": "PASS: il cast single-target entro 18 m applica Trattenuto soltanto al fallimento del TS Costituzione iniziale e mostra subito il contatore S 0/3 · F 1/3 sulla stessa condition. Il TS Costituzione di fine turno aggiorna contatori indipendenti; tre successi rimuovono l'istanza e il parent target-scoped, mentre tre fallimenti terminano i reminder e sostituiscono Trattenuto con la sola condition canonica Pietrificato, che diventa permanente alla concentrazione mantenuta. Il lifecycle di concentrazione, cleanup e Undo restano identity-based e il primo tiro per colpire/save viene risolto al tavolo.",
  "contagion": "PASS: il cast single-target a Contatto confermato dopo il colpo applica una malattia obbligatoria fra le sei opzioni RAW, con durata di 7 giorni senza concentrazione. Ogni bersaglio conserva sulla stessa disease instance la progressione S/F non consecutiva e il reminder TS Costituzione di fine turno; tre successi rimuovono malattia, child effects e parent, mentre tre fallimenti stabilizzano l'effetto e interrompono i TS successivi. I descriptor delle malattie, le conditions canoniche Accecato/Stordito e il trigger danno→Stordito riusano primitive shared; tiro per colpire e dadi restano manuali al tavolo.",
  "xanathar-parola-radiosa": "PASS: il workflow area-save multi-target, danno e scaling, fan-out indipendente e reminder resolution sono auditati e approvati. Resta soltanto un follow-up visuale non bloccante: assegnare all'area il tema colore radiant della spell.",
  "phb2014-nube-di-pugnali": "PASS: la zona statica persistente, i trigger di ingresso e inizio turno, i danni 4d4 con scaling dello slot, il fan-out per bersaglio, la resolution manuale dell'effetto, membership e cleanup sono auditati e approvati.",
  "stinking-cloud": "PASS: la zona statica persistente, il TS Costituzione a inizio turno, la conseguenza di azione persa, il reminder per bersaglio, membership e cleanup di concentrazione sono auditati e approvati.",
  "web": "PASS: il punto entro 18 m crea una zona statica quadrata di 6 m per concentrazione fino a 1 ora; il cast non risolve un TS iniziale. Terreno difficile e membership persistente sono riconciliati; l'ingresso durante il proprio turno e l'inizio del proprio turno usano trigger distinti, una volta per turno, con TS Destrezza ed esiti indipendenti per bersaglio. Il fallimento applica Trattenuto, mentre la prova di Forza come azione e l'uscita dalla zona rimuovono la condizione collegata. Reconcile/reload e cleanup chiudono la zona e i legami senza stato stale.",
  "xanathar-fulgore-nauseante": "PASS: la zona statica di raggio 9 m resta in concentrazione fino a 10 minuti e non risolve un TS iniziale. Entrata e inizio del turno usano TS Costituzione una volta per turno; il successo non crea azioni persistenti né danno, mentre il fallimento compone 4d10 radiosi, una contribution separata di Indebolimento e l'effetto di luce/anti-invisibilità dalla save automation RAW. Ogni effetto è legato alla specifica spell instance con expiry di concentrazione; il cleanup esistente rimuove soltanto i livelli e l'effetto prodotti da quella istanza. La composizione passa dal contratto generico `failureAutomation: \"spell-save\"` e non interpreta `failureEffect` testuale. Evidenza: `test/sickeningRadianceZoneComposition.test.js`, suite mirata 156/156 e build Vite riuscita.",
  "control-water": "La massa controllata resta una sola zona madre di 30 m legata alla concentrazione. Vortice usa una sottozona circolare fissa da 7,5 m, con contenimento rivalidato e reminder TS Forza 2d8; Inondazione conserva il reminder dell'onda sul turno del caster, mentre Deviare corrente e Separare le acque cambiano modalitÃ  e rimuovono il vortice senza inventare condizioni o movimento automatico.",
  earthquake: "La zona madre di 30 m conserva terreno difficile, TS e reminder delle strutture. Al primo turno successivo del caster il popup chiede da 1 a 6 fessure consecutive, ciascuna larga 3 m e avviata da un punto qualsiasi del bordo della root con orientamento libero; la geometria viene ritagliata alle sole caselle interne, i bersagli vengono deduplicati, il TS Destrezza Ã¨ raccolto una sola volta e il fallimento usa soltanto l'effetto semantico Caduto nella fessura, lasciando profonditÃ , quota e crolli manuali.",
  "bane": "Il workflow batch del TS Carisma, il limite di tre bersagli al 1° livello (+1 per slot superiore) e l'effetto -1d4 sui soli fallimenti sono dichiarati e operativi.",
  "bless": "La spell seleziona più creature ma non richiede loro un TS iniziale: i riferimenti ai tiri salvezza descrivono il bonus +1d4 già modellato.",
  "enhance-ability": "Il riferimento a Incapacitato è soltanto una condizione che disabilita il beneficio di Grazia del Gatto; le sei varianti e i loro effetti sono già modellati.",
  "phb2014-morte-apparente": "Accecato, Incapacitato, velocità 0 e resistenze sono già modellati; Avvelenato compare nel testo come effetto sospeso, non come condizione applicata.",
  "plane-shift": "La modalità con più creature riguarda soltanto bersagli consenzienti; il TS Carisma appartiene alla modalità offensiva contro un unico bersaglio e resta manuale.",
  "xanathar-immolazione": "Il TS iniziale è single-target e resta manuale; il runtime copre già l'effetto In Fiamme, il TS ricorrente di fine turno e la relativa conclusione.",
  "legacy-tashas-mind-whip": "Il workflow batch del TS Intelligenza, il limite di un bersaglio al 2° livello (+1 per slot superiore), il danno dimezzato ai successi e l'effetto di turno sui soli fallimenti sono dichiarati e operativi.",
  "chain-lightning": "Il workflow dedicato seleziona un primario entro 45 m dal caster e secondari distinti entro 9 m dal primario, scala il massimo con lo slot e rivalida le distanze alla conferma; ogni bersaglio mantiene il proprio esito del TS Destrezza e il riferimento da 9 m non crea una zona persistente. Gli oggetti restano una gestione manuale futura.",
  "freedom-of-movement": "Lo Speed Tracker applica le immunità selettive a terreno difficile e riduzioni magiche della velocità; le applicazioni magiche di Paralizzato e Trattenuto vengono rifiutate. Al turno del bersaglio un reminder propone di spendere 1,5 m per rimuovere una singola restrizione non magica Afferrato o Trattenuto e aggiorna il consumo quando il tracker è attivo; senza tracker resta una conferma manuale del costo RAW.",
  "command": "Il workflow batch del TS Saggezza scala da un bersaglio al 1° livello (+1 per slot superiore), conserva una sola scelta di comando per il cast, applica gli effetti ai soli fallimenti e attiva Prono di Supplica all'inizio del turno successivo, lasciandolo persistente; la pill tecnica scade alla fine di quel turno.",
  "call-lightning": "Il lancio crea una nube temporalesca persistente di raggio 18 m collegata alla concentrazione del caster e conserva la scarica iniziale da 1,5 m; il prompt per richiamare i fulmini appare all'inizio di ogni turno del caster, fuori dal pannello Spells, si chiude al cambio di turno e risolve TS Destrezza, danni e scaling dello slot in una transazione.",
  "xanathar-investitura-della-fiamma": "L'aura mobile di 1,5 m include tutte le creature nell'area tranne il caster, compresi gli alleati, e produce reminder manuali da 1d10 fuoco all'ingresso e a fine turno con input danno e Conferma; il caster riceve la pill informativa di immunità al fuoco e resistenza al freddo. Dal turno successivo al lancio, la Linea di fuoco opzionale usa il popup dedicato con TS Destrezza e 4d8 fuoco.",
  "xanathar-sfera-della-tempesta": "PASS: il trigger di TS e danni a fine turno resta invariato; il prompt dell'azione bonus Fulmine è disponibile anche nel turno del lancio, usa il centro della zona come origine, rivalida 18 m e indica il vantaggio dentro la sfera.",
  "xanathar-corona-di-stelle": "PASS: il cast crea sette stelle, con +2 per ogni slot sopra il 7°, e conserva il residuo nella pill informativa. Il prompt dell'azione bonus è disponibile anche nel turno del lancio; ogni stella viene consumata sia su colpo sia su mancato, il popup usa il tiro per colpire e il danno manuali al tavolo e l'ultima stella termina l'istanza.",
  "xanathar-muro-di-luce": "PASS: la zona persistente conserva la geometria del muro, il TS iniziale e i trigger ricorrenti di ingresso/fine turno, con Accecato e danno manuale scalato. Il prompt dell'azione del raggio usa il popup condiviso, accorcia il muro di 3 m anche su mancato, consuma l'estremità scelta e chiude la concentrazione quando la lunghezza arriva a zero; History e Undo restano compositi.",
  "heat-metal": "PASS: il cast applica sempre il danno pieno e crea subito il reminder condiviso per la decisione di lasciare cadere l'oggetto; solo l'esito \"Non può / non lascia\" apre il TS Costituzione e soltanto il fallimento applica Svant. attacchi e prove fino all'inizio del prossimo turno del caster. Il repeat usa una sola active action `heat-metal-repeat`, azione bonus, dal turno successivo al lancio, con target collegato, box del danno, scaling 2d8 +1d8 per slot sopra il 2° e workflow Undo condiviso.",
  "gust-of-wind": "La zona persistente e il TS a inizio turno restano invariati; il contratto dello Speed Tracker raddoppia soltanto la porzione di ogni segmento realmente percorsa verso il caster, usa la posizione corrente della sorgente, conserva il costo nel percorso per Undo e deduplica la stessa istanza. Geometria, membership, cambio direzione e lifecycle sono coperti dai test logici dedicati.",
  "banishment": "Il workflow batch del TS Carisma, il limite con slot superiori, il contesto dell'origine del piano, Incapacitato per i nativi del piano e la distinzione fra interruzione anticipata e scadenza naturale sono operativi; il ritorno o la permanenza fuori piano restano una gestione fisica manuale intenzionale.",
  "acid-arrow": "La risoluzione assistita Colpito/Mancato mostra il danno iniziale manuale, applica la metà sul mancato e crea sul colpito un solo reminder differito indipendente, con scaling 4d4/2d4 dal 2° livello e +1d4 per slot superiore; non viene creata una spell persistente né viene applicato danno automaticamente.",
  "phb2014-punizione-collerica": "PASS: la preparazione sul caster, il prossimo colpo con arma, il danno extra manuale, il TS Saggezza e Spaventato sul fallimento usano il contract prepared condiviso; un mancato non consuma l'istanza e un colpo riuscito trasferisce la concentrazione al bersaglio.",
  "phb2014-punizione-incandescente": "PASS: la preparazione sul caster e il prossimo colpo con arma usano il contract prepared condiviso; il danno iniziale scala con lo slot, il danno ricorrente e il TS Costituzione sono registrati come effetto persistente e il mancato mantiene l'istanza preparata.",
  "phb2014-punizione-tonante": "PASS: il prossimo colpo con arma applica il danno extra manuale, il TS Forza e Prono sul fallimento; la concentrazione viene dismissata sul colpo risolto e il mancato lascia disponibile l'istanza preparata.",
  "phb2014-punizione-accecante": "PASS: il prossimo colpo in mischia applica il danno radiante manuale, il TS Costituzione e Accecato sul fallimento, con concentrazione trasferita al bersaglio per la durata prevista.",
  "phb2014-punizione-demoralizzante": "PASS: il prossimo colpo in mischia applica il danno psichico manuale, il TS Saggezza e le penalità/assenza di reazioni sul fallimento; il consumo e il dismiss sono scoped all'istanza preparata.",
  "phb2014-punizione-esiliante": "PASS: il prossimo colpo con arma applica il danno forza manuale, lo scaling di slot e l'esilio condizionato ai PF residui secondo la variante del bersaglio; la risoluzione riusa il lifecycle prepared e il dismiss/trasferimento esistente.",
  "phb2014-freccia-folgorante": "PASS: il cast prepara sul caster un’istanza concentrata; la risoluzione del prossimo attacco a distanza non richiede Hit/Miss/Critical e riceve dal GM il danno primario finale già applicato. Il click sul bersaglio primario ancora automaticamente il cerchio di 3 m, calcola la membership e raccoglie i TS Destrezza con danno secondario e scaling indipendente; primary, secondary, consumo della preparazione, concentrazione, History composita e Undo restano nella stessa transazione. Tiro per colpire e dadi restano manuali al tavolo.",
  "xanathar-coltello-di-ghiaccio": "PASS: il workflow area condiviso conserva il bersaglio primario dell’attacco, il danno perforante iniziale manuale solo su colpo e l’esplosione indipendente dal colpo, con TS Destrezza, danno freddo e scaling secondo il descriptor della spell. Tiro per colpire, dadi e modificatori restano manuali al tavolo; membership, mutazioni HP, History e cleanup seguono il percorso condiviso.",
  "phb2014-raffica-di-spine": "PASS: la preparazione sul caster e la risoluzione del prossimo attacco a distanza usano il contract prepared condiviso; il click sul bersaglio ancora automaticamente l'area di 1,5 m, include il bersaglio primario nella membership e raccoglie i TS Destrezza indipendenti. Il danno perforante dell'area scala con lo slot, il successo dimezza, il fallimento applica il danno pieno e consumo/concentrazione seguono la stessa risoluzione.",
  "xanathar-frecce-infuocate": "PASS: il cast prepara sul caster un contatore persistente di munizioni infuocate, con pill informativa del danno extra scalato con lo slot. Il popup d'azione sulla mappa consuma una munizione dopo ogni attacco già risolto manualmente e resta riutilizzabile nello stesso turno finché ci sono munizioni; il contatore e la concentrazione sono scoped alla specifica istanza.",
  "branding-smite": "PASS: la preparazione sul caster usa il contract prepared condiviso; il prossimo colpo con arma applica il danno radiante manuale scalato con lo slot e trasferisce al bersaglio il marker persistente di bagliore astrale, visibilità, luce fioca e blocco della nuova invisibilità. Il mancato non consuma l'istanza; il tiro per colpire e i dadi restano manuali al tavolo.",
  "xanathar-sfera-al-vetriolo": "Il TS fallito crea soltanto il reminder indipendente 5d4 danni da acido alla fine del prossimo turno; il notice precede la scadenza della condizione, il consumo è persistito per token e non viene applicato danno automaticamente.",
  "haste": "Alla terminazione ogni bersaglio riceve una conseguenza indipendente fino alla fine del proprio turno successivo, con pill semantica, velocità effettiva 0 m e testo che vieta movimento e azioni; la conseguenza non è figlia della spell rimossa.",
  "xanathar-trasformazione-di-tenser": "Alla terminazione il caster riceve un reminder immediato per TS Costituzione CD 15; il fallimento usa la riconciliazione canonica di Indebolimento e il reminder viene consumato in una transazione separata dalla terminazione.",
  forcecage: "Il workflow di zona offre Gabbia 4×4 e Box solida 2×2 e conserva la variante in ruleChoice; non duplica una pill tecnica sui token. Il TS Carisma per il teletrasporto resta manuale.",
  "moonbeam": "La zona mobile usa l'azione dichiarativa fino a 18 m, conserva la stessa root/istanza e non genera TS quando viene spostata sopra una creatura; ingresso e inizio turno restano trigger indipendenti.",
  "flaming-sphere": "La zona usa l'azione bonus fino a 9 m, rileva il primo contatto diretto lungo il percorso con arresto e un solo reminder, mentre la corona da 1,5 m continua a usare il TS di fine turno; dadi e scelta di eventuali ambiguità restano manuali.",
  "xanathar-spirito-guaritore": "La zona usa l'azione bonus fino a 9 m senza attivare cure durante il riposizionamento; ingresso autonomo e inizio turno producono reminder manuali di cura con scaling 1d6 per slot, esclusioni di Costrutti/Non Morti e consumo una tantum.",
  "xanathar-diavoletto-di-polvere": "La zona usa l'azione bonus fino a 9 m; il TS Forza a fine turno mostra il danno strutturato 1d8 con scaling e spinta solo sul fallimento. La scelta esplicita del terreno crea o sostituisce una nube di detriti da 3 m, oscuramento pesante e scadenza al turno successivo del caster.",
  "spiritual-weapon": "Effetti ad Area posiziona e conferma entro gittata una pedina magica persistente, poi liberamente trascinabile e collegata all'istanza. La scheda mostra movimento 6 m, portata 1,5 m, attacco 1d8 + modificatore e scaling dello slot; una mini-card subordinata del tracker indica l'azione bonus senza alterare l'ordine.",
  "arcane-sword": "Effetti ad Area posiziona e conferma entro gittata una pedina magica persistente collegata alla concentrazione. Movimento 6 m, portata 1,5 m e attacco ricorrente da 3d10 forza restano riferimenti da tabellone; terminazione e Undo includono la pedina.",
  "tasha-lama-del-disastro": "Effetti ad Area posiziona e conferma entro gittata una pedina persistente trascinabile con movimento 9 m e portata 1,5 m. La scheda espone i due attacchi da 4d12, il critico 18–20 da 12d12 e l'attraversamento delle barriere; la risoluzione dei tiri resta manuale.",
  "arcane-hand": "Effetti ad Area posiziona e conferma entro gittata la Mano come pedina persistente trascinabile con movimento 18 m, CA 20 e PF propri pari ai PF massimi del caster. Le quattro modalità, il bersaglio associato, lo scaling e gli aggiornamenti dei PF sono esposti nella scheda e inclusi in cronologia e Undo.",
});

const SIGNAL_PATTERNS = Object.freeze({
  area: [
    /\b(?:cono|cubo|cilindro|sfera|linea|muro|aura)\b/iu,
    /\b(?:raggio|diametro|lato) di \d/iu,
    /\bogni creatura (?:situata |presente )?(?:in|entro|sotto) (?:l['’])?area\b/iu,
  ],
  save: [/\btiro salvezza\b/iu],
  movement: [
    /\bterreno difficile\b/iu,
    /\bvelocità[^.]{0,90}(?:dimezz|ridott|aument|pari a|diventa|scende|sale|metri)\b/iu,
    /\b(?:non può|incapace di) muoversi\b/iu,
    /\bmovimento[^.]{0,90}(?:costa|spende|usa|raddoppi|quadruplic)\b/iu,
    /\b(?:camminare|volare|nuotare|scalare) (?:pari a|di) \d/iu,
  ],
  turn: [
    /\b(?:inizio|fine) (?:di |del |della )?(?:ogni |suo |proprio |tuo |un )?turno\b/iu,
    /\bturno successivo\b/iu,
    /\bper ogni round\b/iu,
    /\bround \d/iu,
  ],
  spatialTrigger: [
    /\b(?:entra|entri|ingresso|attraversa|attraversare|esce|uscire) (?:nel|nella|dall['’]|da quell['’]|in quell['’])?/iu,
    /\bprima volta (?:in un turno )?(?:in cui )?(?:entra|attraversa)\b/iu,
    /\btermina (?:il proprio |il suo )?turno (?:entro|in|nell['’])[^.]{0,60}\b(?:area|zona|muro|aura|nube|vortice|ragnatela)\b/iu,
  ],
  casterAction: [
    /\bl['’]incantatore può usare (?:la sua |un['’])?azione(?: bonus)?\b/iu,
    /\bcome azione bonus[^.]{0,100}l['’]incantatore\b/iu,
    /\bcon un['’]azione durante il suo turno\b/iu,
  ],
  nextAttack: [
    /\bprossim[oa] (?:attacco|colpo)\b/iu,
    /\bquando colpisce[^.]{0,100}(?:incantesimo|bersaglio)\b/iu,
  ],
  choice: [
    /\bsceglie uno de(?:i|gli) (?:seguenti )?effetti\b/iu,
    /\buna delle (?:opzioni|forme|modalità) seguenti\b/iu,
    /\bpuò scegliere (?:uno|una)\b/iu,
  ],
  lingering: [
    /\bfino (?:all['’]|al )?(?:inizio|fine) del turno successivo\b/iu,
    /\balla fine del suo turno successivo\b/iu,
    /\bper \d+ (?:round|minut|or[ae]|giorn)/iu,
  ],
  combat: [
    /\b(?:dann[oi]|punti ferita|attacco|tiro salvezza|classe armatura|cura|recupera)\b/iu,
  ],
});

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("it")
    .replace(/[’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function sentenceEvidence(text, patterns, limit = 2) {
  const sentences = String(text || "")
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+|\n+/u)
    .map((entry) => entry.trim())
    .filter(Boolean);
  return sentences
    .filter((sentence) => patterns.some((pattern) => pattern.test(sentence)))
    .slice(0, limit)
    .map((sentence) => sentence.length > 260 ? `${sentence.slice(0, 257)}…` : sentence);
}

function hasSignal(text, name) {
  return SIGNAL_PATTERNS[name].some((pattern) => pattern.test(text));
}

// The supplement and PHB spells carry their facts only: their text comes from the private folder
// (scripts/privateSources.mjs). Without it their rows have no text, as for a spell missing from the reference. An
// italianReference names its book and text with privateSource and privateTextId (the legacy Mind Whip reuses Tasha's).
function withPrivateText(entry) {
  if (!entry) return entry;
  const text = readPrivateSpellTexts(entry.privateSource || entry.source)?.[entry.privateTextId || entry.id];
  return text ? { ...entry, description: text.description, higherLevels: text.higherLevels } : entry;
}

function referenceMap() {
  return new Map([
    ...Object.values(referenceData.spells || {}).map((entry) => [entry.id, entry]),
    ...(supplementData.spells || []).map((entry) => [entry.id, withPrivateText(entry)]),
    ...(phb2014Data.spells || []).map((entry) => [entry.id, withPrivateText(entry)]),
  ]);
}

function sourceLabel(spell) {
  if (spell.source === "xanathar") return "Xanathar";
  if (spell.source === "tasha") return "Tasha";
  if (spell.source === "phb2014") return "PHB 2014";
  if (spell.source === "legacy") return "Legacy";
  return "SRD 5.1";
}

function conditionMentions(value) {
  const normalized = normalize(value);
  return CONDITIONS.filter((condition) => normalized.includes(normalize(condition)));
}

function appliedConditionMentions(text) {
  const sentences = String(text || "")
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+|\n+/u)
    .map((entry) => entry.trim())
    .filter(Boolean);
  const applied = [];
  for (const sentence of sentences) {
    const normalizedSentence = normalize(sentence);
    for (const condition of CONDITIONS) {
      const normalizedCondition = normalize(condition);
      if (!normalizedSentence.includes(normalizedCondition)) continue;
      if (
        normalizedSentence.includes(`e gia ${normalizedCondition}`)
        || normalizedSentence.includes(`era gia ${normalizedCondition}`)
        || normalizedSentence.includes(`se e ${normalizedCondition}`)
        || normalizedSentence.includes(`se era ${normalizedCondition}`)
      ) continue;
      if (/\be gia [^.]+vantaggio [^.]+tiro salvezza\b/u.test(normalizedSentence)) continue;
      if (/\b(?:non trae|non ottiene|non beneficia|non puo beneficiare)\b/u.test(normalizedSentence)) continue;
      if (/\bl'incantatore[^.]+incapacitat[^.]+(?:termina|termine)\b/u.test(normalizedSentence)) continue;
      if (/\b(?:immune|immunita|non puo essere|non e piu|rimuove|rimuovere|porre termine|protegge|resistenza|nessun beneficio|non ottiene)\b/u.test(normalizedSentence)) {
        continue;
      }
      const conditionIndex = normalizedSentence.indexOf(normalizedCondition);
      const prefix = normalizedSentence.slice(Math.max(0, conditionIndex - 120), conditionIndex);
      if (/\b(?:e gia|era gia|se e|se era)\s*$/u.test(prefix)) continue;
      if (/\bnon (?:e|diventa|rimane|resta|cade|viene)\b/u.test(prefix)) continue;
      if (/\b(?:diventa|rimane|resta|cade|viene|e|essere|soggett[oa] alla condizione)\b/u.test(prefix)) {
        applied.push(condition);
      }
    }
  }
  return unique(applied);
}

function collectImplementedConditions(spell, areaRules) {
  const values = [];
  const add = (value) => {
    if (Array.isArray(value)) value.forEach(add);
    else if (typeof value === "string") values.push(value);
  };
  add(spell.automation?.conditions);
  add(spell.automation?.choices);
  add(Object.keys(spell.automation?.conditionOptions || {}));
  for (const outcome of ["passed", "failed", "immune"]) {
    for (const rule of spell.saveAutomation?.[outcome] || []) add(rule.condition);
  }
  for (const choice of getSpellSaveWorkflowChoiceOptions(spell.id)) {
    for (const outcome of ["passed", "failed", "immune"]) {
      for (const rule of choice.automation?.[outcome] || []) add(rule.condition);
    }
  }
  const effects = [
    ...(spell.effects || []),
    ...(spell.effectChoices || []).flatMap((choice) => choice.effects || []),
    ...(spell.activeActions || []).flatMap((action) => action.effects || []),
  ];
  for (const effect of effects) add(effect.condition || effect.label);
  for (const rule of areaRules) {
    for (const effect of [
      ...(rule.effectPolicy?.effects || []),
      ...(rule.effectPolicy?.effect ? [rule.effectPolicy.effect] : []),
      ...(rule.zonePolicy?.membershipEffects || []),
    ]) add(effect.condition || effect.label);
    for (const trigger of [
      ...(rule.zonePolicy?.triggers || []),
      ...(rule.triggerPolicy?.triggers || []),
    ]) {
      add(trigger.failureCondition?.condition || trigger.failureCondition?.name);
      add(trigger.resolutionData?.failureCondition?.condition);
    }
  }
  return unique(values.flatMap(conditionMentions));
}

function objectHasKey(value, keys) {
  if (!value || typeof value !== "object") return false;
  for (const [key, child] of Object.entries(value)) {
    if (keys.has(key)) return true;
    if (objectHasKey(child, keys)) return true;
  }
  return false;
}

function hasTurnBoundary(value) {
  if (!value || typeof value !== "object") return false;
  if (["turn-start", "turn-end"].includes(value.mode)) return true;
  if (["turn-start", "turn-end"].includes(value.timing)) return true;
  return Object.values(value).some(hasTurnBoundary);
}

function areaTriggers(areaRules) {
  return areaRules.flatMap((rule) => [
    ...(rule.zonePolicy?.triggers || []),
    ...(rule.triggerPolicy?.triggers || []),
  ]);
}

function isInstantaneous(spell, reference) {
  return /istantane|instantaneous/iu.test(`${spell.duration || ""} ${reference?.duration || ""}`);
}

function isLongCastingTime(reference) {
  const value = normalize(reference?.castingTime);
  if (!value) return false;
  return !/^1 (?:azione|reazione)\b/u.test(value);
}

function isSummoning(spell, text) {
  const name = normalize(spell.displayName || spell.name);
  return /^(?:evoca|evocare|convoca|animare morti|animare oggetti|creare non morti|danza macabra|servitore|segugio fedele|trova famiglio)\b/u.test(name)
    || /\bevoca (?:una|un|fino a|sei|otto) creatur/u.test(normalize(text));
}

function hasRequiredSavingThrow(text) {
  const normalizedText = normalize(text);
  return /\b(?:deve|devono|dovra|dovranno) (?:effettuare|superare) (?:un |uno |dei |i )?tir[oi] salvezza\b/u.test(normalizedText)
    || /\beffettua(?:no)? (?:un |uno |dei |i )?tir[oi] salvezza su\b/u.test(normalizedText)
    || /\bse (?:lo |li )?(?:fallisce|falliscono|supera|superano),?[^.]{0,120}\b(?:dann[oi]|condizione|incantesimo)\b/u.test(normalizedText);
}

function inferSaveScope(spell, text, areaRules, affectsAreaTargets) {
  if (!hasRequiredSavingThrow(text)) return "—";
  if (spell.id === "plane-shift") return "singolo";
  if (affectsAreaTargets || areaRules.length > 0) return "area";

  const normalizedText = normalize(text);
  const multiTargetPatterns = [
    /\b(?:due|tre|quattro|cinque|sei|sette|otto|nove|dieci|\d+) (?:creature|bersagli)\b/u,
    /\b(?:creature|bersagli) (?:a sua scelta|scelt[ei]|influenzat[ei])\b/u,
    /\b(?:una creatura|un bersaglio) aggiuntiv[oa]\b/u,
    /\b(?:piu|varie|numerose) (?:creature|bersagli)\b/u,
  ];
  return multiTargetPatterns.some((pattern) => pattern.test(normalizedText))
    ? "multiplo"
    : "singolo";
}

function gap(code, evidence = []) {
  return {
    code,
    label: GAP_LABELS[code] || code,
    evidence: unique(evidence),
  };
}

function integrationIssue(code, severity = "P0") {
  return {
    code,
    severity,
    label: INTEGRATION_ISSUE_LABELS[code] || code,
  };
}

function validSyntheticContextValue(field) {
  if (Array.isArray(field?.options) && field.options.length) return field.options[0].value;
  if (["number", "integer", "numeric"].includes(field?.type)) return 1;
  if (["boolean", "checkbox"].includes(field?.type)) return true;
  return "current-plane";
}

function syntheticTargetIds(contract) {
  const inputs = contract?.presentation?.inputs || {};
  const targeting = contract?.presentation?.targeting || {};
  const selfTargeting = targeting.subjectMode === "self";
  const required = inputs.targets?.required === true
    || targeting.confirmTargets === true
    || (!selfTargeting && targeting.mode !== "none");
  if (!required) return [];
  const maximum = Number.isInteger(inputs.targets?.maximum) && inputs.targets.maximum > 0
    ? inputs.targets.maximum
    : Number.isInteger(targeting.limit?.maximum) && targeting.limit.maximum > 0
      ? targeting.limit.maximum
      : 1;
  const count = contract?.spell?.id === "chain-lightning" ? Math.min(2, maximum) : 1;
  return Array.from({ length: count }, (_, index) => index ? `target-${index}` : "target");
}

function syntheticPlacement(contract, targetIds, castContext = {}) {
  const placement = contract?.presentation?.placement || {};
  if (placement.policy === "unavailable") return null;
  const rule = placement.rules?.[0] || {};
  if (placement.policy === "automatic") {
    return {
      status: "automatic",
      state: "automatic",
      policy: "automatic",
      ruleId: rule.ruleId || placement.ruleId,
      spellId: contract.spell.id,
      casterId: "caster",
      confirmed: true,
      targetIds,
    };
  }
  const placementResult = {
    status: "confirmed",
    state: "confirmed",
    confirmed: true,
    policy: placement.policy,
    ruleId: rule.ruleId || placement.ruleId,
    spellId: contract.spell.id,
    casterId: "caster",
    targetIds,
    targetLocked: true,
    preview: {
      type: rule.shape || "circle",
      start: { x: 0, y: 0 },
      end: { x: 50, y: 0 },
      gridOrigin: { x: 0, y: 0 },
      dpi: 50,
      position: { x: 0, y: 0 },
      targetIds,
    },
  };

  const composition = contract?.presentation?.composition;
  if (composition?.required === true) {
    const compositionKey = composition.key || "composition";
    const selected = castContext[compositionKey] || {};
    const counts = selected.counts && typeof selected.counts === "object"
      ? selected.counts
      : selected;
    placementResult.preview.positions = (composition.options || []).flatMap((option) => (
      Array.from({ length: Math.max(0, Math.floor(Number(counts?.[option.id]) || 0)) }, (_, index) => ({
        objectSize: option.id,
        ordinal: index,
        position: { x: index * 50, y: index * 50 },
      }))
    ));
  }

  return placementResult;
}

function syntheticSession(contract) {
  const inputs = contract?.presentation?.inputs || {};
  const targetIds = syntheticTargetIds(contract);
  const contextFields = contract?.presentation?.targeting?.workflow?.context?.fields || [];
  const targetContext = Object.fromEntries(targetIds.map((targetId) => [
    targetId,
    Object.fromEntries(contextFields
      .filter((field) => field.required === true || field.requiredWhen)
      .map((field) => [field.id, validSyntheticContextValue(field)])),
  ]));
  const attack = contract?.presentation?.outcomes?.mode === "attack";

  const castContext = {};
  const composition = contract?.presentation?.composition;
  if (composition?.required === true) {
    const compositionKey = composition.key || "composition";
    const option = (composition.options || [])[0];
    if (option) {
      castContext[compositionKey] = {
        counts: {
          [option.id]: 1,
        },
      };
    }
  }

  return createSpellPanelSession({
    contract,
    casterId: "caster",
    slotLevel: inputs.slot?.required ? contract.presentation.slot.default : null,
    variant: inputs.variant?.required
      ? contract.presentation.variant.options?.[0]?.value
      : "",
    durationTurns: inputs.duration?.required ? 1 : null,
    targetIds,
    primaryTargetId: inputs.primaryTarget?.required ? targetIds[0] : "",
    outcomes: attack ? {} : Object.fromEntries(targetIds.map((id) => [id, "failed"])),
    // An attack beside the saves (Ice Knife's shard, the arrows' panel resolutions): its outcome and its hit, as in
    // test/spellUnifiedExecutionParity.test.js.
    attackOutcome: attack || contract?.presentation?.outcomes?.mode === "attack-and-save" ? "hit" : "",
    targetContext,
    castContext,
    placement: syntheticPlacement(contract, targetIds, castContext),
    // Thunder Step (CAP-TELEPORT): the cell the caster reaches, chosen after the thunder's area.
    ...(inputs.teleportDestination?.required ? { teleportDestination: { x: 900, y: 900 } } : {}),
    hpValues: {
      damage: inputs.damage?.required ? 12 : null,
      primaryDamage: inputs.primaryDamage?.required ? 13 : null,
      // Two types in one damage: the box of the second part (spellCastDamageParts).
      secondDamage: inputs.secondDamage?.required ? 11 : null,
      healing: inputs.healing?.required ? 12 : null,
      ...(inputs.temporaryHp?.required ? { temporaryHp: 1 } : {}),
    },
    requestedConcentration: contract?.presentation?.concentration?.required === true,
    phase: contract?.presentation?.phase?.selected,
  });
}

function syntheticCastAudit(contract) {
  const session = syntheticSession(contract);
  const lifecycle = getSpellUnifiedLifecycleEligibility(contract);
  if (lifecycle.eligible) {
    try {
      const request = buildSpellUnifiedLifecycleRequest({ contract, session });
      const intent = buildSpellApplicationIntent(request);
      const plan = buildSpellApplicationPlan({
        intent,
        instanceId: "audit-instance",
        casterName: "Caster",
      });
      const operationTypes = (plan?.operations || []).map((operation) => operation.type || "unknown");
      const trackingOnly = operationTypes.length > 0 && operationTypes.every((type) => [
        "spell:upsert",
        "spell:remove",
        "concentration:break",
        "concentration:register",
      ].includes(type));
      return {
        adapter: "spell-lifecycle",
        valid: operationTypes.length > 0,
        operationTypes,
        mutationMode: operationTypes.length ? (trackingOnly ? "tracking" : "mechanical") : "none",
        errors: operationTypes.length ? [] : ["cast-no-mutations"],
      };
    } catch (error) {
      return {
        adapter: "spell-lifecycle",
        valid: false,
        operationTypes: [],
        mutationMode: "none",
        errors: [String(error?.code || error?.message || error)],
      };
    }
  }

  const area = getSpellUnifiedAreaEligibility(contract, session);
  if (area.eligible) {
    try {
      const command = buildSpellUnifiedAreaCommand({
        contract,
        session,
        source: { sceneEpoch: 1 },
        candidateTargetIds: ["target", "target-1", "target-2", "target-3"],
        spatialValidation: {
          primaryDistanceMeters: 1,
          casterDistancesMeters: {
            target: 1,
            "target-1": 1,
            "target-2": 1,
            "target-3": 1,
          },
          secondaryDistancesMeters: {
            "target-1": 1,
            "target-2": 1,
            "target-3": 1,
          },
          pairwiseDistancesMeters: [],
        },
      });
      return {
        adapter: "area-transaction",
        valid: command.valid === true,
        operationTypes: [],
        mutationMode: "executor-deferred",
        errors: (command.errors || []).map((error) => error.code || error.message),
      };
    } catch (error) {
      return {
        adapter: "area-transaction",
        valid: false,
        operationTypes: [],
        mutationMode: "none",
        errors: [String(error?.code || error?.message || error)],
      };
    }
  }

  return {
    adapter: "none",
    valid: false,
    operationTypes: [],
    mutationMode: "none",
    errors: unique([lifecycle.code, area.code]),
  };
}

function syntheticReminderActionIds(spell, areaRules) {
  const instanceId = "audit-instance";
  const casterId = "caster";
  const persistentRule = areaRules.find((rule) => ["zone", "aura"].includes(rule.kind));
  const ownerSpell = {
    name: spell.displayName || spell.name,
    storedName: spell.name,
    spellId: spell.id,
    instanceId,
    casterId,
    conc: spell.concentration === true,
    appliedAt: { round: 1, actorId: casterId, turnKey: "1:0:caster" },
    castContext: {
      staticZoneOwner: true,
      staticZoneRuleId: persistentRule?.id || "",
      mobileAura: true,
      slotLevel: Math.max(1, Number(spell.level) || 1),
    },
  };
  const items = [{
    id: casterId,
    name: "Caster",
    metadata: {
      [META_KEY]: {
        [SPELLS_KEY]: [ownerSpell],
      },
    },
  }];
  if (persistentRule) {
    items.push({
      id: "zone-root",
      name: spell.displayName || spell.name,
      metadata: {
        [SPELL_STATIC_ZONE_META_KEY]: {
          role: "root",
          instanceId,
          casterId,
          spellId: spell.id,
        },
      },
    });
  }
  return unique(callLightningTurnPromptPayloads({
    items,
    actorId: casterId,
    sceneEpoch: 1,
    turnKey: "2:0:caster",
  }).filter((payload) => payload.spellId === spell.id).map((payload) => payload.actionId));
}

function activeActionReachability(spell, areaRules) {
  const declarations = getSpellUnifiedActiveActionDeclarations(spell.id);
  if (!declarations.length) {
    return {
      declaredActionIds: [],
      panelActionIds: [],
      reminderActionIds: [],
      unreachableActionIds: [],
      mode: "none",
    };
  }
  const effectIds = unique(declarations.flatMap((action) => action.consumesEffectIds || []));
  const syntheticCastContext = spell.id === "blink"
    ? blinkCastContextForState(
      { slotLevel: Math.max(1, Number(spell.level) || 1) },
      { plane: "ethereal", departurePosition: { x: 0, y: 0 } },
    )
    : { slotLevel: Math.max(1, Number(spell.level) || 1) };
  const panelActionIds = new Set(getSpellOverviewActions({
    spell,
    castContext: syntheticCastContext,
    casterId: "caster",
    targetIds: ["target"],
    effectInstances: effectIds.map((effectId, index) => ({
      effectId,
      itemId: `effect-${index}`,
      active: true,
    })),
    zoneItemId: "zone-root",
    appliedAt: { turnKey: "1:0:caster" },
    currentTurnKey: "2:0:other",
  }).map((action) => action.id));
  for (const action of declarations) {
    if (action.resolutionKind === "zone-movement") panelActionIds.add(action.id);
  }
  const reminderActionIds = syntheticReminderActionIds(spell, areaRules);
  const reachable = new Set([...panelActionIds, ...reminderActionIds]);
  const unreachableActionIds = declarations
    .map((action) => action.id)
    .filter((actionId) => !reachable.has(actionId));
  // Un prompt di turno è un canale operativo esplicito, non un fallback
  // fragile: alcune azioni (per esempio Sfera della Tempesta) sono
  // intenzionalmente escluse dalla scheda attiva e vengono aperte dal
  // prompt contestuale del turno.
  const turnPromptOnly = panelActionIds.size === 0
    && reminderActionIds.length > 0
    && declarations.every((action) => reminderActionIds.includes(action.id));
  return {
    declaredActionIds: declarations.map((action) => action.id),
    panelActionIds: [...panelActionIds],
    reminderActionIds,
    unreachableActionIds,
    mode: unreachableActionIds.length
      ? "unreachable"
      : turnPromptOnly
        ? "turn-prompt"
        : reminderActionIds.length
          ? "panel-and-reminder"
          : "panel",
  };
}

function deriveSmokeCategories({
  spell,
  areaRules,
  triggers,
  contract,
  saveImplemented,
  implementedConditions,
  trackingImplemented,
  persistentArea,
  turnImplemented,
  phaseImplemented,
}) {
  const categories = new Set();
  if (
    contract?.execution?.lane === "area-transaction"
    || contract?.execution?.lane === "spell-area"
    || saveImplemented
    || implementedConditions.length > 0
    || spell.boardToken
    || (spell.effects || []).length > 0
  ) {
    categories.add("CAST");
  }
  if (spell.concentration === true) {
    categories.add("CONCENTRATION");
  }
  if (
    areaRules.length > 0
    && areaRules.some((rule) =>
      rule.geometry
      || ["zone", "aura", "line", "cone", "sphere", "cylinder", "cube", "box"].includes(rule.kind)
      || rule.type === "teleport-target"
    )
  ) {
    categories.add("AREA_GEOMETRY");
  }
  if (
    persistentArea
    || trackingImplemented
    || contract?.execution?.hasZones === true
    || contract?.execution?.hasTokens === true
    || spell.boardToken
  ) {
    categories.add("PERSISTENCE");
  }
  if (
    turnImplemented
    || triggers.length > 0
    || areaRules.some((r) => (r.zonePolicy?.triggers || []).some((t) => ["turn-start", "turn-end", "round-change"].includes(t.event)))
  ) {
    categories.add("TURN_TRIGGER");
  }
  if (
    (spell.activeActions || []).length > 0
    || phaseImplemented
  ) {
    categories.add("ACTIVE_ACTION");
  }
  if (
    spell.onSpellEnd
    || spell.expiry
    || persistentArea
    || spell.boardToken
  ) {
    categories.add("CLEANUP");
  }
  return Array.from(categories).sort();
}

function deriveVerificationEvidence(spellId, integration) {
  const evidence = [];
  if (
    integration?.catalog?.exposed
    && integration?.contract
    && (integration?.cast?.valid || integration?.status === "reachable")
  ) {
    evidence.push("STRUCTURAL");
  }
  return evidence;
}

function buildIntegrationAudit({
  spell,
  areaRules,
  unifiedCatalogById,
  trackable,
  regulatoryGaps,
  targetUiExposure,
  hasDeclaredAutomationExpectation,
  currentAutomationLevelCandidate,
}) {
  const catalogEntry = unifiedCatalogById.get(spell.id) || null;
  const issues = [];

  if (!catalogEntry) {
    if (targetUiExposure === "UNIFIED") {
      issues.push(integrationIssue("UNIFIED_CATALOG_MISSING", "P0"));
    } else {
      issues.push(integrationIssue("UNIFIED_CATALOG_MISSING", "—"));
    }
  }

  let contract = null;
  try {
    contract = buildSpellUnifiedPanelContract({ spellId: spell.id });
  } catch {
    contract = null;
  }
  if (!contract) {
    if (targetUiExposure === "UNIFIED") {
      issues.push(integrationIssue("CONTRACT_MISSING", "P0"));
    } else {
      issues.push(integrationIssue("CONTRACT_MISSING", "—"));
    }
    const severe = issues.some((issue) => issue.severity === "P0");
    const fragile = issues.some((issue) => issue.code === "ACTIVE_ACTION_REMINDER_ONLY");
    return {
      status: severe ? "disconnected" : (catalogEntry ? "partial" : "unexposed"),
      priority: severe ? "P0" : fragile ? "P1" : "—",
      issues,
      catalog: { exposed: !!catalogEntry, sources: [...(catalogEntry?.sources || [])] },
      contract: null,
      cast: null,
      persistence: null,
      actions: null,
      smokeRequired: false,
      smokeCategories: [],
    };
  }

  const cast = syntheticCastAudit(contract);
  if (!cast.valid) {
    const isNoMutations = cast.errors.includes("cast-no-mutations");
    if (isNoMutations) {
      if (hasDeclaredAutomationExpectation) {
        issues.push(integrationIssue("CAST_NO_MUTATIONS", "P0"));
      } else {
        issues.push(integrationIssue("CAST_NO_MUTATIONS", "—"));
      }
    } else {
      issues.push(integrationIssue("CAST_PATH_INVALID", "P0"));
    }
  }

  const actions = activeActionReachability(spell, areaRules);
  if (actions.unreachableActionIds.length) {
    issues.push(integrationIssue("ACTIVE_ACTION_UNREACHABLE", "P0"));
  } else if (actions.mode === "reminder-only") {
    issues.push(integrationIssue("ACTIVE_ACTION_REMINDER_ONLY", "P1"));
  }

  const requiresPersistentInstance = spell.concentration === true
    || areaRules.some((rule) => ["zone", "aura"].includes(rule.kind))
    || actions.declaredActionIds.length > 0;
  // A cast that can be prepared keeps its pill (CAP-ORIGIN: Freezing Sphere's kept globe, whose ⚡ hand it over).
  const persistenceDeclared = trackable
    || contract.execution?.hasZones === true
    || contract.execution?.hasTokens === true
    || cast.operationTypes.includes("spell:upsert")
    || getSpellCastPhaseOptions(spell).some((option) => option.value === "prepare");
  if (actions.declaredActionIds.length && !persistenceDeclared) {
    issues.push(integrationIssue("PERSISTENCE_UNDECLARED", "P0"));
  }

  const severe = issues.some((issue) => issue.severity === "P0");
  const fragile = issues.some((issue) => issue.code === "ACTIVE_ACTION_REMINDER_ONLY");
  const status = severe
    ? "disconnected"
    : fragile
      ? "fragile"
      : regulatoryGaps.length
        ? "partial"
        : catalogEntry
          ? "reachable"
          : "unexposed";

  return {
    status,
    priority: severe ? "P0" : fragile ? "P1" : "—",
    issues,
    catalog: {
      exposed: !!catalogEntry,
      sources: [...(catalogEntry?.sources || [])],
    },
    contract: {
      lane: contract.execution?.lane || "",
      targetingMode: contract.presentation?.targeting?.mode || "none",
      placementPolicy: contract.presentation?.placement?.policy || "unavailable",
      visibleInputs: Object.entries(contract.presentation?.inputs || {})
        .filter(([, input]) => input?.visible === true)
        .map(([name]) => name),
    },
    cast,
    persistence: {
      required: requiresPersistentInstance,
      declared: persistenceDeclared,
      ruleIds: areaRules
        .filter((rule) => ["zone", "aura", "board-token"].includes(rule.kind))
        .map((rule) => rule.id),
    },
    actions,
    smokeRequired: requiresPersistentInstance || actions.declaredActionIds.length > 0,
    smokeCategories: [],
  };
}

function deriveSpellAudit(spell, reference, trackableIds, unifiedCatalogById) {
  const text = [reference?.description, reference?.higherLevels]
    .filter(Boolean)
    .join("\n\n")
    .trim();
  const normalizedText = normalize(text);
  const areaRules = getSpellAreaRules(spell.id);
  const triggers = areaTriggers(areaRules);
  const textConditions = appliedConditionMentions(text);
  const implementedConditions = collectImplementedConditions(spell, areaRules);
  const areaEvidence = sentenceEvidence(text, SIGNAL_PATTERNS.area);
  const saveEvidence = sentenceEvidence(text, SIGNAL_PATTERNS.save);
  const movementEvidence = sentenceEvidence(text, SIGNAL_PATTERNS.movement);
  const turnEvidence = sentenceEvidence(text, SIGNAL_PATTERNS.turn);
  const phaseEvidence = sentenceEvidence(text, [
    ...SIGNAL_PATTERNS.casterAction,
    ...SIGNAL_PATTERNS.nextAttack,
  ]);
  const choiceEvidence = sentenceEvidence(text, SIGNAL_PATTERNS.choice);
  const spatialEvidence = sentenceEvidence(text, SIGNAL_PATTERNS.spatialTrigger);
  const instantaneous = isInstantaneous(spell, reference);
  const areaName = /^(?:muro|aura|campo|zona|tempesta|turbine)\b/u.test(normalize(spell.displayName));
  const affectsAreaTargets = /\bogni creatura[^.]{0,120}(?:area|raggio|cono|cubo|cilindro|sfera|linea|muro|aura|nube)\b/iu.test(text)
    || /\bcreature?[^.]{0,90}(?:entra|attraversa|termina il proprio turno)\b/iu.test(text);
  const structuredArea = !!spell.area
    && (affectsAreaTargets || areaName || spell.targetMode === "area");
  const areaText = structuredArea
    || (spell.targetModeCandidate === "area" && (affectsAreaTargets || areaName))
    || (!!reference?.areaCandidate && (affectsAreaTargets || areaName));
  const saveText = hasSignal(text, "save");
  const saveScope = inferSaveScope(spell, text, areaRules, affectsAreaTargets);
  const batchSaveWorkflowRequired = saveScope === "area" || saveScope === "multiplo";
  const movementText = hasSignal(text, "movement");
  const turnText = hasSignal(text, "turn");
  const spatialTriggerText = hasSignal(text, "spatialTrigger");
  const actionablePhaseEvidence = phaseEvidence.filter((sentence) =>
    !/\b(?:far terminare|interrompere|congedare)\b/iu.test(sentence)
  );
  const casterActionText = actionablePhaseEvidence.length > 0;
  const nextAttackText = hasSignal(text, "nextAttack");
  const choiceText = hasSignal(text, "choice");
  const lingeringText = instantaneous && hasSignal(text, "lingering");
  const combatText = hasSignal(text, "combat") || textConditions.length > 0;
  const longCastingTime = isLongCastingTime(reference);
  const summoning = isSummoning(spell, text);
  const intentionallyManual = INTENTIONALLY_MANUAL_SPELL_IDS.has(spell.id);
  const curatedAuditExclusion = CURATED_AUDIT_EXCLUSION_SPELL_IDS.has(spell.id);
  const excluded = longCastingTime
    || summoning
    || intentionallyManual
    || curatedAuditExclusion;
  const spatialPersistenceText = !instantaneous && areaText && (
    spatialTriggerText
    || /\b(?:muro|aura|zona|nube|turbine)[^.]{0,160}(?:permane|rimane|si muove|per la durata|finche l'incantesimo non termina)\b/iu.test(normalizedText)
    || /\bnell'?area[^.]{0,120}(?:per la durata|finche l'incantesimo non termina)\b/iu.test(normalizedText)
  );
  const persistentText = !instantaneous && (spatialPersistenceText || movementText || turnText);

  const persistentArea = areaRules.some((rule) =>
    ["zone", "aura"].includes(rule.kind)
    && rule.lifecycle?.persistence === "spell"
  );
  const saveWorkflowRule = getSpellSaveWorkflowRule(spell.id);
  const saveImplemented = !!spell.saveAutomation
    || !!spell.automation
    || !!saveWorkflowRule
    || areaRules.some((rule) => rule.targeting?.confirmTargets === true)
    || triggers.some((trigger) => trigger.resolution === "manual-save")
    || objectHasKey(spell.activeActions, new Set(["savingThrow"]))
    || ((spell.activeActions || []).length > 0 && saveText);
  const movementImplemented = !!spell.boardToken
    || EXTERNAL_MOVEMENT_SPELL_IDS.has(spell.id) || objectHasKey({
    effects: spell.effects,
    effectChoices: spell.effectChoices,
    actions: spell.activeActions,
    areaRules,
  }, new Set(["movement", "forcedMovement", "speed", "speedModes", "costMultiplier"]));
  const turnImplemented = triggers.some((trigger) =>
    ["turn-start", "turn-end"].includes(trigger.event)
  ) || objectHasKey({
    effects: spell.effects,
    effectChoices: spell.effectChoices,
    activeActions: spell.activeActions,
    saveAutomation: spell.saveAutomation,
  }, new Set(["saveReminder", "ongoingDamage"]))
    || hasTurnBoundary({
      expiry: spell.expiry,
      effects: spell.effects,
      effectChoices: spell.effectChoices,
      activeActions: spell.activeActions,
      saveAutomation: spell.saveAutomation,
    })
    || ["turn-start", "turn-end"].includes(spell.expiry?.mode);
  const phaseOptions = getSpellCastPhaseOptions(spell);
  const phaseImplemented = phaseOptions.length > 0
    || (spell.activeActions || []).length > 0
    || areaRules.some((rule) => rule.trigger?.type === "active-action");
  const choiceImplemented = (spell.effectChoices || []).length > 0
    || getAreaSaveRuleChoices(spell).length > 0
    || getSpellSaveWorkflowChoiceOptions(saveWorkflowRule).length > 0
    || (spell.activeActions || []).length > 1;
  const statusImplemented = textConditions.length === 0
    || textConditions.every((condition) => implementedConditions.includes(condition));
  const trackingImplemented = (spell.trackable === true || trackableIds.has(spell.id))
    && (!instantaneous || spell.trackable === true);

  const curated = CURATED_REVIEW[spell.id] || null;
  const curatedComplete = CURATED_COMPLETE[spell.id] || "";
  const curatedCoverageStatus = CURATED_COVERAGE_STATUS[spell.id] || "ACCEPTED";
  const curatedAutomationLevel = CURATED_AUTOMATION_LEVEL[spell.id] || "";
  const gaps = [];
  if (!text) gaps.push(gap("TEXT_MISSING"));
  if (!curated && !curatedComplete && text && !excluded) {
    if (!instantaneous && combatText && !trackingImplemented && !persistentArea) {
      gaps.push(gap("TRACKING_MISSING", turnEvidence));
    }
    if (areaText && combatText && !areaRules.length) {
      gaps.push(gap("AREA_GEOMETRY_MISSING", areaEvidence));
    }
    if (spatialPersistenceText && areaRules.length && !persistentArea) {
      gaps.push(gap("AREA_LIFECYCLE_MISSING", areaEvidence));
    }
    const membershipImplemented = areaRules.some((rule) =>
      (rule.zonePolicy?.membershipEffects || []).length
      || rule.effectPolicy?.mode === "while-inside"
    );
    if (
      combatText
      && spatialPersistenceText
      && (spatialTriggerText || turnText)
      && persistentArea
      && !triggers.length
      && !membershipImplemented
    ) {
      gaps.push(gap("ZONE_TRIGGER_MISSING", [...spatialEvidence, ...turnEvidence]));
    }
    if (
      saveText
      && batchSaveWorkflowRequired
      && (areaText || textConditions.length || lingeringText || saveScope === "multiplo")
      && !saveImplemented
    ) {
      gaps.push(gap("SAVE_WORKFLOW_MISSING", saveEvidence));
    }
    if (textConditions.length && !statusImplemented) {
      const missing = textConditions.filter((name) => !implementedConditions.includes(name));
      gaps.push(gap("STATUS_MISSING", [`Condizioni non rappresentate: ${missing.join(", ")}`]));
    }
    if (movementText && !instantaneous && !movementImplemented) {
      gaps.push(gap("MOVEMENT_MECHANICS_MISSING", movementEvidence));
    }
    const consequentialTurnEvidence = turnEvidence.filter((sentence) =>
      /\b(?:subisce|recupera|tiro salvezza|diventa|rimane|termina|non può|può usare|dann[oi])\b/iu.test(sentence)
    );
    if (consequentialTurnEvidence.length && (persistentText || lingeringText) && !turnImplemented) {
      gaps.push(gap("TURN_EFFECT_MISSING", consequentialTurnEvidence));
    }
    if (combatText && (casterActionText || nextAttackText) && !phaseImplemented) {
      gaps.push(gap("ACTIVE_PHASE_MISSING", phaseEvidence));
    }
    if (choiceText && (areaText || casterActionText) && !choiceImplemented) {
      gaps.push(gap("CHOICE_WORKFLOW_MISSING", choiceEvidence));
    }
    if (
      combatText
      && lingeringText
      && !trackingImplemented
      && !saveImplemented
      && !(spell.effects || []).length
    ) {
      gaps.push(gap("LINGERING_EFFECT_MISSING", turnEvidence));
    }
  }
  if (curated) {
    gaps.push(...curated.gaps.map((code) => gap(code, sentenceEvidence(text, [
      ...SIGNAL_PATTERNS.area,
      ...SIGNAL_PATTERNS.turn,
      ...SIGNAL_PATTERNS.movement,
      ...SIGNAL_PATTERNS.casterAction,
    ], 3))));
  }

  let priority = "—";
  if (curated?.gaps?.length) priority = "P1";
  else if (gaps.some((entry) => entry.code === "TEXT_MISSING")) priority = "P2";
  else if (gaps.some((entry) => [
    "LINGERING_EFFECT_MISSING",
    "ZONE_TRIGGER_MISSING",
  ].includes(entry.code))) priority = "P2";
  else if (gaps.length) priority = "P3";

  let assessment = "coperto";
  if (excluded) assessment = longCastingTime
    ? "escluso: casting time"
    : summoning
      ? "escluso: evocazione"
      : curatedAuditExclusion
        ? "escluso: decisione curata"
        : "manuale intenzionale";
  else if (!text) assessment = "revisione: testo mancante";
  else if (gaps.length) assessment = curated ? "parziale: revisione curata" : "revisione testuale";
  else if (instantaneous && !combatText && !trackingImplemented) assessment = "riferimento/utilità";
  else if (instantaneous && combatText && !areaText && !lingeringText) assessment = "istantaneo: gestione manuale";

  const signals = unique([
    areaText && "area",
    saveText && (saveScope === "—" ? "riferimento TS" : `TS:${saveScope}`),
    textConditions.length && `status:${textConditions.join("/")}`,
    movementText && "movimento",
    turnText && "turni",
    spatialTriggerText && "ingresso/attraversamento",
    (casterActionText || nextAttackText) && "fasi/azioni",
    choiceText && "varianti",
    lingeringText && "effetto istantaneo persistente",
  ]);
  const coverage = unique([
    trackingImplemented && "tracking",
    areaRules.length && `aree:${areaRules.map((rule) => rule.kind).join("/")}`,
    persistentArea && "lifecycle",
    saveImplemented && "TS",
    implementedConditions.length && `status:${implementedConditions.join("/")}`,
    movementImplemented && "movimento",
    spell.boardToken && "pedina magica",
    turnImplemented && "turni",
    phaseImplemented && "fasi/azioni",
    choiceImplemented && "varianti",
  ]);

  const hasDeclaredAutomationExpectation = spell.concentration === true
    || (spell.effects || []).length > 0
    || !!spell.saveAutomation
    || !!spell.boardToken
    || (spell.activeActions || []).length > 0
    || (areaRules.length > 0 && areaRules.some((r) => r.save || r.damage || r.effects || r.targeting?.confirmTargets));

  const catalogEntry = unifiedCatalogById.get(spell.id) || null;
  const currentUiExposure = catalogEntry
    ? "UNIFIED"
    : (trackingImplemented ? "TRACKER_ONLY" : (text ? "REFERENCE_ONLY" : "NONE"));
  const targetUiExposure = currentUiExposure === "UNIFIED" ? "UNIFIED" : "UNREVIEWED";

  const hasMechanicalAutomationCandidate = (areaRules.length > 0 && areaRules.some((r) => r.save || r.damage || r.effects || r.targeting?.confirmTargets))
    || implementedConditions.length > 0
    || saveImplemented
    || movementImplemented
    || !!spell.boardToken
    || (spell.activeActions || []).length > 0
    || phaseImplemented;

  const currentAutomationLevelCandidate = hasMechanicalAutomationCandidate
    ? (curatedAutomationLevel || (gaps.length === 0 && !!curatedComplete ? "FULL" : "PARTIAL"))
    : (trackingImplemented || persistentArea || spell.concentration === true ? "TRACK_ONLY" : "MANUAL");

  const integration = buildIntegrationAudit({
    spell,
    areaRules,
    unifiedCatalogById,
    trackable: trackingImplemented,
    regulatoryGaps: gaps,
    targetUiExposure,
    hasDeclaredAutomationExpectation,
    currentAutomationLevelCandidate,
  });

  const hasMechanicalAutomation = hasMechanicalAutomationCandidate
    || integration.cast?.mutationMode === "mechanical"
    || integration.cast?.adapter === "area-transaction";

  let currentAutomationLevel = "MANUAL";
  if (curatedAutomationLevel) {
    currentAutomationLevel = curatedAutomationLevel;
  } else if (hasMechanicalAutomation) {
    const hasIssues = gaps.length > 0
      || integration.status === "disconnected"
      || integration.status === "fragile"
      || integration.status === "partial"
      || integration.issues.some((issue) => issue.severity === "P0" || issue.code === "ACTIVE_ACTION_REMINDER_ONLY");
    currentAutomationLevel = (!hasIssues && integration.status === "reachable" && !!curatedComplete) ? "FULL" : "PARTIAL";
  } else if (trackingImplemented || persistentArea || spell.concentration === true) {
    currentAutomationLevel = "TRACK_ONLY";
  } else {
    currentAutomationLevel = "MANUAL";
  }

  let coverageStatus = "UNREVIEWED";
  const hasKnownGap = gaps.length > 0
    || integration.issues.some((issue) => issue.severity === "P0" || issue.code === "ACTIVE_ACTION_REMINDER_ONLY" || issue.code === "ACTIVE_ACTION_UNREACHABLE");

  if (hasKnownGap) {
    coverageStatus = "GAP";
  } else if (intentionallyManual) {
    coverageStatus = "ACCEPTED";
  } else if (curatedComplete && gaps.length === 0 && integration.status === "reachable") {
    coverageStatus = curatedCoverageStatus;
  } else if (curatedComplete && currentAutomationLevel === "TRACK_ONLY" && gaps.length === 0) {
    coverageStatus = curatedCoverageStatus;
  } else {
    coverageStatus = "UNREVIEWED";
  }

  let targetAutomationLevel = "UNREVIEWED";
  if (intentionallyManual) {
    targetAutomationLevel = "MANUAL";
  } else if (["ACCEPTED", "CLOSED"].includes(coverageStatus)) {
    targetAutomationLevel = currentAutomationLevel;
  } else {
    targetAutomationLevel = "UNREVIEWED";
  }

  const smokeCategories = deriveSmokeCategories({
    spell,
    areaRules,
    triggers,
    contract: integration.contract,
    saveImplemented,
    implementedConditions,
    trackingImplemented,
    persistentArea,
    turnImplemented,
    phaseImplemented,
  });
  integration.smokeCategories = smokeCategories;
  integration.smokeRequired = smokeCategories.length > 0;

  const verificationEvidence = deriveVerificationEvidence(spell.id, integration);

  return {
    id: spell.id,
    name: spell.displayName || spell.name,
    source: sourceLabel(spell),
    level: Number(spell.level) || 0,
    castingTime: reference?.castingTime || "",
    duration: reference?.duration || spell.duration || "",
    textAvailable: !!text,
    saveScope,
    inAuditScope: !excluded,
    exclusionReason: longCastingTime
      ? "casting time maggiore di 1 azione"
      : summoning
        ? "evocazione fuori dal runtime operativo"
        : curatedAuditExclusion
          ? "esclusione curata dal perimetro operativo"
        : intentionallyManual
          ? "gestione manuale intenzionale"
          : "",
    currentAutomationLevel,
    coverageStatus,
    targetAutomationLevel,
    currentUiExposure,
    targetUiExposure,
    smokeCategories,
    verificationEvidence,
    reviewBasis: (curated || curatedComplete) ? "curata sul testo RAW" : "screening testuale conservativo",
    scope: excluded
      ? (longCastingTime
        ? "fuori perimetro: casting time"
        : summoning
          ? "evocazione"
          : curatedAuditExclusion
            ? "fuori perimetro: decisione curata"
            : "manuale")
      : (combatText ? "combattimento" : "utilità/riferimento"),
    signals,
    coverage,
    assessment,
    priority,
    gaps,
    conditions: {
      raw: textConditions,
      implemented: implementedConditions,
    },
    runtime: {
      trackable: trackingImplemented,
      areaRuleIds: areaRules.map((rule) => rule.id),
      areaKinds: unique(areaRules.map((rule) => rule.kind)),
      triggerIds: triggers.map((trigger) => trigger.id),
      saveAutomation: saveImplemented,
      batchSaveWorkflowRequired,
      effectCount: (spell.effects || []).length
        + (spell.effectChoices || []).reduce((sum, choice) => sum + (choice.effects || []).length, 0),
      activeActionIds: (spell.activeActions || []).map((action) => action.id),
      phaseOptions: phaseOptions.map((option) => option.value),
      movementMechanics: movementImplemented,
      smokeCategories,
      ...(spell.boardToken ? { boardToken: true } : {}),
    },
    integration,
    evidence: {
      area: areaEvidence,
      save: saveEvidence,
      movement: movementEvidence,
      turn: turnEvidence,
      phase: phaseEvidence,
      choice: choiceEvidence,
      spatial: spatialEvidence,
    },
    curatedNote: curatedComplete || curated?.note,
  };
}

function countBy(rows, read) {
  const counts = {};
  for (const row of rows) {
    const key = String(read(row) || "—");
    counts[key] = (counts[key] || 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b, "it")));
}

export function buildSpellAutomationAudit() {
  const references = referenceMap();
  const trackableIds = new Set(getTrackableSpellOptions().map((entry) => entry.id));
  const trackableOptionCount = trackableIds.size;
  const unifiedCatalogById = new Map(
    buildSpellUnifiedCatalogEntries().map((entry) => [entry.key, entry]),
  );
  const allRows = getSpellCatalog()
    .map((spell) => deriveSpellAudit(
      spell,
      references.get(spell.id) || withPrivateText(spell.italianReference) || null,
      trackableIds,
      unifiedCatalogById,
    ))
    .sort((a, b) => a.name.localeCompare(b.name, "it") || a.id.localeCompare(b.id));
  const legacyOperationalRows = allRows.filter((row) => row.inAuditScope);
  const excludedRows = allRows.filter((row) => !row.inAuditScope);
  const openRows = allRows.filter((row) => row.gaps.length > 0);
  const areaRuleEntries = allRows.reduce(
    (total, row) => total + row.runtime.areaRuleIds.length,
    0,
  );
  const fingerprint = createHash("sha256")
    .update(JSON.stringify({
      rows: allRows.map((row) => [row.id, row.currentAutomationLevel, row.coverageStatus, row.targetAutomationLevel, row.priority, row.gaps.map((g) => g.code)]),
      excluded: excludedRows.map((row) => [row.id, row.exclusionReason]),
    }))
    .digest("hex")
    .slice(0, 16);

  return {
    schemaVersion: 5,
    ruleset: "D&D 5e 2014",
    methodology: "Audit incrementale multi-asse: conformità al testo regolamentare, raggiungibilità nella console unificata, livello di automazione attuale vs target e categorizzazione smoke.",
    fingerprint,
    summary: {
      catalogTotal: allRows.length,
      catalog: allRows.length,
      textsAvailable: allRows.filter((row) => row.textAvailable).length,
      excluded: excludedRows.length,
      legacyOperationalCount: legacyOperationalRows.length,
      legacyExcludedCount: excludedRows.length,
      excludedByReason: countBy(excludedRows, (row) => row.exclusionReason),
      currentAutomationLevel: countBy(allRows, (row) => row.currentAutomationLevel),
      coverageStatus: countBy(allRows, (row) => row.coverageStatus),
      targetAutomationLevel: countBy(allRows, (row) => row.targetAutomationLevel),
      currentUiExposure: countBy(allRows, (row) => row.currentUiExposure),
      targetUiExposure: countBy(allRows, (row) => row.targetUiExposure),
      trackableOptions: trackableOptionCount,
      trackable: allRows.filter((row) => row.runtime.trackable).length,
      withAreaRules: allRows.filter((row) => row.runtime.areaRuleIds.length).length,
      areaRuleEntries,
      openRows: openRows.length,
      confirmed: allRows.filter((row) => row.priority === "P1").length,
      highConfidence: allRows.filter((row) => row.priority === "P2").length,
      reviewCandidates: allRows.filter((row) => row.priority === "P3").length,
      curatedP1: allRows.filter((row) => row.priority === "P1").length,
      manuallyReviewed: allRows.filter((row) => row.reviewBasis === "curata sul testo RAW").length,
      knownIntegrationGaps: allRows.flatMap((row) => row.integration.issues.filter((issue) => issue.severity === "P0" || issue.severity === "P1")).length,
      knownRawGaps: openRows.length,
      byPriority: countBy(allRows, (row) => row.priority),
      byAssessment: countBy(allRows, (row) => row.assessment),
      bySaveScope: countBy(allRows, (row) => row.saveScope),
      byGap: countBy(openRows.flatMap((row) => row.gaps), (entry) => entry.code),
      byIntegrationStatus: countBy(allRows, (row) => row.integration.status),
      byIntegrationPriority: countBy(allRows, (row) => row.integration.priority),
      byIntegrationIssue: countBy(
        allRows.flatMap((row) => row.integration.issues),
        (entry) => entry.code,
      ),
      smokeCategories: countBy(
        allRows.flatMap((row) => row.smokeCategories),
        (entry) => entry,
      ),
      unifiedCatalogExposed: allRows.filter((row) => row.integration.catalog?.exposed).length,
      integrationDisconnected: allRows.filter((row) => row.integration.status === "disconnected").length,
      integrationFragile: allRows.filter((row) => row.integration.status === "fragile").length,
      runtimeSmokeRequired: allRows.filter((row) => row.integration.smokeRequired).length,
      releaseReady: allRows.every((row) =>
        row.coverageStatus !== "GAP"
        && row.coverageStatus !== "UNREVIEWED"
        && row.targetAutomationLevel !== "UNREVIEWED"
        && row.targetUiExposure !== "UNREVIEWED"
        && !row.integration.issues.some((issue) => issue.severity === "P0")
      ),
    },
    rows: allRows,
    excluded: excludedRows.map((row) => ({
      id: row.id,
      name: row.name,
      source: row.source,
      castingTime: row.castingTime,
      reason: row.exclusionReason,
    })),
  };
}

function mdCell(value) {
  return String(value || "—").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function renderCountTable(values) {
  return [
    "| Stato | Totale |",
    "| --- | ---: |",
    ...Object.entries(values).map(([key, count]) => `| ${mdCell(key)} | ${count} |`),
  ].join("\n");
}

function renderPrioritySection(audit, priority, title) {
  const rows = audit.rows.filter((row) => row.priority === priority);
  const lines = [`## ${title}`, ""];
  if (!rows.length) return [...lines, "Nessuna voce.", ""].join("\n");
  lines.push("| Incantesimo | Fonte | Lacune | Evidenza/valutazione |", "| --- | --- | --- | --- |");
  for (const row of rows) {
    const evidence = row.curatedNote
      || row.gaps.flatMap((entry) => entry.evidence).slice(0, 2).join(" ")
      || "Segnalazione strutturale senza estratto testuale breve.";
    lines.push(`| ${mdCell(row.name)} | ${mdCell(row.source)} | ${mdCell(row.gaps.map((entry) => entry.label).join("; "))} | ${mdCell(evidence)} |`);
  }
  lines.push("");
  return lines.join("\n");
}

function renderIntegrationSection(audit) {
  const rows = audit.rows.filter((row) => row.integration.issues.length > 0);
  const lines = ["## Integrazione con la console unificata", ""];
  if (!rows.length) return [...lines, "Nessuna disconnessione rilevata.", ""].join("\n");
  lines.push(
    "Questa sezione segnala workflow con gap di integrazione, azioni non raggiungibili o cast anomali.",
    "",
    "| Incantesimo | Console | Cast | Azioni successive | Stato | Problemi |",
    "| --- | --- | --- | --- | --- | --- |",
  );
  for (const row of rows) {
    const integration = row.integration;
    const actions = integration.actions;
    const actionSummary = actions?.declaredActionIds?.length
      ? `${actions.mode}: ${actions.declaredActionIds.join(", ")}`
      : "nessuna";
    lines.push(`| ${mdCell(row.name)} | ${integration.catalog?.exposed ? "esposto" : "assente"} | ${mdCell(integration.cast?.adapter || "—")} | ${mdCell(actionSummary)} | ${mdCell(integration.status)} | ${mdCell(integration.issues.map((issue) => issue.label).join("; "))} |`);
  }
  lines.push("");
  return lines.join("\n");
}

export function renderSpellAutomationMarkdown(audit) {
  const lines = [
    "# Snapshot strutturale dell'automazione incantesimi",
    "",
    "> **Output strutturale, non classificazione semantica di completezza.**",
    "> Stato COMPLETE/PARTIAL/MISSING e readiness: [matrice autorevole](../data/spell-implementation-status.json).",
    "> Capability e dipendenze: [capability map](../data/spell-capability-map.json). FULL/coperto non equivale a COMPLETE.",
    "> Mappa i 477 record del catalogo distinguendo stato attuale, stato desiderato,",
    "> esposizione UI, conformità regolamentare e requisiti di smoke test.",
    "",
    "## Metodo e sintesi del catalogo",
    "",
    `- Catalogo totale: **${audit.summary.catalogTotal}** definizioni su 477 record.`,
    `- Testi disponibili: **${audit.summary.textsAvailable}** / ${audit.summary.catalogTotal}.`,
    `- Esposti nella console unificata: **${audit.summary.unifiedCatalogExposed}**; disconnessi: **${audit.summary.integrationDisconnected}**; fragili: **${audit.summary.integrationFragile}**.`,
    `- Opzioni trackable del runtime: **${audit.summary.trackableOptions}**; definizioni con tracking persistente verificate dall'audit: **${audit.summary.trackable}**; definizioni con regole d'area: **${audit.summary.withAreaRules}** (${audit.summary.areaRuleEntries} regole).`,
    `- Workflow che richiedono smoke test runtime: **${audit.summary.runtimeSmokeRequired}**.`,
    `- Lacune RAW confermate P1: **${audit.summary.curatedP1}**; discrepanze ad alta confidenza P2: **${audit.summary.highConfidence}**.`,
    `- Impronta deterministica: \`${audit.fingerprint}\`.`,
    "",
    "## Decisioni di prodotto chiuse",
    "",
    "- Dominare Bestie / Persone / Mostri: `damage-triggered save reminder only; precise control remains manual`.",
    "- Compulsione (`compulsion`): `PARTIAL/CLOSED`; tracking dei fallimenti, condizione, concentrazione e reminder del nuovo TS dopo il movimento. Direzione, movimento fisico, terreno e attacchi di opportunità restano manuali.",
    "- Aura sacra (`holy-aura`): `PARTIAL/CLOSED`; placement al lancio con caster selezionabile, protetti fissi, condizione di vantaggio/svantaggio, concentrazione e cleanup. Modificatori ai tiri, luce e trigger immondo/non morto → TS Costituzione → Accecato restano manuali.",
    "",
    "### Livello di automazione attuale (currentAutomationLevel)",
    "",
    renderCountTable(audit.summary.currentAutomationLevel),
    "",
    "### Stato di copertura (coverageStatus)",
    "",
    "`CLOSED` indica una decisione di prodotto chiusa: la copertura è accettata e non sono richieste ulteriori azioni di automazione.",
    "",
    renderCountTable(audit.summary.coverageStatus),
    "",
    "### Livello di automazione target (targetAutomationLevel)",
    "",
    renderCountTable(audit.summary.targetAutomationLevel),
    "",
    "### Esposizione UI attuale (currentUiExposure)",
    "",
    renderCountTable(audit.summary.currentUiExposure),
    "",
    "### Esposizione UI target (targetUiExposure)",
    "",
    renderCountTable(audit.summary.targetUiExposure),
    "",
    "### Categorie di Smoke Test richieste",
    "",
    renderCountTable(audit.summary.smokeCategories),
    "",
    "### Stato di integrazione console unificata",
    "",
    renderCountTable(audit.summary.byIntegrationStatus),
    "",
    "### Problemi di integrazione",
    "",
    renderCountTable(audit.summary.byIntegrationIssue),
    "",
    renderIntegrationSection(audit),
    renderPrioritySection(audit, "P1", "P1 — lacune confermate sul testo RAW"),
    renderPrioritySection(audit, "P2", "P2 — discrepanze ad alta confidenza"),
    renderPrioritySection(audit, "P3", "P3 — candidate da revisionare"),
    "## Matrice completa (477 incantesimi)",
    "",
    "| Incantesimo | ID | Fonte/Liv. | Livello Attuale | Copertura | Livello Target | Esposizione UI | Integrazione | Priorità | Lacune |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ];
  for (const row of audit.rows) {
    lines.push(`| ${mdCell(row.name)} | \`${mdCell(row.id)}\` | ${mdCell(`${row.source} / ${row.level}`)} | ${mdCell(row.currentAutomationLevel)} | ${mdCell(row.coverageStatus)} | ${mdCell(row.targetAutomationLevel)} | ${mdCell(row.currentUiExposure)} | ${mdCell(row.integration.status)} | ${row.priority} | ${mdCell(row.gaps.map((entry) => entry.label).join("; "))} |`);
  }
  lines.push(
    "",
    "## Dati macchina",
    "",
    "La versione completa con condizioni rilevate, ID delle regole, trigger ed estratti di evidenza è in `data/spell-automation-audit.json`.",
    "",
  );
  return lines.join("\n");
}

// The written audit keeps no sentence of a private text (compendio delle regole, fase 2): for the spells whose text is
// in the GM's packs the evidence lists are emptied and a gap keeps its codes only. The rows' verdicts do not change.
function publicSpellAutomationAudit(audit) {
  const privateIds = new Set(getSpellCatalog().filter((spell) => spell.italianReference?.privateSource).map((spell) => spell.id));
  const code = (value) => /^[A-Z0-9_-]+$/u.test(String(value));
  return {
    ...audit,
    rows: audit.rows.map((row) => (privateIds.has(row.id)
      ? {
        ...row,
        evidence: Object.fromEntries(Object.keys(row.evidence || {}).map((key) => [key, []])),
        gaps: (row.gaps || []).map((gap) => ({ ...gap, evidence: (gap.evidence || []).filter(code) })),
      }
      : row)),
  };
}

export async function writeSpellAutomationAudit() {
  const audit = publicSpellAutomationAudit(buildSpellAutomationAudit());
  // Preserve the separately reviewed semantic audit; registry regeneration
  // must not silently discard human status, scope and dependency decisions.
  const previous = await fs.readFile(MARKDOWN_OUTPUT, "utf8").catch((error) => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
  const semantic = previous.match(/<!-- SPELL-COMPOSITION-AUDIT:BEGIN -->[\s\S]*?<!-- SPELL-COMPOSITION-AUDIT:END -->/)?.[0];
  await fs.mkdir(path.dirname(JSON_OUTPUT), { recursive: true });
  await fs.writeFile(JSON_OUTPUT, `${JSON.stringify(audit, null, 2)}\n`, "utf8");
  await fs.writeFile(MARKDOWN_OUTPUT, `${semantic ? `${semantic}\n\n` : ""}${renderSpellAutomationMarkdown(audit)}\n`, "utf8");
  return audit;
}

const isMain = process.argv[1]
  && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const audit = await writeSpellAutomationAudit();
  console.log(JSON.stringify({
    catalog: audit.summary.catalog,
    catalogTotal: audit.summary.catalogTotal,
    excluded: audit.summary.excluded,
    textsAvailable: audit.summary.textsAvailable,
    openRows: audit.summary.openRows,
    confirmed: audit.summary.confirmed,
    curatedP1: audit.summary.curatedP1,
    manuallyReviewed: audit.summary.manuallyReviewed,
    integrationDisconnected: audit.summary.integrationDisconnected,
    integrationFragile: audit.summary.integrationFragile,
    currentAutomationLevel: audit.summary.currentAutomationLevel,
    coverageStatus: audit.summary.coverageStatus,
    targetAutomationLevel: audit.summary.targetAutomationLevel,
    currentUiExposure: audit.summary.currentUiExposure,
    targetUiExposure: audit.summary.targetUiExposure,
    smokeCategories: audit.summary.smokeCategories,
    fingerprint: audit.fingerprint,
    markdown: path.relative(ROOT, MARKDOWN_OUTPUT),
    json: path.relative(ROOT, JSON_OUTPUT),
  }));
}
