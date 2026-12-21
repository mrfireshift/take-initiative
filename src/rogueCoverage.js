import { AIM } from "./rogueAim.js";
import { WHISPERS, scoutTraining } from "./classExpertise.js";
import { TRINKETS, WAILS, GHOST_WALK, COMPANION } from "./phantom.js";
import { SOUL_POWER, KNACK, PSYCHIC_WHISPERS, BLADES, GUIDED, PSI_TELEPORT, VEIL, REND } from "./soulknife.js";
import { EAR, DETAILS, EYE, STEADY_EYE, INTRIGUE, MANIPULATOR, DECEIT, TACTICS, AUDACITY, ELEGANT, DUELIST } from "./rogueOptions.js";
import { STUDY } from "./rogueInquisitive.js";
import { PANACHE } from "./roguePanache.js";

const rows=new Map();
function add(id,files,notes,kind="Meccanica") {
  rows.set(id,{kind,notes,files:files.split(" ").map(file=>file+".js")});
}

add(EAR,"classExpertise classExpertiseControls","Quando cerchi di scoprire una bugia, il calcolatore porta il d20 di Intuizione almeno a 8.");
add(DETAILS,"pcAttackTurnActionViaCore","Usa l’azione bonus per cercare creature o oggetti nascosti con Percezione o per esaminare indizi con Indagare.");
add(STUDY,"rogueInquisitive pcAttackFeatureFormCore","Seleziona un bersaglio. Con un’azione bonus confronta Intuizione e Inganno. Se vinci puoi usare il Furtivo anche senza vantaggio, purché tu non abbia svantaggio.");
add(STEADY_EYE,"rogueThief classExpertiseControls","Confronta il movimento con metà velocità per il vantaggio a Percezione e Indagare. Rispetta il limite per tutto il turno.");
add(EYE,"rogueOptions classFeatureRuntime","Con un’azione percepisci gli inganni magici e i mutaforma trasformati entro 9 m. Servono vista e udito. Il GM verifica la presenza senza svelarne la natura.");
add("ladro-indagatore-individuare-il-punto-debole","rogueInquisitive pcAttackCore","Contro il bersaglio di Combattimento Intuitivo la console aggiunge 3d6 al Furtivo.");

add(INTRIGUE,"classExpertise classExpertiseControls","In Modifica scegli due lingue e un gioco. Nel riepilogo trovi strumenti e indicazioni per imitare gli accenti.","Scelta");
add(TACTICS,"pcAttackTurnActionViaCore","Puoi Aiutare come azione bonus. Per favorire un attacco puoi stare entro 9 m dal nemico se ti vede o ti sente.");
add(MANIPULATOR,"battleMaster initiative-card-modal","Dopo un minuto di osservazione o interazione fuori dal combattimento seleziona la creatura e confronta due aspetti.");
add("ladro-pianificatore-fuorviare","reactionFeatureRuntime reactionPromptView","Prima dell’esito dell’attacco puoi usare la reazione per deviarlo sulla creatura entro 1,5 m che ti offre copertura.");
add(DECEIT,"rogueOptions spellUnifiedPanelViewCore","Puoi impedire la lettura del pensiero e apparire sincero alla magia. Per simulare pensieri opponi Inganno a Intuizione.","Ausilio");

add(scoutTraining,"classExpertise","Il riepilogo include Natura e Sopravvivenza con doppia competenza. Evita doppioni con Maestria.");
add("ladro-esploratore-schermagliatore","rogueScout reactionTriggerCatalog","Se un nemico termina il turno entro 1,5 m, prima di avanzare puoi usare la reazione per muoverti fino a metà velocità senza provocare attacchi di opportunità.");
add("ladro-esploratore-mobilita-superiore","classFeatureCore movementProfileItemCore","Guadagni 3 m a piedi e alle velocità di scalata e nuoto che già possiedi.");
add("ladro-esploratore-maestro-di-imboscate","classInitiative pcAttackCore","Vantaggio all’iniziativa. Nel primo round il primo colpo segna la creatura e dà vantaggio agli attacchi contro di lei fino all’inizio del tuo prossimo turno.");
add("ladro-esploratore-colpo-improvviso","monkTurn rogueAttack","Dopo l’azione Attacco nel tuo turno puoi attaccare come azione bonus. Puoi usare di nuovo il Furtivo contro una creatura diversa.");

