# Piano: l'archivio degli attori

28 novembre 2026. Piano, poi applicato a lotti: gli esiti sono nelle sezioni «Esito di A…».

Segue [STUDIO_ARCHIVIO_ATTORI.md](STUDIO_ARCHIVIO_ATTORI.md). Le decisioni D1–D6 di quello studio sono prese:
la casa dei dati è un archivio online su un server dell'utente, raggiungibile dai suoi due computer; nel
browser resta una copia di lavoro. R0 e R1 sono fatti. La prova di raggiungibilità del server è passata.

## In breve

Oggi un personaggio ha tante copie alla pari. Il piano gli dà una casa sola e tre regole:

1. **Tra le scene comanda l'archivio.** All'apertura di una scena i token prendono dall'archivio scheda, PF e
   stato di gioco.
2. **Dentro la scena comanda il token**, come oggi. Ogni cambio sul token viene copiato nell'archivio.
3. **Tra i due computer comanda il server.** Ogni computer lavora sulla sua copia e la allinea al server.

Le regole 1 e 2 sono quelle che già valgono per i PF (`actorVitalsStore.js`) e, da R1, per le schede. Il piano
le estende allo stato di gioco e sposta i dati dalla stanza e dal `localStorage` all'archivio.

## Cosa contiene

Una voce per attore, trovata con `actorProfileId`, dentro una stanza (una stanza è una campagna).
Ogni voce ha tre sezioni, ognuna con il suo numero di revisione:

| Sezione | Contenuto | Quanto spesso cambia |
| --- | --- | --- |
| Scheda | il profilo di oggi: CA, tiri salvezza, classi, talenti, incantesimi, azioni rapide, forme | di rado |
| PF | PF e PF massimi di base, come li tiene oggi `actorVitals` | a ogni colpo |
| Stato | slot e risorse di classe e dei talenti, PF temporanei, tiri salvezza contro la morte (D3) | a ogni turno |

Le sezioni separate servono a due cose: una scrittura dei PF non riscrive la scheda, e un conflitto su una
sezione non tocca le altre.

A parte stanno le **schede senza identità**: gli statblock dei mostri (D5) e le schede mai collegate a un attore,
trovate per chiave (nome o immagine) come oggi. Un mostro non è un attore: i suoi
omonimi condividono lo statblock, mai i PF.

Restano sul token e non entrano nell'archivio: pill, concentrazione, incantesimi attivi, capacità accese come
l'Ira, iniziativa, quota. I PF temporanei arrivano nella scena dopo senza la pill che li aveva dati.

## Dove sta

| Posto | Cosa tiene | Chi lo usa |
| --- | --- | --- |
| **Server** | l'archivio di ogni stanza, con le revisioni | i due computer del GM |
| **Browser del GM** (IndexedDB) | una copia di lavoro dell'archivio e la coda delle scritture non ancora inviate | tutte le pagine del plugin, in lettura e scrittura |
| **Token** | scheda, PF e stato della creatura in quella scena | tracker, console, giocatori |
| **Stanza** | la copia compressa delle schede del gruppo (D4), come oggi | un computer senza server raggiungibile; i giocatori, come ripiego |

IndexedDB è già usato per Cronologia e journal (ARCH-009). Una scrittura è una transazione: due pagine che
scrivono insieme non si cancellano a vicenda, e questo toglie il difetto P3 senza un processo in più.

## Come si allineano

**Token e archivio.** Lo fa lo sfondo del GM.

- Scena aperta: prima scarica le novità dal server, poi confronta ogni token collegato con l'archivio. Scheda:
  il token ricorda la revisione da cui è stato scritto, e se l'archivio è più avanti lo riallinea (è R1b, con
  la revisione al posto dell'orologio). PF e stato: vale l'archivio, una volta per token e per scena, come
  oggi per i PF.
- Durante la scena: ogni cambio di PF o di stato sul token va nell'archivio. Un salvataggio dalla scheda scrive
  archivio e token.

**Browser e server.**

- Ogni scrittura va subito nella copia di lavoro e in coda. La coda parte subito per la scheda e dopo due
  secondi di quiete per PF e stato, così un combattimento non manda una richiesta a ogni colpo.
- Il browser manda la revisione da cui è partito. Se il server ne ha una più nuova, rifiuta e restituisce la
  sua.
- Le novità si scaricano all'avvio, a ogni scena aperta e quando la finestra torna in primo piano.

**Conflitti.** Possono nascere solo da scritture rimaste in coda su un computer mentre l'altro cambiava la
stessa sezione dello stesso personaggio. Il GM è uno solo, quindi è raro. Proposta: vale il server, la scrittura
in coda si scarta e il GM riceve un avviso con il nome del personaggio e la sezione.

**Server giù.** Il plugin lavora sulla copia di lavoro e tiene le scritture in coda. Il GM lo vede nelle
Opzioni e riceve un avviso una volta per sessione.

## Il server

- Un solo script, senza database: un file per stanza in una cartella fuori da quella pubblicata, scritto con
  rinomina atomica e con un blocco durante la scrittura.
- Tre chiamate: leggi le voci cambiate dopo un certo punto, scrivi una sezione, cancella una voce.
- Una chiave lunga nell'intestazione di ogni richiesta. Sta in un file fuori dalla cartella pubblicata e,
  nel browser, nel `localStorage` di ogni computer. Mai nei metadata della stanza, mai nel repository.
- Origini ammesse: solo il plugin. Limiti di dimensione per richiesta e per stanza.
- I giocatori non lo chiamano mai: leggono dai token.

Su questo computer non c'è PHP: lo script si prova sul server, con un programma del repository che fa le
chiamate vere e controlla le risposte.

## I lotti

Ogni lotto si prova da solo e lascia il plugin funzionante. Fino ad A3 i dati stanno dove stanno oggi.

| Lotto | Cosa | Tocca | Rischio |
| --- | --- | --- | --- |
| **A0** | L'archivio di lavoro in IndexedDB e la sua interfaccia. Nessuno lo usa ancora | file nuovi | basso |
| **A1** | Le schede leggono e scrivono l'archivio di lavoro invece di `…/initiativeCards/local`. Il vecchio `localStorage` si legge una volta, per portare dentro ciò che c'è. Statblock dei mostri compresi. La stanza si scrive come oggi | `initiativeCards.js` | medio-alto: passa di qui ogni lettura e scrittura di scheda |
| **A2** | Lo script del server e il programma che lo prova | file nuovi, fuori dal plugin | medio: è esposto a Internet |
| **A3** | Sincronizzazione delle schede con il server. In Opzioni: indirizzo, chiave, stato, «Prova il collegamento» | file nuovi, Opzioni, sfondo | medio |
| **A4** | I PF passano dall'archivio: `actorVitals` usa l'archivio al posto del suo `localStorage` | `actorVitalsStore.js` | alto: è la sincronizzazione dei PF |
| **A5** | Lo stato di gioco (D3): token → archivio durante la scena, archivio → token all'apertura | sfondo, `classFeatureState`, PF temporanei, tiri salvezza contro la morte | alto: scritture sui token all'apertura della scena |
| **A6** | Esporta e importa l'archivio su file. Avvisi: server non raggiungibile, scritture in coda, conflitto | Opzioni | basso |
| **A7** | Pulizia: via le vecchie copie locali; la stanza tiene solo le schede del gruppo, e il loro budget cresce | budget della stanza, `hpMemory` solo per i token mai collegati | medio |

Dopo A3 le schede sono le stesse sui due computer. Dopo A5 slot, risorse e PF temporanei seguono il
personaggio da una scena all'altra.

**Interruttore.** Come per ARCH-009, l'archivio si accende e si spegne per browser finché non è provato in
stanza. Spento, il plugin usa le strade di oggi.

**AGENTS.md.** A1, A4 e A5 toccano la riconciliazione dei metadata, e A4 e A5 stanno sulla sincronizzazione
dei PF. Per ognuno, prima di scrivere codice: funzioni esatte, patch prevista e rischi. `initiativeList.js` non
entra nel piano.

## Decisioni

| # | Domanda | Proposta |
| --- | --- | --- |
| E1 | L'archivio è per stanza: una stanza, una campagna | **sì**. Un PG portato in un'altra stanza passa dal file (A6) |
| E2 | Dentro la scena comanda il token, tra le scene l'archivio | **sì**: è la regola di oggi per i PF, e AGENTS.md la chiede |
| E3 | Tre sezioni con revisioni separate: scheda, PF, stato | **sì** |
| E4 | In un conflitto vale il server; la scrittura in coda si scarta con un avviso | **sì**. Niente schermata di confronto: il caso è raro |
| E5 | Lo script del server sta nel repository, senza chiave e senza indirizzo | **sì**, in una cartella sua |
| E6 | PF e stato partono verso il server dopo due secondi di quiete | **sì** |
| E7 | Ordine: prima le schede fino al server (A0–A3), poi PF e stato (A4, A5) | **sì**: il collegamento si prova sui dati più semplici, e le schede sono il primo guaio segnalato |
| E8 | Alla fine la stanza tiene solo le schede del gruppo; le copie di PF nella stanza si tolgono | **sì**, in A7, dopo la prova in stanza di A4 |
| E9 | Un interruttore per browser finché non è provato | **sì** |

**Esito (28 novembre 2026).** L'utente ha approvato E1–E9 come proposte.

## Cosa non so ancora

- **Il peso dello stato di gioco** per personaggio: da misurare all'inizio di A5.
- **Gli eventi dello stato di gioco.** Lo sfondo oggi ascolta i cambi dei PF. Per risorse, PF temporanei e
  tiri salvezza contro la morte va visto se il canale degli eventi li distingue già o va esteso.
- **Il ritorno dal router in IPv4** e la build locale: non provati nella prova di raggiungibilità.
- **La revisione sul token.** Va deciso in A1 come il token ricorda da quale revisione è stato scritto senza
  cambiare forma alle schede che ci sono già.

## Esito di A0 (28 novembre 2026)

Due file nuovi, che nessuna parte del plugin usa ancora:

- `src/actorArchiveCore.js`, puro: la voce con le sue sezioni e revisioni.
  - `withLocalActorArchiveSection`: una scrittura di questa copia; tocca solo la sua sezione e la mette in coda.
    Lo stesso valore scritto di nuovo non cambia niente.
  - `withServerActorArchiveSection`: ciò che arriva dal server. Una revisione più nuova vale, anche su una
    scrittura in coda (E4), e in quel caso segnala il conflitto.
  - `withAcknowledgedActorArchiveSection`: il server ha accettato; la sezione esce dalla coda solo se nel
    frattempo non è stata riscritta.
  - `pendingActorArchiveSections`: la coda. Non c'è un archivio a parte per le scritture da inviare: sono le
    sezioni segnate `dirty`.
- `src/actorArchiveStore.js`: la copia di lavoro in IndexedDB, database `….actor-archive`, un indice per stanza.
  Ogni scrittura è una transazione che legge la voce, la cambia e la riscrive. L'interruttore
  (`actorArchiveEnabled`, E9) parte spento.

