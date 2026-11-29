# Studio: le informazioni chiave dei PG a portata del GM

29 novembre 2026. Studio approvato lo stesso giorno: D1–D9 come proposte, D2 rivista dopo la misura (vedi «Le
risposte»). Lotti Q0–Q4 fatti, non ancora committati. In fondo, la sezione «Console attacchi», chiesta dopo. La richiesta dell'utente: «Per non chiedere ogni volta le percezioni passive
dei personaggi e non aprire ogni volta le loro schede, possiamo avere un toggle rapido che mostri al GM le informazioni
chiave dei PG? Per esempio CA e percezione passiva. Quali altre informazioni sarebbe utile avere a portata di mano? Come
le aggiungiamo senza appesantire ancora la UI?»

## Cosa c'è oggi

### Cosa tiene la scheda del PG

La scheda sta nel metadata del token (`com.thebigpicture.initiative/meta` → `initiativeCard`). La leggono
`getInitiativeCard(item)` e `sanitizeInitiativeCard` in `src/initiativeCards.js`. La mostra la scheda
(`initiative-card-modal.html`, scheda **Statistiche**).

| Dato | Campo | Da dove viene |
| --- | --- | --- |
| CA | `armorClass` | scritta a mano o importata |
| Percezione passiva | `passivePerception` | scritta a mano o importata |
| Velocità | `speed` (metri) | scritta a mano o importata; le altre velocità nel riquadro del movimento |
| CD incantesimi, attacco incantesimi | `spellSaveDC`, `spellAttackBonus` | **calcolati** dal 28/11 da classe, livello e modificatori (`characterDerivedStatsCore.js`), più «Altri bonus» |
| Tiri salvezza | `savingThrows` | **calcolati** allo stesso modo; `proficientSaves` dice in quali è competente |
| Modificatori di caratteristica | `abilityModifiers` | scritti o importati |
| Difese ai danni | `damageDefenses` + specie, talenti, capacità | scheda e cataloghi |
| Indebolimento | `exhaustion` + condizioni | scheda e pill |
| PF | `meta.hp`, `meta.hpMax`, `meta.tempHp` | metadata canonico del token |
| Condizioni, concentrazione | `meta.conditions` | pill |

**Cosa manca.** Non ci sono **Intuizione passiva**, **Indagare passiva**, la competenza nelle abilità né la
**scurovisione**. `speciesTraitCore.js` dice che la scurovisione semplice «resta fuori», come le lingue. L'import
(`characterSheetImportCore.js`, `importedStats`) legge solo CA, velocità, percezione passiva, CD e attacco.

### Come si vedono oggi

- **Card espansa** (`initiativeCardClassicBuilder.js`): ritratto, nome, iniziativa, condizioni, riga dei PF con le icone
  reazione · 📄 scheda · ± (solo GM). Nessuna statistica.
- **Card compatta** (`initiativeCardCompact.js`): 92 × 120 px fissi, ritratto, nome, PF e una riga di stato. Gli effetti
  in più si aprono in un cassetto a destra (`appendCompactSideDock`). Non c'è spazio per altro.
- **Testata del tracker** (`initiativeList.js`):
  - nella riga del round ci sono Opzioni, Cronologia, **Riposo del gruppo**, Aggiungi attori e Svuota;
  - sotto c'è «Incontro» con Focus token, Tana ed Etichette;
  - poi c'è la griglia dei quattro strumenti (Condizioni, Incantesimi, Effetti, Movimento), **da non toccare**.

  Nella vista compatta i comandi del GM stanno nel menu «…» (`compact-admin-menu.html`, 7 voci).
- **Un precedente utile.** «Riposo del gruppo» (`group-rest.html`, `groupRestCore.js` → `groupRestMembers`) è già un
  popover solo GM con **tutti i PG della scena**, in iniziativa o no. Si apre da un pulsante di 24 px accanto alla
  Cronologia e, nella vista compatta, dalla voce del menu «…».

