# Studio preliminare: un VTT proprio per Take Initiative!

Data: 02/12/2026. Stato: indagine preliminare, nessun codice scritto.

**Superato** dallo studio approfondito `docs/STUDIO_VTT.md` del repository `take-initiative-vtt`. Due correzioni:
- anche al tavolo serve un server, sul laptop;
- il Node 20 del NAS è fuori supporto.

Domanda dell'utente: un VTT proprio, da usare solo lui, che non dipenda dallo
spazio di archiviazione di Owlbear Rodeo e che si integri meglio con Take
Initiative!, soprattutto dove oggi il plugin è debole.

## 1. In breve

**È fattibile, a una condizione: non costruire un VTT generico.** Il VTT giusto
è un «Owlbear minimo» che parla la stessa lingua del plugin. Disegna la mappa e
offre le stesse chiamate dell'SDK che Take Initiative! usa già, ma le chiamate
arrivano al nostro motore e non a quello di Owlbear.

Metà del lavoro esiste già, nello **Standalone**
(`C:\Progetti\take-initiative-standalone`):

- un SDK locale che imita Owlbear (`app/sdk/localObrSdkCore.js`, 451 righe);
- il tracker riscritto e tutte le pagine del plugin rifatte native in Preact,
  senza iframe e senza riquadri di Owlbear;
- campagne, incontri, bestiario e un archivio in IndexedDB con esportazione.

Allo Standalone manca proprio la mappa: oggi mette tutte le creature sulla
stessa casella e rimedia con il pannello «Zone».

Il VTT sarebbe quindi lo Standalone con una mappa vera, più una seconda
finestra per lo schermo del tavolo. Il gioco online verrebbe dopo, come passo a
parte.

Raccomandazione: una **prova V0 di pochi giorni** prima di decidere, con un
criterio secco: un round di combattimento al tavolo, su una mappa vera, senza
Owlbear (§7).

Il rischio vero non è tecnico. È tenere in vita tre prodotti insieme: plugin,
Standalone/VTT e fork Daggerheart (§8).

## 2. Cosa lega oggi il plugin a Owlbear, in numeri

Misurato sul repository il 02/12/2026:

| Misura | Valore |
|---|---|
| File JS in `src/` | 561, circa 225.000 righe |
| File che chiamano l'SDK di Owlbear | 144, circa 103.600 righe |
| File `*Core.js` (logica pura, senza SDK) | 273, circa 78.600 righe |
| Metodi diversi dell'SDK usati | circa 60 |
| Chiamate a `OBR.scene.items.*` | 502 (getItems 298, updateItems 88, getItemBounds 54) |
| Builder usati | Path 19, Label 13, Image 10, Shape 4, Text 4 |

Le chiamate più frequenti, dopo gli item, sono `broadcast` (174), `popover`
(161), `scene.grid` (94), `player` (~150 in tutto), `notification`, i metadata
di scena e di stanza, `scene.local`, `viewport`, `contextMenu`, `tool` e modi,
`interaction.startItemInteraction`, `theme`, `party`.

Conseguenza: il plugin non usa niente di esotico. Item con metadata,
attachment, griglia quadrata, riquadri, menu contestuali, strumenti con modi,
messaggi. Sono tutte cose che un host nostro può offrire. Lo Standalone lo
dimostra già per tutto tranne il disegno e la geometria vera.

## 3. Le aree deboli che dipendono da Owlbear

Raccolte dagli studi e dalle prove degli ultimi due mesi. Ogni riga dice cosa
cambierebbe in un VTT proprio.