**Test:** sette in `test/actorArchive.test.js`. Suite completa verde, 6.648 test; build riuscita in una cartella
temporanea.

**Cosa i test non provano:**

- Due pagine diverse che scrivono insieme. Lì conta la garanzia di IndexedDB, che esegue una dopo l'altra le
  transazioni di scrittura sullo stesso archivio. Il finto IndexedDB dei test non la riproduce: va provato nel
  browser vero con A1.
- Il browser vero in generale: A0 è provato solo con il finto IndexedDB.

Alla prima corsa della suite quattro test di `test/embersMatchedVisualSceneEpoch.test.js` sono falliti; da soli
e alla seconda corsa passano. Dipendono dai tempi e non toccano questi file.

## A1: la patch prevista

Scritta prima del codice, come chiede AGENTS.md. L'utente ha detto di procedere: l'esito è più sotto.

### Dove passa oggi la copia locale

Solo in `src/initiativeCards.js`, in due funzioni. Tutto il resto del plugin passa da loro.

| Funzione | Cosa fa con la copia locale |
| --- | --- |
| `readInitiativeCardRegistry` | legge il `localStorage` e lo unisce al registro della stanza |
| `updateRoomCards` | legge il `localStorage`, applica la modifica, riscrive **tutto** il `localStorage`, poi scrive la stanza |

Il registro è una mappa da chiave (`asset:<immagine>` o nome) a voce. Ricerca, unione, alias e codifica per la
stanza lavorano su quella mappa, e A1 non li tocca.

### Cosa cambia

Con l'interruttore acceso, quelle due funzioni usano l'archivio di lavoro della stanza. Spento, non cambia
niente.

- **Lettura.** Il registro diventa l'unione di tre fonti: il vecchio `localStorage`, l'archivio di questa
  stanza e il registro della stanza. Vince la voce più recente, come oggi.
- **Scrittura.** Vanno nell'archivio solo le voci che la scrittura ha cambiato, più quelle che la stanza ha già
  e l'archivio no. È la regola del 7 novembre per la stanza (D1): l'archivio di una stanza contiene le schede
  usate in quella stanza, non quelle di altre campagne.
- **La stanza** si scrive come oggi, con lo stesso budget e lo stesso avviso.

Un file nuovo, `src/initiativeCardArchiveCore.js`, puro, traduce tra il registro e le voci dell'archivio:

| Voce del registro | Voce dell'archivio |
| --- | --- |
| con `actorProfileId` | una voce per attore: la scheda più recente e l'elenco delle sue chiavi |
| senza identità (statblock di un mostro, scheda mai collegata) | una voce per chiave, come oggi |

Per questo il secondo tipo di voce di A0 cambia nome: da «statblock» a «scheda per chiave». A0 non è ancora
committato.

### Due scelte prudenti

- **Il vecchio `localStorage` resta in lettura e, per ora, anche in scrittura.** Finché l'archivio è in prova
  si scrivono tutti e due. Così spegnere l'interruttore non fa perdere niente. La scrittura doppia si toglie
  in A7.
- **Niente import in blocco.** Il vecchio `localStorage` contiene le schede di tutte le stanze e non dice di
  quale sono. Una scheda entra nell'archivio di una stanza quando viene usata lì.

### Cosa A1 toglie e cosa no

- **Toglie P3 per la copia locale:** due pagine che salvano due personaggi diversi scrivono due voci diverse,
  ognuna nella sua transazione. Oggi la seconda riscrive tutto il registro e cancella la prima.
- **Toglie P8 per le schede:** niente più tetto del `localStorage`, e una scrittura fallita dà un avviso al GM.
- **Non toglie P3 per la stanza:** la chiave della stanza si scrive ancora intera. Conta meno, perché la stanza
  diventa un ponte.
- **Due pagine sullo stesso personaggio:** vale ancora l'ultima scrittura.

### Rimandato

Il segno della revisione sul token passa ad A3. Senza server le revisioni sono tutte a zero, e l'ordine resta
quello di oggi, per data.

### Rischi

| Rischio | Come lo tengo |
| --- | --- |
| Ogni lettura e scrittura di scheda passa da qui | l'interruttore parte spento: il percorso di oggi resta intatto finché non lo accendi |
| Cicli tra token, archivio e stanza | A1 non aggiunge scritture sui token né sulla stanza; cambia solo dove sta la copia locale |
| IndexedDB non disponibile o bloccato | si ricade sul `localStorage`, con un avviso |
| Lettura più lenta: una richiesta a IndexedDB a ogni lettura del registro | misuro al banco; le letture sono all'apertura di una scheda e all'ingresso in iniziativa, non a ogni colpo |
| I giocatori | il loro browser ha l'interruttore spento e legge dai token, come oggi |

PF, turni, ordine d'iniziativa e barre sulla mappa non sono toccati. `initiativeList.js` non è toccato.

### Test

- il traduttore, puro: registro → voci e ritorno, chiavi che passano da una voce per chiave a una per attore;
- nell'impalcatura dei test di salvataggio, con l'interruttore acceso e il finto IndexedDB:
  - un salvataggio scrive la voce dell'attore e il vecchio `localStorage`;
  - una scheda di un'altra stanza si legge dal vecchio `localStorage` ma entra nell'archivio solo se usata;
  - due pagine che salvano due personaggi non si cancellano;
  - con l'interruttore spento l'archivio non viene nemmeno aperto;
- tutti i test di oggi verdi a interruttore spento.

### Come si prova in stanza

L'interruttore si accende dalla console del browser, nel contesto `background.html`. Un comando in Opzioni
arriva con A3.

## Esito di A1 (28 novembre 2026)

Fatto come previsto sopra. Non committato: l'utente vuole un commit solo alla fine dell'implementazione.

- `src/initiativeCardArchiveCore.js`, nuovo e puro: `initiativeCardRegistryFromArchive` e
  `initiativeCardArchiveWrites`.
- `src/initiativeCards.js`: `readInitiativeCardRegistry` unisce anche l'archivio della stanza;
  `updateRoomCards` scrive nell'archivio le voci cambiate e quelle che la stanza ha e l'archivio no. Con
  l'interruttore spento le due funzioni fanno ciò che facevano.
- `src/actorArchiveCore.js`: il secondo tipo di voce ora è `card-key`, una scheda senza identità trovata per
  chiave. Gli id arrivano a 1.024 caratteri, perché una chiave può essere l'indirizzo di un'immagine.
- Una voce di attore tiene la scheda scritta per ultima e fino a dodici chiavi, le più recenti per prime.
- Togliere un personaggio dalla stanza dal pannello «Giocatori» non lo toglie dall'archivio, come oggi non lo
  toglie dalla copia locale.
- Se l'archivio non si legge o non si scrive, vale la copia di prima e il GM riceve un avviso, una volta per
  pagina.

**Test:** cinque del traduttore in `test/initiativeCardArchiveCore.test.js` e cinque d'integrazione («A1») in
`test/initiativeCardSaveTransportRegression.test.js`. Suite completa verde, 6.658 test; build riuscita in una
cartella temporanea.

**Nel browser vero**, con il server di sviluppo e l'IndexedDB di Chrome:

- due connessioni che scrivono insieme tre sezioni dello stesso attore: restano tutte e tre;
- due connessioni che incrementano lo stesso contatore cinquanta volte ciascuna: il contatore arriva a 100.
  È la garanzia su cui poggia il piano, e il finto IndexedDB dei test non la riproduce;
- elenco per stanza, coda, una chiave di 600 caratteri, cancellazione.

**Non provato:** A1 dentro Owlbear, con le pagine vere del plugin. La misura della lettura al banco non è
stata fatta.

### Prova in stanza di A1

1. Nella console, contesto `background.html`:
   `localStorage.setItem("com.thebigpicture.initiative/actor-archive", "1")`, poi ricarica la pagina di Owlbear.
