# Ranger 2014 · audit e piano R0–R12

[Indice](README.md) · [Registro comune](Registro-revisione.md)

## R0 · punto di partenza

Il confronto riguarda la classe del [PHB 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Ranger) e le espansioni di Xanathar e Tasha. Il [riscontro della progressione e delle opzioni](https://dnd5e.wikidot.com/ranger) aiuta a individuare voci assenti dalle tabelle locali. Ranger Revised ha un altro ID e un proprio catalogo. Non deve ottenere opzioni o modificatori del Ranger 2014 per somiglianza del nome.

| Fonte | Voci importate | Archetipi | Esito iniziale |
| --- | ---: | ---: | --- |
| PHB | 36 | 2 | 11 meccaniche, 6 scelte, 3 ausili, 16 solo in scheda |
| Xanathar | 15 | 3 | Verificare anche la magia di archetipo, conservata a parte |
| Tasha | 14 | 2 | Le due sottoclassi non coprono le opzioni della classe base |
| Totale | 65 | 7 | 140 profili dal 1° al 20° |

Il confronto con i tre JSON non rileva discrepanze tra le voci importate e quelle accessibili per livello e archetipo. Restano da qualificare le 29 voci delle espansioni nel rapporto automatico. I comandi disponibili vanno verificati in gioco. Per esempio lo stato sul compagno non dimostra l’applicazione delle modifiche a CA, PF, competenze e attacchi. Le magie di archetipo arrivano da [subclassSpellsCatalog](../../src/subclassSpellsCatalog.js). Le [prove sulle tabelle](../../test/rangerTraining.test.js) verificano i 26 incantesimi concessi alle soglie previste, incluso il trucchetto del Custode degli Sciami. Il totale conta separatamente le concessioni dello stesso incantesimo da archetipi diversi.

## Piano

| Lotto | Stato | Criteri di verifica |
| --- | --- | --- |
| R0 | Completato | Fonti, catalogo, progressione di classe, sette archetipi, magie aggiuntive, separazione da Revised. |
| R1 | Completato | Nemico Prescelto ed Esploratore Nato. Salvare nemici, lingue e terreni, distinguere le soglie, usare il bonus nelle prove e mostrare i benefici di viaggio. |
| R2 | Completato | Consapevolezza Primordiale. Verificare slot, azione, durata, ambiente e tipi percepiti, con conferma del GM per le presenze fuori mappa. Controllare incantesimi, stili, aumenti e Attacco Extra. |
| R3 | Completato | Andatura sul Territorio, mimetizzazione, Svanire, Sensi Ferini. Verificare terreno, cause di interruzione, azione bonus e distinzione tra invisibile e nascosto. |
| R4 | Completato | Sterminatore di Nemici. Un impiego nel proprio turno sul bersaglio adatto, per colpire o per i danni. Annullamento e interazione con la sostituzione di Tasha. |
| R5 | Completato | [Cacciatore](https://dnd5e.wikidot.com/ranger:hunter). Quattro scelte esclusive, attacchi condizionati, difese successive, multiattacco, reazioni ed Elusione. |
| R6 | Completato | [Signore delle Bestie](https://dnd5e.wikidot.com/ranger:beast-master) del PHB. Legame, bonus e PF del compagno, comandi, movimento, reazioni, progressione 3/7/11/15, condivisione delle magie, sostituzione, cambio scena e recupero. |
| R7 | Completato | [Cacciatore delle Tenebre](https://dnd5e.wikidot.com/ranger:gloom-stalker). Primo turno, iniziativa, movimento, attacco in più, oscurità, TS, recupero di un mancato e reazione. |
| R8 | Completato | [Viandante dell’Orizzonte](https://dnd5e.wikidot.com/ranger:horizon-walker) e [Uccisore di Mostri](https://dnd5e.wikidot.com/ranger:monster-slayer). Marchi, danni, conversione di tipo, teletrasporti, informazioni, difese e interruzioni. |
| R9 | Completato | Opzioni di Tasha disattivate in partenza. Sostituzioni di Nemico Prescelto, Esploratore Nato, Consapevolezza Primordiale e Nascondersi in Piena Vista. Ampliamento della lista anticipato in R2b, focus, nuovi stili e versatilità. |
| R10 | Completato | [Compagno Primordiale](https://dnd5e.wikidot.com/ranger:beast-master) di Tasha. Tre forme, statistiche derivate, comandi alternativi, sostituzione del compagno PHB, ripristino e morte. |
| R11 | Completato | [Viandante Fatato](https://dnd5e.wikidot.com/ranger:fey-wanderer) e [Custode degli Sciami](https://dnd5e.wikidot.com/ranger:swarmkeeper). Prove sociali, danni, evocazione, TS, condizioni, movimento, copertura e reazioni. |
| R12 | Completato | Verifica del catalogo esteso, tutti i livelli e le scelte, multiclasse, importazione, riposi e annullamento. Trasferire le questioni residue al registro comune. |

## R1 · nemici e ambienti

- Il profilo conserva una scelta di nemico e l’eventuale lingua al 1°, 6° e 14° livello. Una coppia di stirpi umanoidi vale una scelta. I duplicati e le coppie incomplete sono segnalati in scheda. I terreni si sbloccano al 1°, 6° e 10°.
- Il riepilogo ricorda i benefici sociali e di viaggio. Per una prova di abilità pertinente il tavolo indica il terreno. Il calcolatore raddoppia la competenza su Intelligenza o Saggezza senza cumulo con Maestria.
- Le [prove](../../test/rangerTraining.test.js) coprono anche lettura del registro di stanza, sospensione e ripristino delle scelte, disattivazione, tipi di creatura e multiclasse.
- Nel VTT in Chrome la scheda ha mantenuto orchi, goblin e foresta. Al livello 11 una prova pertinente di Saggezza con competenza ha dato 21 (10 sul dado, +3 e due volte +4).
- Entrambe le build riuscite. Su 7989 test, Owlbear ne supera 7980 e ne salta 9, VTT ne supera 7988 e ne salta uno.

## R2a–R2b · Consapevolezza Primordiale e incantesimi

- In Capacità il Ranger sceglie uno slot disponibile. Un solo comando registra l’azione, scala lo slot e applica dieci round di durata per livello dello slot. In Attive il GM può cercare presenze entro 1,5 km, o 9 km nel terreno prescelto. Il risultato indica solo i tipi percepiti. Le [prove](../../test/rangerAwareness.test.js) includono disattivazione, annullamento, risorse del Patto e cambio di turno.
- Il libro propone i 55 incantesimi del [PHB](https://dnd5e.wikidot.com/spells:ranger-core) e di [Xanathar](https://dnd5e.wikidot.com/spells:ranger) entro il livello di magia della classe. L’opzione di Tasha anticipata da R9 aggiunge 14 scelte. Le magie concesse dall’archetipo sono escluse dal conteggio e le scelte salvate restano consultabili. [Prove del libro](../../test/rangerSpells.test.js).
- In Chrome sul VTT ho salvato Allarme, attivato Consapevolezza con uno slot di 2° e verificato il passaggio da tre slot a due con l’azione registrata.
- Entrambe le build riuscite. Su 7996 test, Owlbear ne supera 7987 e ne salta 9, VTT ne supera 7995 e ne salta uno.

## R3a–R3b · Movimento e sensi

- [Andatura sul Territorio](../../test/rangerMovement.test.js) lascia intatti gli ostacoli magici e gli altri impedimenti. Il pannello segnala il vantaggio contro le piante magiche riconosciute.
- [Svanire e Sensi Ferini](../../test/rangerSenses.test.js) controllano il livello di classe e l’abilitazione del privilegio. Nascondersi con Svanire usa l’azione bonus del Ranger. Sensi Ferini toglie lo svantaggio per l’attacco senza vista, preservando la copertura. Il GM può localizzare entro 9 m i token invisibili non nascosti. Il risultato riporta solo le posizioni relative. In Chrome sul VTT ho verificato il comando anche in assenza di posizioni rilevabili.
- Entrambe le build riuscite. Su 8001 test, Owlbear ne supera 7992 e ne salta 9, VTT ne supera 8000 e ne salta uno.

## R3c · Nascondersi in Piena Vista

- Il Ranger dal 10° può confermare preparazione, materiali e riparo quando si nasconde, anche con Svanire. La console applica il +10 una sola volta al totale inserito e lo conserva nella condizione Nascosto.
- Movimento, azione o reazione rimuovono il bonus senza cancellare le altre condizioni. Le [prove](../../test/rangerCamouflage.test.js) includono la distinzione da Revised, l’annullamento e un evento in ritardo rispetto a una nuova prova.
- Entrambe le build riuscite. Su 8005 test, Owlbear ne supera 7996 e ne salta 9, VTT ne supera 8004 e ne salta uno.

## R2c e R4 · Stile e Sterminatore di Nemici

- [Tiro](../../test/rangerSpells.test.js) vale soltanto se lo stile è disponibile e selezionato. Ricalcolando il livello o combinando le classi si evita il cumulo. Un bonus al tiro già scritto sulla scheda rimane quello indicato dal GM.
- [Sterminatore di Nemici](../../test/rangerSlayer.test.js) controlla il livello da Ranger, il turno e il nemico prescelto. In assenza del tipo della creatura chiede conferma. Consente di aggiungere Saggezza al tiro per colpire oppure ai danni, una volta nel proprio turno. Con CA nota verifica anche un tiro corretto che continua a mancare. Il bonus ai danni precede la resistenza e resta singolo sui critici.
- Le prove includono il cambio di bersaglio, l’annullamento e la disattivazione. R9 verificherà la sostituzione del Nemico Prescelto.
- Entrambe le build riuscite. Su 8010 test, Owlbear ne supera 8001 e ne salta 9, VTT ne supera 8009 e ne salta uno.

## R5a–R5b · Preda del Cacciatore

- Devastatore dell’Orda offre un altro attacco con la stessa arma, anche dopo un mancato. Verifica turno, uso precedente, secondo bersaglio, distanza di 1,5 m dal primo e portata dell’arma. Per un’arma a distanza senza gittata salvata chiede conferma.
- Uccisore di Giganti compare tra le [reazioni](../../test/reactionCandidates.test.js) dopo un attacco a segno o mancato da una creatura di taglia Grande o superiore entro 1,5 m. Le console riaprono il contrattacco sul responsabile. Se manca la taglia, il GM la conferma insieme alla visibilità.
- Le [prove della console](../../test/pcAttackExecutionIntegration.test.js) verificano anche l’uso della reazione nel proprio turno e l’annullamento. Entrambe le build riuscite. Su 8013 test, Owlbear ne supera 8004 e ne salta 9, VTT ne supera 8012 e ne salta uno.

## R5c–R5d · Tattiche difensive

- Difesa dal Multiattacco applica +4 alla CA dopo un colpo, anche se non infligge danni. Il bonus vale solo contro lo stesso attaccante fino alla fine del turno. Le prove coprono le console [PG](../../test/pcAttackExecutionIntegration.test.js) e [boss](../../test/bossActionTranche9.test.js).
- [Fuga dall’Orda](../../test/reactionCandidates.test.js) segnala lo svantaggio sugli attacchi di opportunità. [Volontà di Acciaio](../../test/effectSaveReminderCore.test.js) segnala il vantaggio sui tiri salvezza contro la paura.
- Entrambe le build riuscite. Su 8019 test, Owlbear ne supera 8010 e ne salta 9, VTT ne supera 8018 e ne salta uno.

## R5e–R5f · Multiattacco e difese superiori

- [La console](../../test/pcAttackExecutionIntegration.test.js) registra un tiro distinto per bersaglio. Controlla la posizione rispetto al centro dell’area o al Cacciatore, evita bersagli ripetuti e distingue una seconda azione dovuta ad Azione Impetuosa.
- [Opporsi alla Marea](../../test/rangerSuperior.test.js) consente di spendere la reazione dopo un mancato ostile in mischia. Il nuovo bersaglio deve essere alla portata dell’attaccante, che ripete il tiro. Le prove verificano anche le alternative Elusione e Schivata Prodigiosa e [la riduzione dei danni](../../test/damageReactionIntegration.test.js).
- Entrambe le build riuscite. Su 8025 test, Owlbear ne supera 8016 e ne salta 9, VTT ne supera 8024 e ne salta uno. L’audit PHB supera 4277 confronti.

## R6a · Compagno del Ranger

- [Il legame](../../test/rangerCompanion.test.js) verifica tipo, sciame, taglia e grado di sfida dove sono disponibili. La scheda distingue il livello da Ranger per il minimo dei PF massimi dal livello totale per la competenza. Conserva gli altri modificatori al massimo e lascia invariati i PF attuali.
- Il bonus vale per CA, attacchi, danni e prove o TS con competenza. La console somma la competenza una volta anche sul critico. Le informazioni del blocco locale restano al GM. In Chrome sul VTT un lupo con 8 PF legato a un Ranger di 11° è passato da 8/8 a 8/44 con bonus +4.
- Dopo aver separato la verifica dei requisiti dalle letture del catalogo, entrambe le build sono riuscite. Su 8030 test, Owlbear ne supera 8021 e ne salta 9, VTT ne supera 8029 e ne salta uno.

## R6b · Ordini, Addestramento Straordinario e Furia Bestiale

- In Capacità → Attive il GM dà l’ordine e può aprire la console della bestia. [Gli ordini](../../test/rangerCommands.test.js) registrano la spesa del Ranger e l’azione del compagno insieme. Dal 7° Scatto, Disimpegno e Aiutare possono usare l’azione bonus. L’ordine di Attacco conserva un attacco con arma per il Ranger con Attacco Extra.
- La bestia si muove nel turno del Ranger con un [conteggio separato](../../test/speedCheckRuntime.test.js). In assenza di ordini Schiva. La sua reazione rimane indipendente anche se la bestia non ha un turno nel tracciatore.
- In Chrome sul VTT ho dato al lupo l’ordine di attaccare. Con Morso registrato in scheda la console ha selezionato il primo di due attacchi, mostrato +8 al tiro, attacco magico e +4 ai danni.
- Entrambe le build riuscite. Su 8038 test, Owlbear ne supera 8029 e ne salta 9, VTT ne supera 8037 e ne salta uno.

## R6c · Condividere Incantesimi

- Dal 15° il pannello offre la bestia legata quando il Ranger lancia una magia su di sé. La [scelta è facoltativa](../../test/spellUnifiedPanelController.test.js). Prima di applicare l’effetto, il sistema ricontrolla legame, presenza e distanza entro 9 m.
- [Prove](../../test/rangerShare.test.js) su bersaglio diverso dal Ranger, bestia fuori portata, cure e annullamento, effetto personale e concentrazione. Il lancio usa un solo slot e mantiene un’unica concentrazione.
- Entrambe le build riuscite. Su 8042 test, Owlbear ne supera 8033 e ne salta 9, VTT ne supera 8041 e ne salta uno.

## R6d–R6e · Cambio scena, progressione e riposo

- L’archivio conserva l’identità della bestia. Il [controllo del legame](../../src/rangerCompanionSync.js) si attiva quando cambiano scena, token o scheda. Un nome uguale non basta. Se trova più copie lascia la scelta al GM. In Capacità si vedono il nome e le istruzioni per ricollegare il compagno.
- Il ricalcolo conserva danni, modificatori indipendenti e condizioni. Un conflitto interrompe l’aggiornamento. Il riposo di gruppo propone il compagno collegato, anche senza un suo profilo ricorrente. Il GM sceglie se includerlo.
- [Prove](../../test/rangerCompanion.test.js) con trasferimento, sostituzione, ritorno alla mappa precedente, variazione di livello, aggiornamenti concorrenti e riposi. Entrambe le build riuscite. Su 8049 test, Owlbear ne supera 8040 e ne salta 9, VTT ne supera 8048 e ne salta uno.

## R7a–R7b · Imboscata e Raffica del Cacciatore

- Dal 3° il Cacciatore delle Tenebre aggiunge Saggezza all’iniziativa e 3 m alla velocità a piedi nel [primo turno](../../test/speedCheckRuntime.test.js). Il comando manuale del GM evita di sommare il beneficio due volte.
- Imboscata permette un attacco aggiuntivo per azione Attacco nel primo turno. Con Azione Impetuosa il conteggio è separato. Il danno aggiuntivo è obbligatorio sul colpo giusto e raddoppia sul critico. Un mancato consuma quell’attacco.
- Dall’11° la Raffica concede un altro attacco dopo un mancato con arma, una volta nel proprio turno. [Prove](../../test/rangerGloom.test.js) con più azioni e più bersagli.
- Entrambe le build riuscite. Su 8055 test, Owlbear ne supera 8046 e ne salta 9, VTT ne supera 8054 e ne salta uno.

## R7c–R7e · Mente di Ferro, Vista dell’Ombra e Schivata dell’Ombra

- Mente di Ferro applica la competenza ai TS di Saggezza. Se è già presente, il GM può scegliere Intelligenza o Carisma. La scheda segnala la scelta mancante e calcola il bonus, anche con i privilegi del Samurai.
- Vista dell’Ombra offre scurovisione a 18 m o prolunga quella della specie di 9 m. Restano prioritarie le correzioni manuali. Gli avvisi distinguono chi osserva, i suoi sensi e il buio quando i dati sono disponibili.
- Schivata dell’Ombra propone la reazione prima del tiro. Il GM conferma che manca il vantaggio. [Prove](../../test/rangerGloom.test.js) di progressione, multiclasse, illuminazione, reazione e annullamento.
- Entrambe le build riuscite. Su 8060 test, Owlbear ne supera 8051 e ne salta 9, VTT ne supera 8059 e ne salta uno.

## R8a–R8c · Portali e marchi di Xanathar

- Il GM seleziona i portali conosciuti sulla mappa. La scheda calcola il più vicino entro 1,5 km, distanza e direzione. Anche senza selezione si può registrare l’uso e recuperarlo dopo un riposo breve o lungo.
- Combattente Planare e Preda dell’Uccisore controllano turno, azione bonus, bersaglio e portata. Per il Viandante il primo colpo valido aggiunge 1d8 o 2d8 e converte l’intero danno in forza prima delle difese. Per l’Uccisore il primo colpo sulla preda per turno aggiunge 1d6, anche di reazione.
- [Prove](../../test/rangerHorizon.test.js) di cambio preda, riposi, critici, immunità, consumo al colpo e Annulla. Entrambe le build riuscite. Su 8067 test, Owlbear ne supera 8058 e ne salta 9, VTT ne supera 8066 e ne salta uno.

## R8d–R8e · Viandante dell’Orizzonte

- Colpo Distante tiene distinti i bersagli di ogni azione Attacco, anche con Azione Impetuosa. Dopo due creature diverse si può attaccarne una terza. Il teletrasporto fino a 3 m prima del colpo richiede spazio libero e non si può ripetere senza attaccare.
- Passo Etereo ignora il terreno, raddoppia il costo verticale e segnala l’interazione fra piani. Al rientro anticipato o a fine turno, se il Ranger si sovrappone a un oggetto o una creatura, il GM lo sposta e conferma dalla scheda. La distanza determina i danni da forza, con difese, PF temporanei e Annulla.
- [Attacchi e rientro](../../test/rangerHorizon.test.js), [movimento](../../test/speedCheckRuntime.test.js) e [Difesa Spettrale](../../test/damageReactionIntegration.test.js). Entrambe le build riuscite. Su 8074 test, Owlbear ne supera 8065 e ne salta 9, VTT ne supera 8073 e ne salta uno.

## R8f–R8g · Percezione del Cacciatore e Difesa Soprannaturale

- La scheda chiede un bersaglio visibile entro 18 m. Nel VTT, se la mappa esclude la visibilità, un’eccezione richiede una seconda conferma. Il GM legge localmente immunità, resistenze e vulnerabilità registrate, comprese le limitazioni. La protezione dalla divinazione restituisce lo stesso risultato di una creatura senza difese note. Consumo di azione e usi su Saggezza, minimo uno, recupero lungo.
- Il +1d6 compare sui tiri salvezza imposti dalla preda marcata, inclusi quelli di concentrazione per i suoi danni, e quando il Ranger si libera dalla sua lotta. Il tavolo tira il dado e indica l’esito. Le altre creature e le cure non generano l’avviso.
- [Bersagli e risorse](../../test/rangerHorizon.test.js), [lotta](../../test/rangerMovement.test.js) e [promemoria](../../test/effectSaveReminderCore.test.js). Entrambe le build riuscite. Su 8079 test, Owlbear ne supera 8070 e ne salta 9, VTT ne supera 8078 e ne salta uno.

## R8h–R8i · Reazioni dell’Uccisore di Mostri

- Nemesi degli Incantatori considera visibilità, 18 m, reazione e usi. Al lancio interviene il pannello incantesimi. Per i teletrasporti autonomi delle capacità di classe, specie e boss il GM può interrompere lo spostamento e indicare il TS Saggezza. Se fallisce, il movimento non avviene. Si conservano i costi e gli altri effetti dell’azione.
- Prima del TS imposto dalla preda, Contrattacco dell’Uccisore apre l’attacco con arma contro quella creatura. La reazione è spesa anche se manca. Su colpo o critico la console di origine registra il successo automatico del TS. Verifiche di scena, bersaglio e turno proteggono la risposta. La prova per sfuggire a una lotta non è un TS.
- [Nemesi](../../test/rangerNemesis.test.js), [contrattacco](../../test/rangerCounter.test.js), [integrazione e Annulla](../../test/pcAttackExecutionIntegration.test.js). In Chrome sul VTT il colpo da 6 + 3 ha portato la preda da 20 a 11 PF con TS superato. Un mancato ha lasciato 20 PF e il TS da risolvere. Entrambe le build riuscite. Su 8086 test, Owlbear ne supera 8077 e ne salta 9, VTT ne supera 8085 e ne salta uno.

## R9a–R9b · Esploratore Esperto e Instancabile

Le [opzioni di Tasha](https://dnd5e.wikidot.com/ranger) richiedono l’attivazione in scheda. Esploratore Esperto sostituisce Esploratore Nato e conserva i terreni per un eventuale ritorno alla versione PHB. Si scelgono due lingue e una competenza di cui raddoppiare il bonus. Dal 6° il passo aumenta di 1,5 m e nuoto e scalata raggiungono almeno la velocità di cammino. Dal 10° Instancabile spende un’azione e uno degli usi per riposo lungo, calcola i PF temporanei e riduce di uno l’indebolimento al riposo breve, anche di gruppo. Le altre fonti di indebolimento restano distinte.

[Prove sulle scelte](../../test/rangerOptions.test.js) e [sui riposi](../../test/rangerTireless.test.js). In Chrome sul VTT, Percezione +11, Silvano ed Elfico, 8 PF temporanei con tiro 5 e Saggezza +3, usi da 4 a 3 e azione spesa. Verificato anche il ritorno al privilegio PHB. Entrambe le build riuscite. Su 8092 test, Owlbear ne supera 8083 e ne salta 9, VTT ne supera 8091 e ne salta uno.

## R9c–R9d · Stili, focus e Consapevolezza Primeva

Gli stili opzionali offrono vista cieca entro 3 m, il bonus per armi da lancio o due [trucchetti da Druido](https://dnd5e.wikidot.com/spells:druid) con Saggezza. Il libro distingue le fonti e segue lo stile attivo. In Chrome sul VTT ho scelto Produrre Fiamma e Guida, verificato il blocco dei doppioni, sostituito Guida con Spruzzo Velenoso e cambiato stile per controllare la rimozione delle concessioni. La scheda ricorda il cambio di stile agli aumenti e il possibile uso di un focus druidico.

Consapevolezza Primeva sostituisce la versione PHB. Ai livelli 3, 5, 9, 13 e 17 concede un incantesimo, con un lancio gratuito per riposo lungo e la possibilità di spendere slot dal libro. Il riposo di gruppo ripristina insieme gli usi e i PF del compagno. Una modifica concorrente al legame interrompe l’operazione.

[Prove sugli stili](../../test/rangerOptions.test.js), [sui lanci](../../test/rangerPrimalAwareness.test.js) e [sul riposo con annullamento](../../test/rangerCompanion.test.js). Entrambe le build riuscite. Su 8098 test, Owlbear ne supera 8089 e ne salta 9, VTT ne supera 8097 e ne salta uno.

## R9e–R9f · Velo della Natura e Avversario Prescelto

Il Velo sostituisce Nascondersi in Piena Vista. Si spende un’azione bonus, l’invisibilità termina all’inizio del turno successivo del Ranger e resiste ad attacchi e incantesimi. La scheda scala gli usi con la competenza e li recupera al riposo lungo.

Avversario Prescelto sostituisce Nemico Prescelto. Al colpo si può marcare il bersaglio per un minuto con concentrazione. La scelta non consuma slot. La console e il pannello incantesimi usano lo stesso marchio e lo stesso limite di un danno aggiuntivo per turno proprio. Il dado passa da d4 a d6 al 6° e a d8 al 14°. Se il bersaglio non subisce danni, il bonus resta disponibile. Sterminatore può aumentare i danni del colpo iniziale. Il bonus al tiro richiede una preda già marcata. Per gli incantesimi con attacco e danno ad area conta il bersaglio colpito, non le creature coinvolte nello scoppio.

[Prove del Velo](../../test/rangerVeil.test.js) e [del marchio](../../test/rangerFoe.test.js), inclusi critico, scadenze, cambio di concentrazione, conflitti e annullamento. In Chrome sul VTT il Velo ha consumato un uso ed è scaduto al turno previsto. Col marchio, 6 danni più 3 hanno portato il bersaglio da 20 a 11 PF, con concentrazione attiva e usi da 4 a 3. Entrambe le build riuscite. Su 8112 test, Owlbear ne supera 8103 e ne salta 9, VTT ne supera 8111 e ne salta uno.

## R10a · Compagno Primordiale

L’opzione di Tasha del [Signore delle Bestie](https://dnd5e.wikidot.com/ranger:beast-master) sostituisce il compagno PHB. Il GM sceglie nome e forma tra Terra, Mare e Cielo. Il plugin cerca uno spazio libero adiacente e crea una creatura con i valori derivati dal Ranger. Il livello di classe determina PF e dadi vita, quello totale determina la competenza. Addestramento Straordinario rende magici gli attacchi dal 7°. In multiclasse il calcolo usa Saggezza per evitare la CD di un altro incantatore.

La bestia usa le funzioni esistenti di movimento, riposo e condivisione degli incantesimi. La sincronizzazione preserva le ferite e i modificatori temporanei ai PF massimi. Il congedo controlla l’identità del token creato. Sia evocazione sia congedo sono annullabili.

[Prove](../../test/rangerPrimalBeast.test.js) sulle tre forme dal 3° al 20° e sui vincoli del legame. In Chrome sul VTT un Ranger di 11° ha evocato Nerea, Bestia del Mare con 60 PF, CA 17 e due varianti di Colpo Vincolante, e l’ha congedata. Entrambe le build riuscite. Su 8119 test, Owlbear ne supera 8110 e ne salta 9, VTT ne supera 8118 e ne salta uno.

## R10b · Ordini al Compagno Primordiale

Dal 3° il Ranger può dare un ordine con l’azione bonus. Per l’ordine di Attacco può anche cedere un solo attacco della sua azione Attacco. La console conserva gli attacchi residui, compresa l’eventuale Azione Impetuosa. Furia Bestiale concede due attacchi alla bestia. Un ordine sostituisce la Schivata automatica e il secondo ordine nello stesso turno viene rifiutato. Se il Ranger è incapacitato la bestia agisce autonomamente.

La scheda usa le azioni già disponibili, incluse Nascondersi, Preparare e Stabilizzare. Per altri gesti conserva l’azione e il suo costo. Le [prove](../../test/rangerPrimalBeast.test.js) includono l’annullamento del comando e della stabilizzazione del Ranger morente, con ripristino dei tiri contro la morte. In Chrome sul VTT un Ranger di 11° ha ceduto un attacco conservando l’azione bonus e la Bestia del Mare ha ricevuto due attacchi. Entrambe le build riuscite. Su 8123 test, Owlbear ne supera 8114 e ne salta 9, VTT ne supera 8122 e ne salta uno.

## R10c1–R10c2 · Colpo Vincolante e Carica

Le due varianti del Colpo Vincolante applicano Afferrato al colpo, con CD derivata dal Ranger. Finché dura la presa, la Bestia del Mare può ripetere il colpo sullo stesso bersaglio. La console e l’esecuzione impediscono di colpirne un altro. Il congedo libera la presa. La CD di fuga, anche per gli attacchi dei mostri, sopravvive al salvataggio e all’annullamento.

Il misuratore conserva l’ultimo tratto rettilineo della Bestia della Terra. Se riconosce 6 m verso il bersaglio nel turno in corso, la console propone Carica già selezionata. Il GM può confermare un percorso non registrato o correggere la proposta. Il danno tagliente aggiuntivo raddoppia i dadi sul critico. Il TS Forza evita solo Prono.

[Prove di combattimento](../../test/rangerPrimalBeast.test.js). In Chrome sul VTT un aggiornamento dei PF non cancella forma, nome o costo dell’ordine ancora in preparazione. Nerea ha inflitto 10 danni e afferrato con CD 15. Luna ha inflitto 13 danni con Carica confermata dal GM e applicato Prono dopo il TS fallito. Entrambe le build riuscite. Su 8128 test, Owlbear ne supera 8119 e ne salta 9, VTT ne supera 8127 e ne salta uno.

## R10c3 · Movimento del compagno e Sorvolo

In Ordini al compagno il GM sceglie Passo o l’andatura alternativa della forma attuale. Il misuratore conserva i metri già percorsi. I movimenti del compagno durante il turno del Ranger sono considerati per le reazioni. In volo la Bestia del Cielo non provoca attacchi di opportunità quando esce dalla portata. L’ingresso in portata e le altre reazioni restano distinti.

[Prove di movimento e annullamento](../../test/rangerPrimalBeast.test.js). In Chrome sul VTT la Bestia del Cielo ha conservato Volo a 18 m con CA 17 e 48 PF. Entrambe le build riuscite. Su 8130 test, Owlbear ne supera 8121 e ne salta 9, VTT ne supera 8129 e ne salta uno.

## R10d · Ritorno in vita della Bestia Primordiale

Dalla scheda del Ranger il GM conferma la morte entro un’ora e il contatto. Il plugin verifica il legame, la distanza, la disponibilità dell’azione in turno e dello slot scelto. Dopo dieci turni del Ranger ripristina i PF massimi e rimuove Morto. Fuori iniziativa il GM conferma il minuto trascorso. La spesa iniziale e il successivo ritorno in vita sono annullabili separatamente.

Il riposo non rianima una bestia morta. Per chi usa i tiri salvezza contro morte, zero PF da soli non bastano a far cessare il legame. Alla morte del Ranger la bestia scompare.

[Prove di morte, ripristino e annullamento](../../test/rangerPrimalBeast.test.js). In Chrome fuori iniziativa Luna è tornata da 0 a 60 PF e gli slot disponibili sono passati da quattro a tre. Entrambe le build riuscite. Su 8135 test, Owlbear ne supera 8126 e ne salta 9, VTT ne supera 8134 e ne salta uno.

## R10e · Cambio di mappa e sostituzione al riposo lungo

Il legame archiviato conserva la forma e la disponibilità della sostituzione. All’ingresso nella nuova scena il Ranger si ricollega alla bestia identificata in modo univoco. Mantiene i PF correnti del token. Se ci sono più corrispondenze il GM risolve l’ambiguità.

Alla fine del riposo lungo individuale o di gruppo si può tenere la bestia o evocare una nuova forma in uno spazio libero accanto al Ranger. Il primo ordine chiude la scelta. La ricarica manuale delle risorse non apre una sostituzione. Il cambio di forma libera le prese ed è annullabile con il ripristino del compagno precedente.

[Prove di archivio, riposo e annullamento](../../test/rangerPrimalBeast.test.js). In Chrome sul VTT il riposo lungo dalla scheda ha permesso di sostituire Luna con Nube, Bestia del Cielo da 48 PF. È rimasto un solo token. Entrambe le build riuscite. Su 8138 test, Owlbear ne supera 8129 e ne salta 9, VTT ne supera 8137 e ne salta uno.

## R11a–R11b · Fascino Ultraterreno, Colpi Terribili e Scambio Seducente

La scheda propone Inganno, Intrattenere o Persuasione. La prova di Carisma aggiunge il modificatore di Saggezza, minimo uno, anche senza competenza. L’eventuale Maestria non si somma alla competenza semplice. Colpi Terribili richiede un colpo con arma e applica il limite per bersaglio e per turno, reazioni comprese.

Il promemoria del vantaggio contro Affascinato e Spaventato compare anche nei pannelli degli incantesimi riconosciuti. Per Scambio Seducente il tavolo conferma il primo TS riuscito e la visibilità. La scheda verifica le distanze e che il bersaglio sia diverso. Il secondo TS usa la CD del Ranger, anche in multiclasse. Un successo o un’immunità spende comunque la reazione. Al fallimento vengono registrati la condizione scelta, i dieci round e il TS ripetibile a fine turno.

[Prove del Viandante](../../test/rangerFey.test.js) e [pannello incantesimi](../../test/rangerMovement.test.js). In Chrome al 7° livello un 8 ha dato 15 con Inganno e 12 senza competenza. Il TS riuscito a CD 14 ha speso la reazione e ha lasciato il bersaglio senza condizioni. Entrambe le build riuscite. Su 8146 test, Owlbear ne supera 8137 e ne salta 9, VTT ne supera 8145 e ne salta uno.

## R11c–R11d · Rinforzi Fatati e Viandante Velato

- Dal livello 11 Evoca Folletto è aggiuntivo, senza componenti materiali, con un lancio gratuito per riposo lungo. Anche spendendo uno slot superiore si può scegliere un minuto senza concentrazione. In questo caso il tracker conserva l’eventuale concentrazione in corso.
- Dal 15° Passo Velato ha lanci gratuiti pari al modificatore di Saggezza (minimo uno) per riposo lungo. Anche con slot si può portare una creatura consenziente, visibile e adiacente. Il pannello controlla le posizioni alla conferma e permette di annullare insieme spostamenti e spesa. Per un lancio già risolto al tavolo resta il solo spostamento.
- [Regole](../../test/rangerFey.test.js), [pannello](../../test/spellUnifiedPanelController.test.js) e [annullamento](../../test/teleportUndoIntegration.test.js). In Chrome sul VTT, verificati i 10 round senza concentrazione e il teletrasporto con passeggero, con spesa di un solo uso in entrambi i casi. Entrambe le build riuscite. Su 8151 test, Owlbear ne supera 8142 e ne salta 9, VTT ne supera 8150 e ne salta uno.

## R11e–R11f · Sciame Riunito e Sciame Possente

- Dopo un colpo nel proprio turno, anche con attacco con incantesimo, il Ranger può scegliere in Attacchi 1d6 perforanti, 1d8 dall’11°, con due dadi sul critico. Le alternative in Capacità condividono lo stesso uso.
- La spinta controlla la destinazione entro 4,5 m in orizzontale. Il GM registra il TS Forza contro la CD del Ranger. Un successo consuma l’uso senza spostare la creatura. Dall’11° su un fallimento si può anche applicare Prono.
- Lo spostamento del Ranger entro 1,5 m in orizzontale assegna dall’11° mezza copertura fino all’inizio del suo prossimo turno. Il +2 a CA e TS Destrezza non si somma alla stessa copertura già presente.
- [Attacchi](../../test/pcAttackRiders.test.js) e [mappa](../../test/rangerVisual.test.js). In Chrome sul VTT, verificati CD 16 e uso registrato per un TS superato. Entrambe le build riuscite. Su 8153 test, Owlbear ne supera 8144 e ne salta 9, VTT ne supera 8152 e ne salta uno.

## R11g–R11h · Marea Avvolgente e Dispersione Brulicante

- Dal 7° livello il volo di 3 m con fluttuazione costa un’azione bonus e un uso. Il tracker lo termina dopo dieci round o in caso di incapacitazione.
- Dal 15° il pannello dei danni applica la resistenza al solo danno che ha provocato la reazione. Fino a fine turno, Completa teletrasporto in Capacità consente di scegliere uno spazio libero visibile entro 9 m senza una seconda spesa. Per i danni già risolti al tavolo il comando separato registra reazione e uso insieme allo spostamento. Ogni privilegio ha una riserva distinta pari alla competenza, ripristinata al riposo lungo.
- [Durata](../../test/rangerSwarm.test.js), [reazione e annullamento](../../test/damageReactionIntegration.test.js) e [mappa](../../test/rangerVisual.test.js). In Chrome sul VTT, verificati azione bonus, passaggio da 5 a 4 usi e 10 round. Nei test di integrazione 11 danni diventano 5 e l’annullamento ripristina danno, riserva e reazione. Entrambe le build riuscite. Su 8157 test, Owlbear ne supera 8148 e ne salta 9, VTT ne supera 8156 e ne salta uno.

## R12 · verifica conclusiva

| Fonte | Importate | Aggiunte | Meccaniche | Scelte | Ausili | Solo scheda |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| PHB | 36 | 0 | 27 | 7 | 2 | 0 |
| Xanathar | 15 | 2 | 14 | 2 | 1 | 0 |
| Tasha | 14 | 17 | 28 | 1 | 2 | 0 |
| Totale | 65 | 19 | 69 | 10 | 5 | 0 |

Le 84 voci comprendono alternative e lanci separati dello stesso privilegio. Per esempio le due aggiunte di Xanathar riguardano le competenze alternative nei TS e cinque di Tasha i lanci di Consapevolezza Primeva. Alle 26 concessioni degli archetipi contate in R0 si aggiunge Evoca Folletto dal livello 11 in R11c. Un automatismo può richiedere una scelta o una conferma del tavolo.

Eseguire `node scripts/audit-class2014.mjs ranger`. Il [test di chiusura](../../test/rangerCompletion.test.js) verifica 140 profili, fonti, classificazione, file, importazione multiclasse e cambio di archetipo. Zero problemi nel catalogo esteso e nei 4.277 confronti PHB. Le prove dei singoli lotti coprono spesa, riposi e annullamento. In Chrome sul VTT la scheda separa le istruzioni sui comandi dalle regole. Entrambe le build riuscite. Su 8159 test, Owlbear ne supera 8150 e ne salta 9, VTT ne supera 8158 e ne salta uno.

I casi che richiedono il tavolo sono raccolti nel [registro comune](Registro-revisione.md).
