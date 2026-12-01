# Studio: lo statblock dei mostri in una finestra a parte, da ridurre e tenere a schermo

1 dicembre 2026. Studio approvato lo stesso giorno (D1–D6 come proposte) e fatto: vedi «Esito» in fondo. La richiesta
dell'utente:

> È possibile studiare un popout per gli stat block dei mostri? Qualcosa che possa addirittura ridurre ad icona e tenere
> come quick reference a schermo.

## Cosa c'è già

- **Il testo dello statblock** vive solo nel browser del GM (`monsterStatblockTextStore.js`), trovato con il riferimento
  della scheda (`monster.ref`). La console lo legge con `monsterTraitEntries(item).view` e lo disegna con
  `pcAttackStatblockLines` (scheda «Statblock», 30/11), con le caratteristiche in tabella. La scheda del mostro lo mostra
  uguale in «Statblock originale».
- **Ridurre** esiste già nella console attacchi: «−» porta il riquadro alla sola testata con `popover.setHeight`, «+» lo
  riporta all'altezza di prima. Owlbear dà anche `setWidth`, quindi un riquadro può diventare una pillola piccola.
- **Spostare** esiste già (`popoverDrag.js` + `popoverDragHost.js`): si trascina la testata, il riquadro si riapre
  nel nuovo punto e la posizione resta in `localStorage`, per riquadro.
- **Più riquadri aperti insieme** vanno bene: ognuno ha il suo id (tracker, console, «Il gruppo» lo fanno già).
- **Limiti di Owlbear:** un riquadro sta dentro la finestra di Owlbear, sopra la mappa; non c'è una «barra delle
  icone» di Owlbear dove parcheggiarlo. Il «ridotto a icona» lo facciamo noi, rimpicciolendo il riquadro.

## La proposta

**Una finestra «Statblock» per mostro**, aperta a parte e lasciata sullo schermo del GM.

- **Da dove si apre:**
  - nella scheda «Statblock» della console, un pulsante «⧉ A parte»;
  - nel menu della card di un mostro (tasto destro), «Statblock a parte»;
  - nella scheda del mostro, accanto a «Statblock originale».
- **Cosa mostra:**
  - in testa, i valori **vivi** dal token: PF attuali/massimi, la CA con gli effetti contati (come la console, «CA 17
    (Influenzata da Scudo, +5)») e le condizioni. Si aggiornano da soli quando il token cambia;
  - sotto, lo statblock come nella console: lo stesso disegno, una sola fonte (`pcAttackStatblockLines`);
  - il testo intero scorre nel riquadro; la testata resta ferma.
- **Ridotto a icona:** «−» lo porta a una pillola di circa 200 × 36 px con nome, CA e PF. Un clic sulla pillola lo
  riapre alla misura di prima. La pillola si trascina come il riquadro, e ricorda il suo posto.
- **Più mostri:** una finestra per mostro (proposta), così si possono tenere due o tre pillole in fila. In alternativa
  (D2) una finestra sola con una linguetta per mostro.
- **Vita della finestra:**
  - resta aperta tra un turno e l'altro e mentre si usano le console;
  - si chiude con «×», o da sola quando il mostro esce dalla scena;
  - ricaricando Owlbear i riquadri si chiudono: la proposta è di **riaprire da soli** quelli lasciati aperti in questa
    scena (elenco in `localStorage`), ridotti o no come erano (D4).
- **Solo il GM.** Il testo non è mai nella stanza; la finestra dei giocatori non ha né il pulsante né la finestra.

**Non tocca:** metadata, coda dei ridisegni, turno, PF. È una pagina nuova che legge e basta.

### Un'alternativa scartata: una vera finestra del sistema

Con `window.open` la finestra uscirebbe da Owlbear e si potrebbe mettere su un altro monitor.
- Il browser blocca spesso le finestre nuove, e il Owlbear SDK lì dentro non funziona: servirebbe un ponte
  (`BroadcastChannel`) dal riquadro del plugin alla finestra.
- Al tavolo c'è un laptop con la finestra del GM e quella dei giocatori sullo schermo HDMI: una terza finestra del
  sistema si perde dietro le altre.

Per questo la proposta resta un riquadro di Owlbear.

## Rischi

| Rischio | Quanto | Come si tiene a bada |
| --- | --- | --- |
| Una pagina nuova che legge i token a ogni cambiamento | basso | legge solo il suo token; ridisegna la testata solo se nome, PF, CA o condizioni cambiano (firma, come la scheda «Statblock») |
| Troppe finestre aperte | basso | una per mostro: aprire di nuovo lo stesso mostro porta in primo piano quella che c'è |
| Riapertura dopo il ricaricamento | basso-medio | solo per i mostri ancora in scena; un mostro sparito toglie la sua voce |
| La pillola copre la mappa | basso | si trascina, e il posto resta |

