# Studio: valori vecchi in stanza che spariscono ricaricando

28 novembre 2026. Studio, nessun codice cambiato. Nasce dalle prove in stanza dell'archivio degli attori
([PIANO_ARCHIVIO_ATTORI.md](PIANO_ARCHIVIO_ATTORI.md), [STUDIO_COSA_SEGUE_IL_PERSONAGGIO.md](STUDIO_COSA_SEGUE_IL_PERSONAGGIO.md)).

## Il caso

Il GM: «Ho importato i PG ed Ezmerelda e alcuni valori erano ancora quelli vecchi, ma dopo aver ricaricato la stanza
uscendo e rientrando, tutto è tornato ai valori corretti». E poi: «Può anche essere che vi sia un conflitto tra schede
ancora in locale e schede sul server?».

Episodi dello stesso giorno, tutti risolti da F5 o uscendo e rientrando:

- import da file in una stanza nuova: Karmakar con i PF vecchi (35/36), giusti dopo F5;
- scena di combattimento vuota, PG trascinati dalla barra in basso: **alcuni** token a 0/0 PF fino a F5;
- «per caricare correttamente le schede ci è voluto un F5 nella scena».

## Correzione dopo la prova in produzione (28 novembre, sera)

Con V0 in produzione, quattro PG trascinati dalla barra in basso (Zorya, Vàlaxir, Gunter, Dars) arrivano tutti con
`datiDelPlugin: false`: **gli asset della barra sono immagini nude**, senza identità, senza PF, senza scheda. Nessuna
riga `token comparsi`, nessun `riaggancio`. I personaggi si caricano **quando entrano in iniziativa**.

Quindi, per il caso dell'utente:

- **C1, C2 e C5 non c'entrano con il trascinamento dalla barra.** Riguardano un token che compare già agganciato, cioè
  una copia incollata da un'altra scena o un token duplicato. I meccanismi restano veri, V1 e V3 restano giusti, ma
  non spiegano questo sintomo. La premessa «l'asset porta l'identità» veniva dalle prove del mattino ed era sbagliata.
