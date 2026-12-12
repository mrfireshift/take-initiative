# Le icone di Take Initiative e del VTT

Questo file è uguale in `take-initiative-vtt/docs/ICONE.md` e in `obr-initiative/docs/ICONE.md`: si cambia nei due repository insieme. Le ragioni sono in `STUDIO_ICONE.md` del VTT (decisioni IC-D1–IC-D8, tutte (a), 03/12/2026).

## In una riga

Contorno, griglia 24, tratto 2 arrotondato, colore dal testo. Le icone generiche vengono da Lucide, quelle del gioco si disegnano a mano. Le emoji restano nei dati, non nei pulsanti.

## Lo stile

| Regola | Valore |
|---|---|
| Griglia | 24×24, `viewBox="0 0 24 24"`; il disegno sta dentro un margine di 2 (da 2 a 22) |
| Forma | Contorno. Il pieno solo per dettagli piccoli: un punto, una punta, un occhio. Sotto i 16 pixel (i glifi delle card, da 9 a 11) un'icona può essere piena: a quella misura il contorno si confonde (IC-D8) |
| Tratto | 2, `stroke-linecap="round"`, `stroke-linejoin="round"` |
| Colore | `currentColor` nel file, nessun colore fisso. Il colore lo decide chi disegna l'icona |
| Misure d'uso | 16 dentro il testo e le pillole, 20 nei menu, 22 nella colonna e nelle barre |
| Area cliccabile | Almeno 24×24 nelle pagine di Take Initiative, 32×32 nelle barre del guscio del VTT |
| Stati | Normale: il colore del testo. Attiva: lo sfondo d'accento (viola), l'icona resta del colore del testo. Disabilitata: il colore attenuato, o opacità 0,45. Pericolosa: rosso |
| Testo accessibile | Un pulsante con la sola icona ha `title` e `aria-label` |

**L'eccezione.** Il segno di Take Initiative (`icon.svg`, `plugin-icon.svg`: la freccia circolare con lo scudo) è un marchio, non un comando: resta pieno. L'icona dell'applicazione del VTT è questo segno su una tessera viola arrotondata (IC-D6).

## Il file

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M12 5v14M5 12h14"/>
</svg>
```

- Nessun colore fuori da `currentColor`: niente `#1d1d1b`, `white`, `black`, azzurri. Un dettaglio pieno si scrive `fill="currentColor" stroke="none"` sul suo elemento.
- Niente di ciò che lasciano gli editor: `<style>`, `class`, `id`, `data-name`, `<defs>` inutili, `transform` che si possono togliere, metadati.
- Niente testo, niente immagini dentro l'SVG.
- Un file pesa poche centinaia di byte. Se pesa più di 2 KB, c'è qualcosa da togliere.
- Il nome dice il significato, non la forma (`close`, non `x-cross`), e in Take Initiative segue i nomi che ci sono già.

