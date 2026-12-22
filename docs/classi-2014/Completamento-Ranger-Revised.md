# Ranger Revised · audit UA 2016 e piano RR0–RR10

[Indice](README.md) · [Ranger PHB, Xanathar e Tasha](Completamento-Ranger.md)

**RR0–RR10 completati nel plugin.** La tabella iniziale fotografa la situazione prima degli interventi. Le sezioni dei lotti descrivono il comportamento attuale e le decisioni affidate al GM.

## RR0 · confronto iniziale

Fonte fornita dal tavolo di Curse of Strahd, *Unearthed Arcana — The Ranger, Revised* (2016), pp. 2–8. Il PDF non è distribuito con il plugin. Riscontro iniziale su `8a85f22b`. La classe `ranger-revised` è separata da `ranger` e resta fuori dai totali PHB. Il piano R0–R12 copre solo la seconda.

Il [catalogo](../../data/class-features/ranger_revised_database_finale.json) contiene 20 livelli, 30 privilegi e 15 opzioni in cinque gruppi. I [test iniziali](../../test/rangerRevisedFeatureRuntime.test.js) registrano 43 riferimenti e due ausili (Compagno Animale e Nascondersi in Piena Vista). Questo misura le attivazioni di scheda. Un tiro, una reazione o una regola passiva possono già funzionare altrove.

| PDF | Riscontro prima di RR1 | Lotto |
|---|---|---|
| 2, 4 · Nemico Prescelto e Migliorato | Dati presenti. L’editor PHB restituisce zero scelte UA. Mancano danni a ogni colpo con arma, lingue e vantaggi situazionali. | RR1 |
| 3 · Esploratore Nato | Mancano vantaggio all’iniziativa e nel primo turno contro chi non ha agito, terreno difficile ignorato ovunque e promemoria di viaggio. | RR2 |
| 2–4 · Stili, incantesimi, aumenti | Quattro stili tramite regole comuni, modificatori espliciti da controllare. Slot e Saggezza corretti. Verifica degli incantesimi conosciuti limitata al PHB. Aumenti manuali a 4/8/12/16/19. | RR4, RR10 |
| 4 · Consapevolezza Primordiale | Manca la comunicazione con bestie non attaccate negli ultimi 10 minuti. Dopo un minuto di concentrazione senza slot, il GM deve poter riferire tipo, numero, direzione e distanza per gruppo entro 5 miglia. | RR4 |
| 4–5 · Passo Veloce e Svanire | Scatto e Nascondersi bonus già riconosciuti nella console, ma assenti dal contatore condiviso. Tracce non magiche gestite dal tavolo. | RR9 |
| 4–5 · Nascondersi in Piena Vista | Promemoria. Mancano −10 alla Percezione degli osservatori, fine per movimento anche forzato, caduta prona o rivelazione, prosecuzione se ancora nascosto e immobile. | RR9 |
| 5 · Sensi Ferini e Sterminatore di Nemici | Sensi solo PHB. Bonus Saggezza ai danni con arma, manca alternativa al tiro per colpire, anche su altri attacchi, una volta nel proprio turno contro qualunque nemico. | RR9 |
| 2, 5–8 · Conclavi | Soglie 3/5/7/11/15 corrette. Il contatore concede due attacchi dal 5° anche alla Bestia. | RR3 |
| 5–7 · Bestia | Collegamento di un token senza modifiche alle statistiche. Mancano rituali, iniziativa propria, rimozione Multiattacco, competenza anche a CA e danni, due abilità, tutti i TS, DV/PF, aumenti, condivisione dei nemici e gestione delle difese. | RR7–8 |
| 7 · Cacciatore | Sterminatore di Colossi, Attacco Extra, Elusione e Schivata Prodigiosa supportati. Verificare esecuzione di Uccisore di Giganti e Opporsi alla Marea. Mancano Devastatore dell’Orda, tre Tattiche Difensive e i due Multiattacchi. | RR6 |
| 8 · Profondità | Attacco Extra e cinque incantesimi presenti. Si segue la tabella per Sembrare al 17° (il paragrafo indica 15°). Mancano scurovisione, elusione della scurovisione altrui, +3 m e attacco del primo turno, TS Saggezza, attacco dopo errore e reazione difensiva. | RR5 |

## Piano e criteri di chiusura

