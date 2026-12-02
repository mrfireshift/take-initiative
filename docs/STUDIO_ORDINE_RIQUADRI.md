# Studio: il riquadro cliccato va in primo piano

2 dicembre 2026. Studio e, lo stesso giorno, il lotto fatto: vedi «Esito» in fondo. La richiesta dell'utente (1/12 sera,
ripresa oggi):

> Domani mattina dobbiamo lavorare sull'ordine visivo delle schede, quella che clicco deve andare on top. Questo è
> importante per gli statblock.

## Cosa sappiamo

- **Owlbear non dà il controllo dell'ordine.** L'SDK 3.1.0 ha per i riquadri solo `open`, `close` e le misure
  (`getWidth`, `setWidth`, `getHeight`, `setHeight`). Non ci sono z-index, «porta davanti» o eventi di focus.
- **Riaprire con lo stesso id e lo stesso indirizzo tiene la pagina.** Lo abbiamo visto in stanza il 19/11. Owlbear sposta
  e ridimensiona il riquadro senza ricaricarlo, anche dopo una chiusura seguita subito dalla riapertura. Chiudere e
  riaprire fa però tremolare la finestra.
- **Il trascinamento è già una riapertura.** Quando lasci un riquadro dopo averlo trascinato, `popoverDragHost.js` lo
  riapre con lo stesso id e indirizzo nella nuova posizione (`OBR.popover.open`, senza chiuderlo). Lo stesso fa lo
  statblock a parte quando si espande dalla pillola: chiede uno spostamento nullo per rientrare nello schermo.
- **Cosa non sappiamo:** se una di queste riaperture cambia anche l'ordine. Il banco non lo può dire, perché l'SDK finto
  non riproduce come Owlbear impila i riquadri. Serve la stanza.

## Le tre strade

| | Come | Il riquadro va davanti? | Costo |
| --- | --- | --- | --- |
| **A** | Al clic, riaprire il riquadro com'è (id, indirizzo, posizione e misura uguali): è lo «spostamento nullo» che il plugin sa già fare | **da provare** | nessuno: niente ricarica, niente tremolio |
| **B** | Al clic, chiuderlo e riaprirlo subito | da provare; se Owlbear tiene la pagina, forse tiene anche il posto nella pila | un tremolio a ogni clic |
| **C** | Al clic, chiuderlo, aspettare che Owlbear lo tolga, riaprirlo | quasi certamente sì: è un riquadro nuovo, aperto per ultimo | la pagina si ricarica: un lampo di qualche decimo di secondo, e si perde ciò che non è salvato (lo scorrimento, una bozza) |

**C** va bene per lo statblock a parte: legge e basta, lo stato ridotto è nell'elenco, lo scorrimento si può salvare. Non
va bene per la console attacchi (bozza, bersaglio, esito scelto) né per la scheda in modifica.

## La prova che decide tra A e il resto (un minuto, si può fare già oggi in produzione)

1. Apri due statblock a parte e trascinane uno in modo che copra in parte l'altro.
2. Trascina di poco **quello che sta sotto** e lascialo.
3. Dopo il rilascio, sta sopra o resta sotto?

- **Sta sopra:** la strada A funziona. Basta mandare lo spostamento nullo al clic, senza tremolio.
- **Resta sotto:** A non basta. Preparo una build LOCALE con un interruttore per provare B e C nella stessa sessione, e
  si sceglie.

Lo statblock a parte è in produzione dal deploy di 597cdde5 (letto su `/build-info.json` il 2/12): la prova si fa lì.

## La proposta, a strada nota

- **Il gesto:** un clic in qualsiasi punto del riquadro, la testata compresa. Il clic fa anche la sua azione (un
  pulsante resta un pulsante). Con la strada C il riquadro si riapre dopo l'azione, così non la perde.
- **Niente lavoro inutile:** il plugin ricorda quale riquadro ha portato davanti per ultimo. Un clic su quello non fa
  niente; con B o C, così, non si trema a ogni clic.
- **Chi lo fa:** l'host del trascinamento (`popoverDragHost.js`), che conosce posizione e misura di ogni riquadro
  aperto dal plugin. La pagina manda solo «portami davanti».