- La strada vera è l'ingresso in iniziativa di un token senza dati del plugin: è studiata sotto, in
  [La strada dell'ingresso in iniziativa](#la-strada-dellingresso-in-iniziativa-asset-senza-dati-del-plugin), con cause
  e lotti suoi (I1–I5, N0–N5).
- Restano validi per ogni strada: C3, C4 (copie locali), C6 (pagine con versioni diverse), C7, e il fatto che un
  ricaricamento non cambia i dati salvati.

Le parti qui sotto sono lasciate come scritte, con una nota dove questo fatto le cambia.

## In breve

1. Un ricaricamento non cambia nessun dato salvato: rifà soltanto il **ripristino di tutta la scena** (PF, stato di
   gioco, schede) e azzera le memorie delle pagine. Se F5 mette a posto i valori, i valori giusti **c'erano già** nel
   registro e nell'archivio: mancava il passaggio dal registro al token.
2. Quel passaggio, dentro una scena aperta, avviene **una volta sola per token**, sull'evento «è comparso» o «si è
   agganciato». Ho trovato tre modi in cui il token lo perde (C1–C3, riprodotti sul codice vero) e uno in cui la
   **scheda** non viene proprio riallineata (C5, letto nel codice). In due di questi il token, oltre a restare vecchio,
   **scrive i suoi PF vecchi nel registro come i più recenti**.
3. Le copie locali del browser (l'ipotesi dell'utente) sono un difetto vero, ma di un altro tipo: danno valori sbagliati
   che **restano** anche dopo F5 (C4, riprodotto). Non spiegano un valore che F5 corregge. Tra copia locale e server non
   c'è un conflitto «di cache»: vince sempre la data più recente, e la copia locale è riletta a ogni lettura.
4. Va escluso per primo un confondente: dopo un deploy la pagina di sfondo resta quella vecchia fino a F5, mentre la
   finestra delle Opzioni si apre già con il codice nuovo (C6, ipotesi).
5. Le due identità di Ezmerelda ([STUDIO_RIUNIRE_IDENTITA.md](STUDIO_RIUNIRE_IDENTITA.md)) sono un altro problema: quel
   token resta a 0/0 **anche dopo** F5. Se F5 l'ha messa a posto, il token era dell'identità buona e il caso è questo.

## Come arrivano i dati

Tre pagine del plugin vivono insieme, ognuna con la sua memoria: lo **sfondo** (`background.html`, vive finché la
stanza non si ricarica), il **tracker** (una finestra riaperta con lo stesso indirizzo tiene la sua pagina) e le
**Opzioni** (pagina nuova a ogni apertura). `localStorage` e IndexedDB sono gli stessi per tutte e tre.

### Da dove si legge

| Dato | Fonti, unite a ogni lettura | Regola | Dove |
| --- | --- | --- | --- |
| PF | copia locale `…/actorVitals/local` (tutte le stanze), sezione `vitals` dell'archivio, `…/actorVitals` della stanza | la data più recente | `actorVitalsStore.js:284-295`, `actorVitalsCore.js:130-167` |
| Scheda | copia locale `…/initiativeCards/local` (tutte le stanze), sezione `card` dell'archivio, registro della stanza | per chiave, la data più recente; a parità l'ultima fonte | `initiativeCards.js:484-492`, `initiativeCardRegistryCore.js:201-212` |
| Stato di gioco | sezione `state` dell'archivio, e basta | l'archivio sovrascrive il token; tra computer vince il server | `actorStateArchive.js:136-224` |
| PF per nome (token non agganciati) | `…/hpMemory/local` (tutte le stanze) e `…/hpMemory` della stanza | la data più recente | `hpMemory.js:151-156` |

Nessuna di queste letture tiene una copia in memoria: `localStorage`, IndexedDB e i metadata della stanza si rileggono
ogni volta. **Le memorie che contano sono altre**, e dicono «questo token l'ho già sistemato»:

| Memoria | Pagina | Cosa ricorda | Si azzera |
| --- | --- | --- | --- |
| `hydratedEpoch`, `hydratedItems`, `currentItems` | sfondo, `actorVitalsStore.js:262-269` | la scena già ripristinata, i token già ripristinati, l'ultima lista di token vista | cambio scena, F5 |
| `restoredItems`, `lastSignature` | sfondo, `actorStateArchive.js:79-81` | i token a cui lo stato è stato dato (solo i loro cambi vanno all'archivio) | cambio scena, F5 |
| `relinkTried` | sfondo, `background.js:416` | i token senza identità già provati per nome, immagine e fazione | cambio scena, F5 |
| `initiativeCardHydrationCompleted` | tracker, `initiativeCards.js:71` | i token già provati per la scheda (la chiave cambia a ogni evento: non blocca) | F5 del tracker |

### Chi scrive i token, strada per strada

| Strada | Scheda | PF | Stato, fazione, Aiuto |
| --- | --- | --- | --- |
| **Avvio (F5) e apertura di una scena** | `realignStaleInitiativeCards` su tutta la scena (`background.js:346-359`); il tracker ridà le schede ai token in iniziativa senza azioni rapide | `reconcileCurrentScene`: **tutti** i token agganciati prendono il registro (`actorVitalsStore.js:667-672`) | subito dopo i PF, sugli stessi token |
| **Import da file** | l'import scrive solo l'archivio; poi il messaggio `imported` → `relinkActorTokens({ realignAll: true })` (`background.js:366-413`): aggancio, schede, e `realignActors` su **tutti** i personaggi della scena | come sopra | come sopra |
| **Arrivo dal server** | `onCardsPulled` → schede di tutta la scena | `onVitalsPulled` → `realignActors` dei soli personaggi arrivati | `onStatePulled`, idem |
| **Token che compare in una scena aperta, già agganciato** (una copia incollata; **non** un asset della barra, che arriva nudo) | **nessuno** (C5) | `handleItemEvent`: una volta, se l'evento è riconosciuto come «comparso» (`actorVitalsStore.js:713-735`) | solo dentro quel ripristino |
| **Token che compare senza identità** (PG o alleato) | dopo l'aggancio: `realignInitiativeCards` | 300 ms, poi aggancio (`background.js:418-434`) e `realignActors` degli agganciati: due occasioni | idem |
| **Token nudo che entra in iniziativa** (il caso dell'utente) | vedi la sezione dell'ingresso in iniziativa: scrivono in quattro, da due pagine | | |

Il server si legge all'avvio, a ogni apertura di scena e quando questa pagina scrive qualcosa
(`actorArchiveSyncRuntime.js:164-178`): non c'è una lettura periodica. Quello che arriva riallinea i token.

## Cause trovate

In ordine di probabilità per il sintomo «vecchio finché non ricarico». «Verificato» vuol dire letto nel codice;
«riprodotto» vuol dire fatto girare sui moduli veri con uno script fuori dal repository (cinque casi, tutti verdi nel
senso atteso: il difetto c'è).

### C1. Il token che compare mentre lo sfondo sta sistemando un altro token non viene ripristinato (riprodotto)

Tre fatti del codice, insieme:

- gli eventi dei token arrivano a ogni ascoltatore **in fila**: il successivo parte quando il precedente ha finito
  tutte le sue attese (`sceneItemChangeDispatcherCore.js:651`);
- il ripristino rilegge la scena dal vivo e tiene quella lista come «l'ultima vista»
  (`actorVitalsStore.js:493-495` e `583-585`, `currentItems = liveItems`); lo fa anche `realignActors` (dopo un
  aggancio, un import, un arrivo dal server);
- per decidere se un token «è comparso», l'evento dice chiaramente «prima non c'era» (`before: null`,
  `sceneItemChangeDispatcherCore.js:438`), ma lo store, davanti a quel `null`, guarda la sua lista
  (`actorVitalsStore.js:719`: `beforeById.get(id) ?? previousById.get(id)`).

Se il token B entra in scena mentre lo sfondo sta ancora lavorando sul token A, la rilettura dal vivo vede già B.
Quando arriva l'evento di B, lo store lo trova nella sua lista, conclude che non è nuovo (`wasAdded` falso, riga 720)
e non lo ripristina. Nessun evento successivo lo fa: `wasAdded` e `wasLinked` restano falsi. B tiene i valori
dell'asset fino al prossimo ripristino di tutta la scena, cioè F5 o il cambio di scena.

Cosa resta vecchio su B: **PF, slot e risorse, PF temporanei, fazione, Aiuto e Banchetto** (lo stato viene dato solo
dentro il ripristino dei PF, `actorVitalsStore.js:452-461`).

**La scrittura vecchia che vince.** Subito dopo, lo stesso evento passa al salvataggio (`actorVitalsStore.js:741-757`):
se B ha PF validi, quelli dell'asset entrano nel registro **con la data di adesso**, e da lì nella copia locale,
nell'archivio e sul server. Riprodotto: registro 11/40, token dell'asset 40/40 → registro 40/40. Se B è a 0/0 non
scrive nulla e resta 0/0: è il caso «alcuni token a 0/0 fino a F5», e F5 lo ripara perché il registro è rimasto giusto.

**Quando succede in stanza (ipotesi, la finestra dipende dai tempi di Owlbear):** più token trascinati uno dopo l'altro,
soprattutto se tra loro ce n'è uno **senza identità** (il suo aggancio parte dopo 300 ms, scrive la stanza e i token, e
poi chiama `realignActors`, che rilegge la scena uno o più secondi dopo); un token trascinato subito dopo l'apertura
della scena, mentre arriva la risposta del server. Spiega «alcuni sì e altri no».

### C2. Il token che compare prima che il ripristino della scena sia finito (verificato)

Il ripristino sugli eventi vale solo se la scena è già stata ripristinata tutta (`actorVitalsStore.js:714`,
`hydratedEpoch`). `hydratedEpoch` si mette alla **fine** del giro di base (righe 577 e 657), che attende archivio,
stanza, scritture sui token e stato di gioco. Un token che compare prima salta il ripristino e passa al salvataggio,
come in C1. Finestra breve in una scena vuota, più lunga in una scena piena.

### C3. Se il primo ripristino della scena fallisce, nessun token aggiunto dopo viene ripristinato (riprodotto)

Un errore di Owlbear in `updateItems`, o nella scrittura della stanza, interrompe il giro di base prima che metta
`hydratedEpoch`. L'errore è ingoiato in silenzio (`actorVitalsStore.js:802`, `.catch(() => {})`) e non c'è un secondo
tentativo fino al cambio di scena. Da lì in poi ogni token trascinato resta com'è. Meno probabile di C1, ma l'effetto
è esattamente «tutta la sessione sbagliata, F5 la ripara» e nel log non lascia traccia.

### C5. La scheda di un token già agganciato che compare in una scena aperta non viene riallineata (verificato)

`realignStaleInitiativeCards` (R1b) gira all'apertura della scena, all'arrivo di schede dal server e dentro l'aggancio.
L'ascolto dei token che compaiono prende **solo quelli senza identità** (`background.js:424`). Un token che arriva già
agganciato, con la scheda vecchia che porta con sé, non fa partire niente. Il tracker non lo copre: ridà la scheda
solo ai token in iniziativa **senza azioni rapide** (`sceneItemChangeDispatcherCore.js:320-324`), e una scheda di PG di
solito ne ha (è P1 dello studio dell'archivio). Restano l'apertura della scheda del personaggio e F5.

Cosa resta vecchio: CA, livello, CD e bonus, slot massimi, incantesimi, capacità, azioni rapide. È la causa più
semplice di «per le schede ci è voluto un F5».

### C6. Pagine con versioni diverse dopo un deploy (ipotesi, non verificabile dal codice)

Lo sfondo vive finché la stanza non si ricarica; le Opzioni si aprono ogni volta con il codice appena pubblicato. Il
28/11 ci sono stati più di dieci deploy con prove subito dopo. Un import fatto con le Opzioni nuove e uno sfondo vecchio
(senza l'aggancio dopo l'import, o senza l'aggancio dei token che compaiono) dà esattamente «F5 e va a posto». È già
stata l'ipotesi della prova di fc0882cf. Lo sfondo non dice la sua versione: non si può controllare senza V0.

### C4. Le copie locali comuni a tutte le stanze (riprodotto, ma non è questo sintomo)

Le chiavi sono tre, in `localStorage`, senza divisione per stanza:

- `com.thebigpicture.initiative/actorVitals/local` (`actorVitalsStore.js:43`);
- `com.thebigpicture.initiative/initiativeCards/local` (`initiativeCards.js:68`);
- `com.thebigpicture.initiative/hpMemory/local` (`hpMemory.js:35`).

**A favore dell'ipotesi dell'utente.** Ogni lettura le unisce alle altre fonti e ogni scrittura le riscrive intere
(`actorVitalsStore.js:332`, `initiativeCards.js:583`). Un valore scritto in un'altra stanza **dopo** quello di questa
vince qui: riprodotto, stanza 20/36, copia locale 35/36 più recente → il token prende 35/36. Vale per le schede allo
stesso modo, e la scheda dell'altra stanza, una volta data al token, entra nel registro di questa stanza, nell'archivio
e sul server. È la contaminazione già vista nelle prove (P7), e in incognito sparisce.

**Contro, per questo sintomo.** Le copie locali non hanno memoria in pagina: lo sfondo, il tracker e le Opzioni
leggono la stessa chiave e la rileggono ogni volta. Dopo F5 il risultato è **lo stesso** (riprodotto: 35/36 prima e
dopo). Un valore che F5 corregge non può venire da lì.

**Locale contro server.** Per schede e PF vince la data più recente, ovunque: una copia locale più vecchia non batte
mai quella arrivata dal server; la batte solo se è più recente, cioè se viene da un'altra stanza o da una prova a mano.
Per lo stato non esiste copia locale. Quindi un «conflitto» c'è solo nel senso di C4, e non si cura con F5.

### C7. I PF «per nome» salvati all'avvio con la data di adesso (verificato)

All'avvio lo sfondo aggancia i token senza identità e, se il registro non ha i loro PF, salva quelli della vecchia
memoria per nome **con `force` e la data di adesso** (`background.js:236-246`). Gli altri due semi (PF dal token,
stato dal token) hanno la data più vecchia possibile proprio perché un import o il server li battano; questo no. In una
stanza nuova, dopo un F5 fatto prima dell'import, i PF vecchi della memoria per nome diventano «i più recenti» e
l'import li lascia stare («sezioni più vecchie»). Non si cura con F5: è l'opposto del sintomo, ma tocca la stessa prova.

### Le due identità di Ezmerelda

Non c'entra con il sintomo. Un token dell'identità che ha solo la scheda non ha PF nel registro: resta a 0/0 **prima e
dopo** F5, perché 0/0 non è un valore valido né da ripristinare né da seminare. Serve la riunione delle identità.

## Patch proposta, per lotti

Nessun lotto tocca `initiativeList.js`, l'ordine d'iniziativa, il turno attivo o le barre sulla mappa.

| Lotto | Cosa | File | Tocca PF, token, stanza? | Rischio |
| --- | --- | --- | --- | --- |
| **V0** | Diagnostica: lo sfondo scrive nella console la sua versione all'avvio, e una riga per ogni token comparso («ripristinato» o «saltato», con il motivo). In Opzioni → Archivio un pulsante **«Riallinea la scena»**, che manda lo stesso messaggio dell'import | `background.js`, `actorVitalsStore.js` (solo `console.info`), `actorArchivePanel.js`, `options-modal.html` | no (il pulsante usa la strada dell'import, già provata) | minimo |
| **V1** | C1: lo store crede all'evento quando dice «prima non c'era»; guarda la sua lista solo se l'evento non parla di quel token | `actorVitalsStore.js:719`, una riga | sì, PF e stato dei token comparsi | basso: più ripristini, ognuno con il controllo «il token è cambiato nel frattempo» che c'è già |
| **V2** | C2 e C3: i token comparsi prima della fine del giro di base si mettono da parte e si ripristinano appena finisce; un giro di base fallito lascia un avviso nel log e si ritenta una volta. **Regola nuova:** un token non ancora ripristinato non scrive i suoi PF nel registro | `actorVitalsStore.js`, `handleItemEvent` e la fine del giro di base | sì, PF e registro (stanza, archivio, server) | medio: tocca la sincronizzazione dei PF. Da guardare: due token dello stesso personaggio, PF condivisi, token in una forma |
| **V3** | C5: un token **agganciato** che compare o cambia identità in una scena aperta fa partire, dopo 300 ms, lo stesso riallineamento delle schede dell'apertura della scena | `background.js`, l'ascolto dell'aggancio | sì: scheda del token (senza Cronologia) e, se cambia, registro della stanza con `skipUnchanged` | basso: è R1b, chiamato in un momento in più |
| **V4** | C7: i PF della memoria per nome salvati all'avvio hanno la data più vecchia possibile, come gli altri semi | `background.js:236-246`, opzione nuova in `saveCanonicalHP` | sì, registro dei PF | basso-medio |
| **V5** | C4: è A7, già prevista. In anticipo si può smettere di **leggere** le copie locali di PF e schede quando l'archivio è acceso (continuando a scriverle) | `actorVitalsStore.js`, `initiativeCards.js` | sì, tutte le letture di PF e schede | medio: una stanza il cui archivio non ha ancora tutto perde la rete di sicurezza; va con le prove di A7 |

Ogni lotto con la sua patch prevista e i suoi test prima del codice. V0, V1 e V3 sono piccoli e separati. La regola di
V2 esiste già per lo stato di gioco (`restoredItems`, `actorStateArchive.js:240`): i PF non ce l'hanno.

**Rischio comune (AGENTS.md):** V1, V2 e V4 toccano la sincronizzazione dei PF. Non toccano il turno attivo, l'ordine
d'iniziativa né le barre; un ripristino in più cambia `meta.hp` e le barre seguono dalla strada di sempre.

## Decisioni

| # | Domanda | Proposta |
| --- | --- | --- |
| D1 | Si parte da V0, V1 e V3, e si prova in stanza prima di V2? | **sì**: V0 dice quale causa è vera, V1 e V3 sono le più probabili e le più piccole |
| D2 | Vale la regola «un token non ancora ripristinato non scrive i suoi PF nel registro» (V2)? | **sì**: senza, i PF di un asset possono battere quelli veri e arrivare al server |
| D3 | Le copie locali: si smette di leggerle già adesso con l'archivio acceso (V5), o si aspetta A7? | **aspettare A7**, ma fare le prove dell'archivio in incognito o dopo aver svuotato le tre chiavi |
| D4 | Il pulsante «Riallinea la scena» nelle Opzioni resta anche dopo le correzioni? | **sì**: è il rimedio senza F5, e non costa |
| D5 | Dopo ogni deploy, F5 della stanza prima di provare | **sì**, finché lo sfondo non dice la sua versione (V0) |

## Esito di V0, V1 e V3

28 novembre 2026, approvati dall'utente (D1). V2, V4 e V5 non sono fatti.

- **V1** (`actorVitalsStore.js`, `handleItemEvent`): per decidere se un token è comparso conta il record dell'evento
  (`before: null` = prima non c'era); la lista dello store conta solo per i token di cui l'evento non parla. Un token
  già ripristinato non lo è due volte (`hydratedItems`). Test: il secondo token trascinato durante la gara prende i PF
  del registro, e i PF vecchi del suo asset non battono il registro. Senza la correzione i due test falliscono.
- **V3** (`background.js`): un token agganciato che compare in una scena aperta fa partire, dopo 300 ms, il
  riallineamento delle schede dell'apertura della scena (R1b). Vale anche con l'archivio spento, come R1b; scrive solo
  i token con una scheda più vecchia di quella del registro, e solo il GM.
- **V0**: all'avvio lo sfondo scrive `[take-initiative] sfondo:` con la versione; per ogni token agganciato comparso lo
  store scrive `[actorVitals] token comparsi` con nome, PF all'arrivo ed esito («ripristinato», «già ripristinato»,
  «saltato: la scena non ha finito il primo ripristino», «saltato»). In Opzioni → Archivio degli attori, **Scena
  aperta → Riallinea la scena** manda lo stesso messaggio dell'import: riaggancio, schede, PF e stato della scena
  aperta, senza file. Spento con l'archivio spento.

Le prove sono in [PROVE_IN_STANZA.md](PROVE_IN_STANZA.md), D5 (V0, V1, V3). Se dopo V1 un token resta ancora vecchio,
la riga `token comparsi` dice se è C2 («la scena non ha finito il primo ripristino»): allora serve V2.

## La strada dell'ingresso in iniziativa (asset senza dati del plugin)

28 novembre 2026, sera. Seguito dello studio, nessun codice cambiato. Il sintomo, detto meglio dall'utente: dopo aver
messo i PG **in iniziativa** alcuni valori erano vecchi; uscire e rientrare dalla stanza li correggeva.

### Cosa succede, passo per passo

Un token trascinato dalla barra non ha `com.thebigpicture.initiative/meta`: per il plugin non esiste finché non entra
in iniziativa. L'ingresso è una scrittura sola, piccola:

- dal menu del token (`ctx-add.ts:80-91`): `initiative` 10, la fazione scelta dal GM, `inInitiative: true`;
- dal «+» del tracker (`initiativeList.js:1892-1923`): la fazione viene dal registro delle fazioni (stanza e copia
  locale `…/factionRegistry/local`, anche questa comune a tutte le stanze), altrimenti quella del token, altrimenti
  **nemico**.

Nessuno dei due scrive PF, scheda o identità. Li portano dopo, **quattro scrittori da due pagine**, ognuno per conto
suo. I tempi sono quelli del codice; i ritardi veri di Owlbear non li ho misurati.

| Quando | Pagina | Chi | Cosa scrive sul token | Da dove |
| --- | --- | --- | --- | --- |
| subito | tracker | l'evento degli item: `reconcileStateWithItems`, `renderAll("items-fallback")`, poi **parte la compilazione delle iniziative** (`initiativeList.js:12866-12872`) | niente (ordine d'iniziativa nella scena) | |
| subito | tracker | `quickActionHydration` → `restoreInitiativeCardQuickActionsFromMemory` → `loadInitiativeCard(hydrate)` (`initiativeList.js:12780-12797`, `initiativeCards.js:747-880`) | **scheda, identità** (presa dalla voce del registro trovata per nome e immagine), pill dell'Indebolimento | registro delle schede: copia locale, archivio, stanza |
| 150 ms | tracker | `legacyHpHydration` → `scheduleHPMemoryAutofill` → `applyHPMemoryToSceneForMissingHP` (`initiativeList.js:12879-12893`, `hpMemory.js:491-622`) | **PF e PF massimi**, fazione se manca | memoria per nome e immagine: stanza e copia locale |
| 300 ms | sfondo | l'aggancio (`background.js:440-456`, `migrateInitiativeCardActorIdentities`): con `inInitiative` un token senza fazione vale «alleato» (`actorIdentityCore.js:95-105`) | **identità** (solo quella) | registro delle schede |
| quando arriva l'identità, da chiunque | sfondo | store dei PF, `wasLinked` (`actorVitalsStore.js:714-735`) | **PF del registro**, condizioni a 0 PF | registro dei PF |
| subito dopo | sfondo | `actorStateArchive.restore` con `appeared` | **slot, risorse, PF temporanei, tiri contro la morte, fazione, Aiuto e Banchetto** | sezione `state` dell'archivio |
| se l'aggancio l'ha fatto lo sfondo | sfondo | `realignInitiativeCards`, poi `realignActors`: una seconda passata di PF e stato | come sopra | |

Tre cose da notare:

- **Chi aggancia è una gara** tra il tracker (con la scheda) e lo sfondo (dopo 300 ms, senza scheda). Se vince il
  tracker, lo sfondo non trova più nessuno da agganciare e **la seconda passata non c'è** (`background.js`,
  `if (!realignAll && !linked.size) return`).
- **La memoria per nome è ferma da quando il personaggio ha un'identità.** Si aggiorna solo dai token senza identità
  (`hpMemory.js:85-99`, `pcKeyFromItem` dà `null` per un token agganciato). Per un PG agganciato da settimane contiene i
  PF di allora, o quelli di una prova in un'altra stanza. È da lì che viene un valore «vecchio» come 35/36: ogni token
  nudo che entra in iniziativa lo riceve per primo, e deve poi essere corretto dall'aggancio.
- La compilazione delle iniziative parte da sola e **ferma i ridisegni del tracker** finché dura.

### Cause, in ordine di probabilità

**I1. Il tracker del GM resta al disegno dell'ingresso finché dura la compilazione delle iniziative (letto nel codice,
non riprodotto).** All'ingresso il tracker ridisegna una volta e subito dopo accende la compilazione
(`startInitiativeFillMode`, `initiativeList.js:7810-7826`: `__suspendRenders = true`). Da lì ogni ridisegno torna
«rimandato»: quello intero (`initiativeList.js:11977-11979` e `11996-11998`) e quello delle singole card
(`initiativeList.js:11928-11931`, `11860-11863`). La scheda, i PF del registro, la fazione, Aiuto e gli slot arrivano
**dopo** quel primo disegno, tra 150 ms e qualche secondo. Il tracker mostra quindi quello che c'era al primo disegno:
niente PF, oppure i PF della memoria per nome (vecchi), secondo quanto è stato veloce ogni scrittore. Per questo
«alcuni». I dati sui token sono giusti: è solo il disegno. Tutto si ridisegna quando la compilazione finisce
(`finishInitiativeFillMode`: ultima iniziativa scritta, Esc, clic fuori) o quando si ricarica.

- A favore: è l'unica causa che non richiede una gara persa; succede a ogni ingresso; è lo stesso meccanismo del
  «tracker fermo» del 21/11 (608d3fab aveva corretto il caso in cui la compilazione restava accesa per sempre).
- Contro: se il GM scrive subito le iniziative non la vede. Non so se nell'episodio la compilazione era ancora
  aperta. La finestra dei giocatori non ha la compilazione e disegna giusto.

**I2. Lo stato di gioco non arriva al token se il token cambia mentre viene scritto, e poi l'archivio lo perde
(riprodotto).** Il ripristino dello stato fa un piano, poi scrive. Se tra le due cose il token è cambiato in uno dei
campi che guarda (pill, incantesimi, PF, fazione, stato delle capacità), **slot, risorse, PF temporanei e tiri contro
la morte restano com'erano** (`actorStateArchive.js:201-212`); dopo 205e25bd arrivano comunque fazione, Aiuto e
Banchetto. All'ingresso in iniziativa il token cambia proprio in quel momento: la scheda rimette la pill
dell'Indebolimento, la memoria per nome scrive i PF, le condizioni a 0 PF. La collisione è già stata vista in stanza
(secondo giro della prova di S4). Poi:

- il token viene comunque segnato come «ripristinato» (`actorStateArchive.js:221`);
- un ricaricamento, **finché lo stato del token non cambia**, lo ripara: l'archivio è ancora giusto;
- al **primo cambio** di stato del token (uno slot speso, PF temporanei, una pill) lo stato del token, con gli slot
  pieni, viene scritto sull'archivio con la data di adesso (`actorStateArchive.js:240-262`) e va al server. Da lì il
  ricaricamento non ripara più.

Riprodotto: archivio con 1 slot su 4; il token cambia tra piano e scrittura; il token resta senza slot spesi; un
servizio nuovo (il ricaricamento) li rimette; senza ricaricare, al primo cambio l'archivio ha `resources: {}`.

**I3. La memoria per nome scrive i PF vecchi mentre lo store sta ripristinando quelli veri, e i vecchi vincono
(riprodotto).** L'autoriempimento decide chi riempire sulla lista di token dell'evento d'ingresso (senza identità) e
prima di scrivere ricontrolla solo che i campi dei PF siano uguali (`hpMemory.js:562-568`), **non** che il token sia
ancora senza identità. Se scrive tra il piano e la scrittura dello store, lo store vede il token cambiato, non
ripristina (`actorVitalsStore.js:592-600`) e salva i PF trovati sul token come i più recenti
(`actorVitalsStore.js:648-650`): nel registro, nell'archivio e sul server. Riprodotto: registro 20/36, memoria per nome
35/36 → token 35/36 e registro 35/36 con la data di adesso. **Non si cura ricaricando**, quindi non è il sintomo
dell'utente; ma è la stessa strada, ed è una perdita di dati. La finestra è stretta (decine o centinaia di
millisecondi) e cade proprio intorno ai 150 ms dell'autoriempimento.

**I4. Entrata dal «+» come nemico (letto nel codice).** Un PG nudo che il registro delle fazioni della stanza non
conosce entra come **nemico**. La memoria per nome e l'aggancio dello sfondo lo saltano (vogliono PG o alleato). Lo
aggancia solo il tracker, con la scheda; poi lo stato gli dà la fazione del personaggio. Funziona, ma dipende da una
sola pagina, e nel frattempo il token è un nemico (colore, regole di visibilità dei PF ai giocatori).

**I5. Senza scheda con contenuto, niente identità dal tracker.** Il tracker aggancia solo se il registro ha una scheda
con azioni rapide, incantesimi o classi (`initiativeCardRegistryCore.js:472-496`). Resta l'aggancio dello sfondo, che
vuole l'archivio acceso e una sola scheda per nome e immagine. Con due identità (Ezmerelda) lo sfondo non aggancia
(«ambiguo») e il tracker prende la scheda salvata per ultima: è il caso dello 0/0 che resta.

Le copie locali (C4) contano anche qui, e sono quattro: alle tre già dette si aggiunge `…/factionRegistry/local`. Non
spiegano un valore che il ricaricamento corregge, per le stesse ragioni di C4.

### Dare l'identità già al trascinamento?

**Cosa vorrebbe dire.** Quando un token CHARACTER compare e nome e immagine portano a **una sola** scheda di PG o
alleato con identità, lo sfondo gli scrive subito `actorProfileId`. Oggi non può: l'aggancio vuole un token PG o
alleato, e un token nudo non ha fazione; servirebbe una regola nuova («la scheda è di un PG o di un alleato», dalla
fazione ricordata nello stato dell'archivio, S1).

**Cosa si guadagna.** All'ingresso in iniziativa il token è già a posto: la memoria per nome lo salta (I3 sparisce),
il primo disegno del tracker ha già i valori giusti (I1 non si vede più per i PG), e tra piano e scrittura dello stato
non c'è più la ressa (I2 molto meno probabile).

**Cosa costa.** Appena il token ha l'identità, lo store dei PF e lo stato lo trattano come «agganciato» e gli scrivono
tutto: PF, slot, pill di Aiuto, e la **fazione**. Cioè un token fuori dall'iniziativa avrebbe fazione e PF.

- **Contro «barre e fazione solo in iniziativa»:** la fazione sì, verrebbe scritta prima. Si può tenere fuori (lo
  stato dà la fazione solo all'ingresso), ma è una regola in più nel ripristino dello stato. Le barre: sono montate
  dal tracker e non ho trovato in `hpbar-items.js` un controllo su `inInitiative`; **non ho verificato** se un token con
  PF ma fuori dall'iniziativa riceve la barra. Va verificato prima di decidere.
- **Token che non sono il personaggio:** un'immagine del PG usata per un'illusione, un Simulacro, una statua, una
  scena di viaggio. Oggi restano immagini nude. Con l'aggancio al trascinamento diventano il personaggio: PF
  condivisi con il token vero. Oggi lo stesso rischio c'è solo se entrano in iniziativa.
- **Scritture in più:** ogni PG trascinato in ogni scena riceve metadata, anche dove non si combatte. Pochi byte per
  l'identità, qualche kB se arriva anche la scheda (V3 la riallinea). Sono metadata del token, non della stanza: il
  budget della stanza non è toccato. Il registro delle schede si riscrive solo se cambia.
- **Mostri:** l'aggancio non vale per le schede dei mostri (D1 del bugfix), e deve restare così.

**Alternative, senza toccare il momento dell'aggancio:**

- **A. Mettere ordine all'ingresso** (N2, N3, N4 sotto): la memoria per nome non scrive su un token che ha già o sta
  per avere un'identità; lo stato saltato si riprova; un token appena agganciato non scrive i suoi PF nel registro.
  Toglie I2 e I3 lasciando tutto il resto com'è.
- **B. Far ridisegnare il tracker** (N1): toglie I1, che è la più probabile, per tutti i token e non solo per i PG.
- **C. Solo l'identità al trascinamento, i dati all'ingresso:** il token prende `actorProfileId` subito, ma PF, stato
  e fazione arrivano quando entra in iniziativa. Rispetta «barre e fazione solo in iniziativa», ma chiede allo store
  dei PF e allo stato di aspettare `inInitiative`: è un cambio della regola «un token agganciato è ripristinato», che
  oggi vale anche per i token fuori dall'iniziativa nelle scene aperte. Rischio medio-alto.

**Parere:** non come primo passo. I1 è un difetto di disegno e l'aggancio anticipato lo nasconde solo per i PG; I2 e
I3 si chiudono con A, con patch piccole e senza cambiare cosa è un token agganciato. L'aggancio al trascinamento
si può riprendere dopo, se le prove dicono che l'ingresso è ancora lento o instabile.

### Lotti proposti

Nessun lotto tocca l'ordine d'iniziativa, il turno attivo o gli item delle barre.

| Lotto | Cosa | File | Tocca PF, token, stanza? | Rischio |
| --- | --- | --- | --- | --- |
| **N0** | Diagnostica: lo sfondo scrive `[actor-archive] ingresso in iniziativa` per ogni token nudo che entra, e due secondi dopo una seconda riga con identità, chi l'ha data, PF del token e del registro, stato del token uguale o no a quello dell'archivio | `background.js` (solo `console.info`) | no | minimo |
| **N1** | I1: durante la compilazione il tracker ridisegna le card **che non hanno un editor aperto** quando i loro dati cambiano. In alternativa, più piccola: la compilazione parte dopo che i token entrati si sono assestati (identità arrivata, o un secondo) | `initiativeList.js` (`__runScheduledIncrementalTrackerItems`, oppure la sola chiamata a `startInitiativeFillMode` di riga 12871) | no: solo disegno | **medio**: è il file fragile, e `renderAll()` protegge apposta gli editor aperti. La patch non deve passare da `renderAll`; va vista in vista compatta e in vista espansa |
| **N2** | I2: un token il cui stato è stato saltato per la collisione **non** viene segnato come ripristinato e il ripristino si riprova dopo mezzo secondo, due volte al massimo | `actorStateArchive.js` | sì: metadata del token (slot, PF temporanei); non i PF, non la stanza | basso-medio: la riprova usa lo stesso controllo «è cambiato nel frattempo» |
| **N3** | I3, lato memoria: l'autoriempimento ricontrolla dal vivo, e nella scrittura, che il token sia ancora senza identità | `hpMemory.js` (due condizioni in più) | sì: PF, ma solo scritture in meno | basso. `hpMemory` non viene tolta né aggirata: i token mai agganciati restano come oggi |
| **N4** | I3, lato store: un token che ha appena preso l'identità e cambia tra piano e scrittura non salva i suoi PF nel registro; il ripristino si riprova una volta. È la regola di V2 | `actorVitalsStore.js` | sì: PF e registro (stanza, archivio, server) | medio: sincronizzazione dei PF. Da guardare: due token dello stesso personaggio, PF condivisi, forme |
| **N5** | I4: il «+» dà a un token nudo la fazione ricordata dal personaggio (PG o alleato) quando nome e immagine portano a una sola scheda con identità, prima di «nemico» | `initiativeList.js`, il blocco del «+» | sì: fazione del token all'ingresso | basso-medio: file fragile, ma è un blocco isolato; il registro delle fazioni della stanza resta più forte (regola di S1) |

Ordine consigliato: **N0** e le prove sotto, per sapere quale causa è vera; poi **N3** e **N2** (piccoli, fermano le
perdite); **N1** con la sua patch prevista; **N4** insieme a V2. N5 e l'aggancio al trascinamento dopo.

### Decisioni

| # | Domanda | Proposta |
| --- | --- | --- |
| E1 | N0 subito, e le tre prove sotto prima di altro codice? | **sì**: la prova 1 costa un tasto |
| E2 | N1: si tocca `initiativeList.js` per ridisegnare le card durante la compilazione? Quale delle due forme? | **sì, la seconda** (la compilazione parte dopo l'assestamento): un solo punto, nessun ridisegno nuovo. La prima solo se non basta |
| E3 | N2 e N3: via libera? | **sì** |
| E4 | N4: vale insieme a D2 (un token non ancora ripristinato non scrive i suoi PF)? | **sì**, con V2 |
| E5 | Identità al trascinamento | **no per ora**; si rivede dopo N1–N4. Se sì, va decisa prima la regola per fazione e barre fuori dall'iniziativa |
| E6 | La memoria per nome per i personaggi che hanno un'identità: si smette di usarla del tutto? | è A7 (`hpMemory` solo per i token mai collegati); N3 ne anticipa la parte che fa danni |

### Prove per l'utente

Quando, dopo l'ingresso in iniziativa, un PG mostra valori vecchi. **Senza ricaricare.**

1. **I1 in un tasto.** Guarda se un badge dell'iniziativa è tratteggiato o ha il campo aperto (la compilazione è
   accesa). Premi **Esc** nel campo dell'iniziativa aperto, o scrivi le iniziative fino all'ultima. Se i valori vanno a posto da soli, era
   il disegno fermo: i dati erano giusti.
2. **I1, controprova.** Prima di Esc guarda la finestra dei giocatori sullo schermo del tavolo e le barre sulla mappa:
   se lì i PF sono giusti e nel tracker del GM no, è I1.
3. **I2 e I3: i dati.** Opzioni → Archivio degli attori → **Riallinea la scena**. Nella console dello sfondo la riga
   `[actor-archive] riaggancio, token della scena` dà `pfToken` e `pfRegistro` con l'ora.
   - PF giusti nel registro, e dopo il riallineamento anche slot e risorse a posto → era I2 (lo stato saltato).
   - `pfRegistro` con i PF vecchi e l'ora dell'ingresso in iniziativa → è I3: la memoria per nome ha vinto. Qui il
     ricaricamento non aiuta; i PF giusti vanno rimessi a mano.
4. **Da dove viene il numero vecchio.** Nella console del contesto `background.html`:

   ```js
   Object.entries(JSON.parse(localStorage.getItem("com.thebigpicture.initiative/hpMemory/local") || "{}"))
     .filter(([key]) => /dars|gunter|zorya|laxir/i.test(key))
     .map(([key, entry]) => ({ nome: key.split("||")[0], pf: `${entry.hp}/${entry.hpMax}`,
       del: entry.t ? new Date(entry.t).toLocaleString("it-IT") : "", fazione: entry.attitude || "" }));
   ```

   Se i PF «vecchi» visti nel tracker sono quelli di questa tabella, vengono dalla memoria per nome. Lo script non è
   stato provato dentro Owlbear; la memoria della stanza (`…/hpMemory` nei metadata) non si legge dalla console.
5. **Il disegno fermo, nel dettaglio.** Nel contesto del tracker: `__tbpInitiativeDiagnostics.enable()`, poi metti un PG
   in iniziativa. Le righe `render:incremental-skipped-suspended` e i ridisegni «deferred» dopo l'ingresso dicono che
   i dati sono arrivati e il tracker non li ha disegnati.

### Esito della prova dell'Esc, di N2 e di N3

28 novembre 2026, sera. **I1 smentita:** in stanza i valori sono già giusti mentre il bordo dell'iniziativa è ancora
tratteggiato, quindi il tracker fermo alla compilazione non è la causa. N1 resta in sospeso.

L'utente ha approvato N3 e N2:

- **N3** (`hpMemory.js`, `applyHPMemoryToSceneForMissingHP`): prima di scrivere, la memoria per nome ricontrolla che il
  token sia ancora senza identità, sia nella rilettura dal vivo sia dentro la scrittura. I membri di un gruppo a PF
  condivisi (`sharedHpGuard`) restano come prima. Test: un token che prende l'identità mentre la memoria legge non
  riceve i PF della memoria; senza identità la memoria lo riempie ancora. Senza la correzione il primo fallisce.
- **N2** (`actorStateArchive.js`, `restore`): un token cambiato fra il piano e la scrittura non è contato ripristinato
  e si ripristina di nuovo dopo mezzo secondo, due volte al massimo; dopo, è contato come prima, così il suo gioco
  arriva comunque all'archivio. Aiuto, Banchetto e fazione continuano ad arrivare già al primo giro (205e25bd). Test:
  gli slot saltati nella gara arrivano al secondo giro, e fino ad allora un cambio del token non scrive l'archivio.
  Senza la correzione fallisce.

Le prove sono in [PROVE_IN_STANZA.md](PROVE_IN_STANZA.md), D5 (N2, N3).

### Esito di N0, N4 con V2, N5 e V4

28 novembre 2026, sera, su richiesta dell'utente («procedi coi lotti mancanti»). **N1 non è fatto**: la prova dell'Esc
ha smentito I1. **V5 non è fatto**: è A7, con le sue prove (decisione D3).

- **N0** (`background.js`): con l'archivio acceso, un token senza identità che entra in iniziativa scrive
  `[actor-archive] ingresso in iniziativa`, e due secondi dopo `…, due secondi dopo`: identità, PF sul token e nel
  registro (con l'ora, «seme» per i semi), fazione, scheda.
- **V2 e N4** (`actorVitalsStore.js`): un token comparso o agganciato il cui ripristino aspetta non salva i suoi PF nel
  registro. Aspetta se la scena non ha finito il primo ripristino (C2): lo prende appena finisce. Aspetta anche se è
  cambiato fra il piano e la scrittura del suo ripristino (N4): si riprova dopo 300 ms, la seconda volta come prima.
  Un primo ripristino della scena fallito lascia `[actorVitals] scene restore:` nel log e si riprova una volta dopo un
  secondo (C3). I token ripristinati con la scena salvano come sempre: la regola non tocca chi c'era già.
- **N5** (`initiativeCards.js`, `rememberedActorAttitudesForItems`, e il blocco del «+» in `initiativeList.js`): con
  l'archivio acceso, un token senza identità il cui nome e la cui immagine portano a una sola scheda con identità prende
  la fazione ricordata dal personaggio (PG o alleato), dopo il registro delle fazioni della stanza e prima di
  «nemico». Il menu contestuale non cambia: lì la fazione la sceglie il GM.
- **V4** (`saveCanonicalHP` con `seed`, `background.js` all'avvio): i PF presi dalla memoria per nome all'avvio sono un
  seme, con la data 1, e qualunque record vero li batte.

Test: V2 (token arrivato durante il primo ripristino, primo ripristino fallito), N4 (scrittura in mezzo, riprova, poi
salvataggio normale), V4 (seme datato 1). N5 non ha un test unitario: legge il registro delle schede e l'archivio
attraverso l'SDK; va provato in stanza. Prove in [PROVE_IN_STANZA.md](PROVE_IN_STANZA.md), D5.

### Cosa non ho verificato, per questa strada

- I1 non è riprodotto: serve il tracker vero o il banco. È letto nel codice, riga per riga.
- I tempi veri dei quattro scrittori in stanza, e quindi quanto spesso capitano I2 e I3. Le collisioni di I2 sono già
  state viste in stanza; I3 no.
- Quali valori erano vecchi nell'episodio (PF, slot, fazione, scheda): l'utente ha detto «alcuni valori».
- Se le barre sulla mappa compaiono per un token con PF fuori dall'iniziativa.
- Le riproduzioni sono un secondo script fuori dal repository, sui moduli veri: I2 (con il ricaricamento che ripara e
  l'archivio che poi perde gli slot), I3, e il controllo (senza scrittura in mezzo il token prende i PF del registro).

## Perché il riaggancio all'ingresso non parte in certe scene

29 novembre 2026. Studio, nessun codice cambiato. Riguarda il rilancio dopo due secondi (c8d671b5), che l'utente vuole
sostituire con una correzione della causa.

### I fatti

Bundle 7d937425, archivio acceso, GM. Gli asset della barra arrivano nudi.

- **Scena A**, usata di recente: cinque token messi in iniziativa. Nel log dello sfondo: `ingresso in iniziativa (5)`,
  `riaggancio {agganciati: 5}`, `[actorVitals] riallineo`, `due secondi dopo`. Tutto giusto.
- **Scena B**, non usata da tempo, dopo un F5: `ingresso in iniziativa (5)`, poi `due secondi dopo` con Zorya e
  Vàlaxir agganciati e con i PF del registro, e Gunter (38/38), Dars (6/49) ed Ezmerelda (0/0) senza identità e senza
  scheda. **Nessuna** riga `riaggancio`, `riaggancio, non agganciati`, `[actorVitals]`, nessun avviso `relink:`.
  «Riallinea la scena» e F5 sistemano tutti.

### Dove il riaggancio può tacere

L'ascolto è in `background.js:461-477`, il riaggancio in `background.js:391-455`. Un token è candidato se è un
CHARACTER senza identità, PG o alleato (`isLegacyActorMigrationEligible`: con `inInitiative` e senza fazione vale
«alleato»), e se non è già in `relinkTried` con lo stesso nome, immagine e fazione. I candidati vengono segnati come
provati **subito**, prima di provare (riga 472), poi dopo 300 ms parte `relinkActorTokens`.

Da lì il codice scrive sempre una riga, tranne in quattro punti:

| # | Dove | Quando tace | In scena B? |
| --- | --- | --- | --- |
| 1 | l'ascolto, `background.js:466-471` | nessun candidato: i token sono già in `relinkTried` con la stessa chiave | **no**: prima dell'ingresso un token nudo non è idoneo, quindi non può essere stato provato; `relinkTried` si scrive solo lì |
| 2 | `background.js:395`, primo controllo | archivio spento, scena non pronta, epoca cambiata | **no**: la riga `due secondi dopo` esce solo se l'epoca presa all'ingresso è ancora quella (`background.js:539`); ogni scarico della scena aumenta l'epoca (`sceneEpoch.js`), quindi tra 0 e 2 secondi l'epoca era valida |
| 3 | `background.js:398`, dopo la migrazione | epoca cambiata durante la migrazione | **no**, per lo stesso motivo |
| 4 | `background.js:399-424` | al momento della lettura non c'è **nessun** token senza identità e idoneo: niente «non agganciati», niente «riaggancio» | **è l'unico che resta** |

Un errore scrive `[actor-archive] relink:`. Le chiamate a Owlbear scadono dopo 5 secondi con un errore
(`MessageBus.js`, `sendAsync`), quindi un'attesa infinita lì non c'è. Una coda bloccata del registro delle schede
bloccherebbe anche «Riallinea la scena», che invece funziona. Il dispatcher consegna lo stesso evento all'ascolto del
riaggancio e a quello della riga `ingresso in iniziativa` (stessi filtri di dominio, `sceneItemEvents.js:65`): se uno
l'ha visto, l'ha visto anche l'altro. Lo sfondo stampato due volte (due pagine vive) raddoppierebbe le righe, non le
toglierebbe.

**Quindi in scena B il riaggancio è partito, e quando ha letto la scena tutti e cinque i token avevano un'identità.**
Gliel'aveva data il tracker, che aggancia per conto suo con la scheda (`initiativeList.js:12780-12797`,
`loadInitiativeCard`): in A è arrivato prima lo sfondo (e ha scritto la sua riga), in B il tracker. Non è una scena
«dove il riaggancio non parte»: è una scena dove il tracker è stato più veloce di 350 ms. Dopo un F5, in una scena
quasi vuota, il tracker ha meno da disegnare.

### Perché poi tre token sono senza identità

Qui c'è la causa vera, e non sta nel riaggancio.

**L'`updateItems` di Owlbear non scrive un campo: rimette tutto `metadata`.** L'SDK legge gli item, applica la
funzione, e per ogni item cambiato manda la chiave di primo livello intera
(`node_modules/@owlbear-rodeo/sdk/lib/api/scene/SceneItemsApi.js:35-66`: `nextUpdates[index][key] =
nextState[index][key]`, con `key` = `metadata`). Tra la lettura e l'invio passa il tempo che la pagina ci mette a
riprendere la parola. Se in quel tempo un'altra pagina scrive lo stesso token, la seconda scrittura **cancella la
prima**, anche se toccano campi diversi. Non ho letto il codice di Owlbear dal lato suo: do per vero che un
aggiornamento parziale sostituisca le chiavi che porta, come l'SDK è costruito per fare.

All'ingresso in iniziativa scrivono lo stesso token, da due pagine:

- **il tracker, da sé:** la memoria per nome (`hpMemory.js:576`), 150 ms dopo l'ingresso. Il tracker in quel momento
  sta ridisegnando e accendendo la compilazione: è la pagina più lenta a riprendere la parola;
- **lo sfondo**, per conto del tracker: scheda, identità e Indebolimento (il coordinatore), un token alla volta;
- **lo sfondo**, da sé: l'identità (migrazione), i PF del registro, lo stato.

La memoria per nome legge i token (Zorya e Vàlaxir hanno già l'identità: N3 li salta), poi il tracker resta occupato;
intanto arrivano scheda e identità di Gunter, Dars ed Ezmerelda; poi la memoria per nome manda il suo `metadata`,
quello di prima, con i PF aggiunti. Risultato: **identità vuota, scheda assente, PF della memoria per nome**. È
esattamente la riga `due secondi dopo` della scena B: 38/38, 6/49, 0/0, `scheda: false`. N3 controlla che il token sia
senza identità, ma sulla lettura di quella pagina: non può vedere quello che arriva dopo.

**Riprodotto con l'SDK vero** (la classe `SceneItemsApi` di `node_modules`, due pagine, una lenta): la pagina lenta
scrive i PF e il token perde identità e scheda scritte nel frattempo dall'altra.

### Perché nessuno rimedia

- **Il riaggancio dello sfondo prova una volta sola.** Il token è in `relinkTried` dal momento dell'ingresso, con la
  stessa chiave: quando perde l'identità è di nuovo un candidato, ma l'ascolto lo scarta (`background.js:470`).
  Riprodotto con il dispatcher vero e l'ascolto copiato com'è: un solo giro, nessun candidato, e dopo la perdita
  dell'identità nessun altro giro. La nota sopra l'ascolto dice che «provato» serve a non riprovare un token **senza
  scheda**; ma il segno viene messo prima di sapere com'è andata, anche a un token che la scheda ce l'ha.
- **Lo store dei PF ripristina una volta sola.** `hydratedItems` ricorda token → personaggio
  (`actorVitalsStore.js:834`). Se il token perde l'identità e poi la riprende (il tracker gliela ridà quando vede la
  scheda sparire), per lo store è «già ripristinato»: restano i PF della memoria per nome, e al primo evento possono
  essere salvati nel registro come i più recenti (`actorVitalsStore.js:878-890`).
- «Riallinea la scena» e F5 non guardano l'evento ma lo **stato** della scena: per questo sistemano.

### Quanto è sicuro

- **Certo** (letto e riprodotto): l'`updateItems` dell'SDK rimette tutto `metadata`; il riaggancio prova una volta e
  segna prima di provare; lo store ripristina una volta per token e personaggio.
- **Certo, per esclusione:** in scena B il riaggancio è partito e non ha trovato nessuno. Non ho trovato nel codice
  un altro modo di tacere compatibile con le righe viste.
- **Probabile, non provato in stanza:** che a togliere l'identità sia stata proprio la memoria per nome del tracker.
  I PF dei tre token sono i suoi, e non c'è un altro scrittore lento su quei token in quel momento; ma lo stesso
  effetto lo dà qualunque pagina, anche un'altra estensione che scrive i suoi metadata sul token.
- **Punto debole:** dopo la perdita il tracker dovrebbe ridare scheda e identità da solo (la scheda cambiata lo fa
  ripartire). A due secondi non l'aveva ancora fatto. Non so se l'ha fatto dopo: la prova sotto lo dice.

### La correzione della causa

Il rilancio di c8d671b5 riprova dopo due secondi: copre il caso solo se la perdita avviene entro due secondi, e non
tocca né la scrittura che cancella né i PF. Al suo posto, tre cose piccole:

| Lotto | Cosa | File | Tocca token, PF, stanza? | Rischio |
| --- | --- | --- | --- | --- |
| **Q1** | **Togliere lo scrittore che cancella.** Con l'archivio acceso la memoria per nome non scrive un token che il registro delle schede sa agganciare (la stessa regola della migrazione: nome e immagine portano a una sola scheda con identità). Quel token riceve i PF dal registro, all'aggancio. Se il registro non ha i suoi PF, lo sfondo li semina dalla memoria per nome come fa già all'avvio (`background.js:219-254`, data «seme») | `hpMemory.js` (una condizione), `background.js` (il seme dentro `relinkActorTokens`) | PF: una scrittura in meno sul token; il seme è quello dell'avvio. Stanza: niente di nuovo | basso-medio. `hpMemory` resta per i token che il registro non conosce. Da provare: un PG mai salvato, che deve continuare a ricevere i PF per nome |
| **Q2** | **Il riaggancio guarda lo stato, non l'evento.** «Provato» si segna **dopo** il giro e solo ai token per cui il registro non ha una scheda sola (i `missed` di oggi); un token che **perde** l'identità torna candidato. Via il rilancio dei due secondi | `background.js`, l'ascolto e `relinkActorTokens` | token: l'identità, come oggi. Stanza: il registro delle schede si scrive solo se la migrazione aggancia, come oggi | basso |
| **Q3** | **Lo store dimentica un token che perde l'identità** (`hydratedItems`, `awaitingRestore`): quando la riprende viene ripristinato di nuovo, e nel frattempo non salva i suoi PF | `actorVitalsStore.js`, `handleItemEvent` | PF: un ripristino in più, con i controlli di sempre | basso-medio: sincronizzazione dei PF |
| **Q0** | Una riga `[actor-archive] identità persa` quando un token in iniziativa passa da un'identità a nessuna, con i campi cambiati nello stesso evento (PF comparsi = memoria per nome) | `background.js`, solo `console.info` | no | minimo |

Q1 toglie la causa nota; Q2 e Q3 fanno sì che una perdita, da qualunque pagina venga, si ripari da sola. Nessuno tocca
`initiativeList.js`, l'ordine d'iniziativa, il turno o le barre.

**Quello che resta fuori.** Il difetto è della piattaforma: ogni scrittura di una pagina può cancellarne una di
un'altra sullo stesso token. La cura completa è far passare dallo sfondo **tutte** le scritture dei metadata del token
fatte dal tracker (la memoria per nome, l'ingresso dal «+», le iniziative della compilazione), come già fanno gli
effetti. È un lavoro più grande e tocca `initiativeList.js`: da decidere a parte. Le altre estensioni non si possono
governare.

**Decisioni.**

| # | Domanda | Proposta |
| --- | --- | --- |
| F1 | Q0, Q2 e Q3 insieme, al posto del rilancio di c8d671b5? | **sì** |
| F2 | Q1: la memoria per nome non scrive più i token che il registro sa agganciare (archivio acceso)? | **sì**: è anche la fine dei «PF vecchi per un attimo» |
| F3 | Portare allo sfondo le altre scritture del tracker sui token? | **da studiare dopo**, se Q0 mostra altre perdite |

### Esito di Q0–Q3

29 novembre 2026, approvati dall'utente (F1, F2). Verificato nel codice dell'SDK: `updateItems` rimanda tutta la chiave
`metadata` letta prima (`SceneItemsApi.js`, le patch di primo livello), quindi una scrittura di un'altra pagina in mezzo
va persa. Il rilancio dei due secondi (c8d671b5) è tolto.

- **Q2** (`background.js`): l'ascolto del riaggancio prende i token senza identità finché un giro non ha trovato per loro
  nessuna scheda unica; «provato» (`relinkTried`) lo scrive il riaggancio, dopo il giro, solo per quelli. Un token che
  perde l'identità torna candidato.
- **Q3** (`actorVitalsStore.js`, `handleItemEvent`): un token che perde l'identità esce da `hydratedItems`; quando la
  riprende è ripristinato di nuovo dal registro. Test: perso con i PF della memoria per nome, ripreso, torna ai PF del
  registro e il registro non cambia; senza la correzione fallisce.
- **Q1** (`hpMemory.js`, `background.js`): con l'archivio acceso la memoria per nome lascia al riaggancio i token che il
  registro delle schede sa agganciare (una scheda con identità per nome e immagine). Il riaggancio, se il personaggio non
  ha PF nel registro, li semina dalla memoria per nome con la data più vecchia, come all'avvio. Test: con la scheda non
  scrive, senza la scheda scrive come prima; senza la correzione fallisce.
- **Q0** (`background.js`): `[actor-archive] identità persa`, con nome, identità di prima, PF prima e dopo, scheda e i
  campi cambiati nello stesso evento.

Q2 e Q1 nello sfondo non hanno test unitari: la prova è in stanza (D5).

### Verifica dei ripristini e PF interi di Aiuto (29/11)

Prova in stanza con 3dc45827: il riaggancio aggancia tutti (Q2), ma due secondi dopo Vàlaxir, agganciato dal tracker,
non ha PF (registro 44/44) e Aiuto non arriva a nessuno, senza righe «ripristino saltato»; «Riallinea la scena» sistema.
Lettura: le scritture dello sfondo sono state fatte e poi annullate da un'altra scrittura sullo stesso token (la scheda
del tracker all'ingresso), per lo stesso motivo di Q1. Ezmerelda arriva a 82/87 perché il suo registro è ancora 82/82
(regola vecchia). L'utente ha scelto la verifica dei ripristini; F3 (un solo scrittore dei metadata dei token) resta da
studiare se la verifica mostra sovrapposizioni frequenti.

- **Verifica dei PF** (`actorVitalsStore.js`, `verifyRestores`): un secondo e mezzo dopo un ripristino che ha scritto,
  fuori dal ripristino di tutta la scena, i token scritti si rileggono; uno tornato ai campi dei PF di prima, con lo
  stesso personaggio, si ripristina ancora una volta (con il suo stato), senza un'altra verifica. Riga
  `[actorVitals] ripristino annullato da un'altra scrittura, rifatto`. Un token cambiato dal GM nel frattempo non è
  toccato.
- **Verifica dello stato** (`actorStateArchive.js`): lo stesso per slot, fazione, Aiuto e Banchetto, contro i campi del
  token prima della scrittura. Riga `[actor-state] ripristino annullato da un'altra scrittura, rifatto`.
- **PF interi di Aiuto nel registro**: aprendo una scena dove il token principale ha i PF interi con Aiuto (87/87) e il
  registro la versione tagliata (82/82), il registro impara 87/82, con la data spostata di un millesimo. Riga
  `[actorVitals] registro aggiornato con i PF interi`.

Test: i ripristini annullati tornano una volta e non si verificano di nuovo (senza la correzione falliscono); il
ricaricamento con Aiuto insegna al registro 35/30 senza toccare il token.

### Riallineamento a scritture finite (29/11)

Prova con 5a7fbfbe: Aiuto su Ezmerelda giusto, ma all'ingresso in iniziativa il risultato cambia da una prova all'altra
(questa volta il riaggancio dello sfondo non parte, Gunter agganciato dal tracker resta senza PF senza che lo store lo
abbia ripristinato, Dars ed Ezmerelda senza identità), e solo «Riallinea la scena» sistema. Ogni passo legato a un
evento (V1, Q2, Q3, la verifica) può saltare quando l'evento arriva fuso con un altro o una scrittura ne annulla
un'altra; «Riallinea la scena» guarda lo stato e funziona sempre.

Approvato dall'utente: lo sfondo (`background.js`) si segna i token che compaiono o entrano in iniziativa e, quando
nessuna scrittura li tocca per un secondo (al massimo quattro dal primo), fa per loro soli ciò che fa «Riallinea la
scena»: riaggancio, schede (R1b), PF e stato di gioco (`realignActors`). Idempotente: un token già giusto non è scritto.
Riga `[actor-archive] riallineo i token appena entrati` con i nomi. I passi legati agli eventi restano: quando
funzionano, il riallineamento non trova niente da scrivere.

### Esito in stanza e pulizia (29/11)

Prova in produzione di 5cc3465f: per la prima volta tutti i token entrati in iniziativa sono allineati senza «Riallinea la
scena» (identità, PF del registro, scheda, Aiuto; Ezmerelda 87/87, registro 87/82). Su richiesta dell'utente sono tolte le
righe di console temporanee della ricerca: `token trascinati`, `ingresso in iniziativa` e `due secondi dopo` (N0),
`seme dal token` e `senza PF e senza seme`, `riallineo` e `riallineamento fermato`/`ripristino fermato`,
`ripristino saltato`, `riaggancio, non agganciati`, `__tbpActorVitals`. Restano: `[take-initiative] sfondo` (versione),
`[actor-archive] riaggancio` (e la tabella dopo un import o «Riallinea la scena»), `riallineo i token appena entrati`,
`identità persa`, `[actorVitals] token comparsi`, `ripristino annullato da un'altra scrittura, rifatto` (PF e stato),
`registro aggiornato con i PF interi`. Q2 continua a segnare i token non agganciati, senza la riga.

### La prova per l'utente

Con la build di adesso, senza codice nuovo. Dopo un F5, in una scena quasi vuota: trascina i cinque token, mettili in
iniziativa, aspetta la riga `due secondi dopo`. Se qualcuno è senza identità:

1. **Aspetta dieci secondi, senza toccare niente**, poi Opzioni → Archivio degli attori → **Riallinea la scena** e
   leggi la riga `[actor-archive] riaggancio {dopoImport: true, agganciati: N}`.
   - **N = 0:** i token avevano già ripreso l'identità (dal tracker) quando hai premuto. La catena è quella scritta
     sopra, compreso il punto debole. Nella riga `riaggancio, token della scena` guarda `pfToken` e `pfRegistro` di
     Dars: se sono uguali e sono i PF della memoria per nome, lo store li ha salvati (è quello che Q3 ferma).
   - **N = 3:** erano ancora senza identità dopo dieci secondi: il tracker non rimedia, e Q2 è indispensabile.
2. **La controprova di Q1.** Nella console del contesto `background.html`, prima di trascinare:

   ```js
   localStorage.setItem("com.thebigpicture.initiative/hpMemory/local", "{}");
   ```

   Toglie la copia locale della memoria per nome; quella nella stanza resta, quindi vale solo se la stanza non ha
   voci per quei personaggi (in una stanza nuova, o in incognito). Senza memoria per nome non c'è scrittore lento:
   se la perdita sparisce, era lei.
3. Con c8d671b5 in produzione: la riga `riaggancio ritentato` dice che a due secondi qualcuno era senza identità. Se
   dopo quella riga i PF sono ancora quelli vecchi, è Q3.

Le riproduzioni sono un terzo script fuori dal repository: l'`updateItems` dell'SDK vero fra due pagine; l'ascolto
del riaggancio sul dispatcher vero con i token già agganciati (tace, e non riparte dopo la perdita); il controllo
(token ancora senza identità al giro: li vede, come in scena A).

## Prove in stanza per confermare la diagnosi

*Scritte prima della prova in produzione: valgono per i token che compaiono già agganciati e per l'import. Per
l'ingresso in iniziativa vedi «Prove per l'utente» qui sopra.*

Da fare **prima** di ricaricare, quando un token mostra valori vecchi. Non sono state fatte: lo studio non ha aperto
Owlbear. Le prove nuove non sono ancora in `PROVE_IN_STANZA.md`.

1. **Il rimedio senza F5.** Opzioni → Archivio degli attori → «Importa da file», con un file qualsiasi dell'archivio
   (anche uno che dà «Niente di nuovo»). L'import riallinea tutti i personaggi della scena.
   - Il token va a posto → i valori giusti c'erano: è C1, C2 o C3 (PF e stato) o C5 (scheda).
   - Il token resta sbagliato → il registro stesso ha il valore sbagliato: è C4 o C7, o una scrittura vecchia di C1.
   Nella console dello sfondo l'import scrive `[actor-archive] riaggancio, token della scena`: per ogni token
   `pfToken` e `pfRegistro` con l'ora. Se sono uguali e sbagliati, guarda l'ora: «adesso» vuol dire scrittura vecchia
   (C1, C7), un'ora di un'altra prova vuol dire copia locale (C4).
2. **In incognito.** La stessa sequenza in una finestra in incognito (copie locali vuote). Se il difetto resta, non
   sono le copie locali.
3. **C1 a comando.** *Non si può fare con la barra: gli asset arrivano nudi. Vale solo con token copiati da un'altra
   scena (Ctrl+C, Ctrl+V), che portano l'identità.* Scena aperta da qualche secondo. Incolla un PG **senza** identità e,
   entro due secondi, uno **con** identità. Prima di V1 il secondo poteva restare con i valori della copia.
4. **C5 a comando.** *Come sopra: solo con un token copiato da un'altra scena.* In una scena cambia la CA di un PG e
   salva. Apri un'altra scena, aspetta, incolla lo stesso PG copiato prima del cambio. **Senza aprire la scheda** (aprirla la riallinea): dove il plugin mostra la CA
   senza la scheda, per esempio nella console degli attacchi, è quella vecchia. Cambia scena e torna: è quella nuova.
5. **C6.** Dopo un deploy, senza F5: Opzioni → Manutenzione mostra la versione delle Opzioni. Se una prova fallisce e
   dopo F5 riesce senza altre differenze, rifalla partendo da F5: se non fallisce più, era la pagina vecchia.
6. **Ezmerelda.** Se il suo token è a 0/0 anche dopo F5, sono le due identità. Se F5 la ripara, è C1.

### Dalla console

Nel DevTools scegli il contesto **`background.html`** del plugin. Lo storage è partizionato: dal contesto principale
non si vede niente. Gli script non sono stati provati dentro Owlbear.

**PF: archivio contro copia locale, per ogni personaggio.**

```js
(async () => {
  const open = indexedDB.open("com.thebigpicture.initiative.actor-archive");
  const db = await new Promise((ok, no) => { open.onsuccess = () => ok(open.result); open.onerror = () => no(open.error); });
  const all = db.transaction("records").objectStore("records").getAll();
  const rows = await new Promise((ok) => { all.onsuccess = () => ok(all.result); });
  db.close();
  const local = JSON.parse(localStorage.getItem("com.thebigpicture.initiative/actorVitals/local") || "{}").actors || {};
  const ora = (t) => (t > 1 ? new Date(t).toLocaleString("it-IT") : t === 1 ? "seme" : "");
  console.table(rows.filter((r) => r.kind === "actor").map((r) => {
    const v = r.sections?.vitals?.value;
    const l = local[r.id];
    return {
      stanza: String(r.roomId).slice(-6), nome: r.name, id: String(r.id).slice(-8),
      pfArchivio: v ? `${v.hp}/${v.hpMax}` : "", del: ora(v?.updatedAt), daInviare: !!r.sections?.vitals?.dirty,
      pfLocale: l ? `${l.hp}/${l.hpMax}` : "", delLocale: ora(l?.updatedAt),
      vinceLaLocale: !!l && (!v || l.updatedAt > v.updatedAt),
      stato: ora(r.sections?.state?.value?.updatedAt), scheda: ora(r.sections?.card?.value?.entry?.updatedAt),
    };
  }));
})();
```

- `vinceLaLocale` vero con un valore che non è di questa stanza → C4.
- `del` con l'ora in cui hai trascinato il token e i PF dell'asset → scrittura vecchia di C1 o C2.
- `del` = «seme» → il valore viene dal token e qualunque valore vero lo batte: va bene.
- lo stesso nome su due righe con `id` diversi → due identità.

**Scheda: cosa dice la copia locale per un nome.**

```js
Object.entries(JSON.parse(localStorage.getItem("com.thebigpicture.initiative/initiativeCards/local") || "{}"))
  .filter(([key, entry]) => /karmakar/i.test(entry?.name || key))
  .map(([key, entry]) => ({ chiave: key.slice(0, 48), id: String(entry.actorProfileId || "").slice(-8),
    del: new Date(entry.updatedAt).toLocaleString("it-IT"), cancellata: entry.deleted === true }));
```

Una data più recente di quella della colonna `scheda` della tabella sopra vuol dire che in questa stanza vince la
scheda della copia locale.

**Partire puliti senza incognito** (toglie le tre copie locali; l'archivio e la stanza restano):

```js
["actorVitals", "initiativeCards", "hpMemory"].forEach((name) =>
  localStorage.removeItem(`com.thebigpicture.initiative/${name}/local`));
```

Poi F5. Da fare solo con l'archivio acceso e un file esportato da parte: le schede dei mostri e quelle delle altre
stanze che non sono ancora in un archivio stanno solo lì.

## Cosa non ho verificato

- Dentro Owlbear: i tempi veri (quanto dura il ripristino di un token, quando parte l'evento del secondo), e quindi
  quanto spesso capita C1. Il meccanismo è riprodotto, la frequenza no.
- ~~Che l'asset della barra porti davvero i metadata del plugin~~: **smentito** dalla prova in produzione, gli asset
  arrivano nudi (vedi la correzione in testa).
- Quale build girava in ogni episodio (C6).
- Il tracker: nella prima stesura non l'avevo trovato a tenere valori vecchi. **Li tiene**, durante la compilazione
  delle iniziative (I1, nella sezione dell'ingresso in iniziativa).
- Le riproduzioni sono uno script fuori dal repository, sui moduli veri di `actorVitalsStore.js`: il controllo (due
  token a distanza), C1 a 0/0 con il riavvio che ripara, C1 con PF validi che battono il registro, C3, C4 con e
  senza copia locale. Nessun test è stato aggiunto al repository.