### Due fatti che contano per la scelta

1. **La percezione passiva serve soprattutto fuori dal combattimento**: esplorazione, furtività dei mostri, trappole.
   In quei momenti spesso il tracker non ha card, perché nessuno è in iniziativa. Una soluzione che vive solo sulle card
   non copre il caso principale della richiesta.
2. **«Solo GM» vuol dire non disegnarlo, non tenerlo segreto.** I dati dei PG non sono riservati. Dallo schermo del
   tavolo i giocatori aprono già la scheda di un PG o di un alleato (`canOpenInitiativeCardSheet`). Il metadata dei
   token si può leggere da ogni client. La regola serve a due cose:
   - non affollare lo schermo dei giocatori;
   - non far vedere al tavolo che il GM sta guardando le percezioni passive.

   Quindi niente sulla finestra dei giocatori, niente nel metadata della stanza (`uiSync`) e niente broadcast con i
   valori.

## Quali informazioni servono davvero al GM

Sono ordinate per quanto spesso il GM le chiede al tavolo.

| Informazione | Perché | Dato oggi |
| --- | --- | --- |
| **Percezione passiva** | furtività dei mostri, trappole, imboscate: la domanda più frequente | sì (scritta) |
| **CA** | attacchi dei mostri fuori dalla console, «colpisce un 15?» | sì (scritta) |
| **Intuizione passiva** | PNG che mentono, inganni | **no** |
| **Indagare passiva** | indizi, porte segrete, trappole notate da chi cerca | **no** |
| **TS** (sei, competenze in grassetto) | il GM che tira in segreto, o che sceglie chi colpire con un TS di Saggezza | sì (calcolati) |
| **CD incantesimi** | TS dei mostri fuori dalla console, contro-incantesimi | sì (calcolata) |
| **Velocità** | inseguimenti, chi arriva prima | sì |
| **PF e stato** (concentrazione, Indebolimento) | fuori dal combattimento il tracker non li mostra | sì |
| Scurovisione | luce e buio in esplorazione | **no** (servirebbe un campo o una tabella delle specie) |
| Slot rimasti | ritmo della giornata, «possono reggere un altro scontro?» | sì (`spellSlotStatus`), da valutare |

L'**attacco incantesimi** e le **difese ai danni** li usa già la console, che li conta da sola. Al GM non servono a colpo
d'occhio. Restano nella scheda.

## Tre forme possibili

### A. Un interruttore che apre una riga di dati sulle card

Un interruttore del GM, «Info PG», mette sulle card dei PG una riga come `CA 16 · PP 14 · CD 15`.

- **Vista espansa:** una riga sotto il nome. Ogni card di PG cresce di circa 14 px finché l'interruttore resta acceso, e
  la lista si allunga e scorre.
- **Vista compatta:** la card ha un'altezza fissa e non ha spazio libero. Restano due strade:
  - un secondo cassetto a destra di ogni card, che allarga la striscia di 60-70 px per PG;
  - o la riga di stato sostituita dai dati, che nasconde le condizioni.
- **Contro:**
  - fuori dal combattimento non c'è nessuna card e quindi nessun dato;
  - l'interruttore stesso è un controllo in più nella testata;
  - tocca i due costruttori delle card, i punti più fragili, e la firma del ridisegno.
- **Pro:** i dati sono accanto al ritratto.

### B. Un popover «Il gruppo» (consigliata)

Un popover solo GM, con lo stesso meccanismo di «Riposo del gruppo». Mostra **tutti i PG della scena**, in iniziativa o
no, un PG per riga. Lo stesso pulsante lo apre e lo chiude: è il «toggle rapido».

