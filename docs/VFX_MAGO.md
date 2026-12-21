# Mago · effetti visivi

Il registro di approvazione è `vfx/class-features/arte/mago/005/approvati.json` del 21 dicembre 2026. Le 17 regie usano le revisioni indicate dal registro. `src/featureScores.js` include il catalogo di `src/wizardScores.js` per entrambe le versioni di Take Initiative. I tempi sono espressi in fotogrammi a 30 fps.

## Uso al tavolo

I comandi «Mostra» della scheda servono al GM dopo la risoluzione. Non causano danni, non applicano condizioni e non consumano risorse. L’app conserva soltanto le informazioni visive necessarie a ritrovare il sigillo e il libro. Per le posizioni libere il GM conferma un punto visibile. Il plugin non dispone di una verifica universale della nebbia sul punto scelto.

| Capacità | Avvio e fine | Cosa resta al tavolo |
|---|---|---|
| Melodia della Lama | Attivazione, ciclo sulla fonte, fine dello stato | Verificare le condizioni di interruzione non rilevate dal gioco. |
| Canzone di Difesa | Reazione con riduzione del danno registrata. La parata guarda l’attaccante, se noto. | La Melodia già attiva continua. |
| Deviazione Arcana | La reazione sul colpo mostra l’arco. Per il TS c’è «Mostra la deviazione su TS». | Il normale comando non distingue un TS da un attacco. Usare il gesto del TS solo per quel caso. |
| Impulso di Potere | «Mostra animazione» con un bersaglio. Rilascio sulla fonte ed eco sulla creatura. | Confermare la spesa e il danno aggiuntivo. Accumulare un impulso non produce il gesto. |
| Sudario di Deviazione | Selezionare da una a tre creature entro 18 m. Il comando normale lancia solo i globi. «Mostra anche la deviazione» comprende il gesto iniziale. | Mancano gli effettivi destinatari del danno dopo la reazione. Evitare di ripetere una deviazione già mostrata. |
| Mente Manifesta | «Mostra la Mente» sceglie il punto. Una nuova scelta sostituisce la precedente. «Congeda la Mente» chiude il libro. | Posizione, spostamento e origine dei lanci non sono registrati automaticamente. |
| Comunione con il Testo | Alla conferma dell’uso la pagina torna dal libro proiettato al Mago. Disponibile anche il comando visivo. | Occorre prima collocare la Mente. Il sacrificio senza una posizione nota non inventa un’origine. |
| Interdizione Arcana | Sigillo sulla fonte. Alzare, assorbire, ricaricare, esaurire o spegnere dalla scheda. Selezionare l’attaccante per orientare l’assorbimento. | Mancano PF della barriera e danno assorbito. A zero scegliere solo «Si esaurisce». Lo spegnimento manuale evita il lampo. |
| Interdizione Proiettata | Selezionare l’alleato protetto entro 9 m. Gli archi della 003 lasciano libero il tragitto. | Reazione, lato della minaccia e PF residui non sono comunicati. L’urto viene dall’esterno. Se necessario esaurire il sigillo sul Mago. |
| Sguardo Ipnotico | Attivazione sulla creatura e fine della condizione. | Confermare il fallimento del TS e chiudere lo stato se il gioco non rileva una causa di interruzione. |
| Fascino Istintivo | Selezionare prima l’attaccante, poi la nuova mira. Vista riservata. | Attendere reazione, TS fallito e cambio di bersaglio effettivo. |
| Trasposizione Benevola | Scegliere una destinazione visibile o selezionare un alleato per lo scambio. | Il comando visivo non muove le pedine. |
| Evocazione Minore | Mostrare la scrittura su un punto visibile entro 3 m. | Creazione e gestione dell’oggetto. |
| Sosia Illusorio | Confermare il consumo per la proiezione locale. Disponibile anche il comando visivo. | Accertare che il colpo sia rivolto al sosia. La copia non è una creatura. |
| Raccolto Macabro | Selezionare la vittima a 0 PF e mostrare soffio e croci. | Confermare la morte valida per magia e i PF effettivamente recuperati. |
| Comandare Non Morti | Attivazione e fine dello stato sul soggetto. | Confermare il fallimento del TS e l’eventuale liberazione. |
| Maestro Trasmutatore | Selezionare il beneficiario e scegliere guarigione o ringiovanimento. | Confermare il consumo della pietra e l’esito. Gli altri esiti non hanno una regia approvata. |

Il GM vede il gesto delle pedine nascoste solo sul proprio schermo. Per Fascino Istintivo, se le pedine sono visibili, il VTT invia la regia anche al proprietario del Mago con un messaggio indirizzato. Dove manca il recapito per giocatore, come su Owlbear, la riproduzione è locale. Il proprietario può riprodurla sulla sua scheda con «Mostra solo a me». Le coordinate della nuova mira non vengono trasmesse alla stanza.

## File in public/vfx

37 nuovi WebM VP9 con alpha, 1.737 fotogrammi. Da 62.852.406 a 3.431.236 byte, una riduzione del 94,5%. Il confronto con i master usa `PESO-01/leggere.py` sui fotogrammi composti su fondo scuro e chiaro, con controllo del movimento e ripresa dei cicli. La soglia è 33 dB su entrambi i fondi. Globo, chiusura del libro e pagina richiedono CRF 36. Tutte le altre clip usano CRF 40. Nessuna nuova clip supera 1 MB.

