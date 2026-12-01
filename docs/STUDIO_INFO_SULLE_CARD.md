# Studio: le informazioni chiave sulle card, tenendo premuto un pulsante

30 novembre 2026. Studio approvato lo stesso giorno con due cambi (P5, P6) e fatto: vedi «Esito» in fondo. La richiesta
dell'utente:

> Vorrei studiare un modo per consultare rapidamente le informazioni importanti direttamente dalla card dei PG, magari
> con un bottoncino a toggle (tenere premuto quel bottoncino mostra le info chiave sulle card), invece di dover aprire
> ogni volta la scheda «Il gruppo».

Riprende la forma A di [STUDIO_INFO_RAPIDE_PG.md](STUDIO_INFO_RAPIDE_PG.md), scartata il 29/11 perché una riga fissa
allungava le card. Qui la riga **non è fissa**: compare solo mentre il GM tiene premuto, e la card non cambia misura.

## Cosa c'è già

- **I valori sono già nella voce della card.** Dal 29/11 ogni card di PG porta, solo nella finestra del GM,
  `sheetGlance`: CA (della forma, se c'è), percezione passiva e CD. Li legge il tooltip dell'icona della scheda.
- **La riga del round della vista espansa è piena.** «Il gruppo» ha preso il posto di «Riposo del gruppo» proprio per
  questo (misura del 29/11: 22 px in più tagliavano «Svuota»).
- **Nella vista compatta** «Il gruppo» sta nel menu «…», un popover: lì un pulsante non si può tenere premuto. Sotto il
  round ci sono il pulsante della vista e «…».
- **`renderAll()` e la coda dei ridisegni sono zone fragili** (AGENTS.md). Una soluzione che ridisegna le card mentre
  il GM tiene premuto va evitata.

## La proposta

**Come funziona.** Ogni card di PG ha già pronta, nascosta, una fascia con i valori. Mentre il GM tiene premuto, il
tracker accende un attributo sulla sua radice (`data-peek="true"`) e il CSS mostra le fasce.
- Rilasciando, spariscono.
- Niente ridisegno, niente scrittura, niente coda: si accende e si spegne solo uno stile.
- La fascia copre la parte bassa della card (nome, PF, stato) senza cambiarne la misura, quindi la lista non si
  sposta.

**Cosa mostra.**
- **Vista espansa:** una riga, «CA 16 · PP 14 · CD 15».
- **Vista compatta** (card da 92 px): due righe, «CA 16 · PP 14» e «CD 15».
- Un valore non scritto non compare.
- Intuizione e Indagare passive restano nel popover «Il gruppo»: sulle card non c'è spazio per cinque numeri.

**Il pulsante da tenere premuto.**
- **Vista espansa:** lo stesso «Il gruppo». Un clic breve apre il popover come oggi; tenuto premuto più di un quarto di
  secondo mostra le fasce e, al rilascio, non apre niente. Nessun pulsante nuovo nella riga piena.
- **Vista compatta:** un pulsante piccolo «👁» accanto a «…», sotto il round. Va misurato al banco: se non entra, va
  nel menu un interruttore (P2).
- **In più, la tastiera:** tenere premuto **Alt** con il puntatore sul tracker fa lo stesso, nelle due viste. Funziona
  solo quando il tracker ha il fuoco, quindi è un'aggiunta, non la strada principale.

**Solo il GM.** Le fasce esistono solo nelle card della finestra del GM (i valori ci sono solo lì, `sheetGlance`). Il
pulsante e il tasto non ci sono nella finestra dei giocatori.

## Rischi

| Rischio | Quanto | Come si tiene a bada |
| --- | --- | --- |
| Toccare i costruttori delle card e `initiativeList.js` | basso-medio | la fascia è un elemento in più nella card, costruito con gli altri e nascosto dal CSS; in `initiativeList.js` cambiano solo gli eventi del pulsante «Il gruppo» e del nuovo «👁» |
| Click e pressione sullo stesso pulsante | basso | soglia di 250 ms; sul touch una pressione lunga fa lo stesso |
| Un valore vecchio sulla fascia | basso | la fascia è dentro la card: quando la CA cambia, la card si ridisegna come oggi per il tooltip |

## Decisioni per l'utente

| # | Domanda | Proposta |
| --- | --- | --- |
| **P1** | Vista espansa: tenere premuto «Il gruppo» (un clic breve lo apre come oggi)? | **sì** |
| **P2** | Vista compatta: un pulsante «👁» accanto a «…» (se entra), altrimenti un interruttore nel menu «…» che resta acceso finché lo spegni? | **sì** |
| **P3** | Anche il tasto Alt, tenuto premuto con il puntatore sul tracker? | **sì**, come aggiunta |
| **P4** | Tenere premuto (si vede solo mentre premi) o interruttore (premi una volta, resta acceso)? | **tenere premuto**; l'interruttore solo nel caso di P2 |
| **P5** | Valori: CA, percezione passiva, CD | **sì**; Intuizione e Indagare restano nel popover |
| **P6** | Su quali card: PG e PNG ricorrenti (come «Il gruppo»), o tutte, mostri compresi (per i mostri solo la CA)? | **PG e PNG ricorrenti** |

## Lotti proposti (dopo l'approvazione)

| Lotto | Cosa | File |
| --- | --- | --- |
| **I1** | La fascia nascosta nelle card di PG e PNG ricorrenti, nelle due viste, dai valori di `sheetGlance` (esteso ai PNG ricorrenti); il CSS che la mostra con `data-peek` | `initiativeCardClassicBuilder.js`, `initiativeCardCompact.js`, `initiativeList.js` (la voce: `sheetGlance` anche per i PNG ricorrenti), `index.html` (CSS) |
| **I2** | La pressione su «Il gruppo» (vista espansa) e il pulsante «👁» o l'interruttore (vista compatta); il tasto Alt | `initiativeList.js` (solo gli eventi dei pulsanti), `compactAdminMenu.js` se serve l'interruttore |
| **I3** | Test, banco nelle due viste (misura della colonna compatta, schermate), prove in stanza | test, `docs/PROVE_IN_STANZA.md` |

## Decisioni dell'utente (30/11)

> Questa cosa deve avvenire su tutte le card. I valori da mostrare sono CA, CD incantesimi e TS.

- **P1–P4** come proposte.
- **P5 cambiata:** CA, CD degli incantesimi e i sei tiri salvezza; niente percezione passiva (resta in «Il gruppo»).
- **P6 cambiata:** su tutte le card, mostri compresi.

## Esito (30/11)

**I valori.** `cardPeekValues` (`src/cardPeekCore.js`) li legge dal token, per ogni creatura:
- la CA della forma, se c'è (`transformationArmorClassView`);
- la CD della scheda;
- i TS come li legge la console attacchi (`pcAttackTargetSaveBonus`): quelli della scheda o dello statblock, per un
  mostro il modificatore della caratteristica dove lo statblock non ne elenca.

La voce della card li porta in `cardPeek`, solo nella finestra del GM (`entryFromSceneItem`).

**La fascia.** `buildCardPeek` la costruisce nascosta, con la card:
- **vista espansa:** a destra del ritratto, sopra la riga dei PF; CA e CD in colonna, poi i sei TS in una tabellina
  (sigle sopra, valori sotto). Il nome resta visibile;
- **vista compatta:** sotto il ritratto, «CA 16 · CD 15» e i TS su due colonne;
- niente fascia per Azioni Epiche, Tane e gruppi chiusi.

Il CSS di `index.html` la mostra quando la radice del tracker ha `data-peek="true"`. Niente ridisegno, niente scrittura.

**Come si accende.**
- **Vista espansa (P1):** «Il gruppo» tenuto premuto più di 250 ms; al rilascio il clic non apre il popover. Un clic
  breve lo apre come prima.
- **Vista compatta (P2):** al banco il «👁» non entrava nella colonna sotto il round (32 px servono, 11 ci sono: copriva
  il numero del round). È quindi la voce «Valori sulle card» del menu «…», che resta accesa («accesi») finché non la si
  sceglie di nuovo; passando alla vista espansa si spegne. Il menu passa da 290 a 324 px.
- **Alt (P3):** tenuto premuto con il tracker attivo, nelle due viste; si spegne al rilascio o lasciando la finestra.

Al banco, con CA, CD e TS scritti sui token: le fasce di Auril, Sera, Dars, Mira e dei due goblin nelle due viste; la
pressione, il clic breve, Alt e l'interruttore del menu.

## Alt+X, interruttore da tutta la stanza (01/12)

Alt tenuto premuto funziona solo con il fuoco nel tracker: con il fuoco sulla mappa i tasti arrivano a Owlbear. L'utente ha
chiesto una scorciatoia anche per la vista espansa.
- **Alt+X** è uno strumento di Owlbear senza stato, registrato da `background.js` come Alt+Z per «Annulla» (solo GM, icona
  `card-peek.svg`). Owlbear dice solo che il tasto è premuto, non quando si rilascia: è un **interruttore**, non una
  pressione.
- Lo strumento manda `{type: "toggle"}` sul canale locale `CARD_PEEK_CHANNEL`; il tracker accende o spegne la stessa
  sorgente della voce del menu compatto. Con il fuoco nel tracker, Alt+X lo intercetta il tracker stesso.
- Fasce accese: «Il gruppo» illuminato nella vista espansa (`data-peek-toggle`), «accesi · Alt+X» nel menu compatto.
- Incolla in Owlbear è Ctrl+V/Cmd+V; le guide di Owlbear usano Alt solo con il trascinamento (duplica). Non c'è un elenco
  completo delle scorciatoie. Il 01/12 l'utente ha provato Alt+V nella stanza (funziona) e ha preferito **Alt+X**,
  che ora è la scorciatoia; resta da confermare in stanza (C14).

Prova in stanza: C14.

## Alt+X con il fuoco in un altro riquadro (02/12)

L'utente: «Alt+X non è affidabile nel mostrare le info rapide, soprattutto se ho aperto un popup precedentemente».

**La causa.** I tasti vanno solo al documento che ha il fuoco. Owlbear sente Alt+X con il fuoco sulla mappa, il tracker
con il fuoco nel tracker; con il fuoco in un altro riquadro del plugin (la console attacchi, lo statblock a parte, un
pannello) non lo sente nessuno.

**La correzione.** `src/cardPeekShortcut.js`, caricato da ogni pagina del plugin tranne il tracker (che sente i tasti da
sé), lo sfondo e le due pagine di rimando: Alt+X manda `{type: "toggle"}` sul canale locale del tracker, come lo
strumento di Owlbear. Le costanti e il test del tasto stanno in `src/cardPeekShortcutCore.js` (puro); `cardPeekCore.js`
le riesporta con gli stessi nomi. Al banco: Alt+X nel riquadro dello statblock accende e spegne le fasce del tracker.