2. Apri e salva la scheda di due PG. Non deve comparire l'avviso «Archivio delle schede non disponibile».
3. Apri una scena con un token di uno dei due preparato prima: la scheda è quella nuova (R1b, ora anche
   dall'archivio).
4. Per vedere l'archivio, nella stessa console:
   `indexedDB.open("com.thebigpicture.initiative.actor-archive").onsuccess = (e) => e.target.result.transaction("records").objectStore("records").getAll().onsuccess = (r) => console.log(JSON.stringify(r.target.result.map((v) => [v.kind, v.name, Object.keys(v.sections)])))`
   Deve elencare i due PG come `actor`.
5. Per spegnere: `localStorage.removeItem("com.thebigpicture.initiative/actor-archive")` e ricarica. Le schede
   restano quelle di prima, perché la vecchia copia è stata scritta lo stesso.

## La prova in stanza di A1 (28 novembre 2026)

L'utente ha acceso l'interruttore e ha salvato delle schede con la build locale. Nel log della console non c'è
l'avviso «archivio di lavoro», quindi l'archivio non ha dato errori. Il contenuto dell'archivio non è stato
ancora letto (passo 4 della prova).

Il log mostra invece la stanza al limite: 14.480 byte su 14.500. Alle schede sono stati chiesti 3.136 byte e ne
sono stati scritti 2.456: una parte delle schede è già fuori dalla stanza. È il caso per cui l'archivio esiste.

## Esito di A2 (28 novembre 2026)

Il protocollo, in breve. Un solo indirizzo, la stanza nella query, la chiave nell'intestazione `X-TI-Key`.

| Chiamata | Risposta |
| --- | --- |
| `GET ?ping=1` | il saluto, con il numero del protocollo |
| `GET ?room=R&since=N` | le voci scritte dopo il punto N, dalla più vecchia, e il contatore della stanza |
| `PUT ?room=R` con una sezione e la revisione di partenza | 200 con la nuova revisione, oppure 409 con la sezione del server |
| `DELETE ?room=prova-…` | cancella una stanza di prova, e solo quella |

Due scelte fatte scrivendolo:

- **Il valore viaggia come testo JSON** e il server lo conserva com'è, senza leggerlo. In PHP un oggetto vuoto
  riletto e riscritto torna come lista vuota: il plugin vedrebbe un valore diverso dal suo e segnalerebbe un
  conflitto falso.
- **Una scrittura rimandata non conta due volte.** Se la risposta si perde e il plugin rimanda la stessa
  scrittura, il server risponde con la revisione che le aveva già dato.

Il protocollo non cancella voci: una sezione svuotata si scrive con valore nullo.

File:

- `server/archive/archivio.php`: lo script. Nessuna chiave e nessun indirizzo: stanno in un file di
  configurazione fuori dalla cartella pubblicata, il cui percorso si scrive nella copia installata.
- `server/archive/config.esempio.php` e `server/archive/LEGGIMI.md`: configurazione d'esempio e installazione.
- `test-support/archiveServerReference.js`: lo stesso server in JavaScript, in memoria. Serve ai test e sarà il
  server dei test di A3.
- `scripts/archiveServerCheckCore.mjs` e `scripts/check-archive-server.mjs`: quindici controlli da lanciare
  contro il server vero. Lavorano in una stanza `prova-…` e la cancellano.

**Test:** quattro in `test/archiveServerCheck.test.js`. Il riferimento passa i quindici controlli; i controlli
scoprono un server che ignora la revisione, che perde gli oggetti vuoti o che accetta ogni chiave; lo script PHP
dichiara gli stessi limiti e le stesse sezioni. Suite completa verde, 6.662 test. Il programma è stato provato
anche contro un server HTTP vero in locale: esito giusto, chiave sbagliata, server spento.

**Sul server vero (28 novembre 2026).** Lo script è installato sul server dell'utente e passa tutti e quindici
i controlli, cancellazione della stanza di prova compresa, senza correzioni. Il controllo con le date in
millisecondi passa: il PHP del server lavora con interi a 64 bit. A2 è chiuso.

Cosa ha insegnato l'installazione, riportato in `server/archive/LEGGIMI.md`:

- a PHP serve un profilo che possa leggere sia la cartella dello script sia quella dei dati (`open_basedir`);
- `config.php` va salvato senza BOM: un BOM in testa a un file incluso esce prima delle intestazioni e le rompe.

## A3: la patch prevista

Scritta prima del codice. L'utente ha detto di procedere.

### I pezzi

| Pezzo | File | Cosa fa |
| --- | --- | --- |
| Configurazione | `src/actorArchiveConfig.js`, nuovo | indirizzo e chiave del server nel `localStorage` di questo browser; solo `https`, chiave di almeno 32 caratteri |
| Motore | `src/actorArchiveSync.js`, nuovo | scarica le novità dal punto dell'ultima volta, poi invia le sezioni in coda; non sa niente di Owlbear |
| Servizio | `src/actorArchiveSyncRuntime.js`, nuovo | nello sfondo del GM decide quando sincronizzare e avvisa il GM |
| Pannello | `src/actorArchivePanel.js` e una sezione in `options-modal.html` | interruttore, indirizzo, chiave, «Salva e prova», stato |
| Aggancio | `src/background.js`, `src/initiativeCards.js` | lo sfondo monta il servizio; una scrittura di scheda lo avvisa che c'è da inviare |

Il pannello è fuori dallo schema delle opzioni e dal suo «Salva», come il pannello «Giocatori»: scrive subito, in
questo browser.

### Quando sincronizza

All'avvio, a ogni scena aperta, quando una pagina del plugin scrive una scheda, quando cambia la configurazione,
quando torna la rete, e ogni trenta secondi finché resta qualcosa in coda dopo un errore.

Se dal server arrivano schede nuove, lo sfondo riallinea subito i token della scena (è R1b).

### Una correzione a E4, per le schede

E4 dice: in un conflitto vale il server. Per le schede non regge da sola. Il registro, i token e la stanza
ordinano già le schede per data: la versione scartata dall'archivio resterebbe sul token e nella vecchia copia
locale, con una data più recente, e tornerebbe fuori alla prima apertura della scheda. L'avviso «vale quella
del server» direbbe una cosa falsa.

Per le schede quindi **in un conflitto vale la scheda con la data più recente**. Se è quella locale, resta in
coda e sale al server sopra l'altra; se è quella del server, la locale si scarta con l'avviso. Per PF e stato
(A4, A5) resta E4.

Il limite è l'orologio dei due computer: uno sfasamento conta solo se le due modifiche sono a pochi secondi
l'una dall'altra.

### La prima sincronizzazione

Il computer che sincronizza per primo carica le sue schede. Il secondo scarica quelle, e per i personaggi che
ha anche lui tiene la versione con la data più recente.

### Rimandato

Il segno della revisione sul token. Con le schede ordinate per data non serve ad A3; si rivede in A7.

### Rischi

| Rischio | Come lo tengo |
| --- | --- |
| La chiave nel browser | sta nel `localStorage` del plugin su ogni computer del GM; non va nei metadata della stanza né nei log |
| Chiamate a un indirizzo sbagliato | solo `https`, e solo all'indirizzo scritto dal GM |
| Server lento o giù | la sincronizzazione è fuori dal percorso delle schede: non blocca aperture né salvataggi; le scritture restano in coda |
| Scritture sui token | solo il riallineamento di R1b, già provato; nessuna scrittura nuova |
| Giocatori | il servizio parte solo per il GM, con interruttore acceso e server configurato |

PF, turni, ordine d'iniziativa e barre sulla mappa non sono toccati. `initiativeList.js` non è toccato.

## Esito di A3 (28 novembre 2026)

Fatto come previsto sopra, non committato.

- `src/actorArchiveConfig.js`: indirizzo e chiave nel `localStorage` di questo browser, e l'esito dell'ultima
  sincronizzazione. Solo `https` (in chiaro solo verso questo stesso computer, per lo sviluppo).
- `src/actorArchiveSync.js`: un giro di sincronizzazione. Prima legge dal server ciò che è cambiato dall'ultima
  volta, poi invia la coda. Non lancia mai un errore: se il server non risponde, tutto resta in coda.
- `src/actorArchiveSyncRuntime.js`: il servizio nello sfondo del GM, con gli avvisi.
- `src/actorArchivePanel.js` e la sezione «Archivio degli attori» in `options-modal.html`: interruttore,
  indirizzo, chiave, «Salva e prova», stato. Salva solo se il server risponde con quella chiave. Una chiave
  salvata non viene più mostrata.
- `src/actorArchiveStore.js`: il punto di lettura per stanza (versione 2 del database) e il canale con cui una
  pagina avvisa lo sfondo che c'è da inviare.
- `src/actorArchiveCore.js`: `withRebasedActorArchiveSection`, per una sezione locale che resta in coda sopra
  una revisione del server.
- `src/background.js` e `src/initiativeCards.js`: l'aggancio.

Casi coperti dal motore, oltre al giro normale:

- la risposta a una scrittura si perde: al giro dopo la scrittura è già sul server e non conta due volte;
- il server ha perso i dati: ciò che è in coda sale di nuovo come scrittura nuova;
- chiave sbagliata o server giù: niente si perde, il GM è avvisato una volta e si riprova ogni trenta secondi.

**Limite noto:** se il server perde i dati, le sezioni già accettate e non più in coda non risalgono da sole.
Si ripristina la copia di riserva dei dati del server, oppure si risalva la scheda.

**Test:** sette in `test/actorArchiveSync.test.js`, con due computer finti e il server di riferimento. Suite
completa verde, 6.669 test; build riuscita in una cartella temporanea.

**Nel browser vero**, con il server di sviluppo e il server di riferimento su una porta locale:

- il pannello rifiuta indirizzo non `https`, chiave corta, chiave sbagliata e server spento, senza salvare;
- con indirizzo e chiave giusti salva, svuota il campo della chiave e mostra lo stato;
- il servizio, con l'IndexedDB e il `fetch` di Chrome, ha inviato una scheda al server e lo stato è diventato
  «a posto. Niente in coda».

**Non provato:** dentro Owlbear, contro il server vero, e dai due computer.

### Prova in stanza di A3

Su un computer, con la build locale:

1. Opzioni → **Archivio degli attori**: scrivi l'indirizzo del server e la chiave, **Salva e prova**. Deve dire
   «Collegato e salvato».
2. Accendi **Usa l'archivio in questo browser**.
3. Apri e salva la scheda di un PG. Riapri le Opzioni: lo stato deve dire «a posto. Niente in coda».
4. Sul server, nella cartella dei dati, compare un file con il nome della stanza.

Dai due computer serve la stessa versione del plugin su entrambi, quindi la build pubblicata:

5. Sul secondo computer ripeti i passi 1 e 2 nella stessa stanza. Apri la scheda del PG: è quella salvata sul
   primo.
6. Cambia la CA sul secondo e salva. Sul primo, alla prossima scena aperta o entro pochi secondi dalla prossima
   scrittura, la scheda ha la CA nuova.

## A4: la patch prevista

Scritta prima del codice, come chiede AGENTS.md: A4 sta sulla sincronizzazione dei PF e scrive sui token all'apertura
della scena. Il codice aspetta il via dell'utente.

### Dove passano oggi i PF

Tutto in `src/actorVitalsStore.js`, che gira solo nello sfondo del GM. Nessun'altra pagina legge o scrive
`actorVitals`, a parte la migrazione all'avvio in `src/background.js` (`bootstrapActorVitalsRuntime`), che passa da
`actorVitalsStore.read` e `saveActorCanonicalHP`.

| Funzione | Cosa fa oggi |
| --- | --- |
| `readRegistry` | unisce il `localStorage` (`…/actorVitals/local`, tutte le stanze) e la stanza (`…/actorVitals`); vince il record con `updatedAt` più recente |
| `writeRegistry` | in coda: rilegge le due copie, applica la modifica, riscrive **tutto** il `localStorage` e la chiave della stanza, con il budget di 2.500 byte |
| `reconcileSceneItems` | all'apertura della scena (e per un token aggiunto o collegato dopo): il registro → token, una volta per token, con la rilettura del token prima di scrivere |
| `handleItemEvent` | durante la scena: ogni cambio dei PF del token → `saveCanonicalHP` o `invalidateCanonicalHP` |

È già la forma delle regole 1 e 2. A4 non la cambia: cambia da dove legge e dove scrive.

### Cosa cambia

Con l'interruttore acceso (`actorArchiveEnabled()`) e solo per il GM. Spento, `actorVitalsStore.js` fa esattamente
ciò che fa oggi: l'archivio non viene nemmeno aperto.

- **Lettura.** `readRegistry` unisce tre fonti: il vecchio `localStorage`, la sezione `vitals` dell'archivio di questa
  stanza e la stanza. Vince il record più recente, con lo stesso confronto di oggi (`mergeActorVitalsRegistries`).
- **Scrittura.** `writeRegistry` scrive nell'archivio, sezione `vitals` della voce dell'attore, solo i record che la
  scrittura ha cambiato, più quelli che la stanza ha e l'archivio no. È la regola di A1 per le schede: l'archivio di
  una stanza tiene i PF dei personaggi di quella stanza, non quelli delle altre campagne del vecchio `localStorage`.
  Una voce, una transazione.
- **La stanza e il vecchio `localStorage`** si scrivono come oggi.
- **Il valore della sezione** è il record di oggi, così com'è: `{ hp, hpMax, updatedAt, revision }`, oppure
  `{ hpState: "absent", updatedAt, revision }`. Nessuna forma nuova.
- **Verso il server dopo due secondi di quiete (E6).** Una scrittura dei PF avvisa il servizio di A3 con un messaggio
  suo (`vitals`). Il servizio aspetta due secondi, e ogni nuovo colpo li fa ripartire. Una scrittura di scheda resta a
  400 ms e, se arriva, porta con sé anche i PF in coda.
- **PF arrivati dal server.** Se un giro porta PF nuovi di personaggi con un token nella scena, lo sfondo riallinea
  quei token con la strada di oggi (`reconcileSceneItems` per quei token, che rilegge il token prima di scrivere). È
  ciò che R1b fa per le schede quando arrivano schede dal server. Senza questo, all'apertura della scena il
  riallineamento dei PF partirebbe prima che le novità del server siano arrivate.

### Due decisioni da prendere

**F1. Il vecchio `localStorage` dei PF, finché l'archivio è in prova.** Proposta: **resta in lettura e in scrittura**,
come per le schede in A1. Spegnere l'interruttore non fa perdere niente, e i personaggi che oggi stanno solo lì (fuori
dal budget della stanza) restano trovati. Il prezzo: il difetto P7 (i PF di tutte le stanze spinti nella stanza)
resta fino ad A7, come oggi.

