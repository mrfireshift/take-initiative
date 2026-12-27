import { CLASS_FEATURES, classFeatureRuntimeSupport } from "./classFeatureCatalog.js";
import { pcAttackFeatureSpendable, pcAttackFeatureReactable } from "./pcAttackFeatureFormCore.js";
import { getPcAttackActivation } from "./pcAttackActivationCatalog.js";
import { getPcAttackRider } from "./pcAttackRiderCatalog.js";
import { REACTION_TRIGGER_CATALOG } from "./reactionTriggerCatalog.js";
import { PC_TURN_ACTION_VIAS, PC_NO_OPPORTUNITY_FEATURES } from "./pcAttackTurnActionViaCore.js";


// Integrazioni specifiche che non passano dal pulsante di attivazione del privilegio.
// Riesaminare questa mappa quando il plugin cambia.
const specific={
  "warlock-il-grande-antico-mente-risvegliata": ["Ausilio","In Statistiche misura i 9 m. Verifica visibilità e linguaggio al tavolo.","warlockChecks"],
  "warlock-aumento-dei-punteggi-di-caratteristica": ["Meccanica","Soglie e calcolo dei modificatori in Modifica → Statistiche.","warlockChecks"],
  "barbaro-difesa-senza-armatura": ["Meccanica","CA proposta in Statistiche con Des, Cos ed eventuale scudo. Vale la prima Difesa Senza Armatura acquisita.","characterDerivedStatsCore"],
  "barbaro-cammino-del-combattente-totemico-aspetto-della-bestia-orso": ["Meccanica","Inserisci la Forza esatta in Statistiche per vedere i limiti di trasporto raddoppiati in Capacità.","barbarianCore"],
  "barbaro-cammino-del-combattente-totemico-aspetto-della-bestia-aquila": ["Ausilio","In Capacità trovi le distanze di osservazione e la regola per la luce fioca.","barbarianCore"],
  "barbaro-cammino-del-combattente-totemico-aspetto-della-bestia-lupo": ["Ausilio","In Capacità trovi le andature per seguire le tracce e procedere furtivamente.","barbarianCore"],
  "barbaro-cammino-del-combattente-totemico-cercatore-di-spiriti": ["Meccanica","Nel libro, Parlare con gli Animali e Percezione delle Bestie come rituali senza slot.","spellbookCatalog"],
  "barbaro-cammino-del-combattente-totemico-viandante-spirituale": ["Meccanica","Dal 10° nel libro, Comunione con la Natura come rituale senza slot.","spellbookCatalog"],
  "barbaro-cammino-primordiale": ["Scelta", "Accesso alla sottoclasse tramite il profilo.", "classFeatureCatalog"],
  "bardo-collegio-bardico": ["Scelta", "Accesso alla sottoclasse tramite il profilo.", "classFeatureCatalog"],
  "chierico-dominio-divino": ["Scelta", "Accesso alla sottoclasse tramite il profilo.", "classFeatureCatalog"],
  "druido-circolo-druidico": ["Scelta", "Accesso alla sottoclasse tramite il profilo.", "classFeatureCatalog"],
  "guerriero-archetipo-marziale": ["Scelta", "Accesso alla sottoclasse tramite il profilo.", "classFeatureCatalog"],
  "ladro-attacco-furtivo": ["Meccanica","Specifica l’arma in Modifica → Attacchi. Al colpo verifica il vantaggio o la vicinanza di un altro nemico del bersaglio. Un uso per turno, anche fuori dal tuo.","rogueAttack"],
  "ladro-maestria": ["Meccanica","Raddoppia la competenza nelle abilità o negli arnesi scelti al tavolo.","classExpertise"],
  "bardo-maestria": ["Meccanica","Raddoppia la competenza nelle abilità scelte al tavolo.","classExpertise"],
  "ladro-dote-affidabile": ["Meccanica","Nelle prove con competenza i risultati del d20 inferiori a 10 possono valere 10. Non vale per attacchi, TS o mezza competenza.","classExpertise"],
  "ladro-gergo-ladresco": ["Ausilio","Usa il gergo con chi lo conosce. Per trasmettere un messaggio nel parlato occorre il quadruplo del tempo. Puoi anche lasciare brevi segni convenzionali.","classExpertise"],
  "ladro-archetipo-ladresco": ["Scelta", "Accesso alla sottoclasse tramite il profilo.", "classFeatureCatalog"],
  "mago-tradizione-arcana": ["Scelta", "Accesso alla sottoclasse tramite il profilo.", "classFeatureCatalog"],
  "monaco-tradizione-monastica": ["Scelta", "Accesso alla sottoclasse tramite il profilo.", "classFeatureCatalog"],
  "paladino-giuramento-sacro": ["Scelta", "Accesso alla sottoclasse tramite il profilo.", "classFeatureCatalog"],
  "ranger-signore-delle-bestie-addestramento-straordinario": ["Meccanica","Gli attacchi della bestia sono magici. Se non attacca puoi ordinarle Scatto, Disimpegno o Aiutare come azione bonus.","rangerCommands"],
  "ranger-signore-delle-bestie-condividere-incantesimi": ["Meccanica","Quando lanci una magia che ti bersaglia, puoi estenderla al compagno entro 9 m nel pannello del lancio. Per le aree verifica con il GM.","rangerShare"],
  "ranger-signore-delle-bestie-furia-bestiale": ["Meccanica","Un ordine di Attacco concede due attacchi della bestia o il suo Multiattacco, se presente.","rangerCommands"],
  "ranger-signore-delle-bestie-compagno-del-ranger": ["Meccanica","Lega una bestia di taglia fino a Media e GS massimo 1/4. La condizione calcola CA, PF massimi, attacchi, danni e competenze. Dopo la morte occorrono 8 ore per legare una nuova bestia non ostile.","rangerCompanion"],
  "ranger-nemico-prescelto": ["Scelta","Scegli un tipo di creatura o due stirpi umanoidi in Modifica → Capacità. Nuove scelte al 6° e al 14°.","rangerTraining"],
  "ranger-esploratore-nato": ["Meccanica","Scegli un ambiente al 1°, 6° e 10°. Consapevolezza Primordiale ha una portata di 9 km nel terreno prescelto.","classExpertise"],
  "ranger-consapevolezza-primordiale": ["Meccanica","Spendi uno slot per percepire presenze per un minuto per livello dello slot. In Attive cerca tipi di creature entro 1,5 km o entro 9 km nel terreno prescelto.","rangerAwareness"],
  "ranger-andatura-sul-territorio": ["Meccanica","Ignori il costo del terreno difficile non magico e i rallentamenti o danni delle piante comuni. Hai vantaggio ai TS contro piante create o manipolate magicamente per ostacolare il movimento.","movementProfileCore"],
  "ranger-nascondersi-in-piena-vista": ["Meccanica","Dopo la preparazione, registra il totale di Furtività prima del +10. Aggiungi la mimetizzazione in Nascondersi o Svanire. Movimento, azione o reazione interrompono il bonus.","rangerCamouflage"],
  "ranger-sensi-ferini": ["Meccanica","Non vedere il bersaglio non penalizza l’attacco. Entro 9 m localizzi gli invisibili non nascosti se non sei accecato o assordato. La copertura resta valida.","rangerSenses"],
  "ranger-sterminatore-di-nemici": ["Meccanica","Nel tuo turno contro un Nemico Prescelto puoi applicare Saggezza al tiro per colpire o ai danni di un attacco. La console verifica tipo di creatura e CA quando disponibili.","rangerSlayer"],
  "ranger-svanire": ["Meccanica","Puoi Nasconderti come azione bonus. Puoi farti seguire solo magicamente, a meno che tu scelga di lasciare tracce.","pcAttackTurnActionViaCore"],
  "ranger-cacciatore-preda-del-cacciatore-devastatore-dell-orda": ["Meccanica","Dopo un attacco con arma, anche mancato, scegli un’altra creatura entro 1,5 m dalla prima. Usa la stessa arma una volta nel tuo turno. Controlla la gittata se manca in scheda.","rangerHunter"],
  "ranger-cacciatore-preda-del-cacciatore-uccisore-di-giganti": ["Meccanica","Dopo l’attacco di una creatura visibile Grande o più, anche mancato, attaccala per reazione entro 1,5 m. Conferma la taglia se assente.","rangerHunter"],
  "ranger-cacciatore-tattiche-difensive-difesa-dal-multiattacco": ["Meccanica","Dopo un colpo subito, +4 alla CA contro gli altri attacchi della stessa creatura fino alla fine del turno.","rangerHunterDefense"],
  "ranger-cacciatore-tattiche-difensive-sfuggire-all-orda": ["Ausilio","Svantaggio agli attacchi di opportunità contro di te, indicato nell’avviso di movimento e nella console.","reactionCandidatesCore"],
  "ranger-cacciatore-tattiche-difensive-volonta-di-acciaio": ["Ausilio","Vantaggio sui tiri salvezza contro Spaventato. Avvisi per magie, azioni e promemoria che identificano la paura.","rangerHunterDefense"],
  "ranger-cacciatore-multiattacco-raffica": ["Meccanica","Scegli un centro visibile in gittata e usa un proiettile per bersaglio. Ogni tiro controlla il raggio di 3 m e le creature già attaccate.","rangerMultiattack"],
  "ranger-cacciatore-multiattacco-attacco-turbinante": ["Meccanica","Un attacco in mischia per bersaglio entro 1,5 m. La console controlla distanza, ripetizioni e azione.","rangerMultiattack"],
  "ranger-cacciatore-difesa-del-cacciatore-superiore-opporsi-alla-marea": ["Meccanica","Quando una creatura ostile manca in mischia scegli un altro bersaglio nella sua portata. Usa la reazione e ripeti il tiro.","reactionFeatureRuntime"],
  "ranger-cacciatore-difesa-del-cacciatore-superiore-schivata-prodigiosa": ["Meccanica","Se vedi chi ti ha colpito, puoi dimezzare i danni e spendere la reazione nello stesso comando.","reactionFeatureRuntime"],
  "ranger-archetipo-ranger": ["Scelta", "Accesso alla sottoclasse tramite il profilo.", "classFeatureCatalog"],
  "stregone-origine-stregonesca": ["Scelta", "Accesso alla sottoclasse tramite il profilo.", "classFeatureCatalog"],
  "warlock-patrono-ultraterreno": ["Scelta", "Accesso alla sottoclasse tramite il profilo.", "classFeatureCatalog"],
  "bardo-ispirazione-superiore": ["Meccanica","Quando tiri l’iniziativa a riserva vuota recuperi un uso di Ispirazione Bardica.","bardInspiration"],
  "bardo-collegio-della-sapienza-competenze-bonus": ["Ausilio","Scegli tre abilità sulla scheda del giocatore.","classFeatureCatalog"],
  "bardo-collegio-della-sapienza-parole-taglienti": ["Meccanica","Reazione sul tiro dei danni. Per tiri fisici o prove spendi il dado in Attacchi.","bardLore"],
  "bardo-collegio-della-sapienza-abilita-impareggiabile": ["Meccanica","Aggiungi il dado alla tua prova al tavolo e spendi l’uso in Attacchi.","pcAttackFeatureFormCore"],
  "bardo-collegio-del-valore-competenze-bonus": ["Ausilio","Armi, armature medie e scudi dalla scheda del giocatore.","classFeatureCatalog"],
  "bardo-collegio-del-valore-ispirazione-in-combattimento": ["Meccanica","Spendi il dado sui danni dell’arma o, con la reazione del destinatario, sulla CA contro un attacco.","classFeatureRuntime"],
  "bardo-collegio-del-valore-magia-da-battaglia": ["Meccanica","Dopo un incantesimo da Bardo lanciato con l’azione, scegli Magia da Battaglia per un attacco bonus con arma.","monkTurn"],
  "bardo-canto-di-riposo": ["Ausilio","Il riposo di gruppo ricorda il dado da includere nel totale se si spendono Dadi Vita.","groupRestCore"],
  "bardo-controfascino": ["Meccanica","Azione e aura di 9 m fino alla fine del prossimo turno. Vantaggio ai TS contro Affascinato e Spaventato se senti il Bardo.","bardSongs"],
  "bardo-incantesimi": ["Meccanica","Incantesimi conosciuti, rituali e slot dal libro.","bardSpells"],
  "bardo-segreti-magici": ["Scelta","Due incantesimi al 10°, 14° e 18°. Assegna la provenienza nel libro.","bardSpells"],
  "bardo-collegio-della-sapienza-segreti-magici-aggiuntivi": ["Scelta","Al 6° scegli due incantesimi ulteriori nel libro.","bardSpells"],
  "bardo-fonte-di-ispirazione": ["Meccanica", "Dal 5° livello il dado si recupera anche con un riposo breve.", "classFeatureCore"],
  "druido-circolo-della-luna-forme-del-circolo": ["Meccanica", "Limite di GS del Circolo della Luna nel selettore di forme.", "transformationFormsCore"],
  "druido-arcidruido": ["Meccanica", "Forme illimitate al 20°. Verificare a parte le componenti degli incantesimi.", "classFeatureCore"],
  "guerriero-stile-di-combattimento-tiro": ["Meccanica", "Tiro conferisce +2 al bonus a distanza dedotto dal danno, con campo del bonus vuoto.", "abilityModifiersCore"],
  "ranger-stile-di-combattimento-tiro": ["Meccanica", "Tiro conferisce +2 al bonus a distanza dedotto dal danno, con campo del bonus vuoto.", "abilityModifiersCore"],
  "guerriero-maestro-di-battaglia-superiorita-in-combattimento": ["Meccanica", "Riserva e progressione del dado di superiorità tramite le manovre selezionate.", "classFeatureCore"],
  "guerriero-maestro-di-battaglia-superiorita-in-combattimento-migliorata": ["Meccanica", "Riserva e progressione del dado di superiorità tramite le manovre selezionate.", "classFeatureCore"],
  "ladro-mente-sfuggente": ["Meccanica", "Competenze aggiuntive nei tiri salvezza ricavate dal livello di classe.", "characterDerivedStatsCore"],
  "monaco-arti-marziali": ["Meccanica","Forza o Destrezza, dado alternativo e colpo bonus con equipaggiamento idoneo.","monkTurn"],
  "monaco-attacco-extra": ["Meccanica","Conteggio guidato dell’azione Attacco nel proprio turno, senza cumulo multiclasse.","monkTurn"],
  "monaco-ki-raffica-di-colpi": ["Meccanica","Due colpi senz’armi per 1 ki, esclusivi con le altre azioni bonus del Monaco.","monkTurn"],
  "monaco-difesa-senza-armatura": ["Meccanica","Proposta di CA condizionata da equipaggiamento e ordine delle classi.","characterDerivedStatsCore"],
  "monaco-movimento-senza-armatura": ["Meccanica","Velocità da base esplicita, superfici dal 9° nel turno.","characterDerivedStatsCore"],
  "monaco-aumento-dei-punteggi-di-caratteristica": ["Meccanica","Soglie di classe e modificatori verificati in Statistiche.","warlockChecks"],
  "monaco-via-della-mano-aperta-integrita-del-corpo": ["Meccanica","Cura personale e uso per riposo lungo nello stesso comando.","classFeatureRuntime"],
  "monaco-via-dell-ombra-arti-dell-ombra": ["Meccanica","Scelta di cinque magie nel pannello, CD Saggezza e costo in ki della fonte.","speciesInnateSpellCore"],
  "monaco-via-dell-ombra-opportunista": ["Meccanica","Propone la reazione contro il bersaglio vicino colpito da un’altra creatura.","reactionCandidatesCore"],
  "monaco-via-dei-quattro-elementi-discipline-elementali-frusta-d-acqua": ["Meccanica","TS Des, ki, danno, Prono o avvicinamento.","monkElementCore"],
  "monaco-via-dei-quattro-elementi-discipline-elementali-pugno-dell-aria-inviolabile": ["Meccanica","TS For, ki, danno, spinta e Prono.","monkElementCore"],
  "monaco-via-dei-quattro-elementi-discipline-elementali-zanne-del-serpente-di-fuoco": ["Meccanica","Attiva durante Attacco per 1 ki. Pugno con +3 m di portata e danni da fuoco. Al colpo puoi spendere 1 ki per +1d10.","pcAttackCore"],
  "monaco-via-dei-quattro-elementi-discipline-elementali-sintonia-elementale": ["Ausilio","Azione entro 9 m, senza ki. Effetto sensoriale innocuo, accendi o spegni una piccola fiamma, scalda o raffredda fino a 0,5 kg di materiale inerte per un’ora o modella un elemento entro 30 cm di lato per un minuto.","phbCoverage"],
  "monaco-via-dei-quattro-elementi-discipline-elementali-forma-del-fiume-fluente": ["Ausilio","Azione, 1 ki. Acqua o ghiaccio entro 36 m, fino a 9 m di lato. Modifica al massimo metà della dimensione maggiore, senza ferire né intrappolare.","phbCoverage"],
  "monaco-mente-lucida": ["Meccanica","Azione per terminare un effetto che ti rende Affascinato o Spaventato. Verifica di poter agire.","monkDefenseCore"],
  "monaco-lingua-del-sole-e-della-luna": ["Ausilio","Capisci tutte le lingue parlate. Ogni creatura che conosce almeno una lingua comprende ciò che dici.","phbCoverage"],
  "monaco-corpo-senza-tempo": ["Ausilio","Niente cibo o acqua. Nessuna fragilità per l’età né invecchiamento magico. Resti mortale per vecchiaia.","phbCoverage"],
  "monaco-anima-adamantina": ["Meccanica","Competenza in tutti i TS, una volta sola. Dopo un fallimento ripeti per 1 ki e usa il nuovo esito. Se lo registri nel promemoria, non spendere anche qui.","monkDefenseCore"],
  "monaco-perfezione-interiore": ["Meccanica","Quando tiri iniziativa a zero ki, recuperi 4 ki.","monkDefenseCore"],
  "ladro-percezione-cieca": ["Meccanica", "Se puoi sentire, localizzi creature nascoste o invisibili entro 3 m. Assordato sospende il senso comunicato alla mappa.", "tokenSensesCore"],
  "ladro-mistificatore-arcano-gioco-di-prestigio-della-mano-magica": ["Meccanica","Nella console usa l’azione bonus per controllare la mano, riporre o prendere un oggetto o usare gli arnesi a distanza.","pcAttackTurnActionViaCore"],
  "ladro-mistificatore-arcano-ingannatore-versatile": ["Meccanica","Conferma la Mano Magica entro 1,5 m dal bersaglio e spendi l’azione bonus. Vantaggio ai tuoi attacchi contro quel bersaglio fino a fine turno.","arcaneTrickster"],
  "ladro-mistificatore-arcano-imboscata-magica": ["Meccanica","Se sei nascosto al bersaglio quando lanci l’incantesimo, contrassegnalo prima di risolvere i TS. La console ricorda lo svantaggio fino a fine turno.","arcaneTrickster"],
  "ladro-assassino-competenze-bonus": ["Ausilio","Competenze negli strumenti da avvelenatore e nella borsa da camuffamento.","classExpertise"],
  "ladro-assassino-maestro-infiltrato": ["Ausilio","Per costruire un’identità fittizia originale dedica sette giorni e 25 mo. Annota nelle note nome, professione, passato e legami. La copertura regge finché non emergono prove contrarie.","rogueAssassin"],
  "ladro-assassino-impostore": ["Ausilio","Studia per almeno tre ore voce, grafia e gesti della persona da imitare. Se qualcuno sospetta, hai vantaggio alla prova di Carisma (Inganno) per mantenere la copertura.","rogueAssassin"],
  "ladro-assassino-assassinare": ["Meccanica","La console propone vantaggio contro chi non ha ancora svolto il primo turno. Conferma la sorpresa al colpo per ottenere il critico.","rogueAssassin"],
  "ladro-assassino-colpo-mortale": ["Meccanica","Su un colpo contro un bersaglio sorpreso indica il TS Cos. Se fallisce la console raddoppia i danni, compreso il Furtivo. Inserisci il tiro del critico una sola volta.","rogueAssassin"],
  "ladro-furfante-riflessi-da-furfante": ["Meccanica","Nel primo round il tracker aggiunge un secondo turno a iniziativa −10. Se sei sorpreso, disattiva il privilegio per il primo round. Prevale un eventuale ordine Paragon personalizzato.","initiativeOrderCore"],
  "ladro-furfante-mani-veloci": ["Meccanica","Nella console usa l’azione bonus per Rapidità di Mano, arnesi da scasso o un oggetto. Con il kit puoi stabilizzare la creatura selezionata.","pcAttackTurnActionViaCore"],
  "ladro-furfante-lavoro-al-secondo-piano": ["Meccanica","Scalare non richiede movimento extra. Nei salti con rincorsa aggiungi il modificatore di Destrezza in piedi.","rogueThief"],
  "ladro-furfante-furtivita-suprema": ["Meccanica","Nascondersi confronta lo spostamento registrato con metà della velocità. Mantieni il limite per tutto il turno per avere vantaggio su Des (Furtività).","rogueThief"],
  "ladro-furfante-usare-oggetto-magico": ["Ausilio","Ignora i requisiti di classe, razza e livello per usare gli oggetti magici. Restano gli altri vincoli, inclusa la sintonia quando richiesta.","rogueThief"],
  "ladro-colpo-di-fortuna": ["Meccanica","Dopo Mancato scegli Colpo di Fortuna per colpire. Per una prova fallita puoi sostituire il d20 con 20. Un solo uso per riposo.","rogueLuck"],
  "ladro-inafferrabile": ["Meccanica","Finché non sei incapacitato, nessun tiro per colpire contro di te può avere vantaggio. Le console aggiornano i suggerimenti.","rogueDefenses"],
  "ladro-schivata-prodigiosa": ["Meccanica","Se vedi chi ti ha colpito, puoi usare la reazione per dimezzare i danni dell’attacco.","reactionFeatureRuntime"],
  "warlock-suppliche-occulte-vista-del-diavolo": ["Meccanica", "Senso comunicato alla visione dinamica del VTT.", "tokenSensesCore"],
  "mago-scuola-di-invocazione-trucchetto-potente": ["Meccanica", "Trucchetto Potente riconosciuto dalla console per i tiri salvezza.", "pcAttackRiderCatalog"],
  "mago-scuola-di-divinazione-portento-superiore": ["Meccanica", "Il massimo della riserva passa da due a tre dadi. Valori da gestire a parte.", "classFeatureCore"],
  "stregone-magia-selvaggia-caos-controllato": ["Meccanica", "Scelta fra risultati dell’impulso di magia selvaggia.", "initiative-card-modal"],
  "barbaro-percezione-del-pericolo": ["Meccanica","TS Des con vantaggio se vedi il pericolo. La proposta tiene conto di accecamento, assordamento e incapacità.","barbarianCore"],
  "barbaro-critico-brutale": ["Meccanica","Su critico in mischia la formula include 1, 2 o 3 dadi aggiuntivi della prima componente dell’arma.","barbarianCore"],
  "barbaro-istinto-ferino": ["Meccanica","Iniziativa con vantaggio. Se sei sorpreso puoi agire entrando in Ira prima di fare altro, salvo incapacità.","classInitiative"],
  "barbaro-ira-persistente": ["Meccanica","Nessun controllo di attività a fine turno. Restano il limite di 10 round, la perdita dei sensi e la fine volontaria.","barbarianRage"],
  "barbaro-cammino-del-berserker-ritorsione": ["Meccanica","Quando subisci danni scegli Ritorsione in Attacchi contro la creatura entro 1,5 m. Usa la reazione anche nel tuo turno.","monkTurn"],
  "barbaro-cammino-del-berserker-presenza-intimidatoria": ["Meccanica","TS Saggezza. Rinnova con un’azione. A fine turno del bersaglio verifica linea di vista ed entro 18 m. Se supera il TS, rimuovi l’immunità dopo 24 ore di gioco.","berserker"],
  "barbaro-cammino-del-berserker-frenesia": ["Meccanica","Sceglila entrando in Ira. Dal prossimo turno in Attacchi scegli Frenesia per un attacco bonus in mischia. Alla fine guadagni un livello di Indebolimento.","monkTurn"],
  "barbaro-cammino-del-berserker-ira-incontenibile": ["Meccanica","Durante l’Ira non puoi essere affascinato o spaventato. Gli effetti già presenti sono sospesi e mantengono la loro scadenza.","conditionRulesCore"],
  "barbaro-potenza-indomabile": ["Meccanica","Nelle prove di Forza puoi sostituire un totale inferiore con il tuo punteggio. Indicalo in Statistiche.","characterDerivedStatsCore"],
  "barbaro-campione-primordiale": ["Meccanica","In Statistiche puoi applicare +4 a For e Cos fino a 24. Verifica prima se il beneficio è già incluso.","characterDerivedStatsCore"],
  "barbaro-ira-implacabile": ["Meccanica","A 0 PF durante l’Ira scegli l’esito del TS Cos. Ogni tentativo aumenta la CD di 5 fino al prossimo riposo.","classFeatureRuntime"],
  "druido-circolo-della-luna-colpo-primordiale": ["Ausilio", "Suggerimento sull’arma o sull’attacco magico.", "pcAttackCore"],
  "monaco-colpi-ki-potenziati": ["Meccanica", "Supera le difese non magiche con i colpi senz’armi identificati.", "pcAttackCore"],
  "monaco-deviare-proiettili": ["Meccanica", "Riduzione, reazione e rilancio a 1 ki dopo la presa.", "monkDefenseCore"],
  "monaco-caduta-lenta": ["Meccanica", "Riduzione nel promemoria di caduta con spesa della reazione.", "reminderResolutionCore"],
  "warlock-dono-del-patto-patto-della-lama": ["Meccanica", "Arma designata, difese non magiche e vincolo di Succhiavita.", "pcAttackCore"],
  "warlock-suppliche-occulte-lama-assetata": ["Ausilio", "Due attacchi con l’arma designata nel proprio turno.", "pcAttackCore"],
  "warlock-suppliche-occulte-lancia-occulta": ["Meccanica", "Gittata di Deflagrazione occulta in console e al lancio, anche con Cecchino Magico.", "warlockChecks"],
  "warlock-dono-del-patto-patto-del-tomo": ["Meccanica", "Tre trucchetti aggiuntivi nel libro e nella console.", "warlockPact"],
  "warlock-suppliche-occulte-libro-degli-antichi-segreti": ["Meccanica", "Rituali iniziali, copie per livello e lancio rituale senza slot.", "warlockPact"],
  "warlock-suppliche-occulte-voce-del-signore-delle-catene": ["Ausilio", "Promemoria sul famiglio designato e sui limiti della comunicazione.", "warlockPact"],
  "warlock-suppliche-occulte-influenza-seducente": ["Meccanica", "Bonus di Inganno e Persuasione da Carisma e competenza totale.", "warlockChecks"],
  "warlock-suppliche-occulte-occhi-del-custode-delle-rune": ["Ausilio", "Puoi leggere tutte le scritture.", "warlockChecks"],
  "warlock-suppliche-occulte-vista-stregata": ["Ausilio", "Controllo dei 9 m sulla selezione del GM, visibilità ed effetti al tavolo.", "warlockChecks"],
  "monaco-via-dei-quattro-elementi-discepolo-degli-elementi": ["Scelta", "La scelta si trova nelle Discipline Elementali.", "classFeatureCatalog"]
}
const labels = {condition:'Stato sul token',aura:'Aura', 'bardic-inspiration':'Ispirazione con dado', 'turn-undead':'Scacciare non morti', 'turn-creatures':'Scacciare creature', 'wild-shape-slot-heal':'Cura in forma selvatica', 'spell-thief':'Furto di incantesimo', 'lay-on-hands':'Riserva di cura', 'purifying-touch':'Rimozione incantesimo', 'wild-magic-surge':'Tabella della magia selvaggia', 'wild-magic-tides':'Onde di Caos', 'sorcery-source':'Conversione punti e slot', 'sorcerous-restoration':'Recupero punti stregoneria'}
const passive = {movement:'Movimento',nonmagicalDamageDefenses:'Difese non magiche',activationOverrides:'Cambio di attivazione',damageDefenses:'Difesa dai danni',conditionImmunities:'Immunità a condizioni',evasion:'Elusione',spellDamageResistance:'Resistenza a danni da incantesimi'}