| # | Area debole | Com'è oggi | Dove l'abbiamo vista | Nel VTT proprio |
|---|---|---|---|---|
| 1 | Spazio della stanza | 16 kB di metadata per tutta la stanza: registro delle schede potato, avvisi «Registro pieno» | `STUDIO_ARCHIVIO_ATTORI.md`, `STUDIO_REGISTRO_SCHEDE_STANZA.md` | Nessun tetto: le schede stanno in un database nostro. L'archivio sul NAS diventa la casa normale dei dati, non un ripiego |
| 2 | Peso dei metadata di scena | Ogni chiamata rallenta con la scena: History a 206 kB, tick di turno a 3,4 s prima di ARCH-009 | `PIANO_REFACTORING_FLUIDITA.md`, misure del 24/10 | La Cronologia ha una tabella sua e i messaggi portano solo ciò che cambia |
| 3 | Ritardo verso gli altri client | Lo schermo del tavolo riceve lo stato nuovo circa 1 s dopo la scrittura del GM: il primo evento di Owlbear porta ancora lo stato vecchio | prova in stanza del 28/10 | Al tavolo le due finestre stanno sullo stesso computer: millisecondi, senza server |
| 4 | Scritture che si cancellano | `updateItems` rimanda tutto il `metadata` letto prima: due pagine che scrivono lo stesso token si cancellano a vicenda | Q0–Q3 del 29/11, F3 in attesa | Scrittura per campo con un solo scrittore. Il problema sparisce invece di essere inseguito |
| 5 | Riquadri | Nessun «porta davanti», tremolio quando si chiude e riapre, misure che cambiano un lato alla volta, storage partizionato negli iframe, `requestAnimationFrame` fermo a pannello nascosto, tela nera col tema scuro | `STUDIO_ORDINE_RIQUADRI.md`, studio del riquadro dello statblock, memorie sul banco | Finestre native, già fatte nello Standalone: z-order, misure e stato li decidiamo noi |
| 6 | Identità dei token | Gli asset della barra di Owlbear sono immagini nude. Due asset dello stesso PNG danno due identità (caso Ezmerelda) | `STUDIO_VALORI_VECCHI_IN_STANZA.md`, `STUDIO_RIUNIRE_IDENTITA.md` | Il token nasce dall'attore. Riaggancio, «Riunisci» e riallineamenti non servono più |
| 7 | Aree e strumenti | Sagome tramite i modi degli strumenti di Owlbear; l'estensione AoE esterna manda errori a ogni cambio di PF | `AREE_SU_GRIGLIA.md`, prova del 28/11 | Sagome, misura e gittate native, con la stessa geometria della risoluzione |
| 8 | Dadi | Conflitti con la Dice ufficiale, che è GPL; piano di dadi nativi già deciso (D7 del 30/10) | `PIANO_DADI_ONLINE.md` | I dadi sono nostri fin dall'inizio |
| 9 | Schermo del tavolo | Finestra in incognito collegata come giocatore, apertura sincronizzata, Sync View, rotazione con uno userscript | memorie sul tavolo, `sync-open.js` | Una «vista tavolo» vera: seconda finestra di sola visualizzazione, orientamento e zoom propri, nessun account giocatore |
| 10 | Due client GM | Non gestiti: durate contate due volte, Cronologia divisa. Oggi c'è solo un avviso | `AUDIT_GIOCO_ONLINE.md` (O1) | Una sola sessione GM per partita |
| 11 | Spazio delle immagini | Quota di Owlbear: 200 MB nel piano gratuito secondo una fonte di ottobre 2026, 100 MB nei post più vecchi. File fino a 25 MB | §10 Fonti | Mappe e token su disco o sul NAS: lo spazio è quello dei dischi |
| 12 | Rilascio | Deploy su Render a mano, asset serviti con `max-age=0` | `production-deploy-render`, F1 della fluidità | Al tavolo gira tutto in locale; online, dove decidi tu |

Le righe 1–6 sono la maggior parte del lavoro difensivo degli ultimi due mesi:
budget, archivio, riagganci, riallineamenti, verifiche dei ripristini. In un VTT
proprio questi problemi spariscono perché cambia la piattaforma, non perché li
risolviamo meglio.

## 4. Cosa ci dà Owlbear e andrebbe rifatto

Ordinato dal più indispensabile. Le stime sono in giorni di lavoro con Claude,
al ritmo dello Standalone (F0–F4 in circa cinque giorni). Sono un ordine di
grandezza, non una promessa.