**F2. Un conflitto sui PF tra i due computer.** E4 dice: vale il server. Per i PF ha lo stesso guaio trovato in A3 per
le schede. Il registro dei PF ordina già per data (`updatedAt`): il valore scartato dall'archivio resterebbe nel
vecchio `localStorage` e nella stanza con una data più recente, e tornerebbe a vincere alla prima lettura. Per tenere
davvero «vale il server» bisognerebbe riscrivere anche quelle due copie, cioè scritture in più sulla stanza.

Proposta: **come per le schede, vale il valore con la data più recente.** Se è quello di questo computer, resta in coda
e sale al server sopra l'altro; se è quello del server, quello locale si scarta e il GM riceve un avviso con il nome
del personaggio. Il limite è lo stesso delle schede: l'orologio dei due computer, che conta solo per due colpi a pochi
secondi l'uno dall'altro su due computer diversi.

### Cosa resta rimandato

- **P7:** il vecchio `localStorage` dei PF e il suo spingere nella stanza i PF delle altre stanze. Si tolgono in A7
  (E8).
- **Lo stato di gioco** (PF temporanei, tiri salvezza contro la morte, risorse): A5. Anche la cancellazione dei tiri
  salvezza contro la morte quando un ripristino porta i PF sopra 0 (`metadataWithCanonicalHP`) resta com'è.
- **`hpMemory`**, la memoria dei token mai collegati: non è toccata.
- **Il nome della voce.** Una voce che ha solo i PF non ha un nome finché la scheda non viene salvata: l'avviso di un
  conflitto dice allora «un personaggio».
- **Esporta e importa, avvisi in Opzioni:** A6.

### I pezzi

| Pezzo | File | Cosa fa |
| --- | --- | --- |
| Traduttore | `src/actorVitalsArchiveCore.js`, nuovo e puro | voci dell'archivio → registro dei PF; scritture che una modifica chiede all'archivio; regola del conflitto (F2) |
| Store | `src/actorVitalsStore.js` | un'opzione `archive` in `createActorVitalsStore` (spenta nei test di oggi); `readRegistry` e `writeRegistry` la usano; una funzione per riallineare i token di alcuni attori |
| Servizio | `src/actorArchiveSyncRuntime.js` | il messaggio `vitals` a due secondi; la regola del conflitto anche per i PF; l'avviso per i PF; un aggancio quando arrivano PF dal server |
| Aggancio | `src/background.js` | passa al servizio il riallineamento dei PF |

`initiativeList.js` non è toccato. Le barre sulla mappa leggono i PF del token, e il token si scrive solo dalle strade
di oggi.

### Rischi

| Rischio | Come lo tengo |
| --- | --- |
| È la sincronizzazione dei PF | l'interruttore parte spento: spento, `readRegistry` e `writeRegistry` sono quelli di oggi; i test di oggi restano tutti com'erano |
| Scritture sui token all'apertura della scena | nessuna strada nuova: il riallineamento è `reconcileSceneItems`, che rilegge il token e non scrive se nel frattempo è cambiato |
| Il riallineamento dopo un giro col server riscrive un token appena colpito | il colpo è una scrittura con l'ora di adesso, più recente del valore arrivato: il registro tiene il colpo e il token non viene toccato |
| Cicli tra token, archivio e server | i PF che tornano dal server con lo stesso valore non cambiano il registro; un token che ha già quei PF non viene scritto; lo sfondo non scrive la stanza a ogni giro |
| Una richiesta al server a ogni colpo | due secondi di quiete (E6): un combattimento manda una richiesta per pausa, non per colpo |
| IndexedDB non disponibile o bloccato | si legge e scrive come oggi (`localStorage` e stanza), con un avviso al GM una volta per pagina |
| Più lavoro a ogni colpo | una transazione IndexedDB per personaggio cambiato, accanto alle due scritture di oggi |
| I giocatori | l'archivio si usa solo con l'autorità del GM; i giocatori leggono dai token come oggi |

### Test

- il traduttore, puro: registro ↔ voci, record assente compreso; solo i record cambiati e quelli della stanza che
  l'archivio non ha; la regola del conflitto;
- `test/actorVitalsStore.test.js`, con l'interruttore acceso e il finto IndexedDB:
  - un colpo scrive la sezione `vitals` dell'attore, il vecchio `localStorage` e la stanza;
  - un personaggio fuori dalla stanza e dal `localStorage` torna sul token dall'archivio all'apertura della scena;
  - i PF di un'altra stanza del vecchio `localStorage` non entrano nell'archivio;
  - PF arrivati dal server riallineano il token, ma non un token colpito dopo;
  - con l'interruttore spento l'archivio non viene aperto;
- `test/actorArchiveSync.test.js`, due computer e il server di riferimento: i PF salgono e scendono; un conflitto
  tiene il valore più recente e avvisa solo quando perde quello locale; il servizio aspetta due secondi dopo un colpo
  e 400 ms dopo una scheda;
- tutti i test di oggi verdi.

## Esito di A4 (28 novembre 2026)

L'utente ha dato il via e ha approvato F1 e F2 come proposte. Fatto come previsto sopra, non committato.

- `src/actorVitalsArchiveCore.js`, nuovo e puro: `actorVitalsRegistryFromArchive`, `actorVitalsArchiveWrites`,
  `actorVitalsArchiveAccepts` e `actorVitalsArchivePrefersLocal` (F2).
- `src/actorVitalsStore.js`:
  - l'opzione `archive` di `createActorVitalsStore`: `readRegistry` e `writeRegistry` la usano solo con l'autorità del
    GM e l'interruttore acceso; spenta, le due funzioni fanno ciò che facevano;
  - `realignActors`, che manda i token di alcuni attori per `reconcileSceneItems`;
  - `createActorVitalsArchive`, l'adattatore verso l'archivio della stanza, passato allo store vero.
- `src/actorArchiveSyncRuntime.js`: il messaggio `vitals` a due secondi di quiete; la regola del conflitto per sezione
  (`actorArchivePrefersLocal`); l'avviso «su un altro computer ci sono PF più recenti per …»; `onVitalsPulled`.
- `src/background.js`: `onVitalsPulled` riallinea i token con `actorVitalsStore.realignActors`.

Una regola aggiunta scrivendolo: dentro la transazione l'archivio prende un record dei PF solo se non ne ha uno o ne ha
uno più vecchio (`actorVitalsArchiveAccepts`). Così una scrittura partita da una lettura vecchia non rimette PF più
vecchi di quelli già arrivati dal server.

**Test:** dieci in `test/actorVitalsArchive.test.js`: il traduttore; lo store con il finto IndexedDB (un colpo scrive
archivio, vecchio `localStorage` e stanza, senza i PF delle altre stanze; un personaggio che è solo nell'archivio torna
sul token; PF arrivati dal server riallineano il token ma non uno colpito dopo; interruttore spento; archivio che non si
legge); due computer con il server di riferimento (andata e ritorno, conflitto nei due sensi); il servizio (due secondi
di quiete, una scheda che non aspetta, il riallineamento). Suite completa: verde, 6.679 test. Build riuscita in una cartella
temporanea.

**Nel browser vero**, con il server di sviluppo e l'IndexedDB di Chrome, con lo store vero e una stanza di prova poi
cancellata: un colpo arriva nella sezione `vitals` (in coda, revisione 0), lo sfondo riceve il messaggio `vitals`, e il
token di un'altra scena, con la stanza vuota, prende dall'archivio i PF del colpo.

**Non provato:** dentro Owlbear, contro il server vero e dai due computer; i due secondi di quiete con i timer veri
(nei test sono finti).

### Prova in stanza di A4

Con l'archivio acceso e il server impostato (passi 1 e 2 della prova di A3):

1. In una scena colpisci un PG, aspetta qualche secondo e riapri le Opzioni: lo stato dice «a posto. Niente in coda».
2. Apri un'altra scena con un token dello stesso PG preparato prima: ha i PF del colpo.
3. Durante un combattimento: F12 → **Rete**, filtro `archivio`. Tre colpi allo stesso PG a un secondo l'uno dall'altro
   danno un giro solo (una lettura `GET` e una scrittura `PUT`), circa due secondi dopo l'ultimo.
4. Sul secondo computer, nella stessa stanza, apri la scena: il PG ha i PF del primo. Colpiscilo lì; sul primo, alla
   prossima scena aperta, il token ha i PF nuovi.
5. Spegni l'archivio e ricarica: i PF restano quelli, perché la vecchia copia è stata scritta lo stesso.

## A5: la patch prevista

Scritta prima del codice, come chiede AGENTS.md: A5 scrive sui token all'apertura della scena, accanto al ripristino
dei PF. Il codice aspetta il via dell'utente.

### Le due cose da sapere prima (misurate il 28/11)

**Il peso dello stato di un PG.** Misurato con il catalogo vero, nel caso peggiore: ogni riserva che le capacità
attive del PG possono spendere, tutte spese, più gli slot, 12 PF temporanei e un conto dei tiri salvezza contro la
morte.

| PG | Riserve | Stato intero |
| --- | --- | --- |
| Paladino 9 (Vendetta) | 6 | 508 B |
| Druido 9 (Luna) | 6 | 463 B |
| Ladro 9 (Assassino) | 0 | 96 B |
| Mago 9 (Abiurazione) | 6 | 461 B |
| Chierico 9 (Crepuscolo) | 7 | 569 B |
| Bardo 9 (Sapienza) | 6 | 466 B |
| Monaco 9 (Ombra) | 1 | 157 B |
| Stregone 5 / Warlock 4 | 6 | 499 B |
| **Gli otto insieme** | | **3.219 B** |

Un talento con una riserva sua (Fortunato) aggiunge una voce, circa 65 B come le altre. Il server accetta 64 kB per valore: lo stato non
pone problemi di spazio, e non passa dalla stanza.