## Decisioni per l'utente

| # | Domanda | Proposta |
| --- | --- | --- |
| **D1** | Da dove si apre: console («⧉ A parte»), menu della card, scheda del mostro | **tutti e tre** |
| **D2** | Una finestra per mostro, o una sola con una linguetta per mostro? | **una per mostro** |
| **D3** | In testa i valori vivi del token (PF, CA con gli effetti, condizioni)? | **sì** |
| **D4** | Riaprire da sole, dopo un ricaricamento, le finestre lasciate aperte in questa scena? | **sì**, ridotte o no come erano |
| **D5** | La pillola ridotta: nome + CA + PF, circa 200 × 36 px | **sì** |
| **D6** | Anche per i PG (la scheda in sola lettura) o solo per i mostri? | **solo mostri** ora |

## Lotti proposti (dopo l'approvazione)

| Lotto | Cosa | File |
| --- | --- | --- |
| **SP1** | La pagina della finestra: testata viva, statblock, scorrimento; apertura da un id per mostro, trascinabile | `statblock-popout.html`, `src/statblock-popout.js`, un nucleo puro per la testata, `public/console-panel.css` |
| **SP2** | Ridurre a pillola e riaprire (`setWidth`/`setHeight`), posizione ricordata | la stessa pagina, `popoverDragHost.js` se serve |
| **SP3** | I tre punti di apertura | `pc-attack.js`, il menu della card (`initiativeMenuActionsCore.js`), `initiative-card-modal.js` |
| **SP4** | Riapertura dopo il ricaricamento e chiusura quando il mostro esce dalla scena | `background.js` o il tracker, `localStorage` |
| **SP5** | Test, banco nelle due viste del tracker, prove in stanza | test, `docs/PROVE_IN_STANZA.md` |

## Esito (01/12)

