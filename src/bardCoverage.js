// Evidence for the audit only. The sheet reads the shared feature catalog.
import {MANTLE,PERFORMANCE,MAJESTY,UNBREAKABLE} from "./bardSongs.js";
import {SWORDS,SWORD_STYLE,FLOURISH,GUARD,SLASH,MOBILE_BLADE,MASTER} from "./bardSwords.js";
import {WHISPER_BLADES,TERROR,WHISPER_MANTLE,SHADOW_LORE} from "./bardWhispers.js";
import {MOTE,CREATE_ITEM,ANIMATE_ITEM,CRESCENDO,ELOQUENCE,UNSETTLING,UNFAILING,SPEECH,CONTAGIOUS,
  EXTRA_BARD,MAGICAL_INSPIRATION,BARD_VERSATILITY} from "./bardOptions.js";

const rows=new Map();
function add(id,files,notes,kind="Meccanica") {
  rows.set(id,{kind,notes,files:files.split(" ").map(file=>file+".js")});
}

add(MANTLE,"bardMantle pcAttackExecution","PF temporanei per i destinatari selezionati. Ciascuno decide se muoversi spendendo la reazione.");
add(PERFORMANCE,"bardSongs classFeatureRuntime pcAttackCore","Registra chi fallisce il TS dopo l’esibizione. Il fascino termina individualmente.");
add(MAJESTY,"bardMajesty classFeatureRuntime","Concentrazione sul manto e Comando come azione bonus. I lanci successivi conservano la scadenza.");
add(UNBREAKABLE,"bardMajesty pcAttackCore classFeatureRuntime","TS prima dell’attacco, cambio di bersaglio o svantaggio ai TS nel prossimo turno del Bardo.");

add(SWORDS+"-competenze-bonus","bardSwords classFeatureCatalog","Armature medie, scimitarre e arma come focus restano sulla scheda del giocatore.","Ausilio");
add(SWORD_STYLE,"classChoiceCore bardSwords","Seleziona un solo stile, anche in multiclasse.","Scelta");
add(SWORD_STYLE+"-duellare","classChoiceCore pcAttackCore","Applica il bonus ai danni nelle condizioni dello stile.");
add(SWORD_STYLE+"-combattere-con-due-armi","classChoiceCore pcAttackCore","Include il modificatore nei danni del secondo attacco.");
add(SWORDS+"-attacco-extra","pcAttackCore monkTurn","Due attacchi, senza cumulare l’Attacco Extra di un’altra classe.");
add(FLOURISH,"bardSwords monkTurn pcAttackExecution","Azione Attacco, movimento extra di 3 m e un solo Virtuosismo su un colpo nel proprio turno.");
add(GUARD,"bardSwords pcAttackExecution","Il dado si applica ai danni e alla CA fino al prossimo turno.");
add(SLASH,"bardSwords pcAttackExecution","Danni alla seconda creatura selezionata vicino al Bardo.");
add(MOBILE_BLADE,"bardSwords pcAttackExecution","Spinta entro la distanza consentita e reazione facoltativa per seguire il bersaglio.");
add(MASTER,"bardSwords pcAttackCore","Sul colpo scegli fra d6 gratuito e spesa del dado normale.","Scelta");

add(WHISPER_BLADES,"bardWhispers pcAttackExecution","Un uso di Ispirazione per danni psichici nel turno del Bardo. Anche la spesa manuale rispetta il limite.");
add(TERROR,"bardWhispers classFeatureRuntime","Dopo la conversazione risolvi il TS, registra paura e fine anticipata.");
add(WHISPER_MANTLE,"bardWhispers classFeatureRuntime","Cattura con la reazione, spendi l’ombra per il travestimento e termina in anticipo con un’azione bonus.");
add(SHADOW_LORE,"bardWhispers classFeatureRuntime","TS e fascino tracciati. Il segreto e le richieste restano al tavolo.");

add(MOTE,"bardOptions classFeatureRuntime","Col dado ricevuto gestisci PF temporanei o danno da tuono. L’eventuale nuovo tiro sulla prova resta fisico.");
add(CREATE_ITEM,"bardOptions classFeatureRuntime","Azione, uso gratuito o slot dal 2° e durata legata alla competenza.");
add(ANIMATE_ITEM,"bardDancingItem classFeatureRuntime effectsMutations","Una pedina con PF e turno propri. Gestisce ordine, Schivata, Danza e ritorno alla forma iniziale.");
add(CRESCENDO,"classFeatureCore bardOptions","Più creazioni con durate distinte. Quantità e dimensioni effettive degli oggetti si verificano al tavolo.","Ausilio");

add(ELOQUENCE+"-arte-oratoria","bardOptions","Il giocatore applica il minimo sul d20 a Persuasione e Inganno.","Ausilio");
add(UNSETTLING,"bardOptions classFeatureRuntime barbarianCore","Bonus e dado. Ricorda la penalità al prossimo TS fino all’inizio del turno del Bardo.");
add(UNFAILING,"bardOptions classFeatureRuntime","Dopo un fallimento il giocatore può tenere il dado con la scadenza originale.","Ausilio");
add(SPEECH,"bardOptions classFeatureRuntime","Azione, limite di Carisma, destinatari entro 18 m e uso giornaliero oppure slot.");
add(CONTAGIOUS,"classFeatureRuntime initiative-card-modal","Il successo con il dado consente di spenderlo e assegnarne uno a un’altra creatura con reazione e riserva dedicata.");

add(EXTRA_BARD,"bardOptions bardSpells","Estendi la lista del libro con i quindici incantesimi aggiuntivi.");
add(MAGICAL_INSPIRATION,"bardOptions classFeatureRuntime","Ricorda l’uso su cure o danni a un solo bersaglio e registra la spesa dello stesso dado.");
add(BARD_VERSATILITY,"bardOptions","Le sostituzioni di trucchetto o Maestria ai livelli di aumento si gestiscono nel libro o al tavolo.","Scelta");

export function bardExpansionCoverage(feature) {
  return rows.get(feature?.id) || null;
}