**Gli eventi.** Non vanno estesi. Ogni cambio nei metadata del plugin su un token dà il dominio `tracker`
(`sceneItemChangeDispatcherCore.js`, `trackerMetaSignature` copre tutti i campi), e ogni record dell'evento porta la
firma di ogni campo prima e dopo. Quindi un cambio di `classFeatureState`, `tempHp` o `deathSaves` si riconosce con
`changedSceneItemMetadataKeys`, senza leggere il token intero. `actorVitalsStore.js` ascolta già lo stesso dominio.

### Cosa segue il personaggio (D3)

| Campo del token | Nella sezione `state` | All'apertura della scena |
| --- | --- | --- |
| `classFeatureState.resources` (slot, slot del Patto, risorse di classe e dei talenti) | la mappa intera | il token prende la mappa dell'archivio. Una riserva che l'archivio non ha è piena, come oggi su un token nuovo |
| `classFeatureState.instances` (Ira, Forma Selvatica, capacità accese) | no | restano del token |
| `tempHp` | il numero | il token prende il numero; se cambia, `tempHpSource` si toglie: i PF temporanei arrivano senza la pill che li aveva dati |
| `deathSaves` | successi e fallimenti | solo se il token, dopo il ripristino dei PF, è a 0 PF; sopra 0 il conto si toglie |

Il valore della sezione: `{ resources, tempHp, deathSaves, updatedAt }`.

### Cosa cambia

Con l'interruttore acceso e solo per il GM. Spento, niente cambia: il modulo nuovo non legge e non scrive.

- **All'apertura della scena, archivio → token.** Il ripristino dello stato parte da dentro `reconcileSceneItems`
  di `actorVitalsStore.js`, subito dopo i PF, con un aggancio nuovo (`restoreState`, come gli agganci di oggi
  `reconcileZeroHP` e `endTransformations`). Così vale per gli stessi token e nelle stesse occasioni dei PF: tutti i
  token all'apertura della scena, un token incollato o collegato dopo, una volta sola; e viene dopo i PF, che oggi
  cancellano i tiri salvezza contro la morte quando portano i PF sopra 0. Il modulo rilegge i token, scrive solo
  quelli diversi dall'archivio, e dentro la scrittura scarta un token cambiato nel frattempo, come fanno i PF.
