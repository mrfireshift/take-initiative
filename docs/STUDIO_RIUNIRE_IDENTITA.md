# Studio: riunire due identità dello stesso personaggio

28 novembre 2026. Studio, nessun codice. Nasce da una prova in stanza dell'archivio degli attori
([PIANO_ARCHIVIO_ATTORI.md](PIANO_ARCHIVIO_ATTORI.md), [STUDIO_COSA_SEGUE_IL_PERSONAGGIO.md](STUDIO_COSA_SEGUE_IL_PERSONAGGIO.md)).

## Il caso

Ezmerelda d'Avenir, alleata nella campagna, ha **due identità** nell'archivio della stanza:

- **…d5334565**: quella dei token della campagna, con i PF, lo stato di gioco e Aiuto;
- **…3450ab44**: nata quando è stata salvata la scheda di un token di Ezmerelda non ancora agganciato (trascinato
  dalla libreria). Ha la scheda, ma non i PF né lo stato.

Il registro delle schede, per nome e immagine, porta all'identità nuova: un token di Ezmerelda messo dalla libreria si
aggancia a quella e arriva a **0/0 PF**. Il plugin non sa riunire due identità; collegare e scollegare a mano è un
lavoro rimasto per dopo da quando c'è l'identità (`ACTOR-HP-PERSISTENCE.md`, «Limiti e lavoro futuro»).

## Dove vive l'identità

| Dove | Cosa | Chi lo scrive |
| --- | --- | --- |
| Token | `actorProfileId` nei metadata, e nella scheda del token | salvataggio della scheda, aggancio |
| Registro delle schede | nella stanza (compresso, con un limite) e nella vecchia copia del browser: le chiavi (nome, immagine) portano a una scheda con il suo `actorProfileId` | `initiativeCards.js` |
| Archivio, sezione `card` | per identità: la scheda e le chiavi a cui risponde | A1 |
| PF | registro `actorVitals` nella stanza, vecchia copia nel browser, sezione `vitals` dell'archivio | A4 |
| Stato di gioco | sezione `state` dell'archivio (slot, fazione, Aiuto e Banchetto) | A5, S1, S4 |
| Server | le tre sezioni per identità | A3 |
| Memoria dei giocatori | il giocatore ricordato per un personaggio, per identità | GA2–GA4 |

Il server non cancella le voci (solo nelle stanze di prova): un'identità «tolta» deve restare come voce che dice dove
è finita.

## La proposta

### Dove

Opzioni → **Archivio degli attori** → una riga nuova, **Personaggi doppi**, solo per il GM e con l'archivio acceso.
Elenca i personaggi che hanno più identità con lo **stesso nome** nell'archivio della stanza. Per ognuna dice cosa ha:
scheda (con la data), PF, stato di gioco, e quanti token nella scena aperta. Con un pulsante **Riunisci**.

### Cosa fa «Riunisci»

Il GM sceglie l'identità che **resta** (proposta: quella con PF e stato, R2) e conferma. Poi, in quest'ordine:

1. **Archivio:** l'identità che resta prende le chiavi dell'altra (nome, immagine), così il registro porta a lei. Tiene
   i suoi PF e il suo stato; se non li ha, prende quelli dell'altra. La scheda è la più recente delle due (R3).
   L'altra voce perde la scheda e diventa un **rimando**: «riunita in …».
2. **Registro delle schede**, nella stanza e nella vecchia copia: le chiavi dell'altra identità portano alla scheda di
   quella che resta.
3. **Token della scena aperta** con l'altra identità: prendono quella che resta. Il plugin li vede come token
   «agganciati» e dà loro PF, stato, fazione, Aiuto e Banchetto, con le strade già provate.
4. **Token delle altre scene:** Owlbear legge solo la scena aperta. All'apertura di ogni scena lo sfondo trova i token
   con un'identità «riunita» e li passa a quella che resta, come con l'aggancio (R4).
5. **Memoria dei giocatori:** il giocatore ricordato per l'altra identità passa a quella che resta, se questa non ne
   ha uno.