```
┌ Il gruppo ──────────────────────────────── ordina: PP ▾ ┐
│ Chi se ne accorge?  [ 15 ]                              │
├──────────────┬────┬────┬─────┬─────┬────┬──────────────┤
│              │ CA │ PP │ Int │ Ind │ CD │ Vel.         │
│ (●) Aria     │ 16 │ 17✓│ 13  │ 12  │ 15 │ 9 m          │
│     TS  For +1  Des +5  Cos +2  Int +1  Sag +6  Car +0  │
│ (●) Brom     │ 18 │ 11 │ 11  │ 10  │ —  │ 7,5 m        │
│     TS  For +6  Des +0  Cos +5  …   · Conc. · Indeb. 1  │
└─────────────────────────────────────────────────────────┘
```

- **Prima riga:**
  - ritratto e nome (un clic apre la scheda);
  - le colonne di base: CA, PP, Intuizione e Indagare passive (se approvate, D5), CD, velocità.
- **Seconda riga, più piccola:** i TS, con quelli di competenza in grassetto, e lo stato: concentrazione, Indebolimento,
  PF se D4 li include.
- **«Chi se ne accorge?»:** il GM scrive il tiro di Furtività del mostro o la CD della trappola. Le righe con PP ≥ quel
  numero si accendono in verde, con ✓. Il numero resta nel popover e non si salva da nessuna parte. È il caso d'uso
  della richiesta in un gesto, senza nessuna registrazione del turno.
- **Ordinamento:** per nome o per PP, una preferenza locale del GM (`runtimeOptionsService.updateLocal`, mai
  `updateRoom`).
- **Solo lettura:** non scrive niente nei token né nella stanza. Segue i cambi della scena come «Riposo del gruppo»
  (`subscribeSceneItemChanges`). Un valore cambiato nella scheda si vede subito.
- **Pro:**
  - funziona anche fuori dal combattimento;
  - nessuna card cresce;
  - mette i PG a confronto («chi ha la PP più alta?»);
  - non tocca i costruttori delle card né il ridisegno del tracker.
- **Contro:**
  - un pulsante di 24 px in più nella riga del round (vedi D2 per la strada senza pulsanti nuovi);
  - copre una parte della mappa finché resta aperto.

### C. Al passaggio del mouse sull'icona 📄 della card