- **La prima volta.** Un PG che nell'archivio non ha ancora uno stato lo prende dal suo token, come i PF.
- **Durante la scena, token → archivio.** Il modulo ascolta il dominio `tracker`. Per un token collegato e già
  ripristinato in questa scena, un cambio di uno dei tre campi scrive la sezione `state` dell'attore, dal token
  primario (lo stesso di `actorVitalsStore.js`: l'id più basso tra i token dello stesso attore).
- **Verso il server dopo due secondi di quiete (E6),** con un messaggio `state` trattato come `vitals`.
- **Stato arrivato dal server.** Riallinea i token di quei personaggi per la strada di A4 (`realignActors`, che passa
  dai PF e poi dall'aggancio).
- **Un conflitto tra i due computer: vale il server (E4).** Per lo stato E4 regge com'è: lo stato non ha altre copie
  (né stanza né `localStorage`) che possano riportare in vita il valore scartato. Il token viene riallineato al valore
  del server e il GM riceve un avviso: «su un altro computer lo stato di gioco di … è più recente. Uso quello.»

### I pezzi

| Pezzo | File | Cosa fa |
| --- | --- | --- |
| Regole | `src/actorStateArchiveCore.js`, nuovo e puro | lo stato di un token; il confronto; i campi che il ripristino scrive |
| Servizio | `src/actorStateArchive.js`, nuovo | il ripristino (l'aggancio) e l'ascolto dei cambi, con l'archivio della stanza |
| PF | `src/actorVitalsStore.js` | l'aggancio `restoreState`, chiamato alla fine di `reconcileSceneItems` sui token di quel giro; nient'altro |
| Sincronizzazione | `src/actorArchiveSyncRuntime.js` | il messaggio `state`; l'avviso del conflitto; `onStatePulled` |
| Aggancio | `src/background.js` | monta il servizio nello sfondo del GM e lo passa allo store dei PF |

Le scritture sui token passano da `OBR.scene.items.updateItems`, come il ripristino dei PF, senza voce nella
Cronologia.

### Cosa resta rimandato

- Pill, concentrazione, incantesimi attivi, capacità accese: restano della scena (D3).
- Le pill **Stabile** e **Morto**: sono pill, restano della scena. Un PG stabilizzato in una scena arriva nell'altra a
  0 PF con il suo conto, senza la pill.
- Il riposo vale ancora per i token della scena aperta; gli altri token del PG lo prendono all'apertura della loro
  scena, dall'archivio.
- I token senza `actorProfileId` e i mostri: niente stato fuori dal token, come oggi.
- Esporta e importa, avvisi in Opzioni: A6.

### Rischi

| Rischio | Come lo tengo |
| --- | --- |
| Scritture sui token all'apertura della scena | solo i token collegati il cui stato è diverso dall'archivio; rilettura del token e scarto se è cambiato nel frattempo; una volta per token, nelle stesse occasioni dei PF |
| L'ordine con i PF | l'aggancio parte dopo il ripristino dei PF, sullo stesso giro e sugli stessi token, quindi legge i PF già ripristinati |
| Un cambio subito all'apertura della scena, prima del ripristino | il modulo non salva un token non ancora ripristinato: il suo stato vecchio non sale nell'archivio. Il prezzo: uno slot speso nel primo istante dopo l'apertura, prima del ripristino, si perde. La finestra è quella che hanno oggi i PF, tra la scena pronta e il ripristino |
| Cicli tra token, archivio e server | dopo un ripristino il token ha lo stato dell'archivio: il cambio che ne nasce non scrive niente; lo stato che torna dal server con lo stesso valore non cambia l'archivio |
| L'ascolto a ogni cambio di token | prima guarda solo le firme dei tre campi nell'evento; il resto del lavoro parte solo se uno è cambiato |
| Forma Selvatica e trasformazioni | `instances` e pill restano del token; i PF temporanei si scrivono dopo che il ripristino dei PF ha chiuso la forma (G41), perché l'aggancio viene dopo |
| La sincronizzazione dei PF | l'unica riga nuova in `actorVitalsStore.js` è la chiamata all'aggancio, che non tocca PF né registro; senza aggancio (i test di oggi) lo store è quello di adesso |
| I giocatori | il servizio parte solo nello sfondo del GM; i giocatori leggono dai token come oggi |

PF, turni, ordine d'iniziativa e barre sulla mappa non cambiano strada. `initiativeList.js` non è toccato.

### Test

- le regole, pure: lo stato di un token; il ripristino di risorse, PF temporanei (con `tempHpSource` tolto solo se
  cambiano) e tiri salvezza contro la morte (solo a 0 PF);
- il servizio, con il finto IndexedDB: all'apertura della scena il token prende lo stato; la prima volta lo stato
  sale dal token; un cambio sul token scrive l'archivio, uno sullo stato appena ripristinato no; un token non ancora
  ripristinato non scrive; interruttore spento;
- con lo store dei PF vero: un PG a 0 PF con due fallimenti arriva nella scena dopo con i due fallimenti; un PG
  curato sopra 0 arriva senza conto;
- due computer con il server di riferimento: lo stato sale e scende; un conflitto lo vince il server, con l'avviso;
- tutti i test di oggi verdi.

## Esito di A5 (28 novembre 2026)

L'utente ha dato il via. Fatto come previsto sopra, non committato.

- `src/actorStateArchiveCore.js`, nuovo e puro: `actorStateFromMeta`, `normalizeActorStateValue`, `sameActorState`,
  `actorStateRestoreMeta` (le regole della tabella «Cosa segue il personaggio») e `actorStateFieldsSnapshot`.
- `src/actorStateArchive.js`, nuovo: `restore` (archivio → token, la prima volta token → archivio) e l'ascolto dei
  cambi (token → archivio), solo per i token già ripristinati nella scena.
- `src/actorVitalsStore.js`: l'aggancio `restoreState`, chiamato alla fine di `reconcileSceneItems` sui token di quel
  giro. Lo store vero carica il modulo dello stato solo con l'archivio acceso.
- `src/actorArchiveSyncRuntime.js`: il messaggio `state` a due secondi di quiete, l'avviso del conflitto sullo stato e
  `onStatePulled`, solo per i personaggi che non sono già stati riallineati per i PF nello stesso giro.
- `src/background.js`: monta l'ascolto dello stato e passa `onStatePulled` a `realignActors`.

**Test:** sette in `test/actorStateArchive.test.js`: le regole; la prima volta e il ripristino in un'altra scena; i
cambi durante la scena (uno slot sì, i PF no, un token non ripristinato no, una scena nuova no); interruttore spento;
con lo store dei PF vero, un PG a 0 PF con i suoi fallimenti e uno curato senza conto; due computer con il server di
riferimento e il conflitto vinto dal server; il servizio. Suite completa: verde, 6.686 test. Build riuscita in una cartella
temporanea.

**Nel browser vero**, con il server di sviluppo, l'IndexedDB di Chrome, lo store dei PF e il servizio dello stato veri
e una stanza di prova poi cancellata: nella scena A un PG spende uno slot, prende 6 PF temporanei e scende a 0 PF con
un fallimento. Nella scena B, con la stanza vuota, il suo token preparato prima arriva a 0 PF, con lo slot speso, i 6
PF temporanei senza la vecchia fonte, il fallimento, e l'Ira della scena B al suo posto. La voce dell'attore ha le
sezioni `vitals` e `state`.

**Non provato:** dentro Owlbear (eventi veri del dispatcher, coordinatore degli effetti, riposo), contro il server vero
e dai due computer.

### Prova in stanza di A5

Con l'archivio acceso e il server impostato:

1. In una scena un PG incantatore spende uno slot di 1° livello e una risorsa di classe (per esempio Incanalare
   divinità), e prende PF temporanei da una pill (Vita falsata).
2. Apri un'altra scena con un token dello stesso PG preparato prima: ha lo slot e la risorsa spesi e gli stessi PF
   temporanei, senza la pill. Le capacità accese nella prima scena (Ira, Forma Selvatica) non ci sono.
3. Un PG a 0 PF con un fallimento nei tiri salvezza contro la morte: nella scena dopo è a 0 PF con lo stesso conto.
   Curalo sopra 0 e torna nella prima scena: il conto non c'è più.
4. Riposo lungo in una scena: nell'altra scena, alla sua apertura, il token ha slot e risorse pieni.
5. Sul secondo computer, nella stessa stanza: il PG ha gli slot spesi sul primo.

## A6: la patch prevista

Scritta prima del codice. L'utente ha dato il via, con G1–G4 come proposte.

### Cosa c'è già

Gli avvisi che A6 doveva portare ci sono quasi tutti, arrivati con A3–A5:

- **server non raggiungibile:** un avviso finché un giro non riesce di nuovo, e lo stato in Opzioni dice «non
  riuscita (…)»;
- **scritture in coda:** lo stato in Opzioni le conta («3 scritture in coda»);
- **conflitto:** un avviso con il nome del personaggio e la sezione (scheda, PF, stato di gioco).

Mancano quattro cose:

1. un avviso sparisce dopo pochi secondi, e le Opzioni non ricordano il conflitto;
2. le Opzioni aperte in un'altra stanza mostrano lo stato della stanza di prima;
3. il testo del pannello parla solo di schede, mentre da A4 e A5 l'archivio tiene anche PF e stato di gioco;
4. acceso senza server, l'archivio sta solo in questo browser, e niente dice al GM come farne una copia.

### I pezzi

| Pezzo | File | Cosa fa |
| --- | --- | --- |
| File | `src/actorArchiveFileCore.js`, nuovo e puro | dall'archivio di una stanza al contenuto del file, e dal file alle scritture da fare |
| Pannello | `src/actorArchivePanel.js`, `options-modal.html` | «Esporta su file», «Importa da file», quanti personaggi ha l'archivio, l'ultimo conflitto, i testi nuovi |
| Servizio | `src/actorArchiveSyncRuntime.js`, `src/actorArchiveConfig.js` | lo stato ricorda l'ultimo conflitto |
| Opzioni | `src/options-modal.js` | passa al pannello la stanza aperta |

### Esporta

- Prende tutte le voci di questa stanza dall'archivio di lavoro: i personaggi (scheda, PF, stato di gioco) e le
  schede senza personaggio, cioè gli statblock dei mostri (G2).
- Scrive un file JSON, `take-initiative-archivio-AAAA-MM-GG.json`. Nel file c'è un'intestazione che dice cosa è,
  la data e la stanza da cui viene, poi le voci con il nome e il valore di ogni sezione.
- Nel file non ci sono le revisioni del server, la coda, l'indirizzo del server né la chiave. Revisioni e coda
  valgono solo per la stanza e per il computer che le hanno.

### Importa

- Legge un file esportato, anche da un'altra stanza: è la strada di E1 per portare un PG in un'altra campagna.
- Rifiuta un file che non è un archivio del plugin, che ha un formato più nuovo o che è troppo grande (5 MB).
  Voci e sezioni che non si leggono si saltano, e il pannello dice quante.
- **Per ogni sezione vince la più recente (G1)**, con la data del valore, la regola di sempre:
  - la scheda con la data della scheda (`entry.updatedAt`, come in A3);
  - i PF con l'ordine del registro (`compareActorVitalsRecords`, come in A4);
  - lo stato di gioco con la sua data (`updatedAt`).

  Una sezione che manca in questa stanza si prende sempre. Una uguale non si riscrive.
- Ogni sezione presa è una scrittura di questo computer: va in coda e, con il server impostato, sale al server e
  arriva anche sull'altro computer.
- Il pannello dice cosa ha fatto: «Importati 4 personaggi e 12 schede senza personaggio; 2 sezioni più vecchie di
  quelle di questa stanza lasciate stare».

### Cosa succede ai token

L'import scrive solo l'archivio. I token prendono ciò che è cambiato alla prossima apertura di una scena, con le
strade di A1, A4 e A5 (**G3**).

In una stanza nuova c'è un passo in più: i token si agganciano al personaggio all'avvio del plugin, quando nome e
immagine portano a una sola scheda. Per questo, dopo un import in un'altra stanza, il pannello chiede di
ricaricare la stanza.

### Gli avvisi che mancano

- **L'ultimo conflitto resta nelle Opzioni (G4).** Lo stato ricorda quando è successo e lo stesso testo
  dell'avviso: «Ultimo conflitto alle 21:03: su un altro computer c'è una versione più recente della scheda di
  Elora. Uso quella.» Resta finché non ne arriva un altro.
- **Lo stato è della stanza aperta.** Se l'ultima sincronizzazione è di un'altra stanza, il pannello dice «la
  prima sincronizzazione di questa stanza parte tra poco».
- **I testi dicono schede, PF e stato di gioco.** Acceso senza server: «Schede, PF e stato di gioco restano solo
  in questo browser. Esporta un file per averne una copia.»
- **Quanto c'è nell'archivio.** Accanto ai pulsanti: «In questa stanza: 6 personaggi e 14 schede senza
  personaggio.»

### Rimandato

- La scelta dei personaggi da importare: per ora si importa tutto il file.
- Un import che sostituisce l'archivio della stanza, per tornare a una copia più vecchia: con G1 le sezioni più
  vecchie si lasciano stare.
- Riallineare subito la scena aperta dopo un import (vedi G3).

### Rischi

| Rischio | Come lo tengo |
| --- | --- |
| Un file vecchio cancella il lavoro di una sessione | G1: una sezione più vecchia di quella della stanza non entra |
| Un file rotto o di altro tipo | intestazione e formato controllati, dimensione massima, ogni voce e sezione normalizzata come quelle dell'archivio; niente si scrive se l'intestazione non va |
| La chiave o l'indirizzo del server nel file | non ci sono: l'export legge solo le voci dell'archivio, e un test lo controlla |
| PF e stato di gioco | l'import non scrive sui token. I valori presi arrivano ai token alla prossima scena aperta, con le regole già provate di A4 e A5 |
| Il budget della stanza | non cambia. I PF importati possono entrare nella copia di PF della stanza alla prossima scrittura del registro, con il suo budget di sempre e la sua regola di cosa tenere |
| Giocatori | la sezione è solo del GM, e i pulsanti funzionano solo con l'archivio acceso |

Turni, ordine d'iniziativa e barre sulla mappa non sono toccati. `initiativeList.js` non è toccato.

### Decisioni

| # | Domanda | Proposta |
| --- | --- | --- |
| G1 | All'import, per ogni sezione vince la più recente | **sì**: un file vecchio non cancella niente. Per tornare indietro serve un import che sostituisce (rimandato) |
| G2 | L'export prende anche le schede senza personaggio (statblock dei mostri) | **sì**: chi porta una campagna in un'altra stanza vuole anche i mostri |
| G3 | Dopo l'import non si scrive sui token: arrivano alla prossima scena aperta, o ricaricando la stanza | **sì**: A6 resta fuori dalle scritture sui token. Riallineare subito la scena aperta è un passo in più, da aggiungere dopo le prove in stanza |
| G4 | L'ultimo conflitto resta scritto nelle Opzioni | **sì** |

## Esito di A6 (28 novembre 2026)

Fatto come previsto sopra, non committato.

- `src/actorArchiveFileCore.js`, nuovo e puro: il contenuto del file, il nome del file, la lettura di un file con i
  suoi controlli, la regola G1 e il piano dell'import.
- `src/actorArchivePanel.js`: «Esporta su file» e «Importa da file», la riga con quanto c'è nell'archivio, i testi
  nuovi, lo stato solo della stanza aperta, l'ultimo conflitto. L'import riprova la regola G1 dentro la transazione di
  ogni voce.
- `options-modal.html`: i due pulsanti e il testo che dice schede, PF e stato di gioco.
- `src/options-modal.js`: passa al pannello la stanza aperta e lo ridisegna quando Owlbear è pronto.
- `src/actorArchiveSyncRuntime.js`: lo stato ricorda l'ultimo conflitto della stanza (G4).
- `src/actorArchiveConfig.js`: solo il commento sulla forma dello stato.

In più, una piccola correzione di A3: il pannello scriveva l'esito in un attributo che il foglio di stile non legge, e gli
errori non erano rossi. Ora li colora.

**Test:** sei in `test/actorArchiveFile.test.js`:

- l'export, senza revisioni, coda, indirizzo e chiave;
- i file sbagliati e le voci rotte;
- la regola G1;
- l'import in un'altra stanza, che va in coda, sale al server di riferimento e arriva all'altro computer, poi lo stesso
  file di nuovo e un file più vecchio di un colpo;
- i testi;
- il servizio che ricorda il conflitto.

Suite completa: verde, 6.692 test. Build riuscita in una cartella temporanea.

**Nel browser vero**, con il server di sviluppo, l'IndexedDB di Chrome e il pannello montato sulla pagina delle Opzioni
(con due stanze di prova poi cancellate):

- l'export scarica il file con le due voci e niente revisioni;
- cambiando stanza la riga dice «l'archivio è vuoto»;
- l'import porta le due voci con le loro sezioni in coda;
- lo stesso file di nuovo dice «Niente di nuovo da importare»;
- un file sbagliato è rifiutato, in rosso.

Il banco ha trovato un difetto, corretto: cambiando stanza restava il messaggio dell'export della stanza di prima.

**Non provato:**

- dentro Owlbear (il salvataggio del file da una finestra modale di Owlbear, l'aggancio dei token dopo un import in
  una stanza nuova);
- contro il server vero e dai due computer.

### Prova in stanza di A6

Con l'archivio acceso:

1. Opzioni → **Archivio degli attori** → **Esporta su file**. Si scarica `take-initiative-archivio-AAAA-MM-GG.json`,
   e la riga sotto i pulsanti dice quanti personaggi e quante schede senza personaggio.
2. In una stanza nuova accendi l'archivio, **Importa da file** con quel file e ricarica la stanza. Un token di un PG
   con lo stesso nome e la stessa immagine ha la sua scheda, i suoi PF e i suoi slot.
3. Nella stanza di prima colpisci un PG, poi importa il file esportato prima del colpo. Il pannello dice che una
   sezione più vecchia è stata lasciata stare, e alla prossima scena il PG ha i PF del colpo.
4. Con i due computer, dopo l'avviso di un conflitto le Opzioni dicono «Ultimo conflitto alle …».

### Prova in stanza di A6, 28 novembre 2026

Fatta da Claude nel Chrome dell'utente, con la build locale, il server sul NAS e una stanza di prova («Prova archivio»).
I token li ha messi l'utente, che ha anche scelto il file da importare: Owlbear non accetta il trascinamento simulato, e
la finestra di Windows per scegliere il file non si guida da fuori.

| Prova | Esito |
| --- | --- |
| Salva e prova (A3) | riuscita dopo due correzioni, sotto |
| Primo caricamento (A3) | nel plugin «a posto. Niente in coda», nella campagna e nella stanza di prova; il file sul NAS non è stato guardato |
| Esporta su file (A6) | riuscita: 21 voci, senza chiave, indirizzo e revisioni |
| Importa in un'altra stanza (A6) | riuscita dopo il ricaricamento del plugin: Anyanca 180/180, Karmakar 21/36, Dervos 8/98; slot non guardati |

Cosa ha trovato, e cosa è stato corretto (non committato):

- **Un'estensione del browser bloccava la prova del collegamento.** `archivio.php?ping=1` finiva in
  `net::ERR_BLOCKED_BY_CLIENT`: le liste contro il tracciamento bloccano gli indirizzi con «ping». «Salva e prova» ora
  legge le novità della stanza aperta da un punto oltre la fine (`?room=…&since=999999999999999`): nessuna voce torna
  indietro, il server non cambia, e la prova controlla anche la cartella dei dati. `?ping=1` resta solo senza stanza.
- **Il pannello diceva «non risponde» per ogni errore del browser.** Ora mette il motivo tra parentesi e lo scrive nella
  console, e prima della prova rifiuta una chiave con un carattere che un'intestazione non porta (apici tipografici,
  spazi, a capo).
- **Dopo l'import i token avevano ancora i PF dell'asset** (Karmakar 35/36, Anyanca 80/100), perché il plugin non era
  stato ricaricato: i token di una stanza nuova si agganciano ai personaggi solo all'avvio del plugin, come dice il
  messaggio dell'import. Al primo riavvio (alle 15:46, causato dal server di sviluppo) si sono agganciati e hanno preso
  i PF dell'archivio. Nessun difetto, ma un passo facile da dimenticare: riagganciare subito dopo un import resta il
  passo rimandato di G3.
- **Una prima diagnosi sbagliata, e una correzione che resta.** Prima di leggere la Cronologia il fallimento è stato
  attribuito ai PF che un token scrive nel registro quando questo non li ha, datati al momento in cui compare. Non era
  la causa (i token non erano agganciati), ma il caso esiste: un token già agganciato, con PF vecchi, che compare dove il
  registro non ha ancora il personaggio (un import fatto dopo, il secondo computer prima della prima sincronizzazione)
  batteva i PF veri. Correzione approvata dall'utente: l'inizializzazione dal token (`reconcileSceneItems`) ha la data
  più vecchia possibile, quindi qualsiasi record vero la batte; il primo colpo dopo ha la data di adesso, come prima.
  Test in `test/actorVitalsArchive.test.js`, che senza la correzione fallisce.
- **Il conteggio confondeva:** la riga «In questa stanza: 21 personaggi» contava anche le voci che hanno solo i PF,
  senza scheda e senza nome (18 su 21 nella stanza della campagna): i token di personaggi la cui scheda non è mai stata
  salvata. Corretto nel commit dopo 5f6b413d: personaggio è chi ha una scheda, nel file o già nella
  stanza; gli altri si contano a parte, nella riga («3 personaggi, 18 con i soli PF e 0 schede senza personaggio») e nel
  messaggio dell'import. Visto nella stanza di prova.

**Richiesta dell'utente, compito successivo (28/11):** dopo la prova 7 (slot, risorse e PF temporanei tra le scene,
superata in produzione), anche le pill dovrebbero passare da una scena all'altra con il personaggio. Oggi lo stato di
gioco (A5) porta i PF temporanei senza la pill che li ha dati, e le capacità accese restano della scena: va studiato
quali pill seguono il personaggio e quali restano legate alla scena (aure, zone, concentrazione).

Restano da fare a mano, con le scene: le prove di PF, quiete, slot e risorse, tiri salvezza contro la morte, riposo,
file vecchio e spegnimento, la prova a server spento e quelle con due computer.

## A6 bis: il riaggancio dopo l'import, la patch prevista

Scritta prima del codice. L'utente ha dato il via, con H1 e H2 come proposte. È il passo rimandato di G3: nella prova in stanza i token messi in una stanza
nuova hanno preso i PF dell'archivio solo al primo riavvio del plugin, perché si agganciano ai personaggi solo lì.

### Cosa c'è oggi

- All'avvio, lo sfondo del GM aggancia i token PG e alleati della scena aperta che non hanno ancora un personaggio
  (`migrateInitiativeCardActorIdentities`). Il token prende l'`actorProfileId` solo quando nome e immagine portano a
  una sola scheda. Poi parte il registro dei PF, che ripristina PF e stato di gioco.
- All'apertura di una scena il registro ripristina i token già agganciati, ma nessuno aggancia quelli nuovi. In una
  stanza nuova con più scene, i token delle altre scene restano staccati finché il plugin non riparte mentre la scena
  è aperta.

### La patch

1. **Il pannello avvisa lo sfondo.** Dopo un import che ha preso qualcosa, manda sul canale dell'archivio il messaggio
   `imported`, oltre a `sync-now`.
2. **Lo sfondo riaggancia la scena aperta.** Il servizio di A3 riceve il messaggio e chiama `onImported`. Lo sfondo:
   - aggancia i token senza personaggio con la stessa funzione dell'avvio;
   - riallinea le schede dei token (la strada di R1b);
   - riallinea PF e stato di gioco di tutti i personaggi della scena, con la strada dei PF arrivati dal server
     (`realignActors`, lotti A4 e A5).
3. **Lo stesso all'apertura di ogni scena (H2).** Con l'archivio acceso, all'apertura di una scena lo sfondo aggancia i
   token nuovi della scena prima del ripristino. Così una stanza nuova si sistema scena per scena, senza ricaricare.
4. **Il messaggio dell'import cambia:** «I token della scena aperta sono già agganciati; quelli delle altre scene alla
   loro apertura.»

Con l'archivio spento non cambia niente: il messaggio parte solo da un import, che chiede l'archivio acceso, e
l'aggancio all'apertura della scena è solo con l'archivio acceso.

| Pezzo | File |
| --- | --- |
| Messaggio e testo | `src/actorArchivePanel.js` |
| `onImported` sul canale | `src/actorArchiveSyncRuntime.js` |
| Riaggancio e aggancio all'apertura della scena | `src/background.js` |

### Rischi

| Rischio | Come lo tengo |
| --- | --- |
| Scritture sui token: l'identità | la funzione dell'avvio, così com'è: solo PG e alleati, solo quando nome e immagine portano a una sola scheda; un caso ambiguo resta staccato |
| Scritture sui token: PF e stato di gioco | la strada del ripristino di A4 e A5, che rilegge il token e scarta un ripristino se il token è cambiato nel frattempo |
| La memoria vecchia dei PF (`hpMemory`) | il passo dell'avvio che la consulta per i token appena agganciati non si ripete: serve alle stanze senza archivio |
| Cambio di scena a metà | ogni passo controlla l'epoca della scena e si ferma se è cambiata |
| Due finestre del GM | ognuna riaggancia, come all'avvio; le scritture sono le stesse e la seconda non trova niente da fare |
| Giocatori | tutto avviene nello sfondo del GM |

Turni, ordine d'iniziativa e barre sulla mappa non sono toccati. `initiativeList.js` non è toccato.

### Decisioni

| # | Domanda | Proposta |
| --- | --- | --- |
| H1 | Dopo un import, lo sfondo riaggancia subito la scena aperta | **sì** |
| H2 | Con l'archivio acceso, all'apertura di ogni scena lo sfondo aggancia i token nuovi | **sì**: senza, una stanza nuova va ricaricata in ogni scena |

## Esito di A6 bis (28 novembre 2026)

Fatto come previsto sopra, non committato.

- `src/actorArchivePanel.js`: dopo un import che ha preso qualcosa il pannello manda `imported` (al posto di
  `sync-now`); il messaggio dice «I token della scena aperta li prendono adesso, quelli delle altre scene alla loro
  apertura».
- `src/actorArchiveSyncRuntime.js`: `imported` fa partire subito un giro, come `sync-now`, e chiama `onImported`.
- `src/background.js`: `relinkActorTokens`, con l'archivio acceso: aggancia i token della scena senza personaggio
  (`migrateInitiativeCardActorIdentities`, la funzione dell'avvio), riallinea le schede (R1b) e poi PF e stato di gioco
  (`realignActors`). Dopo un import per tutti i personaggi della scena (H1), all'apertura di ogni scena solo per quelli
  appena agganciati (H2).

**Test:** il servizio che riceve `imported` (un giro subito e `onImported`), il messaggio e i testi del pannello. Suite
completa verde, 6.694 test; build riuscita in una cartella temporanea.

**Non provato:** il riaggancio vero, dentro Owlbear. `background.js` non ha test di unità, e per la prova servono token
non ancora agganciati, che si mettono solo a mano.

### Prova in stanza di A6 bis

Con la build che contiene A6 bis (la locale, oppure Render dopo il push) e l'archivio acceso:

1. In una stanza nuova, con una scena aperta, metti i token di due PG dalla libreria degli asset. Importa il file
   dell'archivio della campagna **senza ricaricare**: i token prendono subito scheda, PF e slot dell'archivio.
2. Nella stessa stanza apri un'altra scena dove metti i token degli stessi PG, poi riaprila (o aprila dopo averli
   messi): i token prendono scheda, PF e slot senza ricaricare la stanza.

### Prova in stanza di A6 bis, 28 novembre 2026: cosa ha trovato

In produzione (b7268665), in una stanza nuova: l'utente ha messo Karmakar e Anyanca dalla libreria degli asset, ha
cambiato a mano i loro PF (100/148, 90/180) e ha importato un file dell'archivio. Il pannello ha detto «Niente di nuovo
da importare. 7 sezioni più vecchie di quelle di questa stanza lasciate stare».

- **I token della libreria sono già agganciati:** l'asset porta con sé l'`actorProfileId` del personaggio. Appena
  messi in scena, scheda, PF e stato di gioco sono entrati nell'archivio della stanza nuova.
- **I PF cambiati a mano sono cambi veri** e restano, più recenti del file: è G1, giusto così.
- **Lo stato di gioco del token entrava nell'archivio con la data di adesso**, alla prima apertura (`writeState` in
  `src/actorStateArchive.js`), e batteva quello vero del file. È lo stesso difetto corretto per i PF in 5f6b413d.
  Corretto (non committato): lo stato che un token porta perché l'archivio non lo aveva ha la data più vecchia
  possibile (`updatedAt` 1). Un cambio vero durante la scena ha la data di adesso, come prima. Test in
  `test/actorStateArchive.test.js`, che senza la correzione fallisce. Suite verde, 6.695 test.