| Lotto | Stato | Verifica richiesta |
|---|---|---|
| RR0 | Completato | Audit, indice e [conformità della progressione e dei conclavi](../../test/rangerRevisedUA.test.js) indipendente dai conteggi del generatore. |
| RR1 | Completato | Due liste distinte, lingue, danni +2/+4 per colpo, vantaggi su prove pertinenti e TS solo contro il tipo migliorato. |
| RR2 | Completato | Iniziativa, primo turno per bersaglio, movimento senza sovrapprezzo del terreno difficile e viaggio da un’ora. |
| RR3 | Completato | Attacchi ordinari per conclave ai livelli 4 e 5, anche in multiclasse. Conservare Attacco Coordinato come privilegio distinto. |
| RR4 | Completato | Incantesimi conosciuti e sostituzione per livello, due modalità di Consapevolezza senza slot e senza divulgare token nascosti. |
| RR5 | Completato | Profondità a 3/5/7/11/15. Tre attacchi al primo turno dal 5°, senza d8 né Saggezza all’iniziativa di Xanathar. |
| RR6 | Completato | Prove complete delle undici opzioni del Cacciatore, comprese reazioni, distanze e tiri separati. |
| RR7 | Completato | Creazione, recupero e crescita della bestia con statistiche reversibili e nemici condivisi. |
| RR8 | Completato | Reazione in mischia del compagno che vede il Ranger usare Attacco nel proprio turno, vantaggio ai TS al 7°, Tempesta all’11° e dimezzamento al 15°. |
| RR9 | Completato | Privilegi residui di livello 8–20, attivazione, scadenze e limiti per turno. |
| RR10 | Completato | Regressioni PHB, multiclasse, importazione, salvataggio, ripristino, prove in entrambi gli host e revisione finale della copertura. |

Ogni lotto ha un commit separato con test mirati, suite e build Owlbear e VTT. I controlli in stanza restano distinti dai test automatici.

### RR1 · Nemico Prescelto

L’editor conserva due scelte UA e lingue separate dai dati PHB, anche al cambio di livello. La console aggiunge il bonus alla prima componente dell’arma prima delle difese e lo annota in cronologia. Inserire i danni senza il bonus. Per un tipo assente o ambiguo verificare il tipo sul token. In scheda si possono confrontare due d20 per tracce e ricordi. Per i TS il vantaggio è indicato nelle console quando la fonte è identificata, il tiro resta al tavolo. [Prove RR1](../../test/rangerRevisedEnemy.test.js).

### RR2 · Esploratore Nato

La scheda propone il vantaggio e calcola l’iniziativa da due d20, senza modificare l’ordine. Le console segnalano il vantaggio per ciascun tiro per colpire, anche magico, verso un bersaglio ancora in attesa. Si usa il primo turno nell’ordine del primo round, come per Assassinare. Ingressi tardivi e azioni non registrate sono da valutare al tavolo. Il profilo di movimento ignora il terreno difficile anche magico, mantenendo gli impedimenti indipendenti. Il viaggio da un’ora è un promemoria. [Prove RR2](../../test/rangerRevisedExplorer.test.js).

### RR3 · Conteggio degli attacchi

Dal 5° si contano 1/1 per la Bestia e 1/2, 2/2 per Cacciatore e Profondità se Attacco Extra è abilitato. Una seconda classe può concedere un limite superiore. Senza conclave il livello UA da solo non dà il secondo attacco. La reazione della Bestia è gestita in RR8 e il colpo di apertura delle Profondità in RR5. [Prove RR3](../../test/rangerRevisedAttacks.test.js).

### RR4 · Magia e Consapevolezza

Il libro usa le liste già disponibili per il Ranger, senza aggiunte opzionali di Tasha. Al passaggio di livello scegli la sostituzione prima di salvare. Nella scheda GM conferma l’azione sulla bestia selezionata o il minuto ininterrotto. Nessuno slot. Il rapporto locale raggruppa per tipo, direzione e distanza approssimata, con il nord in alto. Seleziona un gruppo per isolarlo e integra le creature fuori scena. Tempi e intenzioni sono confermati al tavolo.

### RR5 · Cacciatore delle Profondità

La console distingue il colpo di apertura e la Raffica dopo un mancato nel proprio turno. Scurovisione 27 m oppure +9 m alla specie, nota su luce fioca e oscurità, +3 m al primo turno e competenza nei TS Saggezza. La Schivata usa il flusso di Schivata dell’Ombra, da dichiarare prima di conoscere l’esito. Nessun d8 o bonus Saggezza all’iniziativa.

### RR6 · Cacciatore

Le opzioni UA usano i controlli del Cacciatore per attacchi, reazioni e difese, conservando l’identificativo del conclave. Per Raffica scegli il centro una volta, poi risolvi separatamente ogni bersaglio. La console verifica distanze e duplicati. Conferma al tavolo visuale, taglia non registrata e munizioni.

### RR7 · Legame del Compagno