const parents = new Set(CLASS_FEATURES.filter(f => f.source === "phb2014").map(f => f.parentFeatureId));

// Share the same rules with the audit. A descriptive card can still act elsewhere.
export function phbCoverage(f) {
  if (f?.source !== "phb2014" || !f.classId) return null;
  const { id } = f;
  if (id==="mago-recupero-arcano") return {kind:"Meccanica",
    notes:"Al termine del riposo breve scegli gli slot da recuperare. Un uso al giorno.",
    files:["druidRecovery.js","classFeatureRuntime.js","group-rest.js"]};
  if (id.endsWith("-aumento-dei-punteggi-di-caratteristica")) {
    return {kind:"Meccanica",notes:"Soglie della classe e calcolo dei modificatori in Modifica → Statistiche.",files:["classProgression.js","warlockChecks.js"]};
  }
  if (id==="paladino-giuramento-di-devozione-purezza-di-spirito") return {kind:"Meccanica",
    notes:"Contro aberrazioni, celestiali, elementali, folletti, immondi e non morti la console indica lo svantaggio ai loro attacchi. La scheda protegge da fascino, paura e possessione e ricorda il vantaggio al nuovo TS. Verifica le fonti senza tipo.",
    files:["paladinWard.js","pcAttackCore.js","effectsMutationCore.js","effectSaveReminderCore.js"]};
  if (id==="paladino-giuramento-di-devozione-incanalare-divinita-arma-consacrata") return {kind:"Meccanica",
    notes:"Scegli l’arma prima di attivare. Se smetti di portarla, termina l’effetto. Luce intensa per 6 m e fioca per altri 6 m.",
    files:["sacredWeapon.js","classFeatureRuntime.js","pcAttackCore.js","pc-attack.js","effectsMutations.js"]};
  if (["paladino-aura-di-protezione","paladino-aura-di-coraggio","paladino-giuramento-di-devozione-aura-di-devozione"].includes(id)) return {kind:"Meccanica",
    notes:id==="paladino-aura-di-protezione"?"Attiva l’aura sulla mappa. I TS includono il bonus più alto con Carisma noto.":"Attiva l’aura sulla mappa. Sospende le condizioni coperte senza cancellarne la durata.",
    files:["paladinAura.js","classFeatureAuraCore.js","conditionRulesCore.js","pcAttackCore.js"]};
  if (id==="paladino-punizione-divina") return {kind:"Meccanica",
    notes:"Dopo un colpo in mischia con arma scegli la riserva e il livello dello slot in Attacchi. Se il tipo è ignoto conferma il dado extra per non morti e immondi.",
    files:["paladinSmite.js","pcAttackRiderCatalog.js","pcAttackExecution.js","pc-attack.js"]};
  if (id==="paladino-punizione-divina-migliorata") return {kind:"Meccanica",
    notes:"In Attacchi il dado radioso è preselezionato con un’arma da mischia. Per un’arma da lancio conferma se è un’arma da mischia.",
    files:["paladinSmite.js","pcAttackCore.js","pc-attack.js"]};
  if (id==="paladino-imposizione-delle-mani") return {kind:"Meccanica",
    notes:"Seleziona una creatura a contatto oppure cura te stesso. Cerca malattie e veleni sul bersaglio. Solo al tavolo scala 5 punti per effetto senza cambiare le condizioni.",
    files:["paladinCleanse.js","classFeatureRuntime.js"]};
  if (id==="paladino-tocco-purificatore") return {kind:"Meccanica",
    notes:"Con un’azione termina un incantesimo su di te o su una creatura consenziente a contatto. Verifica il consenso al tavolo.",
    files:["classFeatureRuntime.js","effectsMutations.js"]};
  if (id==="paladino-salute-divina") return {kind:"Meccanica",
    notes:"Immunità alle malattie. Il tracker blocca le nuove condizioni contrassegnate come malattie. Verifica gli effetti non classificati.",
    files:["paladinSense.js","damageDefensesCore.js","effectsMutationCore.js"]};
  if (id==="paladino-percezione-del-divino") return {kind:"Meccanica",
    notes:"Dopo l’attivazione il GM può aggiornare Cerca presenze tra le capacità attive senza spendere altri usi.",
    files:["paladinSense.js","classFeatureRuntime.js"]};
  if (id.endsWith("-attacco-extra")) {
    return {kind:"Meccanica",notes:"Conteggio in Attacchi nel proprio turno, senza cumulo multiclasse.",files:["monkTurn.js"]};
  }
  if (id==="guerriero-cavaliere-mistico-magia-da-guerra" || id==="guerriero-cavaliere-mistico-magia-da-guerra-migliorata")
    return {kind:"Meccanica",notes:"In Attacchi scegli Magia da Guerra per un attacco bonus con arma dopo il lancio con un’azione. Trucchetto dal 7°, anche incantesimo dal 18°.",files:["monkTurn.js","pcAttackCore.js","spellAreaResolutionExecutor.js"]};
  if (id==="guerriero-cavaliere-mistico-colpo-mistico")
    return {kind:"Meccanica",notes:"Segno automatico al colpo con arma. Svantaggio al primo TS contro una magia del Guerriero entro la fine del suo prossimo turno.",files:["eldritchStrike.js","pcAttackCore.js","spellAreaResolutionExecutor.js"]};
  if (id==="guerriero-cavaliere-mistico-carica-arcana")
    return {kind:"Meccanica",notes:"Con Azione Impetuosa scegli una casella libera e visibile entro 9 m prima o dopo l’azione aggiuntiva.",files:["classFeatureRuntime.js","monkTurn.js"]};
  if (id==="guerriero-cavaliere-mistico-arma-vincolata")
    return {kind:"Meccanica",notes:"Due armi vincolate in Attacchi e un richiamo come azione bonus.",files:["classFeatureRuntime.js","quickActionsCore.js"]};
  if (id==="guerriero-cavaliere-mistico-incantesimi" || id==="ladro-mistificatore-arcano-incantesimi")
    return {kind:"Meccanica",notes:"Slot, conteggio delle scelte, scuole e lista del Mago. Verificare le fonti nel libro condiviso.",files:["thirdCaster.js","spellSlotCore.js"]};
  if (id.startsWith("guerriero-maestro-di-battaglia-")) {
    const key=id.slice("guerriero-maestro-di-battaglia-".length);
    if (key==="studioso-di-guerra") return {kind:"Ausilio",notes:"Segna la competenza in uno strumento da artigiano nelle note del personaggio.",files:["initiative-card-modal.js"]};
    const notes={
      "conosci-il-tuo-nemico":"Dopo un minuto di osservazione fuori dal combattimento il GM confronta due aspetti della creatura selezionata.",
      implacabile:"Dopo il tiro di iniziativa recuperi un dado di superiorità se la riserva è vuota.",
      "manovre-incoraggiamento":"Seleziona un compagno e indica il dado. Si aggiunge Carisma ai PF temporanei.",
      "manovre-scarto-elusivo":"Il risultato del dado aumenta la CA. Termina l’effetto quando ti fermi.",
      "manovre-colpo-del-comandante":"Cedi un attacco e usa l’azione bonus. L’alleato spende la reazione e attacca subito in Attacchi.",
      "manovre-parata":"Nell’avviso di reazione il dado e Destrezza riducono i danni in mischia.",
    }[key];
    if (notes) return {kind:"Meccanica",notes,files:[key==="manovre-parata"?"reactionTriggerCatalog.js":"battleMaster.js"]};
  }
  if (id==="guerriero-campione-stile-di-combattimento-aggiuntivo")
    return {kind:"Scelta",notes:"Al 10° livello scegli un secondo stile nel gruppo della classe.",files:["classChoiceCore.js"]};
  if (id==="guerriero-campione-critico-superiore" || id==="guerriero-campione-critico-migliorato")
    return {kind:"Meccanica",notes:"In Attacchi trovi la soglia per l’arma e puoi inserire il d20 naturale.",files:["fighterCore.js","pc-attack.js"]};
  if (id==="guerriero-campione-sopravvissuto")
    return {kind:"Meccanica",notes:"Recupero durante l’avanzamento al tuo turno. Verifica il primo turno se si parte già da te.",files:["fighterCore.js","effectsMutations.js"]};
  if (id==="guerriero-campione-atleta-straordinario" || id==="bardo-factotum")
    return {kind:"Meccanica",notes:"Aggiungi metà competenza alle prove previste, inclusa l’iniziativa.",files:["fighterCore.js"]};
  if (id.includes("-stile-di-combattimento-")) {
    const option=id.split("-stile-di-combattimento-")[1];
    const notes={
      "combattere-con-armi-possenti":"Indica l’arma in Modifica → Attacchi. Tiro con ripetizione degli 1 e 2 sui dadi dell’arma.",
      "combattere-con-due-armi":"Indica la seconda arma e il modificatore in Modifica → Attacchi. Inserisci il danno senza quel modificatore.",
      duellare:"In Modifica → Attacchi indica l’unica arma da mischia a una mano. +2 al danno prima delle difese.",
      difesa:"In Modifica → Statistiche indica la CA con armatura prima dello stile e applica il totale.",
      protezione:"Dichiara prima del tiro con scudo e attaccante visibile. Avviso e reazione per il bersaglio vicino.",
    }[option];
    if (notes) return {kind:"Meccanica",notes,files:option==="protezione"?["reactionTriggerCatalog.js"]:["fightingStyle.js"]};
  }
  if (id==="guerriero-recuperare-energie") return {kind:"Meccanica",notes:"Azione bonus per 1d10 + livello da Guerriero. Recupero al riposo breve o lungo.",files:["classFeatureRuntime.js"]};
  if (id==="guerriero-azione-impetuosa") return {kind:"Meccanica",notes:"Un’azione in più, una volta per turno. Conteggio separato in Attacchi.",files:["monkTurn.js"]};
  if (id==="guerriero-indomito") return {kind:"Meccanica",notes:"Sul TS fallito indica il secondo esito nel promemoria oppure registra l’uso in scheda.",files:["reminderResolutionCore.js"]};
  if (id === "warlock-l-immondo-benedizione-dell-oscuro") {
    return { kind:"Meccanica", notes:"Conferma se hai ridotto a 0 PF una creatura ostile. Conservi il valore di PF temporanei più alto.",
      files:["classFeatureCore.js","classFeatureRuntime.js"] };
  }
  if (id === "warlock-suppliche-occulte-deflagrazione-respingente") {
    return { kind:"Meccanica", notes:"Spinta facoltativa per colpo. Il GM verifica percorso e ostacoli.",
      files:["pcAttackExecution.js","warlockCombat.js"] };
  }
  if (id === "warlock-arcanum-mistico") {
    return { kind: "Meccanica", notes: "Un uso per livello e riposo lungo, senza slot. Dal libro scegli solo l’Arcano appreso a quel livello.",
      files: ["warlockOptions.js", "speciesInnateSpellCore.js", "spell-unified-panel.js"] };
  }
  if (id === "warlock-maestro-dell-occulto") {
    return { kind: "Meccanica", notes: "Conferma il minuto di invocazione per recuperare gli slot del Patto una volta per riposo lungo.",
      files: ["classFeatureRuntime.js"] };
  }
  if (id === "warlock-l-immondo-fortuna-dell-oscuro") {
    return { kind: "Ausilio", notes: "Aggiungi 1d10 a una prova o a un tiro salvezza prima dell’esito. Registra l’uso per riposo breve o lungo.",
      files: ["warlockOptions.js"] };
  }
  if (f.innateSpell?.elemental) {
    return { kind:"Meccanica",notes:"Lancio con ki e CD Saggezza dal pannello incantesimi.",files:["monkOptions.js","speciesInnateSpellCore.js"] };
  }
  if (f.innateSpell && f.classId === "warlock") {
    const cost = f.innateSpell.pact ? "slot del Patto e un uso per riposo lungo" : "senza slot";
    return { kind: "Meccanica", notes: [`Pannello di lancio · ${cost}`, f.innateSpell.note].filter(Boolean).join(" · "),
      files: ["warlockOptions.js", "speciesInnateSpellCore.js", "spell-unified-panel.js"] };
  }
  if (f.parentFeatureId === "druido-circolo-della-terra-incantesimi-del-circolo") {
    return { kind: "Meccanica", notes: "Incantesimi del terreno sempre preparati nel libro.", files: ["landCircleSpells.js"] };
  }
  const notes=[],files=new Set(),cat=[]
  const add=(k,n,file)=>{cat.push(k);notes.push(n);files.add(file+'.js')}
  const adapter=classFeatureRuntimeSupport(f).adapter
  if(adapter==='resource-only'||pcAttackFeatureSpendable(f))add('Ausilio','Spesa risorse · effetto da verificare al tavolo','pcAttackFeatureFormCore')
  else if(adapter)add('Meccanica',labels[adapter]??adapter,'classFeatureRuntime')
  if(pcAttackFeatureReactable(f))add('Ausilio','Registrazione della reazione','pcAttackFeatureFormCore')
  for(const key of Object.keys(f.passiveMechanics||{}))add('Meccanica',passive[key]??key,'classFeatureCore')
  if(f.name==='Incantesimi'||id==='warlock-magia-del-patto')add('Meccanica','Slot e livello di lancio in base alla classe e alla sottoclasse','spellSlotCore')
  if(specific[id])add(...specific[id])
  if(getPcAttackRider(id))add('Meccanica','Modificatore o danno nella console attacchi','pcAttackRiderCatalog')
  const a=getPcAttackActivation(id)
  if(a){
    const onlyNote=a.effect?.note&&!a.dice&&!a.rollBonus&&!a.effect?.condition&&!a.effect?.pill
    add(onlyNote?'Ausilio':'Meccanica',onlyNote?'Nota al colpo':a.group==='manovra'?'Manovra nella console attacchi':'Opzione di attacco o al colpo','pcAttackActivationCatalog')
  }
  for(const t of REACTION_TRIGGER_CATALOG.filter(r=>r.featureIds?.includes(id)))add('Ausilio','Proposta di reazione · '+(t.short||t.label),'reactionTriggerCatalog')
  if(PC_TURN_ACTION_VIAS[id] || PC_NO_OPPORTUNITY_FEATURES[id])add('Meccanica','Azione di turno o movimento protetto','pcAttackTurnActionViaCore')
  if(parents.has(id))add('Scelta','Raggruppa le opzioni o gli usi del privilegio','classFeatureCatalog')
  const kind=['Meccanica','Ausilio','Scelta'].find(x=>cat.includes(x))||'Scheda'

  return { kind, notes: notes.join(" · "), files: [...files] };
}
