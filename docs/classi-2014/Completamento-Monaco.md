# Piano di completamento del Monaco 2014 · M0–M10

[Audit M0](Audit-Monaco-2014.md) · [Avanzamento delle dodici classi](README.md) · [Lotti comuni](Piano-classi-2014.md)

**Stato** · M0–M10 completati. [Esito comparato](Audit-Monaco-2014.md) e [dubbi residui](Registro-revisione.md).

Per M1–M3 i riferimenti sono le regole 2014 del [Monaco](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Monk) e del [multiclasse](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/customization-options#ClassFeatures). Per Difesa Senza Armatura si considera l’ordine delle classi nella scheda.

| Lotto | Stato | Risultato atteso | Dipendenze | Piano comune |
|---|---|---|---|---|
| M0 | Completato | Inventario delle tre fonti, lacune e verifiche ripetibili | C0–C1 | C0, C11 |
| M1 | Completato | Ki, CD e dado di Arti Marziali coerenti | M0 | C5, C7 |
| M2 | Completato | Difesa, movimento senza armatura e aumenti | M1 | C6, C9 |
| M3 | Completato | Attacco, colpi senz’armi e azioni bonus | M1–M2 | C6 |
| M4 | Completato | Reazioni, TS, difese e Colpo Stordente | M1, M3 | C6, C8, C9 |
| M5 | Completato | Via della Mano Aperta | M3–M4 | C8, C11 |
| M6 | Completato | Via dell’Ombra e lancio con ki | M1, M3, C4 | C3, C5, C11 |
| M7a | Completato | Via dei Quattro Elementi, scelte e dodici lanci | M1, M3, M6 | C1, C5, C11 |
| M7b | Completato | Cinque discipline senza lancio | M3, M7a | C5, C6, C9 |
| M8 | Completato | Privilegi superiori, recuperi e competenze | M1, M4, M6 | C7–C9 |
| M9 | Completato | Cinque tradizioni delle espansioni e quattro opzioni di Tasha | M1–M8 | C5–C9, C11 |
| M10 | Completato | Collaudo dei profili e aggiornamento dell’audit | M1–M9 | C0, C11 |

## Come chiudere un lotto

Per ogni capacità con effetto sui dati, provare un caso valido, un caso non idoneo e il passaggio di livello. Quando applicabili, controllare spesa, durata, riposo, riapertura, annullamento e ripetizione del comando. Un uso confermato deve scalare una sola volta. Interrompere la preparazione prima della conferma deve lasciare intatte le risorse. Annulla deve ripristinare insieme gli effetti registrati e il costo.

Mantenere le scelte manuali e le deroghe del GM. Segnalare le incompatibilità con un motivo, evitando cancellazioni al cambio di livello o tradizione. Una capacità narrativa può essere conclusa con un’indicazione utile al tavolo. Una sola animazione o la presenza del contatore non dimostra l’applicazione dell’effetto.

Per ogni lotto o sottolotto eseguire le prove mirate, `npm test`, `npm run test:vtt`, `npm run build` e `npm run build:vtt`. Verificare i percorsi modificati nel VTT di prova con personaggi sintetici. Registrare esiti e limiti in questo repository, aggiornare la copertura e fare un commit locale separato. Le prove in stanza Owlbear precedono la pubblicazione su Owlbear. Nessuna modifica dell’host è necessaria per M0.

## Lotti e prove di accettazione

### M0 · Inventario e verifica iniziale

- [Registro di dettaglio](Audit-Monaco-2014.md) delle 79 voci incluse e delle 4 opzioni assenti. Il conteggio delle righe di catalogo resta distinto da quello delle regole del manuale.
- [Audit eseguibile](../../scripts/audit-monk2014.mjs) e [prove di regressione](../../test/monkAudit.test.js) per fonti, tradizioni, progressione, scelte e destinazioni delle magie. In partenza si contano 160 profili per le soglie, 17 discipline e 12 magie già presenti.
- Conservare la fotografia M0 quando si aggiorna il registro dopo un lotto. Le lacune osservate sono obiettivi da chiudere. Quando cambia il comportamento, aggiornare i [casi VTT](Audit-Monaco-2014.md#due-casi-riprodotti-nel-vtt) e verificare il miglioramento.

**Esito M0** · 65 prove mirate superate. Suite completa Owlbear con 7.538 prove superate e 35 saltate, VTT con 7.546 superate e 27 saltate. Nessun errore. Entrambe le build riuscite. Due casi riprodotti in Chrome headless nel VTT di prova. Il controllo generale PHB ha concluso 4.277 confronti senza discrepanze. Nessuna modifica alle regole di gioco o a `ti.lock`.

### M1 · Ki e dado di Arti Marziali

Partire da [classFeatureCore](../../src/classFeatureCore.js), [pcAttackActivationCatalog](../../src/pcAttackActivationCatalog.js) e dalla progressione PHB. Riutilizzare la riserva `monaco-punti-ki` e la tabella del dado. Rendere visibili nella scheda livello da monaco, dado, ki corrente e massimo, CD del ki e motivo di un eventuale valore mancante.

- Provare il 1° senza ki e il 2° con 2 punti. Verificare tutti i passaggi 4→5, 10→11 e 16→17 per d4, d6, d8 e d10. Verificare la parità con Mano del Dolore e Colpo Abile.
- Monaco 5/Mago 4 con Sag +3 deve avere 5 ki, d6 e CD 15. Il bonus di competenza segue il livello totale. Se manca Saggezza, non ricavare una CD da un valore inventato.
- Partire con un punto, spenderlo e rifiutare la seconda spesa. Annullare la prima, riaprire la scheda e verificare lo stesso saldo. Gestire la conferma della meditazione nei riposi brevi e lunghi, individuali e di gruppo, senza bloccare il recupero degli altri privilegi.

**Esito M1** · Build e suite superate su entrambi i target. Owlbear 7.542 superate e 35 saltate, VTT 7.550 e 27. In Chrome nel VTT il Monaco 5/Mago 4 ha CD 15 e d6. Da 1/5 il riposo lungo senza conferma lascia 1/5, il breve con conferma riporta a 5/5. [Riepilogo](../../src/monkCore.js) in Statistiche e Capacità dalla stessa riserva e dallo stesso dado dei colpi. Per ciascun Monaco il GM conferma almeno 30 minuti di meditazione. Senza conferma il ki rimane invariato anche al riposo lungo. Resta disponibile la ricarica manuale del menu. [Prove](../../test/monkKi.test.js) di progressione, multiclasse, saldo, riposi e Annulla. Nessuna nuova risorsa o modifica alla gestione dei PF.

### M2 · Difesa, movimento e aumenti

Usare le [statistiche derivate](../../src/characterDerivedStatsCore.js) e il [profilo di movimento](../../src/movementProfileCore.js). Conservare valori manuali e distinguere il totale inserito dal bonus da calcolare.

- Con Des +3 e Sag +2 proporre CA 15 senza scudo né armatura. Provare armatura, scudo, statistiche mancanti e combinazione con Barbaro. Nessuna somma fra formule alternative di CA.
- Controllare i bonus di +3/4,5/6/7,5/9 m ai livelli 2/6/10/14/18. Provare anche un rallentamento e un bonus temporaneo. Dal 9° distinguere il movimento durante il turno dalla facoltà di fermarsi su una parete o sull’acqua.
- Indicare le soglie 4/8/12/16/19. Per gli aumenti riutilizzare i controlli introdotti con W7, richiedere il punteggio se si conosce solo il modificatore e tenere conto dell’alternativa del talento.

**Esito M2** · Entrambe le build e le suite superate. Owlbear 7.545 superate e 35 saltate, VTT 7.553 e 27. In Chrome nel VTT verificati lo scudo, CA 15, velocità 12 m anche con doppio clic e riapertura della scheda. Al 10° la bozza richiede il punteggio per l’aumento e mostra il promemoria sulle superfici. [Prove](../../test/monkStats.test.js) di equipaggiamento, ordine delle classi, soglie e movimento. Modifica → Statistiche conserva i totali manuali. L’opzione di equipaggiamento rimane nella scheda, la base in metri serve soltanto a calcolare una proposta. Dopo un cambio di equipaggiamento o livello ricontrollare i totali. Le variazioni temporanee restano al profilo di movimento, incluso l’arrotondamento per caselle di Lentezza. Gli aumenti condividono il calcolatore del Warlock. La copertura PHB del Monaco sale a 16 meccaniche, 21 ausili, 4 scelte e 8 voci di sola scheda.

### M3 · Attacchi e azioni bonus

Collegare la [console attacchi](../../src/pcAttackCore.js) alle [azioni di turno](../../src/pcAttackTurnActionViaCore.js). Consentire di riconoscere arma da monaco e colpo senz’armi senza dipendere esclusivamente dal nome dell’attacco.

- Verificare Forza o Destrezza, dado alternativo e condizioni di equipaggiamento. Conservare il danno originale quando è preferibile. Dal 5° provare due attacchi nell’azione Attacco, senza sommare due privilegi Attacco Extra.
- Al 5° distinguere due attacchi ordinari, un eventuale colpo bonus gratuito oppure due colpi della Raffica per 1 ki complessivo. Una reazione o un attacco isolato non devono aprire una seconda azione Attacco.
- Verificare Difesa Paziente, Passo del Vento e Raffica come alternative per la stessa azione bonus. Riutilizzare Scatto e Disimpegno esistenti. Verificare la durata della Schivata e ricordare il salto.

**Esito M3** · Entrambe le build e le suite superate. Owlbear 7.552 superate e 35 saltate, VTT 7.560 e 27. I 160 profili del Monaco e i 4.277 confronti generali non mostrano discrepanze strutturali. [Sequenza del turno](../../src/monkTurn.js) e [prove di integrazione](../../test/monkTurn.test.js). Il conteggio è guidato e facoltativo. Il GM può sempre registrare un attacco isolato. Fuori combattimento la scheda conserva la gestione manuale.

1. In **Modifica → Statistiche** confermare l’equipaggiamento. In **Attacchi** classificare il colpo senz’armi e le armi da monaco. Il GM verifica proprietà e competenze. Le formule speciali restano manuali.
2. Nella console scegliere **Attacco** per ciascun colpo dell’azione, anche se manca. Per For o Des la console propone attacco e danno base, con il dado più alto fra quello semplice dell’arma e quello marziale. I valori originali rimangono disponibili. Ai fini della sequenza conta il turno corrente del personaggio.
3. Per il colpo gratuito scegliere un attacco classificato senz’armi dopo un attacco idoneo. In alternativa **Raffica** chiude l’azione Attacco. Il ki si spende alla prima registrazione o all’attivazione dalla scheda. Anche se il primo colpo manca, il secondo è già pagato. Un attacco isolato interposto impedisce di iniziare la Raffica.
4. **Difesa Paziente** usa Schivata e **Passo del Vento** offre Scatto o Disimpegno nella console. Il GM verifica vista, incapacità, velocità zero, salti e azioni non registrate. Il conteggio copre le alternative del Monaco, senza imporre un limite generale alle altre classi. Le tecniche della Mano Aperta sulla Raffica sono in M5.

La copertura PHB passa da 13 a 19 meccaniche rispetto a M0. Arti Marziali e Attacco Extra passano da scheda a meccanica, Raffica da ausilio a meccanica. Il contenitore Ki resta classificato come scelta. L’[audit M0](Audit-Monaco-2014.md) conserva i risultati iniziali.

**Collaudo VTT** · In Chrome con un Monaco 5/Mago 4 e un bersaglio indipendente, due attacchi ordinari seguiti da due della Raffica lasciano 4/5 ki anche con quattro esiti Mancato. Il percorso alternativo con il colpo gratuito lascia il ki intatto. Annulla restituisce il bonus. Dopo Difesa Paziente, Passo del Vento viene rifiutato senza altri addebiti. Nel riposo di gruppo con due Monaci a 1/5 soltanto chi medita torna a 5/5. Un controllo separato sul Monaco/Warlock conferma che gli slot del Patto tornano anche senza meditazione, in tutti e quattro i tipi di riposo.

**Limite osservato per M10** · Quando due token appena creati ricevono lo stesso `actorProfileId`, un riallineamento dell’archivio può riportare sul Monaco il saldo precedente alla spesa. Riprovare il caso delle copie sincronizzate separatamente da quello di due personaggi distinti. M3 non modifica l’archivio degli attori.

### M4 · Reazioni e difese

- **Deviare Proiettili.** Provare un’arma a distanza e un attacco magico a distanza che non sia un attacco con arma. Ridurre il danno prima dei PF. A danno residuo zero e con mano libera, offrire il rilancio a 1 ki nella stessa reazione. Non addebitare ki per la sola riduzione.
- **Caduta Lenta.** A livello 4, con 23 danni da caduta, il massimo di 20 ne lascia 3. Verificare danno minore del massimo, reazione già spesa e annullamento.
- **Colpo Stordente.** Provare colpo mancato e colpo in mischia valido, TS Cos riuscito e fallito. Al successo del TS il ki è speso ma il bersaglio non è stordito. Al fallimento verificare la scadenza alla fine del prossimo turno del monaco.
- **Colpi Ki Potenziati ed Elusione.** Provare attacchi prima e dopo il 6° contro difese non magiche. Dal 7° verificare TS Des idoneo, danno dimezzato su fallimento, zero su successo e un TS non idoneo.

**Esito M4** · Build Owlbear e VTT riuscite. Su 7.594 prove per piattaforma, Owlbear ne supera 7.585 e ne salta 9, VTT ne supera 7.593 e ne salta una. In Chrome headless su stanza VTT sintetica, 12 danni da arco ridotti a zero, presa e rilancio mancato lasciano 20 PF, 6 ki su 7 e una sola reazione spesa. Audit senza discrepanze su 160 profili e 4.277 confronti generali. [Difese del Monaco](../../src/monkDefenseCore.js) e [prove di integrazione](../../test/monkDefenses.test.js). Per i requisiti si applica il [Monaco 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Monk).

- In combattimento, su un colpo con arma a distanza, scegliere Deviare Proiettili prima di registrare. Inserire il d10 fisico, oppure il totale se manca Des. Confermare la presa solo se una mano è libera e il proiettile è abbastanza piccolo. La riduzione completa apre **Rilancio** negli Attacchi del Monaco con ki disponibile. Risolverlo subito nella stessa reazione, entro il turno corrente. La console propone competenza, gittata 6/18 m e, con equipaggiamento idoneo, danno da Arti Marziali. Il GM controlla il proiettile effettivo e la gittata. Il ki si spende anche su un tiro mancato. Annullando il rilancio si recuperano il ki e la presa.
- Per la caduta registrare il danno lordo nel promemoria e spuntare Caduta Lenta. Il calcolo precede le resistenze. A zero danni il personaggio resta in piedi. Fuori iniziativa manca un turno per ripristinare la reazione.
- Contrassegnare il colpo senz’armi in scheda. Dal 6° supera le difese contro attacchi non magici e il GM può riapplicarle. Elusione tiene conto del tipo di TS e della regola del dimezzamento anche per azioni speciali. Colpo Stordente usa il percorso di spesa e TS della console.

### M5 · Via della Mano Aperta

- Integrare le tre scelte della Tecnica già presenti nella console. Esercitare ogni colpo della Raffica, con TS Des per Prono, TS For per la spinta fino a 4,5 m e blocco delle reazioni senza TS. Provare ostacoli e movimento manuale.
- Integrità del Corpo al 6° recupera fino a 18 PF entro il massimo, una volta per riposo lungo. Verificare PF temporanei e annullamento. Per Tranquillità verificare inizio e fine protezione, TS e interruzioni.
- Per Palmo Tremante separare la spesa iniziale di 3 ki dalla successiva azione di risoluzione. Verificare un solo bersaglio, sostituzione, limite in giorni, piano di esistenza, TS ed esiti a 0 PF o 10d10 necrotici. L’annullamento della risoluzione conserva la spesa iniziale.

**Esito M5** · Entrambe le build e le suite superate. Su 7.599 prove, Owlbear ne supera 7.590 e ne salta 9, VTT ne supera 7.598 e ne salta una. In Chrome headless la Raffica ha speso 1 ki, inflitto 6 danni e spostato il bersaglio di tre quadretti dopo il TS fallito. [Regole della Mano Aperta](../../src/monkHandCore.js) e [prove di integrazione](../../test/monkHand.test.js). Riferimenti per [la tradizione](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#WayofTheOpenHand) e [Santuario](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spells#Sanctuary).

- Con un attacco contrassegnato in scheda, la Tecnica si abilita sui due colpi della Raffica. Le vecchie azioni senza classificazione lasciano la conferma al GM. Alla spinta dopo TS fallito si può scegliere il movimento manuale o spostare il token in linea retta di 1,5, 3 o 4,5 m. Controllare prima ostacoli e casella. Niente reazioni impedisce la spesa e gli avvisi fino alla scadenza.
- Usare Integrità del Corpo in Capacità. Cura 3 PF per livello da Monaco, entro il massimo, con un uso per riposo lungo. Il riposo lungo di gruppo ripristina Tranquillità. La console propone il TS Saggezza con CD del Monaco e il GM decide se cambiare bersaglio. Un attacco del Monaco interrompe la protezione anche quando manca. Rimuoverla per danni o magie ostili risolti fuori console. Riprendere gli inneschi del pannello incantesimi con M6.
- Palmo Tremante richiede un colpo senz’armi. La nuova applicazione sostituisce le precedenti vibrazioni del Monaco. Il tavolo verifica piano e giorni trascorsi prima di risolvere, oppure termina senza effetto. La console mostra la durata in giorni e la CD. Annullare la risoluzione ripristina la condizione e conserva i 3 ki spesi.

### M6 · Via dell’Ombra

Riutilizzare il percorso del [pannello incantesimi](../../src/spell-unified-panel.js) collaudato con il Warlock. Identificare la capacità d’origine, il costo in ki e la caratteristica del monaco, mantenendo separato il lancio ordinario della stessa magia.

- Provare tutte le quattro magie a 2 ki e Illusione Minore gratuita. Per Monaco/Mago con Oscurità anche nel libro, scegliere una fonte per volta, verificare concentrazione, nessun addebito doppio e conservazione della magia manuale.
- Passo dell’Ombra richiede controllo di luce, spazio e distanza di 18 m. Il GM decide la visibilità. Verificare il vantaggio al primo attacco valido prima della fine del turno.
- Per Manto di Ombre distinguere attacco, incantesimo, luce intensa ed effetti d’invisibilità di altra origine. Per Opportunista verificare attaccante diverso dal monaco, bersaglio entro 1,5 m e disponibilità della reazione.

**Esito M6** · Build Owlbear e VTT riuscite. Su 7.604 prove, Owlbear ne supera 7.595 e ne salta 9, VTT ne supera 7.603 e ne salta una. [Prove della Via dell’Ombra](../../test/monkShadow.test.js) e [riferimento di controllo](https://dnd5e.wikidot.com/monk:shadow). In Chrome headless Scurovisione porta il Monaco da 6 a 4 ki senza toccare slot e libro. Annulla ripristina il saldo. Illusione Minore mostra il costo gratuito.

- In Capacità, aprire uno dei cinque lanci di Arti dell’Ombra. Il [pannello](../../src/spell-unified-panel.js) indica la fonte e la CD con Saggezza. Ricontrolla disponibilità e ki alla conferma. Usare il libro per il lancio ordinario. La gestione di concentrazione, aree e bersagli resta quella della singola magia.
- Passo dell’Ombra usa il selettore di casella. Il GM controlla luce, visibilità e spazio libero. Si verificano distanza e azione bonus del Monaco. Il primo attacco in mischia consuma il vantaggio anche se manca. Manto di Ombre termina con attacco o lancio registrato. Rimuoverlo al tavolo se la luce diventa intensa. Il pannello termina anche Tranquillità quando un bersaglio è di parte avversa. Il GM valuta fazioni ambigue ed effetti indiretti.
- Opportunista propone una reazione in mischia contro la creatura colpita da un altro attaccante entro 1,5 m dal Monaco. Il GM sceglie l’attacco nella console. Il consumo della reazione avviene registrando il tiro fuori turno.

### M7 · Via dei Quattro Elementi

Dividere il lavoro in passi verificabili usando [l’elenco delle 17 discipline](Audit-Monaco-2014.md#via-dei-quattro-elementi).

1. **Scelte.** Verificare 2/3/4/5 discipline ai livelli 3/6/11/17, Sintonia all’ingresso, sostituzione ai passaggi ammessi, opzioni fuori soglia e avvisi sulle importazioni.
2. **Dodici lanci.** Collegare ogni identificativo della tabella al percorso M6. Provare costi base da 2 a 6 ki, restrizioni personali, aree, TS, concentrazione e indisponibilità senza risorse. Verificare anche la magia conosciuta tramite un’altra classe.
3. **Potenziamento.** Per le magie idonee dal 5°, controllare il tetto di spesa complessiva di 3/4/5/6 ki ai livelli 5/9/13/17. Provare Mani Brucianti al 4° e al 5°. Tenere distinti i costi extra dei poteri che non lanciano magie. Riferimento secondario alla [tabella dei limiti](https://dnd5e.wikidot.com/monk:four-elements).
4. **Cinque poteri senza lancio.** Gestire separatamente Frusta d’Acqua e Pugno dell’Aria Inviolabile con TS, dadi extra e spostamento. Zanne del Serpente di Fuoco distingue attivazione e spesa per colpo. Per Forma del Fiume Fluente e Sintonia Elementale rendere visibili condizioni, costo e limiti lasciando al GM le modifiche ambientali.

**Esito M7a** · Entrambe le build riuscite. Su 7.607 prove, Owlbear ne supera 7.598 e ne salta 9, VTT ne supera 7.606 e ne salta una. [Prove sui dodici lanci](../../test/monkElementSpells.test.js). In Chrome nel VTT Morsa del Vento del Nord passa da 3 a 4 ki e da uno a due bersagli. Con Monaco 9/Mago 4 e Saggezza +3 la CD è 16. Confermare su un bersaglio lascia 5 ki su 9. Annulla restituisce la spesa e conserva la magia del Mago nel libro.

In Modifica, controllare le scelte segnalate anche sulle importazioni. Dal 6° il GM verifica lo scambio al passaggio di livello, perché la scheda conserva le scelte attuali. In Capacità il pannello propone i soli livelli ammessi. Per Volare, Forma Gassosa e Pelle di Pietra il lancio della disciplina è personale.

**Esito M7b** · Entrambe le build riuscite. Su 7.612 prove, Owlbear ne supera 7.603 e ne salta 9, VTT ne supera 7.611 e ne salta una. La prima esecuzione Owlbear ha fallito A6 bis dell’archivio. Ripetuta l’intera suite a concorrenza 3 senza modifiche, con esito positivo. [Prove](../../test/monkElements.test.js) e [riferimento delle discipline](https://dnd5e.wikidot.com/monk:four-elements:disciplines).

- Per Frusta o Pugno selezionare un bersaglio entro 9 m, spesa, danni totali e TS. Su fallimento indicare Prono e/o movimento consentito, dopo verifica del percorso. In Chrome nel VTT il Pugno con 3 ki, 17 danni e TS fallito ha portato il Monaco da 9 a 6 ki e il bersaglio da 30 a 13 PF, Prono e spostato di 3 m.
- Attivare Zanne durante Attacco. La console applica fuoco e portata ai colpi senz’armi identificati. Il ki per il danno aggiuntivo è facoltativo per ciascun colpo a segno. Per Sintonia e Forma del Fiume, la scheda indica i limiti e l’eventuale spesa. Al tavolo si descrive o si disegna la modifica ambientale.

### M8 · Privilegi superiori e competenze

- Mente Lucida rimuove l’effetto prescelto senza eliminare effetti indipendenti. Purezza del Corpo conserva immunità al veleno e tratta separatamente le malattie. Lingua del Sole e della Luna e Corpo Senza Tempo richiedono indicazioni al tavolo.
- Per Anima Adamantina provare i sei TS al 13° e al 14°, il nuovo tiro dopo fallimento e la spesa di 1 ki una volta. Segnalare gli effetti di competenze già possedute.
- Per Corpo Vuoto distinguere 4 ki per invisibilità e resistenze da 8 ki per Proiezione Astrale personale. Provare scadenza, danno da forza e una seconda fonte di invisibilità.
- Per Perfezione Interiore al 20° verificare un solo recupero di 4 ki quando si tira iniziativa a zero. Provare 1 ki residuo, cambio turno, nuovo round, riapertura del tracker e annullamento. Nessuno di questi eventi deve simulare un nuovo tiro.

**Esito M8** · Entrambe le build riuscite. Su 7.618 prove, Owlbear ne supera 7.609 e ne salta 9, VTT ne supera 7.617 e ne salta una. [Prove sui privilegi](../../test/monkHighLevels.test.js) e [sui promemoria](../../test/reminderResolutionCore.test.js). Tutte le 49 voci PHB hanno almeno una funzione o una scelta. I quattro ausili sono Sintonia, Forma del Fiume, Lingua e Corpo Senza Tempo.

- In Chrome nel VTT, Mente Lucida rimuove Spaventato e lascia Affascinato. Il GM verifica di poter agire e sceglie la fonte. Purezza del Corpo impedisce le nuove malattie identificate, oltre alle difese contro il veleno. Si conservano i danni indipendenti dalla malattia.
- Anima Adamantina aggiunge le competenze mancanti senza sommarle due volte. Nei promemoria di TS indicare il secondo risultato e spuntare la spesa. Per i tiri risolti altrove usare la scheda. In Chrome, da 4 a 3 ki.
- Corpo Vuoto mantiene il comando da 4 ki. Il lancio separato di Proiezione Astrale impone il solo Monaco. Verificato in Chrome da 20 a 12 ki, con ripristino tramite Annulla.
- Il tiro di iniziativa al tavolo va dichiarato da Capacità. Il pulsante di Perfezione Interiore passa da 0 a 4 ki e si disabilita. Anche il comando controlla il saldo. Riaperture, passaggi di turno e modifiche dell’ordine non sono tiri.

### M9 · Xanathar e Tasha

Suddividere in sei sottolotti, ciascuno con prove e commit. Confrontare con il testo italiano i nomi mancanti e le regole segnalate come controverse nell’audit.

| Passo | Perimetro | Prova decisiva |
|---|---|---|
| M9a ✓ | Quattro opzioni di classe di Tasha | Tutte disattivate in origine. Abilitarne una alla volta ai livelli 2/3/4/5. Provare designazione dell’arma, attacco bonus dopo spesa nell’azione, cura a 2 ki e correzione di un mancato con 1–3 ki. |
| M9b ✓ | Maestro Ubriaco | Raffica con bonus di 3 m per il turno, deviazione su bersaglio valido con 1 ki, rimozione dello svantaggio con 2 ki e Raffica superiore con bersagli distinti. |
| M9c ✓ | Kensei | Verificare scelte di armi, Parata Agile, d4 a distanza, Colpo Abile per turno, bonus di 1–3 ki su arma idonea e ritiro di Precisione Infallibile. |
| M9d ✓ | Anima Solare | Distinguere dardo gratuito e due dardi bonus, lancio potenziabile dopo Attacco, esplosione gratuita o potenziata e reazione dello Scudo. |
| M9e ✓ | Misericordia | Provare cura e danno sia isolati sia nella Raffica prima e dopo l’11°. Verificare condizioni e, al 17°, una sola spesa congiunta di 5 ki e uso giornaliero. |
| M9f ✓ | Sé Astrale | Provare Braccia sole, Volto solo, entrambi, Corpo e forma risvegliata. Verificare prerequisiti e formula di Deviare Energia, danno aggiuntivo, CA, portata, tre attacchi, incapacità e scadenza. |

**Esito M9a** · Entrambe le build riuscite. Su 7623 prove, Owlbear ne supera 7614 e ne salta 9, VTT ne supera 7622 e ne salta una. [Prove delle quattro opzioni](../../test/monkTasha.test.js) e [riferimento di controllo](https://dnd5e.wikidot.com/monk). L’audit distingue i 13 record di Tasha importati dalle 4 aggiunte locali. Abilitarle singolarmente in Modifica. I nomi italiani sono etichette di lavoro.

- Arma dedicata si sceglie nell’attacco al termine del riposo. Il GM controlla proprietà e competenza. Solo l’ultima designazione resta attiva.
- Guarigione rapida aggiunge al dado inserito la competenza del personaggio. Recupero di PF e costo di 2 ki condividono Annulla.
- In Chrome nel VTT, Mira focalizzata ha portato il totale da 10 a 16 contro CA 15 con 3 ki. Registrati 6 danni e reso disponibile l’attacco bonus. Senza CA certa il GM decide sull’esito corretto. Il costo è dovuto anche se il colpo continua a mancare.
- Attacco alimentato dal ki richiede un’azione con spesa nel turno corrente. La console riconosce le spese nell’azione Attacco, le discipline, le Arti dell’Ombra a pagamento e la cura. Il bonus si esclude con gli altri del Monaco.

**Esito M9b** · Entrambe le build riuscite. Su 7629 prove, Owlbear ne supera 7620 e ne salta 9, VTT ne supera 7628 e ne salta una. [Prove della tradizione](../../test/monkDrunken.test.js) e [riferimento](https://dnd5e.wikidot.com/monk:drunken-master). La scheda ricorda competenze e costo di rialzarsi. Per Fortuna, scegliere il singolo tiro con svantaggio nella console o nel promemoria. In alternativa usare la scheda per una prova al tavolo.

- Chrome nel VTT, Monaco 17. Fortuna e Raffica portano da 17 a 14 ki. Due colpi sullo stesso avversario chiudono la Raffica. Con cinque bersagli diversi le prove automatiche verificano cinque colpi e una sola Tecnica, con Disimpegno e +3 m fino alla fine del turno.
- Dopo un mancato in mischia, prima di registrarlo, scegliere nella reazione un altro bersaglio visibile entro 1,5 m dal Monaco. Il comando Usa spende il ki e la reazione. Il colpo deviato si registra nella console con i danni effettivi. Per annullare entrambi i passaggi tornare fino alla reazione. Provato in Chrome su tre pedine, con il Monaco rimasto a 30 PF e 5 ki su 6 e la terza pedina passata da 30 a 24 PF.

**Esito M9c** · Entrambe le build riuscite. Su 7634 prove, Owlbear ne supera 7625 e ne salta 9, VTT ne supera 7633 e ne salta una. [Prove del Kensei](../../test/monkKensei.test.js) e [riferimento](https://dnd5e.wikidot.com/monk:kensei). In Modifica → Statistiche scegliere gli strumenti e i tipi di arma, prima mischia e poi distanza. I posti disponibili sono 2, 3, 4 e 5 ai livelli 3, 6, 11 e 17. In Attacchi associare il tipo alle singole armi e segnalare eventuali bonus magici già presenti a tiro e danni.

- Parata Agile usa l’arma da mischia impugnata indicata durante il colpo senz’armi. Il +2 alla CA scade al turno successivo. Se si lascia l’arma, rimuoverlo prima. Tiro del Kensei offre il d4 a ogni colpo a distanza valido, due dadi sul critico. Colpo Abile costa 1 ki nel proprio turno. Precisione Infallibile registra il ritiro sul mancato una volta per turno.
- Affilare la Lama dura dieci round e si sposta su una sola arma alla volta. In Chrome nel VTT il bonus +3 ha portato il ki da 17 a 14 e il tiro da +7 a +10. Con Destrezza e Arti Marziali il tiro è salito a +12. Su 6 danni inseriti la console ne ha applicati 9, da 30 a 21 PF.

**Esito M9d** · Entrambe le build riuscite. Su 7638 prove, Owlbear ne supera 7629 e ne salta 9, VTT ne supera 7637 e ne salta una. [Prove dell’Anima Solare](../../test/monkSun.test.js) e [riferimento](https://dnd5e.wikidot.com/monk:sun-soul). Chrome nel VTT, Monaco 17 con Des e Sag +3. Un Dardo nell’azione Attacco abilita la coppia bonus. Tre colpi da 6 hanno portato il bersaglio da 30 a 12 PF e il Monaco da 17 a 16 ki.

- L’Onda usa Mani brucianti su Saggezza subito dopo Attacco. Il costo totale parte da 2 ki e può arrivare a metà livello da Monaco arrotondata per difetto. L’Esplosione offre quattro importi da 0 a 3 ki, da 2d6 a 8d6. Disegnare la sfera di 6 m entro 45 m, escludere chi ha copertura totale opaca e indicare i TS su Costituzione. Un successo evita il danno.
- La luce dello Scudo parte accesa. La scheda ne traccia lo spegnimento e la riaccensione con azione bonus. L’illuminazione della mappa resta al tavolo. Dopo un colpo in mischia la reazione applica 5 + Saggezza in danni radiosi, comprese le difese. Annulla ripristina insieme reazione e PF.

**Esito M9e** · Entrambe le build riuscite. Su 7643 prove, Owlbear ne supera 7634 e ne salta 9, VTT ne supera 7642 e ne salta una. [Prove della Misericordia](../../test/monkMercy.test.js) e [riferimento](https://dnd5e.wikidot.com/monk:mercy). Chrome nel VTT, Monaco 17. Con un 4 e Saggezza +3, Mano Guaritrice ha portato i PF da 20 a 27 e il ki da 17 a 16.

- Per curare un altro personaggio, selezionarlo sulla mappa e premere Usa selezione. Dal 6° scegliere eventualmente anche una condizione idonea o una malattia registrata. Durante la Raffica si può sostituire un colpo, dall’11° anche entrambi. Il ki della Raffica si spende una volta, anche iniziando con una cura.
- Mano del Dolore richiede un colpo senz’armi a segno. Dal 6° offre Avvelenato fino alla fine del turno successivo del Monaco. Il limite di un uso per turno vale anche sul colpo gratuito di Raffica dall’11°.
- Al 17° il GM conferma la morte entro 24 ore e inserisce il totale di 4d10. La scheda aggiunge Saggezza, rimuove la morte e le cinque condizioni previste. Spende insieme 5 ki e l’uso per riposo lungo. Se manca una risorsa, l’intero comando viene rifiutato.

**Esito M9f** · Entrambe le build riuscite. Su 7648 prove, Owlbear ne supera 7639 e ne salta 9, VTT ne supera 7647 e ne salta una. [Prove del Sé Astrale](../../test/monkAstral.test.js) e [riferimento](https://dnd5e.wikidot.com/monk:astral-self). Volto e Braccia si evocano separatamente per 1 ki ciascuno, oppure insieme per 2 ki in un’unica azione bonus. Al risveglio si spendono 5 ki. Le forme durano 100 round, terminano per incapacità o a 0 PF e sono recuperabili con Annulla.

- All’evocazione delle Braccia scegliere le creature visibili che hanno fallito il TS Des. La scheda verifica i 3 m e applica il totale dei due dadi di Arti Marziali con le difese. Il pugno astrale usa Saggezza, danni da forza e una portata maggiore di 1,5 m nel proprio turno.
- Con Braccia e Volto il Monaco può manifestare il Corpo senza azione. Braccia Potenziate aggiunge un dado a un colpo nel proprio turno. Deviare Energia richiede entrambi gli effetti o il risveglio e riduce i sei tipi ammessi di 1d10 + Saggezza, minimo 1.
- In Chrome nel VTT il risveglio ha portato il ki da 17 a 12 e ha permesso tre attacchi astrali. I tre colpi da 6 hanno portato il bersaglio da 30 a 12 PF. Le prove automatiche verificano +2 alla CA e bloccano il terzo attacco se uno dei tre usa un’arma ordinaria.

### M10 · Collaudo e chiusura

**Esito** · 7652 test per piattaforma. Owlbear ne supera 7643 e ne salta 9, VTT ne supera 7651 e ne salta uno. Entrambe le build riuscite. L’audit trova 160 profili senza discrepanze e le 12 discipline magiche collegate. La suite comune confronta anche 4277 combinazioni PHB. La prova in stanza Owlbear resta prevista prima della pubblicazione.

- [Prove conclusive](../../test/monkCompletion.test.js) per importazione, ritorno alla tradizione, Vista Astrale e comandi del Kensei. In Attacchi, Parata e Affilare rimandano alla scelta dell’arma. Il senso del Volto o del Risveglio copre 36 m anche nel buio magico tramite il servizio dei sensi dove disponibile. Sul tavolo senza visione dinamica il GM usa l’indicazione in scheda.
- [Statistiche](../../test/monkStats.test.js), [attacchi](../../test/monkTurn.test.js) e [incantesimi](../../test/monkElementSpells.test.js) verificano l’ordine con Barbaro, le soglie del Guerriero senza cumulo e il lancio con Saggezza e ki anche per Monaco/Mago.
- Chrome nel VTT di prova, con due personaggi distinti. Mano Guaritrice porta il primo da 10 a 16 PF e da 11 a 10 ki. L’altro resta a 15 PF e 11 ki. Una scena nuova non contiene i due token. Il ritorno alla prima conserva i valori. Il riposo breve senza meditazione lascia 10 ki. Con meditazione, sia breve sia lungo ripristinano 11. La scheda riaperta consente un nuovo uso.
- In una seconda prova Annulla rimuove la reazione e poi ripristina insieme cura e ki. Dopo un nuovo uso la reazione resta spesa durante il turno altrui e torna all’inizio del proprio.

**Criteri di collaudo**

- Ripetere l’audit sui 160 profili e confrontare con M0 usando lo stesso criterio. Elencare le nuove voci introdotte fuori dai JSON e separare le modifiche di classificazione da quelle di comportamento.
- Provare Monaco/Barbaro per CA, Monaco/Guerriero per attacchi e Monaco/Mago per fonti di lancio. Verificare livelli appena sotto e sopra ogni soglia, profilo importato, cambio di tradizione e ripristino delle scelte.
- Ripetere nel VTT i casi con due token, riapertura, riposo breve e lungo, cambio scena, turno, reazione e Annulla. Controllare che la spesa di un personaggio non modifichi quella di un altro e che le azioni annullate non lascino stati attivi.
- Aggiornare [indice](README.md), registro del Monaco e stato dei lotti comuni. Per ogni residuo indicare una prova superata, una decisione manuale motivata oppure un difetto aperto con riferimento al lotto. Chiudere con le due suite, le due build e l’esito delle verifiche per piattaforma.