Sulle card dei PG, nella finestra del GM, l'icona della scheda riceve un tooltip nativo: `CA 16 · Percezione passiva 14 ·
CD 15`.

- **Perché nativo (`title`).** Il tracker è un iframe della misura delle card, e nella vista compatta è alto circa
  130 px. Un riquadro disegnato da noi verrebbe tagliato al bordo. Il tooltip del browser invece esce dall'iframe.
- **Pro:** nessuno spazio occupato.
- **Contro:**
  - mezzo secondo di attesa;
  - solo i PG in iniziativa;
  - niente confronto tra i PG;
  - sul touch non c'è il passaggio del mouse (il tavolo usa il laptop del GM, quindi conta poco).

### La raccomandazione

**B come strumento principale, più la versione minima di C come aggiunta gratuita in un lotto a parte.**

B risponde alla richiesta anche quando non c'è combattimento, che è il caso della percezione passiva. Non fa crescere
niente di permanente: un pulsante che apre e chiude. Riusa una strada già provata, «Riposo del gruppo», e non tocca le
parti fragili.

A va scartata. Fa crescere le card (vista espansa) o la striscia (vista compatta) e non serve fuori dal combattimento.
È il tipo di ingombro che la regola della griglia degli strumenti vuole evitare: un cambio di layout deve far
risparmiare spazio o clic visibili.

## Solo GM: le regole

1. Il pulsante e la voce del menu «…» esistono solo con `IS_GM`, come quelli di «Riposo del gruppo». La finestra dei
   giocatori (incognito, ruolo PLAYER) non li ha. Nel profilo Online nemmeno il giocatore li ha.
2. Il popover si apre sul client del GM: OBR non lo mostra agli altri. All'avvio controlla il ruolo e, se non è GM, si
   chiude da solo.
3. Nessun valore passa per il metadata della stanza o per un broadcast. Le preferenze (ordinamento, colonne) vanno nelle
   opzioni locali del GM. Il numero di «Chi se ne accorge?» non si salva.
4. Il tooltip di C esiste solo nella finestra del GM: la card dei giocatori non lo riceve.

## Decisioni per l'utente

| # | Domanda | Proposta |
| --- | --- | --- |
| **D1** | La forma: B (popover «Il gruppo»), A (riga sulle card con un interruttore) o solo C (tooltip)? | **B** |
| **D2** | Da dove si apre B? (a) un pulsante nuovo nella riga del round, accanto a «Riposo del gruppo», e una voce nel menu «…» della vista compatta; (b) nessun pulsante nuovo: «Riposo del gruppo» diventa «Il gruppo», con due schede, «Colpo d'occhio» (quella che si apre) e «Riposo» | **(a)**: le due cose si usano in momenti diversi; prima di committare si misura la riga del round in entrambe le viste |
| **D3** | Chi compare: solo i PG, o anche gli alleati e i PNG ricorrenti (`followsCharacter`)? | **solo i PG**, con lo stesso filtro di `groupRestMembers` (niente gettoni degli incantesimi, niente copie dei PF condivisi) |
| **D4** | Le colonne: CA, PP, (Int, Ind), CD e velocità sulla prima riga, i TS sulla seconda. Aggiungere PF e stato (concentrazione, Indebolimento) sulla seconda riga? | **sì**: fuori dal combattimento non si vedono altrove |
| **D5** | Intuizione e Indagare passive, che oggi non esistono: (a) due campi nuovi nella scheda, scritti o importati, come la percezione passiva; (b) calcolati come 10 + modificatore, senza competenza, quindi sbagliati per chi è competente; (c) niente | **(a)**: due campi in `initiativeCard` (`passiveInsight`, `passiveInvestigation`), aggiunti con merge come gli altri |
| **D6** | La casella «Chi se ne accorge?» con le righe accese | **sì** |
| **D7** | Una percezione passiva non scritta: «—» o «≈ 10 + Sag» in grigio, segnata come stima? | **«—» con la stima in grigio nel tooltip**: il numero in colonna resta solo quello vero |
| **D8** | Il tooltip di C sull'icona 📄 delle card dei PG, nella finestra del GM | **sì, in un lotto a parte e dopo B** |
| **D9** | Scurovisione e slot rimasti: dentro ora o dopo? | **dopo**. La scurovisione richiede un campo o una tabella delle specie. Gli slot ci sono già (`spellSlotStatus`), ma allungano la riga: meglio vedere prima B in stanza |

## Le risposte (29/11)

- **D1, D3–D9:** approvate come proposte.
- **D2:** approvata la strada (a), poi rivista dopo la misura. Al banco il pulsante nuovo non cambiava l'altezza della
  testata espansa. Però la riga del round, già piena, sforava di 22 px e il pulsante rosso «Svuota» veniva tagliato.
  Scelta dell'utente: **un pulsante solo**.
  - Nella vista espansa c'è «Il gruppo» al posto di «Riposo del gruppo», nascosto con una regola CSS di `index.html`.
  - In fondo al popover un pulsante «Riposo del gruppo…» apre il riposo di sempre.
  - Nella vista compatta il menu «…» ha tutte e due le voci; il menu passa da 256 a 290 px.

- **Intestazioni (29/11, dopo la prima prova):** l'utente non era sicuro che le abbreviazioni (PP, Int, Ind, Vel.) si
  capissero, e voleva distinguere meglio le prove passive dagli altri valori.
  - Le colonne ora sono in due gruppi.
  - Poi l'utente ha provato anche una versione con i simboli (occhio, maschera, lente, scudo, stella, stivale) e ha
    scelto il testo intero. Ha anche chiesto che il riquadro vada ai valori più importanti, primi a sinistra.
  - Oggi, subito dopo il nome, c'è un riquadro «Combattimento» con CA, CD e Velocità, in grande. A destra, senza
    riquadro e in azzurro, «Prove passive» con Percezione, Intuizione e Indagare.
  - Alla domanda «attacco degli incantesimi o CD?» l'utente ha risposto CD: l'attacco degli incantesimi resta nella
    scheda.
  - Tutte le intestazioni sono per esteso, tranne CA e CD, che sono i termini della scheda italiana. Il tooltip le
    scioglie.
  - La seconda riga comincia con «Tiri salvezza». Le sigle delle caratteristiche (For, Des…) restano, sciolte nel
    tooltip. Non si confondono più con «Int» di Intuizione, che è sparita.
  - Il popover passa da 460 a 540 px di larghezza.

- **Dopo il commit `918c32dc` (29/11):**
  - **PG fuori dall'iniziativa.** L'utente ha segnalato che con i token fuori dall'iniziativa il popover restava vuoto.
    Un token tolto dall'iniziativa perde solo il flag e tiene la fazione, quindi c'era già. Un token mai entrato nel
    tracker (trascinato dalla barra di Owlbear) invece non ha nessun dato del plugin, nemmeno la fazione.
    - Ora «Il gruppo» lo prende per PG se l'archivio degli attori ne ricorda la fazione (`rememberedActorAttitudesForItems`,
      la strada del «+» del tracker). Senza archivio, lo prende se la sua scheda nel registro ha classi e non è uno
      statblock.
    - La scheda è quella del registro, letta senza scrivere niente (`loadInitiativeCard`, `hydrate: false`).
    - La riga dice «mai entrato nel tracker: PF non sul token».
    - «Riposo» non lo elenca, perché scrive sui token.
  - **Schede, non pulsanti annidati.** L'utente preferisce schede al pulsante «Riposo del gruppo…» nel fondo. Ora il
    popover «Il gruppo» ha due schede, «Colpo d'occhio» (`party-glance.html`) e «Riposo» (`group-rest.html`), come
    quelle della scheda personaggio (`partyTabs.js`, `party-tabs.css`).
    - Ogni scheda è la sua pagina, aperta nello stesso popover con la stessa query: ancora e id del popover.
    - Nel menu «…» le due voci aprono lo stesso popover, ognuna sulla sua scheda.

## Lotti (fatti il 29/11)

Tutti fatti; test in `test/partyGlanceCore.test.js`. Q1 ha anche il pulsante «Riposo del gruppo…» (D2 rivista).
L'ordinamento si salva nel `localStorage` del browser del GM (`…/party-glance/sort`), mai nella stanza.

| Lotto | Cosa | File | Rischio |
| --- | --- | --- | --- |
| **Q0** | Nucleo puro: i membri (filtro di `groupRestMembers`), la riga di ogni PG (scheda, PF, stato), l'ordinamento, la soglia | nuovo `src/partyGlanceCore.js` + test | nessuno: solo calcoli |
| **Q1** | Il popover in sola lettura, solo GM, aggiornato con i cambi della scena; un clic sul nome apre la scheda | nuovi `party-glance.html`, `src/party-glance.js`; voce in `vite.config.js` (`build.rollupOptions.input`, come `groupRest`) | basso: nessuna scrittura |
| **Q2** | Il pulsante nella riga del round e la voce del menu «…» (o, con D2 b, la scheda dentro «Riposo del gruppo») | `initiativeList.js`: solo il blocco dei pulsanti del GM (`makeGroupRestBtn`, lo slot della Cronologia), `initiativeMenuActionsCore.js`, `menuPopoverProtocolCore.js`, `compactAdminMenu.js` | basso: si misura l'altezza della testata prima e dopo, nelle due viste, con una schermata |
| **Q3** | (D5 a) Intuizione e Indagare passive nella scheda: sanificazione, merge, campi noti, modulo, vista, import | `initiativeCards.js` (`sanitizeInitiativeCard`, `mergeProfile`, `INITIATIVE_CARD_KNOWN_FIELDS`), `initiative-card-modal.html/.js`, `characterSheetImportCore.js` | medio-basso: tocca la forma della scheda. I campi sono solo aggiunti, il merge resta quello di sempre e i profili senza i campi non cambiano |
| **Q4** | (D8) Il tooltip sull'icona 📄 delle card dei PG, solo GM | `initiativeCardClassicBuilder.js` (blocco `initiativeCardButton`), `initiativeCardCompact.js` (`buildCompactSheetButton`), due campi in più nella voce costruita da `entryFromSceneItem` | medio: tocca i costruttori delle card. Si prova che il tooltip si aggiorna quando la CA cambia |

Nessun lotto tocca la sincronizzazione dei PF, il turno attivo, l'ordine d'iniziativa, le barre dei PF sulla mappa o le
riconciliazioni del metadata. Q0–Q2 non scrivono niente.

**Prove in stanza** (da aggiungere a `docs/PROVE_IN_STANZA.md` con i lotti), in vista compatta ed espansa:

- il popover si apre e si chiude con un clic, anche senza nessuno in iniziativa;
- la finestra dei giocatori non ha né il pulsante né la voce del menu;
- un valore cambiato nella scheda si vede subito nel popover;
- «Chi se ne accorge?» accende le righe giuste;
- l'altezza della testata non cambia.

## Limiti dichiarati

- La CA è quella della scheda. Scudo e Scudo della fede non si sommano: restano nelle pill della card. Una CA effettiva
  è un altro studio.
- Intuizione e Indagare passive esistono solo dove il GM le scrive o un import le porta (D5 a). Le schede di oggi
  partono vuote.
- Il popover mostra i PG della **scena aperta**: un PG che non ha un token in scena non compare.

## Console attacchi: i valori del bersaglio sempre in vista

Richiesta del 29/11, dopo l'approvazione: «quando uso la console degli attacchi rapidi, devono essere sempre chiari i
valori più utili, come ad esempio la CA del bersaglio, per capire cosa colpisce e cosa no».

**Prima.** Il selettore del bersaglio mostrava solo nome e PF. Il bonus per colpire compariva sopra i danni solo per i
mostri («+14 al tiro») e per gli incantesimi. Il TS di ogni creatura c'era solo negli attacchi ad area, nella sua riga.

**Decisioni dell'utente (29/11):**

1. **CA o TS, con il conto.** Con un bersaglio scelto, sotto il selettore compare una riga:
   - per un tiro per colpire «CA 18», più «serve 13+ sul d20» quando la console conosce il bonus: un mostro, un
     incantesimo, un'arma con il bonus scritto nell'azione rapida;
   - per un tiro salvezza «TS Des +2 · CD 15» e «lo supera con 13+ sul d20».

   Il menu dei bersagli mostra la CA accanto ai PF di ogni creatura.
2. **Gli effetti sulla CA si nominano, non si sommano.** Sono le pill attive del bersaglio che hanno una parte del
   riepilogo sulla CA o un bonus in `mechanics.armorClass`: Scudo della fede, Velocità, Scudo, Armatura magica, Pelle
   coriacea, Vincolo di interdizione. Compaiono in giallo sotto la CA, per esempio «+ Scudo della Fede: CA +2». Il numero
   resta quello della scheda (della forma, durante una trasformazione).

**Come è fatta.**

- Nucleo nuovo `src/pcAttackTargetFactsCore.js` (`pcAttackTargetFacts`, `targetArmorClassEffects`).
- In `pcAttackCore.js`: `pcAttackRollBonus` (nuova) e `pcAttackSaveDC` (ora esportata).
- In `pc-attack.html` la riga `#pc-attack-target-facts`. In `pc-attack.js`: `renderTargetFacts`, chiamata da
  `renderTarget` e da `renderHeader`, e la CA nelle righe del menu dei bersagli.