**Il colore nel file, e Owlbear.** Le pagine di Take Initiative e il guscio del VTT disegnano le icone con una maschera del colore del testo: per loro il colore del file non conta. Conta solo per Owlbear, che riceve dalle estensioni l'indirizzo dell'immagine. Se la prova in stanza (in fondo) dice che Owlbear non ricolora le icone, i file che Owlbear mostra (strumenti, modi, menu contestuale, pulsante dell'estensione) usano il bianco (`#fff`) al posto di `currentColor`. Tutto il resto della guida non cambia.

## Da dove vengono

- **Le icone generiche** (chiudi, più, meno, cestino, impostazioni, altro, annulla, ripeti, cerca, cartella, carica, matita, occhio, lucchetto, frecce, stella) vengono da [Lucide](https://lucide.dev), licenza ISC (IC-D2). Si copia un file alla volta, non la libreria e non un font. Ogni file copiato ha la sua riga nelle note di terze parti del repository (`TERZE_PARTI.md` nel VTT, `THIRD_PARTY_NOTICES.md` in Take Initiative): nome dell'icona, licenza, versione di Lucide.
- **Le icone del gioco** (le sagome ad area, Clock, Distanza 3D, la quota, il boss, i PF condivisi, i pannelli di Take Initiative) si disegnano a mano sulla stessa griglia. Le forme di oggi fanno da bozza, così restano riconoscibili.
- Niente icone con licenze che chiedono di citare l'autore sullo schermo o di condividere le modifiche (CC BY, CC BY-SA, GPL): D20 del VTT.

## Come si disegnano

- **Nel guscio del VTT.** Le icone del guscio sono componenti Preact in `apps/client/src/shell/icons.tsx`, con l'SVG scritto nel codice e `currentColor`. Le icone delle estensioni (colonna, barra dei modi, menu contestuale, pulsante dell'estensione) passano tutte da `ExtensionIcon` dello stesso file, che le disegna con una maschera del colore del testo (IC-D3).
- **Nelle pagine di Take Initiative.** Una funzione comune, in `src/iconGlyph.js`, disegna un file di `public/` con la maschera e il colore del testo (IC-D7): `buildIconGlyph` fa un elemento nuovo, `paintIcon` disegna su uno che c'è già, anche un `<img>`, `setPicture` serve dove può arrivare un'immagine o una di queste icone (i ritratti), `paintIcons` disegna gli elementi scritti nell'HTML con `data-icon`, `setIconContent` mette un'icona dove un controllo mostrava un simbolo (alta come il testo, 1em, e il controllo tiene il suo `aria-label`). Nell'HTML di una pagina un'icona è `<span class="ti-icon ti-icon-close" aria-hidden="true"></span>`, con `public/ui-icons.css` (IC-4). Niente filtri `invert`, niente `<img>` con i colori del file, nessun simbolo al posto di un'icona in un controllo: una prova (`test/iconGlyph.test.js`) lo controlla.
- **Le emoji e i simboli** (× ✕ ⋯ ▾ ⚙ ↶ 🔒 🗑 👁 ⚡ ⚔️…) non fanno da icona in pulsanti e menu: lì va un'icona disegnata, o una parola. Le emoji restano dove sono dati (IC-D4): condizioni, buff, privilegi di classe, tratti di specie, magia selvaggia, etichette sulla mappa. Restano testo anche i numeri con il segno («−7», «+3»), «…» mentre un valore arriva, «+ Aggiungi…» davanti a una parola e i segni delle righe di un elenco (★ ✦ ✧ ◆ nei menu delle azioni).

## Un'icona per significato

Lo stesso significato ha la stessa icona, in tutte e due le versioni e nel guscio. Il vocabolario delle icone generiche (nomi di Lucide):

| Significato | Icona |
|---|---|
| Chiudi | `x` |
| Aggiungi, nuovo | `plus` |
| Riduci, togli una unità | `minus` |
| Elimina | `trash-2` |
| Impostazioni | `settings` |
| Altre azioni | `ellipsis` |
| Annulla, ripeti | `undo-2`, `redo-2` |
| Cerca | `search` |
| Cartella | `folder` |
| Carica un file | `upload` |
| Modifica, rinomina | `pencil` |
| Visibile, nascosto | `eye`, `eye-off` |
| Bloccato, sbloccato | `lock`, `lock-open` |
| Apri, chiudi un gruppo | `chevron-right`, `chevron-down` |
| Sposta su, giù | `chevron-up`, `chevron-down` |
| Preferito | `star` |
| Ripristina, azzera | `rotate-ccw` |
| Correggi i PF (danno o cura) | `diff` |
| Turno precedente, successivo | `chevron-up`, `chevron-down` in colonna; `chevron-left`, `chevron-right` in riga |
| Il turno attivo | `swords` |
| Gli attacchi, la console attacchi | `sword` |
| Le azioni rapide | `zap` |
| Le etichette sulla mappa | `tags` |
| Ingrandisci, riduci la vista | `zoom-in`, `zoom-out` |
| Mostra tutta la scena | `scan` |
| Mostra al tavolo | `screen-share` |
| La vista del GM per i giocatori (Porta qui i giocatori, Tienili con me, Torna al GM) | `users` |
| Acceso, spento su questo schermo | `monitor`, `monitor-off` |
| La finestra del tavolo, aperta e chiusa; una campagna al tavolo | `monitor`, `monitor-off` |
| Una campagna online | `globe` |
| Sposta (lo strumento); solo spostamento | `move` |
| Rotazione e dimensione libere | `rotate-cw` |
| Porta davanti, porta dietro | `arrow-up-to-line`, `arrow-down-to-line` |
| Sposta il pannello a destra, a sinistra | `panel-right`, `panel-left` |
| Creatura nuova | `user-round-plus` |
| Video | `play` |
| Il visore: avvia, pausa, ricomincia una GIF o un video | `play`, `pause`, `rotate-ccw` |
| Il visore: audio acceso, spento | `volume-2`, `volume-x` |
| Il visore: tutto schermo al tavolo, di nuovo in finestra | `maximize-2`, `minimize-2` |
| Il visore vuoto: apri file, incolla, apri un indirizzo | `folder-open`, `clipboard-paste`, `globe` |
| La griglia (una scena o un livello senza immagine) | `hash` |
| Cronologia (le modifiche da annullare, anche di una sola card) | `history` |
| Il registro combattimento | `scroll-text` |
| La fazione (Segna come…, Cambia fazione) | `shield-ellipsis` |
| I PF condivisi | `link` |
| Le capacità di classe | `award` |
| Ricarica le risorse | `battery-charging` |
| L'azione preparata | `hourglass` |
| Innesca (un'azione preparata) | `circle-play` |
| Informazioni, il riferimento di una regola | `info` |
| Conferma, annulla (una scelta in corso) | `circle-check`, `circle-x` |
| Esporta, scarica | `download` |
| Istantanea | `camera` |
| Nota | `message-square-plus` |
| Il vassoio dei dadi | `dices` |
| L'aspetto (colori, tratto) | `palette` |
| I modi del disegno del guscio: linea, freccia, rettangolo, cerchio, poligono, gomma | `slash`, `move-up-right`, `square`, `circle`, `pentagon`, `eraser` |

Del guscio, disegnate a mano: `fog` (Nebbia), `walls` (Muri: un muro di mattoni, FV-2), `light` (Luce: una fiamma con il suo cuore, FV-5), `ruler` (Righello), `height-view` (Vista delle altezze: un quadretto della mappa inclinata e una creatura sulla sua asta), `draw` (Disegno: una matita e un tratto ondulato), `laser` (il laser del disegno: un punto luminoso e la sua scia), `swap` (lo scambio di riempimento e traccia del disegno: una freccia piegata con una punta a ogni capo), `dot` (lo stato del collegamento, del colore dello stato).

Di Take Initiative (IC-3, IC-4), i file di `public/` e da dove vengono: le righe di Lucide sono nelle sue note di terze parti; a mano le sagome ad area (`aoe-*`), `clock`, `distance-3d`, `table-side`, `party-glance`, `card-peek`, `statblock-popout`, `modalita-compatta`, `modalita-estesa`; pieni, sotto i 16 pixel, `spells`, `reaction`, `hidden-token` (IC-D8).

**I disegni di Take Initiative.** I quattro pannelli della barra del tracker (`conditions-panel`, `spells-panel`, `quick-damage`, `speed-panel`: Condizioni, Incantesimi, Effetti, Movimento) restano i disegni originali del plugin, pieni: chi usa Take Initiative li riconosce da quelli (deciso il 03/12, dopo IC-4). Seguono il resto della guida (griglia 24, `currentColor`, niente resti dell'editor), non il tratto 2. Un altro disegno originale torna allo stesso modo, e si aggiunge qui.

Il vocabolario cresce lotto per lotto (IC-1 nel guscio, IC-4 e IC-5 in Take Initiative): una riga per ogni significato nuovo, prima di usarlo. In Take Initiative il nome del file dice il significato (`close.svg` è `x`, `reset.svg` è `rotate-ccw`, `active-turn.svg` è `swords`): la tabella delle sue note di terze parti fa da indice.

## La tavola

Ogni lotto si prova sulla tavola delle icone, prima e dopo:
- **nel VTT**, la pagina `/vtt/icone.html` della build del guscio: le icone del guscio e un campione delle icone di Take Initiative, disegnate come le disegna l'host, a 16, 20 e 22 pixel, su fondo scuro e chiaro, normali, attive e disabilitate. Il giro (`pnpm giro`) ne fa una schermata;
- **in Take Initiative**, `npm run icone` (`-- --schermata` per l'immagine): una pagina con tutti i file di `public/`, come li riceve Owlbear e come li disegnano le pagine, a 11, 16, 20, 22 e 48 pixel, su fondo scuro e chiaro. Sta in `.icone/`, fuori da git.

## Prova in stanza su Owlbear (aperta)

Decide il colore nei file che Owlbear mostra (vedi «Il colore nel file, e Owlbear»). Si fa una volta, in una stanza con la versione per Owlbear pubblicata prima di IC-3, e comunque prima di pubblicare per Owlbear le icone nuove: il VTT non la aspetta (F3-D8).

1. Nella barra degli strumenti di Owlbear guarda Clock (il file usa `currentColor`, che in un'immagine diventa nero) accanto a Distanza 3D (bianca). Hanno lo stesso colore?
2. Tasto destro su un token: l'icona di «Aggiungi all'iniziativa» (file quasi nero) si vede chiara sul fondo scuro del menu?
3. Attiva Clock: l'icona dello strumento attivo cambia colore?

Se Clock e «Aggiungi all'iniziativa» sono chiari come le altre, Owlbear ricolora: i file restano `currentColor`. Se uno dei due è scuro, Owlbear non ricolora: i file che mostra diventano bianchi.

## Un'icona nuova, in breve

1. C'è già nel vocabolario? Usa quella.
2. È generica? Prendi il file da Lucide e aggiungi la riga nelle note di terze parti (`TERZE_PARTI.md` nel VTT, `THIRD_PARTY_NOTICES.md` in Take Initiative). È del gioco? Disegnala sulla griglia 24.
3. Controlla il file: `viewBox`, `currentColor`, tratto 2, niente resti dell'editor.
4. Aggiungi il significato al vocabolario, se è nuovo.
5. Guardala sulla tavola, accanto alle altre, a 16, 20 e 22 pixel.