6. **Il secondo computer** riceve il rimando dal server e fa lo stesso alle sue aperture di scena.

### Quello che non fa

- Non riunisce in automatico: due personaggi con lo stesso nome possono essere diversi (due «Guardia»). Decide il GM.
- Non si annulla. Prima di riunire il pannello consiglia di esportare un file (A6).
- Non tocca la vecchia memoria dei PF per nome e immagine (`hpMemory`).

## Rischi

| Rischio | Come lo tengo |
| --- | --- |
| Riunire due personaggi diversi | solo a mano, con il riepilogo delle due identità prima di confermare |
| Scritture sui token (l'identità) | le stesse dell'aggancio: un token cambia identità e il plugin lo ripristina come un token agganciato |
| PF sbagliati dopo la riunione | restano quelli dell'identità scelta; quelli dell'altra solo se la scelta non ne ha |
| Il registro delle schede (stanza piena, copia del browser) | le chiavi si riscrivono con una data nuova: vincono sulle copie vecchie |
| Il server non cancella | il rimando resta come voce; non pesa sui PF e non compare nei conteggi |
| Un token in una scena non aperta | si sistema all'apertura della scena; fino ad allora ha l'identità vecchia |

Turni, ordine d'iniziativa e barre sulla mappa non sono toccati. `initiativeList.js` non è toccato.

## Lotti proposti

| Lotto | Cosa | Tocca |
| --- | --- | --- |
| **R1** | L'elenco dei personaggi doppi nelle Opzioni, solo lettura | pannello dell'archivio, nucleo puro nuovo |
| **R2** | «Riunisci»: archivio, registro delle schede, token della scena aperta, memoria dei giocatori | archivio, `initiativeCards.js`, sfondo |
| **R3** | Il rimando all'apertura di ogni scena e sul secondo computer | sfondo, aggancio di A6 bis |

Ogni lotto con la sua patch prevista prima del codice. R1 da solo serve già a vedere i doppi.

## Decisioni

| # | Domanda | Proposta |
| --- | --- | --- |
| R1 | Lo strumento sta in Opzioni → Archivio degli attori, solo con l'archivio acceso, e trova i doppi per nome | **sì**: il pannello «Giocatori» c'è solo nel profilo Online |
| R2 | Resta l'identità scelta dal GM; il pannello propone quella con PF e stato | **sì** |
| R3 | La scheda che resta è la più recente delle due, con l'identità scelta | **sì**: la scheda salvata per ultima di solito è quella giusta |
| R4 | I token delle altre scene passano all'identità che resta all'apertura della loro scena | **sì** |
| R5 | Niente annulla; prima di riunire il pannello consiglia l'export | **sì** |

## Esito di R1

28 novembre 2026, decisioni R1–R5 approvate. In Opzioni → Archivio degli attori, la riga **Personaggi doppi** elenca i
personaggi con più identità con lo stesso nome (maiuscole e minuscole non contano: «Ezmerelda D'Avenir» e
«Ezmerelda d'Avenir» sono lo stesso nome). Per ogni identità: le ultime otto cifre, i PF o «senza PF», «stato di
gioco», i token nella scena aperta, la data della scheda e «(proposta da tenere)». Nucleo puro
`src/actorIdentityDuplicatesCore.js`, test `test/actorIdentityDuplicates.test.js`.

La prova in stanza del 29/11 conferma il caso: il token di Ezmerelda trascinato dalla barra si aggancia (`agganciato:
true`) a un'identità senza PF nel registro (`pfRegistro: "-"`, token 0/0), anche dopo «Riallinea la scena» e F5.

## R2: la patch prevista

**Dove.** Sotto ogni personaggio doppio, una scelta per identità (preselezionata la proposta) e il pulsante
**Riunisci**. Il primo clic mostra il riepilogo e **Conferma**: «Resta …d5334565 (PF 31/36, stato di gioco). …3450ab44
diventa un rimando a lei. Non si annulla: prima esporta un file». Il secondo clic esegue. Solo GM, con l'archivio
acceso.

**Cosa scrive, in quest'ordine** (`A` = l'identità che resta, `B` = l'altra):

1. **Archivio** (una transazione per voce, nucleo puro nuovo `actorIdentityMergeCore.js` per i calcoli):
   - `A`, sezione `card`: la scheda più recente delle due (R3) con l'identità di `A` dentro, datata adesso; le chiavi
     di tutte e due. `vitals` e `state`: quelli di `A`; se `A` non ne ha, quelli di `B` con la loro data.
   - `B`, sezione `card`: diventa il rimando `{ mergedInto: A }`, senza scheda né chiavi, così il registro ricostruito
     dall'archivio non la legge più. `vitals` e `state` restano dove sono: nessun token li legge più.
   - Il conteggio dell'archivio (A6) e l'elenco dei doppi (R1) non contano i rimandi.
2. **Registro delle schede**, nella stanza e nella vecchia copia del browser: ogni chiave di `B`, e ogni voce con
   l'identità di `B`, porta alla scheda di `A`. Una funzione nuova esportata da `initiativeCards.js`, che usa la
   scrittura di sempre (`updateRoomCards`, con il suo controllo del budget della stanza).
3. **Token della scena aperta** con l'identità `B`: prendono `A` (nei metadata e nella scheda del token), con una sola
   scrittura e senza Cronologia. Lo sfondo li vede come token agganciati a un'altra identità e dà loro PF, stato,
   fazione, Aiuto e Banchetto di `A` per le strade già provate.
4. **Memoria dei giocatori:** il giocatore ricordato per `B` passa ad `A`, se `A` non ne ha uno (scrittura di sempre,
   `updatePlayerAssignmentMemory`).
5. **Riallineamento:** lo stesso messaggio dell'import. Lo sfondo riallinea schede, PF e stato della scena aperta, e
   l'archivio va subito al server.

**File:** `src/actorIdentityMergeCore.js` (nuovo, puro), `src/actorArchivePanel.js`, `options-modal.html`,
`src/initiativeCards.js` (una funzione nuova esportata), `src/actorIdentityDuplicatesCore.js` e
`src/actorArchiveFileCore.js` (i rimandi non contano). Test per il nucleo. Non toccati: `initiativeList.js`, turni,
ordine d'iniziativa, item delle barre.

**Rischi:**

| Cosa | Rischio | Come lo tengo |
| --- | --- | --- |
| Identità dei token della scena aperta | medio | la stessa scrittura dell'aggancio; il plugin li ripristina come token agganciati |
| Registro delle schede nella stanza (budget) | basso | stessa dimensione: cambia a chi puntano le chiavi; la scrittura di sempre misura il budget |
| PF | basso | restano quelli di `A`; quelli di `B` solo se `A` non ne ha |
| Token di `B` nelle altre scene e sul secondo computer | da R3 | fino a R3 restano con l'identità `B` (com'è oggi): all'apertura della loro scena non cambia niente di nuovo |
| Nessun annulla | per decisione R5 | conferma con riepilogo e consiglio di esportare prima |

**Prova in stanza dopo R2:** riunire le due Ezmerelda tenendo quella con i PF; trascinare Ezmerelda dalla barra in una
scena nuova e metterla in iniziativa: ha i PF della campagna, Aiuto e la sua fazione; «Personaggi doppi» dice
«Nessun personaggio doppio».

## Esito di R2

29 novembre 2026, approvato dall'utente. Fatto come nella patch prevista:

- `src/actorIdentityMergeCore.js` (puro): il registro dopo la riunione (`actorIdentityMergedRegistry`), le sezioni che
  `A` prende da `B` solo se non le ha, i metadata dei token, la memoria dei giocatori, il rimando `{ mergedInto }`.
- `src/actorIdentityMerge.js`: l'esecuzione, nell'ordine registro → archivio → token della scena → giocatori →
  messaggio «imported» (lo sfondo riallinea la scena e l'archivio va al server).
- `src/initiativeCards.js`: `mergeInitiativeCardActorIdentity`, con la scrittura di sempre del registro.
- Pannello: per ogni personaggio doppio una scelta per identità (preselezionata la proposta), **Riunisci**, poi il
  riepilogo con **Conferma** e **Annulla**. Dopo: «riunita in …», i token della scena aggiornati e «I token delle altre
  scene restano com'erano» (R3).
- I rimandi non contano nell'archivio né tra i doppi.

Test: `test/actorIdentityMerge.test.js` (nucleo), `test/actorIdentityMergeRuntime.test.js` (ordine delle scritture,
solo GM, archivio acceso), `test/actorIdentityDuplicates.test.js` (testo della conferma). Il pannello è stato provato
in un banco nel browser (archivio finto): scelta, conferma, elenco vuoto dopo, conteggio che scende di uno.

Resta **R3**: i token con l'identità tolta nelle altre scene e sul secondo computer.

## Ezmerelda e la regola D1: l'interruttore «PNG ricorrente»

29 novembre 2026, prova in stanza. Il token di Ezmerelda nella vecchia scena è agganciato e ha 87/87 (82 più i 5 di
Aiuto), ma nessuna delle sue tre identità ha PF nel registro, nell'archivio o nella copia del browser. La diagnostica
(f347f3b5, 902bb01c) dice «riallineo {personaggi: 5, token: 4}»: lo store dei PF non conta il suo token.

**Perché.** Decisione D1 del giro di bugfix (`isActorIdentityCandidate`, `actorIdentityCore.js`): un token la cui scheda
è uno statblock di mostro importato non è mai un personaggio, salvo un PG; così tre «Goblin» incollati non condividono i
PF. Ezmerelda è un'alleata con uno statblock: il riaggancio le dà un'identità (vale per PG e alleati), ma PF e stato di
gioco la ignorano. Le tre identità sono un problema a parte (R2).

**Decisione dell'utente: B**, un interruttore sulla scheda, non tutti gli alleati come PG.

### La patch prevista

- **Campo della scheda** `followsCharacter` (vero o falso), solo sulle schede che lo hanno: salvato, unito e ripulito
  come gli altri campi facoltativi (`sanitizeInitiativeCard`, `mergeStoredCardProfile` in `initiativeCards.js`). Le
  schede dei mostri non vanno nel registro della stanza: il campo sta nella copia del browser, nell'archivio e sul token.
  Niente peso sul budget della stanza.
- **Regola** (`isActorIdentityCandidate`): un token è un personaggio se è un PG, se la sua scheda non è uno statblock,
  **o se la sua scheda ha l'interruttore acceso**. Una sola riga; la usano lo store dei PF, lo stato di gioco e il
  salvataggio della scheda (che a una scheda con l'interruttore dà o tiene l'identità come a un PG).
- **Scheda** (`initiative-card-modal.js`, `initiative-card-modal.html`): nella parte dello statblock, una casella
  **«PNG ricorrente: PF, stato e scheda lo seguono tra le scene, come un PG»**, visibile solo se la scheda ha uno
  statblock. Spenta per tutte le schede che esistono oggi.
- **Cosa succede accendendola** e salvando: il token cambia scheda; lo store dei PF lo vede come un personaggio appena
  agganciato e lo ripristina. Se l'identità non ha PF, li prende dal token come seme (data 1). Poi i PF, gli slot, la
  fazione, Aiuto e Banchetto lo seguono come per un PG.
- **Spegnendola** si torna alla regola D1: l'identità resta, ma PF e stato non la seguono più.

**Rischi:** tocca la sincronizzazione dei PF, ma solo per le schede con l'interruttore acceso, che oggi non esistono.
I token incollati di una scheda con l'interruttore condividono i PF: è voluto, sono lo stesso personaggio. Niente su
turni, ordine d'iniziativa, barre (seguono i PF come sempre) e `initiativeList.js`.

**Test:** la regola con e senza interruttore; il campo che passa da salvataggio, unione e pulizia; lo store dei PF che
semina e ripristina un alleato con statblock e interruttore, e ignora quello senza.

**Per Ezmerelda, dopo il deploy:** aprire la scheda del token della vecchia scena, accendere «PNG ricorrente» e salvare
(in console `[actorVitals] seme dal token` con 82/82); poi «Riunisci» sulle tre identità; poi trascinarla dalla barra in
una scena nuova: arriva con i suoi PF e Aiuto.

### Esito dell'interruttore

29 novembre 2026, approvato dall'utente. Fatto come nella patch prevista: `FOLLOWS_CHARACTER_FIELD` e la regola in
`actorIdentityCore.js`; il campo in `sanitizeInitiativeCard` e `mergeStoredCardProfile`; la casella «PNG ricorrente» nel
modulo della scheda, sotto «Note brevi», solo con uno statblock. Test `test/followsCharacter.test.js` (regola, campo,
seme dello store dei PF con e senza interruttore; senza la correzione falliscono). Provata nel banco della scheda: la
casella c'è sul goblin alleato con statblock, non su Mira; accesa e salvata, il token ha `followsCharacter: true` e
un'identità; riaperta la scheda, resta accesa.

## R3: la patch prevista

**Il caso.** Dopo «Riunisci» (R2) l'identità tolta `B` è nell'archivio come rimando `{ mergedInto: A }`, e il registro
delle schede porta già ad `A`. Ma i token di `B` nelle scene non aperte, e quelli del secondo computer (che riceve il
rimando dal server), hanno ancora `B`: aprendo la loro scena prendono i PF e lo stato di `B`, cioè quelli di prima.

**Cosa fa R3** (decisione R4):

1. **Nucleo puro** (`actorIdentityMergeCore.js`, `actorIdentityMergeMap(records)`): dai record dell'archivio della
   stanza, la mappa `B → A` dei rimandi, seguendo le catene (`B → A → C` dà `B → C`) e fermandosi a un giro.
2. **Sfondo** (`background.js`, dentro `relinkActorTokens`, prima della migrazione): i token della scena con
   un'identità che ha un rimando prendono quella che resta (`actorIdentityMergedTokenMeta`, la stessa scrittura di R2:
   identità nei metadata e nella scheda del token). Poi i PF e lo stato di quei personaggi per la strada di sempre
   (`realignActors`). Una riga in console: `[actor-archive] rimando: token passati all'identità che resta`.
3. **Quando parte:** il riaggancio gira già all'apertura di ogni scena, all'arrivo dei token, dopo un import, dopo
   «Riallinea la scena» e nel riallineamento a scritture finite. In più, sul secondo computer, quando dal server
   arrivano schede (`onCardsPulled`, dove arriva anche il rimando).
4. Idempotente: senza rimandi, o senza token con un'identità tolta, non scrive niente.

**File:** `src/actorIdentityMergeCore.js` (una funzione), `src/background.js`. Test del nucleo (catene, giro, record
senza rimando). Niente su `initiativeList.js`, turni, ordine d'iniziativa, barre.

**Rischi:**

| Cosa | Rischio | Come lo tengo |
| --- | --- | --- |
| Identità dei token | medio | solo i token con un'identità riunita, la stessa scrittura di R2 e dell'aggancio |
| PF | basso | i token prendono quelli di `A`, come i token della scena di R2 |
| Un rimando sbagliato (riunione per errore) | per decisione R5 | non si annulla; vale in tutte le scene alla loro apertura |
| Budget della stanza | nessuno | non scrive la stanza |

**Prova in stanza dopo R3:** riunire due identità di prova; aprire un'altra scena con un token dell'identità tolta: ha
l'identità che resta, i suoi PF e il suo stato; sul secondo computer lo stesso, dopo che il server ha portato il
rimando.

### Esito di R3

29 novembre 2026, approvato dall'utente. Fatto come nella patch prevista: `actorIdentityMergeMap` nel nucleo (test:
catene, giro, record senza rimando, voci che non sono personaggi); in `background.js` il riaggancio legge i rimandi
dall'archivio della stanza e passa i token della scena all'identità che resta prima della migrazione, poi riallinea
schede, PF e stato di quei personaggi come per un token appena agganciato. Parte anche quando dal server arrivano schede
(`onCardsPulled`), così il secondo computer applica il rimando senza riaprire la scena. Lo sfondo non ha test unitari:
la prova è in stanza.