- Test in `test/pcAttackTargetFactsCore.test.js`; prove in stanza B76.

**Dettagli.**

- Il Dardo incantato colpisce sempre, quindi niente riga.
- Gli attacchi ad area restano come prima, con il TS nella riga di ogni creatura.
- Il d20 di un attacco va da 2 a 20 (l'1 manca sempre, il 20 colpisce sempre); un TS non ha successi automatici.

**Gerarchia visiva (30/11, dopo la prima prova dell'utente).** La CA si vedeva due volte (nel selettore e nella riga
grande sotto). La riga occupava spazio con uno stile diverso dal plugin, e la nota del multiattacco stava tra i due
selettori. Scelte dell'utente:
- **Pill piccole.** Il selettore chiuso mostra solo nome e PF; sotto ci sono pill piccole con lo stile di «✦ Magica»:
  «CA 16» (o «TS Des +2» e «CD 15»), «serve 10+», e in ambra gli effetti sulla CA. Il menu aperto tiene la CA accanto
  ai PF per confrontare i bersagli.
- **Multiattacco.** Il multiattacco di un mostro è la prima riga del riquadro dell'attacco (`#pc-attack-multiattack`),
  sopra «+6 al tiro · portata».
- **Concentrazione.** La riga «Concentrazione» del lanciatore resta dov'era: serve soprattutto ai lanci di
  incantesimi, che non hanno il riquadro dell'attacco.

**Seconda prova dell'utente (30/11).**

- **Etichette, non pill, su due righe.** Sotto il bersaglio:
  - prima riga «CA 20. Serve 6 o più per colpire.», con la CA in bianco e grassetto e il d20 in azzurro;
  - seconda riga, in ambra, «(Influenzata da Scudo della Fede, +2)», con più effetti separati da punto e virgola.

  La riga è allineata al testo del selettore (10 px dentro) e sta 4 px sotto.
- **Gli effetti contano.** Gli effetti sulla CA contano, quando si possono calcolare, nel numero e nel d20
  (`targetEffectiveArmorClass`):
  - i bonus fissi, da `mechanics.armorClass.bonus` o dall'etichetta del riepilogo («CA +2», «+5 CA», «+1 CA e TS»);
  - il minimo di Pelle coriacea, applicato dopo i bonus («minimo 16»);
  - Armatura magica («CA 13 + Des») dipende dall'armatura indossata: «CA 13 + Des, non contata».

  Il tooltip dice la CA della scheda e quella con gli effetti. Questo cambia la decisione del 29/11 («nominati, non
  sommati»): ora il numero mostrato è quello effettivo.
- **Scheda «Statblock».** Nella console di un mostro importato (5eTools o testo incollato: la regola della scheda,
  `monsterStatblockTextRef`) c'è una quarta scheda, «Statblock» (`pcAttackStatblockCore.js`).
  - È una copia semplice di «Statblock originale» in fondo alla scheda del mostro: le righe d'intestazione, poi le
    sezioni con le voci, con gli stessi stili.
  - Una prima versione con un riquadro di valori in italiano è stata scartata dall'utente: «deve semplicemente mostrare
    una replica dello statblock della scheda del mostro».
  - Mentre è aperta, la console nasconde il modulo dell'attacco, «Registra» e la casella della reazione.

  Prove in stanza: B77.

**Fuori da questo lavoro.**

- **Console Boss.** Ha un suo selettore (`boss-actions.js`) e non mostra ancora la CA dei bersagli. Le due console
  seguono gli stessi principi: è il passo naturale successivo, da approvare.
- **Bonus delle armi dei PG.** Il bonus di un'arma di un PG si conosce solo se è scritto nell'azione rapida. Calcolarlo
  da competenza e caratteristica è un altro passo.