add(AUDACITY,"classInitiative rogueAttack","Aggiungi Carisma all’iniziativa. Puoi usare il Furtivo anche in duello entro 1,5 m se nessun altro ti è vicino e non hai svantaggio.");
add("ladro-spadaccino-gioco-di-gambe","pcAttackCore opportunityAttackCore","Quando attacchi in mischia nel tuo turno, il bersaglio non può fare attacchi di opportunità contro di te fino a fine turno, anche se manchi.");
add(PANACHE,"roguePanache pcAttackFeatureFormCore opportunityAttackCore","Se il bersaglio ti sente e comprende, confronta Persuasione e Intuizione. Verifica l’atteggiamento prima di confermare. Un successo provoca gli ostili o affascina i non ostili.");
add(ELEGANT,"rogueOptions pcAttackManeuverCore","Usa il bonus per ottenere vantaggio alla prossima prova di Atletica o Acrobazia del turno. Se tiri al tavolo rimuovi l’effetto dopo la prova.");
add(DUELIST,"rogueLuck pc-attack","Dopo un mancato ripeti il tiro con vantaggio e registra il nuovo esito. Un uso per riposo breve o lungo.");

add(AIM,"rogueAim monkTurn","Se non ti sei mosso usa il bonus per avere vantaggio al prossimo tiro per colpire del turno. La velocità diventa zero fino a fine turno.");
add(WHISPERS,"classExpertise classExpertiseControls","Dopo un riposo breve o lungo scegli in Modifica una competenza mancante in un’abilità o uno strumento.","Scelta");
add(WAILS,"phantom pcAttackCore","Dopo i danni del Furtivo nel tuo turno indica in Attacchi una seconda creatura visibile entro 9 m dalla prima. Usa una carica o distruggi un pegno che porti con te.");
add(TRINKETS,"phantom classFeatureRuntime deathSaveCore","Con una mano libera usa la reazione quando vedi morire una creatura entro 9 m. Portare almeno un pegno dà vantaggio ai TS su Costituzione e contro morte. Per interrogare uno spirito usa un’azione e distruggi il suo pegno.");
add(GHOST_WALK,"phantom ghostTerrain effectSaveReminderCore","Azione bonus per iniziare o terminare il volo stazionario di 3 m. Dura 10 minuti. Dopo il primo uso distruggi un pegno o completa un riposo lungo. Conferma se a fine turno sei dentro un oggetto o una creatura.");
add(COMPANION,"phantom pcAttackCore classFeatureRuntime","In Attacchi puoi infliggere i danni dei Lamenti anche al primo bersaglio. A fine riposo lungo ottieni un pegno se non ne hai.");

add(SOUL_POWER,"soulknife classFeatureRuntime","Dadi pari al doppio della competenza. Recuperane uno come azione bonus una volta per riposo. Il riposo lungo ripristina la riserva.");
add(KNACK,"soulknife classExpertiseControls","Dopo una prova fallita con competenza indica totale, CD e dado in Prova con competenza. Spendi il dado solo se la prova riesce.");
add(PSYCHIC_WHISPERS,"soulknife classFeatureRuntime","Seleziona le creature visibili, indica la durata e usa l’azione. Il primo collegamento dopo il riposo lungo non consuma il dado. In Attive verifica le distanze.");
add(BLADES,"soulknife monkTurn","Con una mano libera scegli la Lama Psichica in Attacchi, in mischia o a distanza. Dopo il primo attacco puoi creare l’altra lama con l’altra mano libera usando il bonus.");
add("ladro-lama-spirituale-lame-dell-anima","monkTurn classFeatureRuntime","Usa Colpi Guidati in Attacchi e Teletrasporto Psichico dalla scheda.");
add(GUIDED,"soulknife monkTurn","Dopo un mancato con la Lama Psichica inserisci totale e dado psionico. Spendi il dado soltanto se colpisci.");
add(PSI_TELEPORT,"soulknife classFeatureRuntime","Tira un dado e scegli uno spazio libero visibile entro 3 m per punto. La conferma impegna il dado e l’azione bonus.");
add(VEIL,"soulknife classFeatureRuntime","Usa l’azione per diventare invisibile per un’ora. Il velo cade se infliggi danni o imponi un TS. Dal secondo uso prima del riposo lungo spendi un dado.");
add(REND,"soulknife pcAttackCore","Con il Furtivo di una Lama Psichica imponi un TS Saggezza. Se fallisce, il bersaglio è stordito e ripete il TS a fine turno. Dopo il primo uso spendi tre dadi o completa un riposo lungo.");

export function rogueExpansionCoverage(feature) {
  return rows.get(feature?.id) || null;
}

export const rogueContest=id=>id===STUDY || id===PANACHE;