**SP1, la pagina.** `statblock-popout.html` e `src/statblock-popout.js`, con il nucleo puro `src/statblockPopoutCore.js`.
- La testata viene dal token (`statblockPopoutHead`): nome, CA con gli effetti contati e «Influenzata da …» come la
  console (`pcAttackTargetFacts`), PF con i temporanei, gli effetti come pill (l'effetto di un incantesimo con il nome
  dell'incantesimo, da `parentEffectId`).
- Lo statblock è quello della console (`pcAttackStatblockLines`), della forma se il mostro è trasformato.
- Il testo tiene i suoi a capo come «Statblock originale» della scheda (`white-space: pre-wrap`); lo stesso ora vale
  nella scheda «Statblock» della console, dove uno statblock incollato era un solo paragrafo.
- Si aggiorna sui cambi del suo token; se il token sparisce, il riquadro si chiude e si toglie dall'elenco.

**SP2, la pillola.** «−» porta il riquadro a 236 × 40 px con «nome · CA · PF»; un clic sulla pillola o «+» lo riporta
all'altezza di prima. Il trascinamento e la posizione ricordata sono quelli di `popoverDragHost.js`.

**SP3, le aperture.** `openStatblockPopout` (`src/statblockPopout.js`): «⧉ A parte» nella scheda «Statblock» della
console, «Statblock a parte» nel menu della card (azione `statblock-popout`, la voce c'è se la card ha `hasStatblock`),
«⧉ A parte» su «Statblock originale» della scheda.

**SP4, la riapertura.** L'elenco dei riquadri aperti è in `localStorage`, per stanza, con lo stato ridotto. Lo sfondo
(`background.js`) li riapre per il GM quando la scena è pronta, solo per i mostri presenti; cambiando scena si chiudono
e restano nell'elenco.

Al banco: un goblin con lo statblock incollato e poi in formato 5eTools; apertura dalle tre strade, pillola, riapertura
con un clic, PF e condizioni dal vivo, riapertura ridotta dopo la chiusura, chiusura alla rimozione del token.

Prova in stanza: C15.

## Ritocchi e studio del pulsantino sulla card (01/12)

La richiesta dell'utente:

> La scritta «A parte» dove è il pulsante è ridondante. Basta il pulsante con l'icona. Togliamolo dal menu dropdown della
> card e studia una piccola icona a forma di cerchio sul portrait o sulla card, dove sarebbe meglio inserire un
> pulsantino.

**Fatto.**
- Nella scheda «Statblock» della console e su «Statblock originale» della scheda il pulsante è solo l'icona
  (`statblock-popout.svg`, 26 px), con il tooltip «Statblock a parte».
- «Statblock a parte» non è più nel menu della card. La card tiene `hasStatblock`, che servirà al pulsantino.

**Cosa c'è già sulla card (banco, nelle due viste).**
- **Vista espansa:** sul bordo sinistro del ritratto c'è una colonna di cerchietti da 15 px, i lanciatori del GM, con
  posti fissi: Console Boss (solo Boss Epico) un passo e mezzo sopra il centro, ⚡ mezzo passo sopra, 🗡️ mezzo passo
  sotto. Il posto un passo e mezzo sotto il centro è libero.
- **Vista compatta:** la stessa colonna sta a destra del ritratto, dall'alto: ⚡, 🗡️ (sotto la «E» per un Boss Epico).
- **Riga dei PF:** reazione, scheda («Apri statblock» per un mostro) e ±. È la riga che misura la barra dei PF.

**Proposta: un cerchietto nella colonna dei lanciatori.**
- Stesso disegno di ⚡ e 🗡️ (15 px, anello di 1 px), l'icona dello statblock in azzurro (`#93c5fd`).
- Vista espansa: il posto libero un passo e mezzo sotto il centro, in basso a sinistra del ritratto; per un Boss Epico la
  colonna diventa di quattro.
- Vista compatta: il posto dopo l'ultimo lanciatore della colonna di destra.
- Solo nella finestra del GM, solo sulle card con `hasStatblock`; niente per Azioni Epiche, Tane e Azioni Leggendarie
  virtuali.
- Un clic apre (o riporta aperto) il riquadro; non seleziona la card.

**Scartate.**
- **Nella riga dei PF, accanto alla scheda:** è vicino a «Apri statblock», ma la riga è quella che dà la misura alla
  barra dei PF; un quarto pulsante la accorcia.
- **Clic con Maiusc o pressione lunga sull'icona della scheda:** nascosto, non si scopre.

| # | Domanda | Proposta |
| --- | --- | --- |
| **P1** | Dove: nella colonna dei lanciatori sul ritratto | **sì** |
| **P2** | Disegno: cerchietto da 15 px come ⚡ e 🗡️, icona dello statblock in azzurro | **sì** |
| **P3** | Su un gruppo chiuso (mazzo di goblin): il cerchietto apre lo statblock del primo | **sì** |

**Esito del pulsantino (01/12).** P1–P3 approvate e fatte.
- `buildTrackerStatblockLauncher` (`trackerQuickActions.js`): il cerchietto dei lanciatori con l'icona dello statblock
  in azzurro; nella vista espansa al posto fisso `statblock` (un passo e mezzo sotto il centro del ritratto), nella vista
  compatta dopo l'ultimo lanciatore della colonna di destra.
- `__mountStatblockLauncher` (`initiativeList.js`), chiamato da `__mountTrackerQuickActions`: solo per il GM, sulle card
  con `hasStatblock`; su un gruppo chiuso, il primo mostro del gruppo con lo statblock; il turno in più di un Paragon apre
  il suo token. Niente su Azioni Epiche e Tane.
- Al banco, nelle due viste: Auril (Boss Epico, quarto della colonna nella vista espansa, sotto «E» e Console Boss nella
  compatta), due goblin, il gruppo chiuso dei goblin (sotto il ±). Il clic apre il riquadro giusto e non seleziona la
  card.

## Il ciclo di riduzione, corretto (02/12)

L'utente: «il ciclo di riduzione a icona ha dei problemi significativi». Al banco, simulando l'ordine di Owlbear (ogni
lato del riquadro cambia con un messaggio a parte, e la pagina riceve un `resize` in mezzo):
- riducendo, il `resize` con la larghezza della pillola e l'altezza ancora piena faceva credere al riquadro di essere
  stato riaperto: tornava «−», l'elenco lo segnava non ridotto;
- il clic dopo misurava come altezza da ripristinare i 40 px della pillola: riaperto, restava 380 × 40.

Correzioni (`src/statblock-popout.js`):
- durante una riduzione o un'espansione, e per 400 ms dopo, i `resize` non contano; e conta solo un riquadro più grande
  della pillola in entrambi i lati;
- i clic si mettono in coda (un triplo clic finisce ridotto, come deve);
- l'altezza da ripristinare non è mai quella della pillola, e non supera lo schermo;
- riaperto, il riquadro rientra nello schermo (una pillola lasciata in basso): lo sposta l'host del trascinamento;
- all'avvio lo stato ridotto si legge dall'elenco, non dalla misura della pagina.

Al banco (il pannello nascosto non manda `resize`: inviati a mano nel punto del ciclo dove Owlbear li manda): tre cicli
completi, triplo clic, pillola trascinata in fondo e riaperta (rientra), riapertura dal cerchietto mentre è ridotto,
riapertura ridotta dopo un ricaricamento.