Seconda prova, in una stanza nuova («Prova 4», con d32e6a67): Anyanca, già agganciata dall'asset, ha preso i PF più
recenti del personaggio; Karmakar no, perché il suo asset non porta l'identità e l'import, con «Niente di nuovo da
importare», non chiedeva il riaggancio. Al ricaricamento si è agganciato e ha preso i PF giusti. Corretto: il pannello
chiede il riaggancio della scena aperta dopo **ogni** import riuscito, anche quando non c'è niente da prendere.

I PF che si vedono in una stanza nuova sono quelli più recenti del personaggio anche se vengono da un'altra stanza: è
la vecchia copia locale dei PF (P7), comune a tutte le stanze del browser, che si toglie in A7.

Nella stanza della prova lo stato di Karmakar e Anyanca resta quello entrato prima della correzione. Per rifare la
prova 1 serve un'altra stanza nuova, senza cambiare i PF a mano prima dell'import.

### Prova in stanza di A6 bis, terzo giro (28 novembre 2026)

In una finestra in incognito, quindi con la copia locale e l'archivio vuoti come per un GM nuovo, con 7501c242:
riferimento esportato da «Prova archivio» (Karmakar 77/148, Anyanca 123/180 con uno slot speso), stanza nuova,
token dalla libreria, import senza ricaricare. **Prova 1 superata** (riaggancio subito dopo l'import), **prova 2
superata** (aggancio all'apertura di un'altra scena).

I fallimenti dei giri prima venivano dalla vecchia copia locale dei PF (P7), che in quel browser aveva i valori delle
prove fatte a mano in altre stanze, più recenti del file. Si toglie in A7.

**Trovato, da decidere:** Karmakar arriva con una **fazione diversa** da quella che ha nella stanza da cui viene. La
fazione è un dato del token, non del personaggio: non passa dall'archivio, e nella stanza nuova la mette l'asset o la
regola delle fazioni automatiche di quella stanza.

Oggi la fazione la mette il tracker quando un token entra nell'iniziativa: prima il registro delle fazioni automatiche
della stanza, poi quella che il token ha già (anche dall'asset), altrimenti «nemico». **Decisione dell'utente:** la
fazione segue il personaggio, ma un cambio fatto in una scena resta di quella scena. Va studiata insieme alle pill
(compito successivo: cosa segue il personaggio tra scene e stanze), perché tocca l'ingresso nell'iniziativa
(`initiativeList.js`), i PF condivisi e chi si aggancia (solo PG e alleati).

## A7: la patch prevista

29 novembre 2026, dopo le prove in stanza di A4–A6 (anche con due computer) e dello studio
[STUDIO_VALORI_VECCHI_IN_STANZA.md](STUDIO_VALORI_VECCHI_IN_STANZA.md).

### Le vecchie copie del browser

Quattro chiavi del `localStorage` sono **comuni a tutte le stanze** e si uniscono a ogni lettura: un valore più recente
scritto in un'altra stanza vince in questa (C4 dello studio, già visto nelle prove):

| Chiave | Cosa | Chi la legge e la scrive |
| --- | --- | --- |
| `…/initiativeCards/local` | le schede di tutte le stanze | `initiativeCards.js` (`readLocalInitiativeCards`, `writeLocalInitiativeCards`) |
| `…/actorVitals/local` | i PF dei personaggi di tutte le stanze (P7) | `actorVitalsStore.js` (`getLocal`, `writeLocalRegistry`) |
| `…/hpMemory/local` | la memoria per nome dei PF | `hpMemory.js` (`readLocalHPMap`, `writeLocalHPMap`) |
| `…/factionRegistry/local` | le fazioni ricordate per nome | `factionRegistry.js` |

### La proposta, per lotti

| Lotto | Cosa | Tocca | Rischio |
| --- | --- | --- | --- |
| **A7a** | Con l'archivio acceso, schede e PF **non leggono né scrivono** più `…/initiativeCards/local` e `…/actorVitals/local`: archivio della stanza e stanza. Spento l'archivio, tutto come oggi (le copie restano dove sono, ferme all'ultima scrittura) | `initiativeCards.js` (lettura e scrittura del registro), `actorVitalsStore.js` (`mergeSources`, `writeRegistry`) | medio: ogni lettura di scheda e di PF. Una scheda usata in questa stanza ma rimasta **solo** nella vecchia copia (mai riscritta dopo l'accensione) non si trova più: prima si preme «Salva gli attori della scena» in ogni scena della campagna |
| **A7b** | Con l'archivio acceso, la memoria per nome e le fazioni per nome non leggono né scrivono le loro copie del browser: solo la stanza. Servono ai token mai collegati (mostri, PNG) | `hpMemory.js`, `factionRegistry.js` | basso-medio: i mostri e i PNG; un valore oltre il budget della stanza si perde invece di restare nel browser |
| **A7c** | La stanza: le copie dei PF nella stanza (`…/actorVitals`) non si scrivono più, e il registro delle schede nella stanza tiene solo le schede del gruppo (PG, alleati, PNG ricorrenti), con il budget liberato (E8) | `actorVitalsStore.js`, `initiativeCards.js`, budget della stanza | **alto**: i due computer si scambiano PF e schede **solo** attraverso il server; un computer con l'archivio spento non vede più i PF dell'altro. Va con un server sempre acceso |

### Decisioni

| # | Domanda | Proposta |
| --- | --- | --- |
| G1 | A7a: con l'archivio acceso via le vecchie copie di schede e PF | **sì** |
| G2 | Prima di A7a, un giro di «Salva gli attori della scena» nelle scene di ogni campagna in corso | **sì**: è il modo di non perdere schede rimaste solo nella vecchia copia |
| G3 | A7b: anche memoria per nome e fazioni solo nella stanza, con l'archivio acceso | **sì** |
| G4 | A7c: togliere le copie nella stanza | **non ora**: con l'archivio acceso le copie nella stanza sono la rete se il server non risponde o un computer ha l'archivio spento. Si rivede quando l'archivio non sarà più un interruttore |

**Test:** con l'archivio acceso, un valore più recente nella vecchia copia (un'altra stanza) non vince più (oggi sì: C4);
spento, tutto come oggi; la scrittura non tocca più la vecchia copia.

**Prova in stanza:** in incognito non serve più: con l'archivio acceso, i PF di prova di un'altra stanza non compaiono
in questa. Prima della prova, «Salva gli attori della scena» nelle scene della campagna.

### Esito di A7a e A7b

29 novembre 2026, G1–G4 approvate dall'utente (A7c rimandato).

- **A7a, schede** (`initiativeCards.js`): quando l'archivio della stanza è stato letto (acceso, stanza nota, IndexedDB
  che risponde), `readLocalInitiativeCards` dà un registro vuoto e `writeLocalInitiativeCards` non scrive. Spento, o
  IndexedDB che non risponde: la vecchia copia resta la rete, come in A1. Due test di A1 aggiornati: la vecchia copia
  non si scrive più e la scheda di un'altra stanza che stava solo lì non entra.