| Pezzo | Serve al tavolo? | Stima | Note |
|---|---|---|---|
| Tela con mappa, zoom e spostamento | sì | 1–2 | Libreria di disegno 2D (PixiJS o Konva), da scegliere nella V0 |
| Griglia quadrata, aggancio, misura in caselle | sì | 1 | Il plugin legge DPI, scala e misura dalla griglia |
| Token: trascinare, selezionare, livelli, attachment | sì | 2–3 | Disegna i tipi di item che il plugin crea: Image, Shape, Path, Label, Text |
| Item locali e barre PF sulla mappa | sì | 1 | Il plugin li crea già: basta disegnarli |
| Strumenti e modi (sagome, posizionamento) | sì | 2 | Lo Standalone simula già i modi con trascinamenti finti: qui diventano veri |
| Seconda finestra «tavolo» | sì | 1–2 | BroadcastChannel tra le due finestre, niente server |
| Scene e libreria delle immagini | sì | 2 | Da disco, con copia sul NAS |
| Nebbia di guerra manuale (rivela e nascondi) | probabilmente | 2 | |
| Disegni a mano, testo, righello | probabilmente | 2 | |
| Annulla | sì | 1 | |
| Gioco online: server, accesso con link e chiave, permessi | solo online | 5–10 | Il pezzo più grosso e più delicato (§6) |
| Muri, luci dinamiche, visione | da decidere | 10+ | Saltare finché non servono davvero |
| Telefono e tablet per i giocatori | solo online | 3+ | Lo Standalone ha già la colonna del telefono |

Il **tavolo** (tutto tranne online, luci e telefono) sta attorno alle **3–4
settimane** di lavoro. L'**online** aggiunge almeno **2 settimane**, poi la
coda lunga di cose che in una partita vera si rompono.

Un VTT ha una coda lunga che Owlbear oggi ci risparmia: stabilità per ore di
gioco, browser diversi, file strani, recupero dopo un crash. Va messa in conto.

## 5. Tre strade

### A. Portare Take Initiative! su Foundry VTT

Foundry è un VTT commerciale che si ospita da sé: una licenza da 50 dollari,
pagata una volta, dati sul tuo disco, luci, muri e nebbia già pronti.

Contro:
- i 144 file legati a Owlbear andrebbero riscritti su un modello dati diverso
  (Actor, Token e Scene di Foundry, tela PIXI, hook);
- il sistema dnd5e di Foundry ha già PF, condizioni e iniziativa suoi: avremmo
  due motori di regole che si contendono gli stessi dati, oppure un sistema di
  gioco tutto nostro;
- il codice di Foundry è chiuso: le aree deboli diventerebbero quelle di
  Foundry, e non potremmo correggerle.

Si guadagna il VTT completo, ma si paga con la riscrittura più grande delle
tre, e si resta comunque ospiti in casa d'altri.

### B. Partire da un VTT open source (PlanarAlly)

PlanarAlly ha licenza MIT, si ospita da sé, ha luci e visione. Owlbear Legacy
è disponibile solo per uso personale e non è più mantenuto.

Contro: codice estraneo in un'altra lingua (server Python), un'architettura che
non conosciamo, e ogni aggiornamento a monte da riportare. Avremmo un VTT da
adattare a Take Initiative! invece di un host fatto per lui.

### C. Raccomandata: un VTT nostro che parla la lingua di Owlbear, sopra lo Standalone

- La tela disegna gli item di Owlbear (Image, Shape, Path, Label, Text, con
  attachment e livelli) e risponde alle chiamate dell'SDK che il plugin usa.