- **Quali riquadri:** dipende dalla strada.
  - Con **A**, tutti quelli trascinabili: statblock a parte, console attacchi, Console Boss, «Il gruppo», scheda,
    Cronologia, pannello incantesimi.
  - Con **B** o **C**, solo gli statblock a parte (e altri riquadri di sola lettura, se servono).

## Rischi

| Rischio | Quanto | Come si tiene a bada |
| --- | --- | --- |
| Un riquadro riaperto salta di posto | basso | la riapertura usa posizione e misura attuali, come il trascinamento (già in uso) |
| Tremolio o ricarica a ogni clic (B, C) | medio | solo se non è già davanti; solo sui riquadri di sola lettura |
| Il clic perso perché la pagina si ricarica (C) | medio | riaprire dopo il clic, non sul `pointerdown` |
| Un riquadro aperto da una pagina già chiusa | basso | l'host del trascinamento ha già il passaggio di mano (`standby`, `takeOver`) |

## Decisioni per l'utente

| # | Domanda | Proposta |
| --- | --- | --- |
| **O1** | La prova del trascinamento (sopra): com'è andata? | **da fare** |
| **O2** | Con A: tutti i riquadri trascinabili, o solo gli statblock? | **tutti** |
| **O3** | Se A non basta: provare B e C con una build LOCALE e scegliere in stanza | **sì** |
| **O4** | Con C: solo gli statblock a parte (la console no) | **sì** |

## Lotti (dopo O1)

| Lotto | Cosa |
| --- | --- |
| **Z1** | «Portami davanti» nell'host del trascinamento e nelle pagine (un ascoltatore comune, come quello di Alt+X); la strada scelta |
| **Z2** | Il ricordo dell'ultimo riquadro portato davanti; con C, lo scorrimento salvato e il clic che non si perde |
| **Z3** | Test, banco, prova in stanza con due statblock, console e «Il gruppo» sovrapposti |

## Esito (2/12)

**La risposta dell'utente a O1:** «è proprio quello il punto: al momento l'ultimo riquadro aperto è quello che sta sopra,
e non c'è modo di portare sopra l'altro». Riaprire un riquadro com'è (la strada A, che è il trascinamento) non cambia
l'ordine. **Solo sugli statblock a parte**, per ora (O2).

**Fatto: la strada C**, con un interruttore per provare B.
- `raiseTrackedPopover` (`popoverDragHost.js`): chiude il riquadro, aspetta, lo riapre con lo stesso id, indirizzo,
  posizione e misura (le ultime note all'host del trascinamento). L'attesa è di 150 ms; nella chiave di localStorage
  `com.thebigpicture.initiative/statblock-popout-raise-wait` si può mettere un altro numero, e `0` prova la strada B.
- La pagina dello statblock (`statblock-popout.js`): un clic in qualsiasi punto, tranne «×», chiede di andare davanti
  sul canale `…/statblock-popout`. Lo chiede dopo che il clic ha fatto il suo lavoro (una riduzione o un'espansione
  finisce prima). Il clic su quello che è già davanti non chiede niente.
- Lo sfondo (`mountStatblockPopoutRaiser` in `statblockPopout.js`, montato da `background.js` per il GM) esegue le
  richieste una alla volta: una pagina non può riaprire sé stessa, perché chiudendosi finisce.
- Il ricordo di chi è davanti (`…/statblock-popout-top`) si aggiorna quando uno statblock si apre, si riapre dopo un
  ricaricamento o viene portato davanti.
- La pagina si ricarica: lo stato ridotto viene dall'elenco, lo scorrimento da `sessionStorage`.

Al banco (lo sfondo montato a mano; l'SDK finto rimette in fondo alla pila un riquadro riaperto da capo, come si
suppone faccia Owlbear): due goblin sovrapposti, il clic su quello sotto lo porta sopra nella stessa posizione e misura
con lo scorrimento di prima; il clic su quello sopra non fa niente; ridurre quello sotto lo porta sopra già pillola,
espandere la pillola lo porta sopra espanso.

**Da provare in stanza (C15):** se 150 ms bastano a Owlbear per portarlo davanti, e quanto si vede il lampo della
ricarica. Se il lampo dà fastidio, provare `0` (B) nella chiave dell'attesa.