| File | Fotogrammi | CRF | Originale in byte | App in byte | PSNR scuro / chiaro in dB |
|---|---:|---:|---:|---:|---:|
| `f-wizard-comunione-A.webm` | 49 | 40 | 2.136.605 | 128.163 | 34,2 / 34,8 |
| `f-wizard-devia-A.webm` | 36 | 40 | 1.169.818 | 64.529 | 35,0 / 35,6 |
| `f-wizard-devia-ts-A.webm` | 32 | 40 | 1.476.941 | 76.929 | 36,6 / 36,7 |
| `f-wizard-eco-A.webm` | 26 | 40 | 1.755.926 | 135.776 | 34,8 / 35,8 |
| `f-wizard-fascino-A.webm` | 32 | 40 | 669.445 | 43.932 | 34,9 / 35,6 |
| `f-wizard-globo-A.webm` | 16 | 36 | 328.536 | 40.261 | 33,4 / 34,3 |
| `f-wizard-impatto-A.webm` | 22 | 40 | 503.561 | 42.072 | 34,0 / 35,4 |
| `f-wizard-innesco-A.webm` | 27 | 40 | 1.067.336 | 52.395 | 37,0 / 37,2 |
| `f-wizard-ipnosi-A.webm` | 46 | 40 | 1.363.719 | 63.631 | 36,1 / 37,5 |
| `f-wizard-ipnosi-ciclo-A.webm` | 120 | 40 | 3.119.945 | 90.574 | 36,5 / 37,9 |
| `f-wizard-lama-ciclo-A.webm` | 120 | 40 | 3.499.336 | 70.592 | 38,5 / 39,3 |
| `f-wizard-lama-fine-A.webm` | 36 | 40 | 1.281.653 | 82.538 | 35,5 / 36,2 |
| `f-wizard-lama-passo-A.webm` | 45 | 40 | 2.067.473 | 125.861 | 35,9 / 36,5 |
| `f-wizard-libro-apre-A.webm` | 46 | 40 | 1.905.249 | 151.665 | 33,9 / 35,0 |
| `f-wizard-libro-ciclo-A.webm` | 120 | 40 | 4.415.835 | 101.746 | 35,4 / 36,6 |
| `f-wizard-libro-fine-A.webm` | 33 | 36 | 1.632.551 | 197.990 | 34,6 / 35,5 |
| `f-wizard-mira-A.webm` | 18 | 40 | 125.185 | 7992 | 37,7 / 38,8 |
| `f-wizard-ordine-A.webm` | 46 | 40 | 1.384.176 | 74.311 | 35,2 / 36,8 |
| `f-wizard-ordine-ciclo-A.webm` | 120 | 40 | 3.246.137 | 112.237 | 35,8 / 37,4 |
| `f-wizard-pagina-A.webm` | 24 | 36 | 502.282 | 40.356 | 34,1 / 34,8 |
| `f-wizard-parata-A.webm` | 36 | 40 | 1.187.000 | 54.620 | 37,0 / 37,7 |
| `f-wizard-pietra-A.webm` | 43 | 40 | 1.349.729 | 78.171 | 35,2 / 35,7 |
| `f-wizard-raccolto-A.webm` | 42 | 40 | 1.197.120 | 69.534 | 37,3 / 39,4 |
| `f-wizard-rilascio-A.webm` | 32 | 40 | 2.946.127 | 232.319 | 34,9 / 35,8 |
| `f-wizard-scambio-arriva-A.webm` | 42 | 40 | 2.006.265 | 110.679 | 35,8 / 36,4 |
| `f-wizard-scambio-parte-A.webm` | 34 | 40 | 1.238.509 | 76.333 | 35,0 / 35,7 |
| `f-wizard-scrittura-A.webm` | 43 | 40 | 2.598.636 | 129.489 | 36,6 / 36,9 |
| `f-wizard-sigillo-apre-A.webm` | 42 | 40 | 1.631.150 | 99.695 | 34,8 / 35,4 |
| `f-wizard-sigillo-assorbe-A.webm` | 30 | 40 | 1.040.100 | 56.333 | 37,2 / 37,9 |
| `f-wizard-sigillo-cede-A.webm` | 41 | 40 | 1.950.857 | 147.802 | 34,0 / 34,5 |
| `f-wizard-sigillo-ciclo-A.webm` | 120 | 40 | 2.497.078 | 64.645 | 36,2 / 36,9 |
| `f-wizard-sigillo-ricarica-A.webm` | 42 | 40 | 2.098.087 | 155.222 | 34,2 / 34,7 |
| `f-wizard-soffio-A.webm` | 24 | 40 | 405.405 | 20.159 | 37,2 / 37,7 |
| `f-wizard-sosia-A.webm` | 36 | 40 | 2.001.808 | 122.725 | 35,5 / 36,4 |
| `f-wizard-sosia-fine-A.webm` | 32 | 40 | 1.771.474 | 112.844 | 36,5 / 37,2 |
| `f-wizard-tempo-A.webm` | 54 | 40 | 2.163.886 | 141.894 | 34,4 / 35,8 |
| `f-wizard-volta-A.webm` | 30 | 40 | 1.117.466 | 55.222 | 36,0 / 36,9 |

Le due cure riusano `p-recover-H.webm` (51 fotogrammi, **1.949.859 byte**). È il file condiviso già presente nell’app, con la stessa impronta SHA-256 del registro. Il suo peso supera 1 MB, ma il Mago non aggiunge una seconda copia. Mantenerlo invariato conserva le croci mediche approvate e la resa delle altre cure.

Le prove specifiche in `test/wizardVisual.test.js` coprono il catalogo, le traiettorie, i tempi, la visibilità, i comandi e la ricostruzione delle animazioni persistenti.