- Il motore e le pagine native dello Standalone restano come sono.
- Al tavolo: un computer, due finestre (GM e tavolo), nessun server.
- I dati: IndexedDB in locale, il NAS come casa (il protocollo di
  `archivio.php` c'è già ed è provato da due computer).
- Online, più avanti: un server di inoltro con WebSocket.

Pro: riusa tutto ciò che esiste; le aree deboli del §3 si chiudono alla radice;
la logica pura (`*Core.js`, 78.600 righe) non cambia.

Contro: la mappa e l'online li scriviamo noi (§4), e si allarga la questione
della manutenzione (§8).

## 6. Il nodo dell'online

Al tavolo il VTT non ha bisogno di server: è il caso più semplice e anche il
tuo uso principale.

Online serve un processo sempre acceso che inoltri i cambiamenti tra GM e
giocatori e serva le immagini. Ci sono tre case possibili:

| Dove | Pro | Contro |
|---|---|---|
| NAS (Node.js v20 in Web Station) | Già tuo, raggiungibile in HTTPS dal 28/11 | Container Manager non c'è su questo modello. WebSocket dietro il proxy di DSM, memoria e banda in upload sono da provare. Il NAS diventa un servizio esposto sempre acceso |
| VPS da pochi euro al mese | Prestazioni prevedibili, niente porte aperte in casa | Un servizio in più da mantenere |
| Il computer del GM durante la partita, con un tunnel | Zero costi | Il computer deve restare acceso e raggiungibile; dipendi dal tunnel |

Va deciso solo quando l'online entra in gioco. Un'idea da tenere aperta: per
l'online si resta su Owlbear, e il VTT proprio serve solo al tavolo. Quanto
giochi online decide se vale la pena.

## 7. La prova V0 proposta

Obiettivo: capire in pochi giorni se la strada C regge, prima di impegnarsi.

Contenuto:
1. una tela con una mappa da file, griglia quadrata, zoom e spostamento;
2. token trascinabili con aggancio, creati dalle creature dell'incontro dello
   Standalone;
3. l'SDK locale dello Standalone con posizioni e limiti veri al posto della
   casella comune: barre PF, etichette di turno e sagome disegnate dal codice
   del plugin;
4. una seconda finestra «tavolo» che segue la prima tramite BroadcastChannel.

Criterio di riuscita: un round intero al tavolo, senza Owlbear e senza toccare
il codice del plugin, con:
- una Palla di fuoco posizionata sulla mappa che prende solo chi è dentro;
- un'aura che segue il token trascinato;
- le barre PF che si aggiornano su entrambe le finestre.

Fuori dalla V0: nebbia, disegni, scene multiple, online, luci.

Dove: nel repository dello Standalone (separato dal plugin, come deciso il
14/11), su un ramo, con un interruttore che lascia intatto il profilo «senza
mappa».

## 8. Rischi

1. **Tre prodotti da mantenere.** La copia del plugin nello Standalone è ferma
   al commit `ce535377` del 14/11. Da allora il plugin ha 158 commit e circa
   20.800 righe cambiate in `src/`. Le pagine native dello Standalone sono
   riscritture: ogni modifica a una pagina del plugin va riportata a mano. Con
   un VTT il conto cresce. Serve una decisione su quale prodotto è la fonte
   (D5).
2. **Si perdono le estensioni di Owlbear** che usi oltre a Take Initiative!
   (nebbia, luci, AoE, Dice, altre). Quali sono decide molto del §4 (D3).
3. **La coda lunga del VTT** (§4): servono partite vere prima di fidarsi.
4. **L'online** è un servizio esposto: chiave, HTTPS, aggiornamenti del NAS o
   del server.
5. **Lo Standalone non è mai stato committato**: 44.000 righe esistono solo
   sul disco. Prima di costruirci sopra va messo al sicuro, almeno in un
   commit su un ramo o in una copia sul NAS.

## 9. Decisioni per te

- **D1 – Uso.** Solo tavolo, o anche online? Se anche online, quanto spesso?
- **D2 – Lo spazio di Owlbear.** Che piano hai e quanto spazio occupi? È lo
  spazio la spinta principale, o le aree deboli del §3?
- **D3 – Estensioni.** Quali estensioni di Owlbear usi in partita oltre a Take
  Initiative!? Ti servono nebbia o luci dinamiche?
- **D4 – Base.** Il VTT nasce dallo Standalone (raccomandato), o da un
  repository nuovo?
- **D5 – La fonte.** Se il VTT funziona, il plugin resta la fonte e il VTT lo
  copia, oppure il VTT diventa il prodotto principale e il plugin passa in
  sola manutenzione?
- **D6 – Online.** Server sul NAS, su un VPS, oppure online si resta su
  Owlbear?
- **D7 – Prova V0.** Procedere con la V0 del §7?

Prima della V0, in ogni caso: mettere al sicuro lo Standalone (§8, punto 5).

## 10. Risposte del 02/12 e cosa cambiano

- **D1 – Uso:** tavolo **e** online. L'online entra nel progetto fin dal
  principio, non come passo facoltativo.
- **D2 – Spazio:** piano Fledgling, 2,5 GB di asset occupati su 5. Un server
  proprio per gli asset è la spinta principale.
- **D3 – Estensioni:** oltre a Take Initiative! si usano Outliner, Weather e
  Bendy Ruler. Nessuna estensione di nebbia o di luci dinamiche.
- **Metodo:** le aree deboli del VTT si correggono man mano che emergono, come
  per il plugin.

### 10.1 Le tre estensioni da rifare

| Estensione | Cosa fa in Owlbear | Nel VTT | Stima |
|---|---|---|---|
| Outliner (ufficiale) | Elenco degli item per livello, ricerca, riordino e spostamento tra livelli, doppio clic che centra la vista. I giocatori lo vedono | Pannello nativo sopra il nostro elenco degli item. In più può avere una vista solo per il GM | 1 giorno |
| Weather (ufficiale) | Pioggia, neve e altri effetti su una mappa, dal menu contestuale. Tipo, direzione e velocità del vento, intensità | Strato di particelle sopra la mappa, impostato dal menu della mappa | 2 giorni |
| Bendy Ruler (D. Severwright) | Righello con angoli, griglie quadrate ed esagonali, tutti i modi di misura. Un righello esistente non si modifica | Righello a tappe nativo, con la stessa misura della griglia usata dal plugin. Le tappe si possono modificare | 1 giorno |

Lo stesso autore di Bendy Ruler ha scritto l'estensione AoE che mandava errori
a ogni cambio di PF (prova del 28/11). Nel VTT i due strumenti sarebbero nostri.

Senza nebbia né luci, il §4 si accorcia: muri, luci e visione escono dal
progetto. La nebbia manuale resta da chiarire: Owlbear ha uno strumento di
nebbia suo, che non è un'estensione.

### 10.2 Server degli asset e server di gioco

Sono due servizi diversi, che possono stare sulla stessa macchina:

1. **Asset** (mappe, token, immagini): file statici, scritti dal GM e letti dai
   giocatori. Il NAS è adatto: lo spazio c'è, l'HTTPS con il DDNS funziona dal
   28/11 e i file statici non chiedono niente di speciale a Web Station.
   - Ogni file prende un nome dal suo contenuto (hash) e si mette in cache per
     sempre: ogni giocatore scarica una mappa una volta sola.
   - Il punto da misurare è la **banda in upload** di casa. Una mappa da 20 MB
     verso cinque giocatori sono 100 MB all'inizio della scena.
   - In Owlbear restano i 2,5 GB. Servono gli originali sul disco, oppure un
     modo per riscaricarli (da verificare).
2. **Gioco** (posizioni dei token, stato del tracker, messaggi): un processo
   sempre acceso con WebSocket. Sul NAS ci sarebbe Node.js v20. Restano da
   provare il WebSocket dietro il proxy di DSM, la memoria e la stabilità per
   una sessione di ore.

### 10.3 Prove prima di costruire, aggiornate

- **V0** (§7): resta la stessa, al tavolo e senza server.
- **N0, nuova:** una prova del NAS come la prova del 28/11. Un file grande
  servito con cache e un piccolo server WebSocket in Node v20 dietro il proxy
  di DSM, provati dai due computer e da fuori casa. Si misurano il tempo di
  arrivo dei messaggi e la banda in upload.

V0 e N0 sono indipendenti: si possono fare in parallelo.

### 10.4 Dove sta il progetto

In un **repository nuovo**, fuori dal plugin, come lo Standalone (D5 del 14/11).
Il namespace va scelto neutro, non `thebigpicture`. Uno coerente con il fork
Daggerheart sarebbe `com.offgame.*`.

Il rapporto con lo Standalone (D4) resta da decidere:
- **D4-a (raccomandata):** il VTT nasce dallo Standalone e lo assorbe. Il
  profilo «senza mappa» diventa una modalità del VTT, e si mantiene una sola
  base di codice in più invece di due.
- **D4-b:** il VTT copia i pezzi che gli servono e lo Standalone resta un
  prodotto a parte. Più semplice all'inizio, ma i prodotti da mantenere
  diventano quattro.

**Decisione del 02/12: D4-b.** Lo Standalone resta un prodotto a parte. Il VTT
ne copia solo i pezzi che gli servono.

### 10.5 Come tenere basso il costo di D4-b

Le pagine native dello Standalone sono riscritture, ferme al plugin del 14/11.
Copiarle nel VTT vorrebbe dire una terza copia da riportare a mano a ogni
modifica del plugin.

Proposta: il VTT fa girare le **pagine originali del plugin**, sincronizzate
dal plugin in HEAD con lo stesso meccanismo di `sync:plugin`. Dallo Standalone
prende solo l'idea e il codice dell'**SDK locale** e del guscio.

Molte debolezze dei riquadri (§3, riga 5) spariscono anche così, senza
riscrivere le pagine:
- il VTT è l'host, quindi le pagine stanno in finestre nostre;
- z-order, misure e apertura le decidiamo noi;
- le pagine girano sulla stessa origine, quindi niente storage partizionato.

Una pagina si riscrive nativa solo quando una debolezza lo richiede davvero, e
ogni volta è un lotto deciso a parte.

Il codice del plugin resta la fonte unica. Il VTT è un host alternativo, come
lo è Owlbear.

### 10.6 Prova V0 fatta (02/12)

Repository `C:\Progetti\take-initiative-vtt`, esito in `docs/PROVA_V0.md` di quel repository.

In breve:
- Il plugin gira senza modifiche su una mappa vera.
- La Palla di fuoco, posizionata con lo strumento del plugin, prende solo i tre goblin dentro l'area. I danni arrivano
  anche alla finestra del tavolo.
- La finestra del tavolo apre da sola il tracker dei giocatori e mostra gli avvisi di turno.
- Resta da provare l'aura che segue il token trascinato.

## 11. Fonti esterne

- Estensioni: [Outliner](https://extensions.owlbear.rodeo/outliner) e [note della 2.2](https://blog.owlbear.rodeo/owlbear-rodeo-2-2-release-notes/),
  [Weather](https://extensions.owlbear.rodeo/weather), [Bendy Ruler](https://extensions.owlbear.rodeo/bendy-ruler).

Consultate il 02/12/2026:
- Spazio di Owlbear Rodeo: [scheda su macmyths.com](https://macmyths.com/apps/owlbear-rodeo/)
  (200 MB gratuiti, 5 e 10 GB a pagamento, 25 MB per file; dice di aver letto
  la guida alla migrazione di Owlbear il 02/10/2026), [Dev Log 6](https://blog.owlbear.rodeo/owlbear-rodeo-2-0-dev-log-6/)
  e [post sugli abbonamenti](https://blog.owlbear.rodeo/state-of-the-rodeo-lets-talk-about-subscriptions)
  (100 MB, post più vecchi). Il dato non è confermato sulla documentazione ufficiale.
- Owlbear Legacy: [annuncio](https://blog.owlbear.rodeo/owlbear-rodeo-legacy-edition/),
  solo uso personale, non mantenuto.
- Foundry VTT: [FAQ](https://foundryvtt.com/article/faq/), [licenza](https://foundryvtt.com/article/license),
  [sviluppo dei moduli](https://foundryvtt.com/article/module-development/).
- PlanarAlly: [GitHub](https://github.com/Kruptein/PlanarAlly), licenza MIT.
- Modelli del NAS compatibili con Container Manager: verificati su synology.com il 28/11 (vedi `STUDIO_ARCHIVIO_ATTORI.md`).
