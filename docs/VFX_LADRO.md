# Ladro · VFX integrati

La selezione finale corrisponde alla galleria **013** di `vfx/class-features/arte/ladro`. I filmati della galleria servono al confronto visivo. I due lettori dell'app usano i singoli WebM con trasparenza in `public/vfx/f-rogue-*-A.webm`.

| Capacità | Master | Evento di gioco |
|---|---|---|
| Attacco Furtivo | 013 | Danno del Furtivo confermato. Contatto a F16 locale, prima ferita a F17. Se arriva una Lama Psichica si vede la sola incisione sulla punta. |
| Assassinare | 008 | Critico su sorpresa. Prende il posto del gesto normale del Furtivo. |
| Colpo Mortale | 008 | Raddoppio su tiro salvezza fallito. Ha precedenza sul gesto di Assassinare. |
| Maestro di Imboscate | 010 | Il primo colpo valido apre il varco sul bersaglio. Il ciclo segue la condizione. |
| Lamenti dalla Tomba | 008 | Soffio dalla prima alla seconda vittima. Con Compagno della Morte anche la prima può ricevere il lamento. |
| Pegni dei Defunti | 010 | Cattura e interrogazione sul Ladro, riservate. Trasporto, riposo e consumo per altre capacità restano silenziosi. |
| Cammino Fantasma | 008 | Ingresso, ciclo e ritorno sul Ladro. |
| Combattimento Intuitivo | 008 | Prova riuscita. Occhio ed echi privati sul bersaglio studiato. |
| Lame Psichiche | 012 | Attacco a segno. Affondo F40, lancio F50, secondo lancio F61. Una sola lama per ogni attacco confermato. |
| Teletrasporto Psichico | 012 | Dopo la conferma della destinazione. Lama F52, spostamento della pedina gestito dal teletrasporto esistente. |
| Velo Psichico | 012 | Ingresso e uscita sulla posizione visibile. Nessun ciclo. |
| Squarciare la Mente | 012 + 013 | Frattura dopo l'impatto su stordimento applicato, poi ciclo e ricomposizione. |
| Ingannatore Versatile | 010 | Mano sul bersaglio distratto, riservata. |
| Ladro di Incantesimi | 008 | Solo furto riuscito. Mano rigida tra incantatore e Ladro. |
| Spavalderia | 008 | Prova riuscita sul bersaglio. Sfida per l'ostile, fascino per il non ostile. |

## Regia e riservatezza

`rogueScores.js` definisce le fasi. I cicli di quattro secondi entrano a F36, con dieci fotogrammi di dissolvenza. La durata dipende dall'istanza di gioco. Alla riconnessione il lettore ripristina i cicli ancora attivi. `rogueAttackVisual.js` legge il risultato dell'attacco dopo la conferma. `rogueFlight.js` sposta l'impugnatura e la mano in funzione della distanza. Le rotazioni tridimensionali sono già nei filmati.

Per i tre effetti privati il GM mantiene la visualizzazione locale. Il VTT può indirizzare il messaggio al proprietario. Su Owlbear arriva un segnale privo del bersaglio e delle coordinate. Il proprietario ricava la geometria dalle sole pedine visibili. Il segnale dei Pegni distingue raccolta e domanda, senza contenere il nome dello spirito, la domanda o la risposta.

Gli echi di `roguePortrait.js` usano l'immagine già disponibile al singolo osservatore. La regia mantiene intatta la pedina di gioco. L'opacità e le rifrazioni per pixel del ritratto sintetico della galleria sono approssimate con sovrapposizioni locali. L'invisibilità e la visibilità sulla mappa restano sotto il controllo delle regole dell'app e del GM.

## Verifiche

I 35 master corrispondono alle impronte registrate nei rispettivi `moduli.json`. La compressione con `PESO-01/leggere.py` produce 6.268.273 byte e 2.189 fotogrammi a 30 fps. Sono stati usati CRF 40 per 26 file, 36 per 7 e 32 per 2. La qualità minima misurata sulla parte visibile è di 33 dB su fondo scuro e 34,2 dB su fondo chiaro.

Per ripetere le prove dedicate al catalogo, alla console, alle fasi di movimento e alla visibilità, eseguire dalla radice di Take Initiative

```
node --experimental-test-module-mocks --test test/rogueVisual.test.js
node --conditions=vtt --experimental-test-module-mocks --test test/rogueVisual.test.js
```
