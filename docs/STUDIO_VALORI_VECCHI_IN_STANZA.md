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
| **Token che compare in una scena aperta, già agganciato** (l'asset o la copia porta l'identità) | **nessuno** (C5) | `handleItemEvent`: una volta, se l'evento è riconosciuto come «comparso» (`actorVitalsStore.js:713-735`) | solo dentro quel ripristino |
| **Token che compare senza identità** (PG o alleato) | dopo l'aggancio: `realignInitiativeCards` | 300 ms, poi aggancio (`background.js:418-434`) e `realignActors` degli agganciati: due occasioni | idem |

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

## Prove in stanza per confermare la diagnosi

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
3. **C1 a comando.** Scena aperta da qualche secondo. Trascina dalla barra un PG **senza** identità (Karmakar) e,
   entro due secondi, uno **con** identità (Anyanca). Atteso oggi: il secondo può restare con i valori dell'asset. Poi
   rifai trascinandoli a dieci secondi l'uno dall'altro: atteso giusto.
4. **C5 a comando.** In una scena cambia la CA di un PG e salva. Apri un'altra scena, aspetta, trascina lo stesso PG
   dalla barra (asset con identità). **Senza aprire la scheda** (aprirla la riallinea): dove il plugin mostra la CA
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
- Che l'asset della barra porti davvero i metadata del plugin: lo dicono le prove del 28/11, non l'ho riletto.
- Quale build girava in ogni episodio (C6).
- Il tracker: disegna dai metadata del token e non l'ho trovato a tenere PF vecchi, ma `initiativeList.js` non l'ho
  letto tutto.
- Le riproduzioni sono uno script fuori dal repository, sui moduli veri di `actorVitalsStore.js`: il controllo (due
  token a distanza), C1 a 0/0 con il riavvio che ripara, C1 con PF validi che battono il registro, C3, C4 con e
  senza copia locale. Nessun test è stato aggiunto al repository.