- **A7a, PF** (`actorVitalsStore.js`): con l'archivio letto la vecchia copia non entra nella lettura né nella scrittura;
  una stanza che non risponde non perde il valore, che è già nell'archivio. Senza archivio (i giocatori) o spento: come
  prima. Test: un valore più recente della vecchia copia non vince e la copia non si scrive; spento, vince come prima.
- **A7b** (`hpMemory.js`, `factionRegistry.js`): con l'archivio acceso, memoria per nome e fazioni per nome solo nella
  stanza; una scrittura della stanza che fallisce non lancia, come prima.

Le copie del browser restano dove sono, ferme all'ultima scrittura: spegnendo l'archivio si torna a leggerle.

## A7c: la patch prevista

29 novembre 2026, su richiesta dell'utente dopo la prova di A7a e A7b (G4 diceva «non ora»).

### Cosa c'è nella stanza oggi

| Chiave della stanza | Budget | Chi la legge | A cosa serve, con l'archivio e il server |
| --- | --- | --- | --- |
| `…/actorVitals` (copia dei PF dei personaggi) | 2.500 byte | solo lo store dei PF dello sfondo del GM (`actorVitalsStore.js`) | a far vedere i PF fra due computer del GM **senza** archivio o senza server; con archivio e server la stessa cosa passa dal server |
| `…/initiativeCards` (registro delle schede) | 4.450 byte | ogni pagina del GM (`readInitiativeCardRegistry`) | le schede dei personaggi agganciati sono già nell'archivio e sul server; la stanza è la rete se il server non risponde. È la chiave che si riempie (l'avviso «Registro delle schede pieno» di Dars) |

I giocatori non leggono né l'una né l'altra: i loro dati stanno sui token.

### La proposta

| Lotto | Cosa | File | Rischio |
| --- | --- | --- | --- |
| **A7c-1** | Con l'archivio acceso **e un server impostato**, lo store dei PF non scrive più la copia dei PF nella stanza. La legge ancora (se un altro computer del GM la scrive, la sua data decide come oggi) | `actorVitalsStore.js` (`writeRegistry`) | medio: un secondo computer del GM con l'archivio spento non vede più i PF di questo |
| **A7c-2** | Una volta, con le stesse condizioni, la copia dei PF si **toglie** dalla stanza, per liberare il suo spazio | `background.js` (all'avvio dello sfondo) | basso: i PF sono nell'archivio e sul server |
| **A7c-3** | Il registro delle schede nella stanza prende il budget liberato: da 4.450 a 6.950 byte, con le stesse condizioni | `initiativeCards.js` (il `roomBudget` della scrittura), `roomMetadataBudget.js` (il controllo del budget all'avvio) | medio: il budget della stanza; il totale resta quello di oggi, cambia solo come è diviso |

La parte «la stanza tiene solo le schede del gruppo» dell'idea iniziale (E8) **non** si fa: una voce del registro non dice se il personaggio è un PG, un alleato o altro, e i mostri già non entrano nella stanza. Il budget più grande basta a togliere l'avviso del registro pieno.

**Condizione comune:** archivio acceso e server impostato in questo browser. Senza server la stanza resta l'unico modo per far vedere PF e schede all'altro computer, e non si tocca.

### Decisioni

| # | Domanda | Proposta |
| --- | --- | --- |
| H1 | A7c solo con archivio acceso **e** server impostato | **sì** |
| H2 | Tutti i computer del GM che usano la stanza hanno archivio e server (non si mescola con un computer con l'archivio spento) | **sì**: è la condizione per non perdere i PF fra i computer |
| H3 | La copia dei PF nella stanza si toglie una volta per liberare spazio | **sì** |
| H4 | Il budget delle schede nella stanza sale a 6.950 byte (quello dei PF ceduto alle schede) | **sì** |
| H5 | Niente filtro «solo schede del gruppo» | **sì** |

**Test:** con archivio e server la copia dei PF non si scrive e, all'avvio, si toglie; senza server, o con l'archivio spento,
tutto come oggi; il budget delle schede è 6.950 solo con archivio e server.

**Prova in stanza:** con archivio e server, colpisci un PG; sul secondo computer (archivio e server accesi) arriva dal
server; l'avviso «Registro delle schede pieno» non torna nella stanza della campagna.

### Esito di A7c

29 novembre 2026, H1–H5 approvate dall'utente.

- **Condizione** (`actorArchiveConfig.js`, `actorArchiveServerSyncOn`): archivio acceso e server impostato in questo
  browser.
- **A7c-1** (`actorVitalsStore.js`, `writeRegistry`): con la condizione e l'archivio letto, la copia dei PF nella stanza
  non si scrive; la lettura resta.
- **A7c-2** (`background.js`, all'avvio dello sfondo del GM): una volta, la chiave dei PF si toglie dalla stanza; riga
  `[actor-archive] copia dei PF tolta dalla stanza`.
- **A7c-3** (`initiativeCards.js` e il controllo del budget all'avvio in `background.js`): il registro delle schede nella
  stanza ha 6.950 byte (4.450 + 2.500).

Test: la condizione, il budget delle schede, lo store che con la condizione non scrive la stanza e senza la scrive come
prima. La rimozione all'avvio e il budget nella stanza vera si provano in stanza.