Seleziona un token bestia predisposto dal GM, con PF, modificatori e attacchi originali. Nel privilegio Compagno Animale conferma il rituale e scegli due abilità. La bestia ha iniziativa propria. Il legame aggiorna CA, competenza, attacchi, danni, TS, nemici, DV e PF massimi senza curare. Per i DV extra inserisci i tiri o usa la media arrotondata per eccesso. Registra i punteggi originali per assegnare gli aumenti. Specifica la caratteristica degli attacchi, verifica al tavolo gli attacchi con caratteristica diversa, i modificatori speciali e le abilità stampate. Multiattacco resta nel documento originale, escluso dalla console. Per il ritorno in vita si usa il massimo dei PF, come per il compagno primordiale. Tempi e costi sono confermati dal GM. Per un ex compagno sciogli il legame corrente, ricollega il suo token o una ricostruzione e usa il recupero da 25 mo. I legami precedenti a RR7 si aggiornano dal pannello Crescita.

### RR8 · Combattimento della bestia

Registra Attacco sulla console del Ranger, poi seleziona Attacco Coordinato in quella della bestia. Il sistema ricontrolla legame, turno, attacco, portata e reazione. Il GM conferma la visuale. Dal 7° i TS indicano il vantaggio condizionale. All’11° risolvi Tempesta un bersaglio per volta. Al 15° il dimezzamento usa la reazione Schivata Prodigiosa della bestia. Per un token alleato abilita le proposte di reazione dei PNG. [Prove con la console e annullamento](../../test/rangerRevisedAnimalTurn.test.js).

### RR9 · Privilegi di livello 8–20

Passo Veloce e Svanire impegnano l’azione bonus. Svanire ricorda la regola sulle tracce. Nascondersi in Piena Vista richiede di confermare l’immobilità per l’intero turno. In scheda il GM può confrontare la Percezione ridotta di 10 con la Furtività invariata. Il beneficio prosegue se si resta nascosti e immobili e cessa con movimento rilevato, caduta prona o perdita di Nascosto. Il GM rimuove Nascosto in caso di scoperta. Sensi Ferini usa le indicazioni di attacco e la ricerca locale degli invisibili entro 9 m. Sterminatore offre un’unica scelta fra tiro per colpire e danni, contro qualsiasi tipo, una volta nel proprio turno. [Prove sui privilegi avanzati](../../test/rangerRevisedHigh.test.js).

### RR10 · Verifica finale e uso al tavolo

I [test di completamento](../../test/rangerRevisedCompletion.test.js) verificano 60 profili di livello e conclave, le 45 voci distinte, i quattro stili, le soglie degli aumenti, il passaggio al PHB, una scheda con livelli da Mago e il ripristino degli stessi token. Le [indicazioni in scheda](../../src/rangerRevisedNotes.js) spiegano dove usare ciascun privilegio. I cinque gruppi di scelte segnalano opzioni mancanti o in eccesso. Il GM può salvare in deroga.

| Ambito | Cosa verifica il plugin | Cosa resta al tavolo |
|---|---|---|
| Classe | Scelte, bonus, turni, slot e conteggio degli incantesimi. | Verificare i modificatori espliciti delle schede importate. Applicare gli aumenti in Statistiche o scegliere il talento. Controllare l’attribuzione degli incantesimi condivisi. |
| [Profondità](../../test/rangerRevisedDeep.test.js) | Scurovisione, movimento iniziale, attacchi, TS e reazione. | Giudicare la luce, la possibilità di nascondersi e la visuale. Sembrare segue la tabella al 17°. |
| [Cacciatore](../../test/rangerRevisedHunter.test.js) | Undici opzioni, colpi, distanze, reazioni e difese. | Indicare il centro e i bersagli di Raffica, confermare i dati mancanti e le munizioni. |
| [Bestia](../../test/rangerRevisedBond.test.js) | Crescita e attacchi sul token collegato, reazione e annullamento. | Approvare la bestia, gestire costi, tempi, caratteristiche particolari e visuale. Su una nuova mappa con identificativi diversi ricontrollare il legame. |

Le verifiche automatiche coprono le due configurazioni Owlbear e VTT con suite e build separate. In Chrome senza interfaccia sono stati provati i controlli locali di nemici, prove, iniziativa, crescita e Consapevolezza. La prova in stanza resta distinta. Prima della partita, su una scena di prova, aprire la scheda come GM e verificare con un giocatore il rapporto riservato, lo spostamento forzato del Ranger nascosto, le proposte di reazione e il ripristino del compagno. Nessuna modifica alle scene della campagna.

### Caso di controllo a Barovia

Con non morti al 1° e immondi al 6°, due colpi con arma contro non morti valgono +4 danni totali prima del 6° e +8 dal 6°, prima delle resistenze. Il vantaggio ai TS contro poteri e incantesimi riguarda gli immondi soltanto. Un tipo sconosciuto non prova che il bersaglio sia un nemico prescelto.
