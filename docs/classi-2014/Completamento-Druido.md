# Druido 2014 · audit e piano DR0–DR10

## DR0 · Punto di partenza

[Classe e progressione](https://dnd5e.wikidot.com/druid), [lista degli incantesimi](https://dnd5e.wikidot.com/spells:druid-core) e [opzioni di Tasha](https://www.nerdsandscoundrels.com/tashas-cauldron-of-everything-druid/). Si applicano i limiti di fonte del progetto. Ogni verifica usa i livelli da Druido per la progressione della classe, anche per un personaggio di 20° complessivo.

Il catalogo iniziale comprende 56 voci. Il PHB ne conta 27, otto di classe, quattordici della Terra inclusi i terreni e cinque della Luna. Xanathar ne aggiunge dodici e Tasha diciassette. Le diciassette voci con un adattatore comprendono anche semplici consumi di risorse. Altre voci agiscono già nel libro e nelle trasformazioni. Il solo conteggio dei comandi non misura la copertura.

- **Classe**. Controllare preparazione, trucchetti, rituali, Forma Selvatica, Incantesimi Bestiali e Arcidruido. Aggiungere separatamente le tre opzioni di Tasha. Druidico e Corpo Senza Tempo restano sulla scheda. Incrementi di caratteristica sul personaggio, senza calcolatore.
- **[Terra](https://dnd5e.wikidot.com/druid:land)**. Gli otto terreni concedono le coppie corrette dal 3°, 5°, 7° e 9° dal lotto C2. Verificare trucchetto, recupero, movimento, immunità e protezione dagli attacchi.
- **[Luna](https://dnd5e.wikidot.com/druid:moon)**. Esistono filtri di GS, attacchi magici, trasformazioni elementali e cura con slot. Controllare costo, economia delle azioni, ritorno e Mille Forme.
- **[Sogni](https://dnd5e.wikidot.com/druid:dreams)**. Balsamo, teletrasporti, riposi e lanci di Viandante dei Sogni. Sorveglianza del campo al tavolo.
- **[Pastore](https://dnd5e.wikidot.com/druid:shepherd)**. Distinguere le tre aure, il movimento e le reazioni. Verificare creature evocate, PF e trigger del 14°. Lingua dei Boschi descrittiva.
- **[Spore](https://dnd5e.wikidot.com/druid:spores)**. Nove concessioni corrette. Verificare reazione, danni, PF temporanei, servitori, area e immunità.
- **[Stelle](https://dnd5e.wikidot.com/druid:stars)**. Mancano nel libro le due concessioni della Carta Celeste e gli usi gratuiti di Dardo Tracciante. Verificare le tre forme, i presagi e le difese.
- **[Fiamma](https://dnd5e.wikidot.com/druid:wildfire)**. Dieci concessioni corrette. Verificare spirito, ordine, danni, cure, fiamme e ritorno a zero PF.

[Prove di progressione](../../test/druidProgression.test.js) su sette circoli per venti livelli e otto terreni per venti livelli, con controllo separato di Spore e Fiamma. Confronto nel VTT tra Stelle al 20°, multiclasse e personaggio senza Druido. Per ogni lotto si verificano entrambe le versioni, build e prove automatiche e si confrontano le schede nel VTT. I dubbi residui confluiscono nel [registro comune](Registro-revisione.md).

## Piano

| Lotto | Stato | Perimetro |
|---|---|---|
| DR0 | Completato | Audit iniziale e prove di progressione. |
| DR1 | Completato | Lista, preparazione, trucchetti e opzioni di magia. |
| DR2a | Completato | Incantesimi Bestiali e Arcidruido. |
| DR2b | Completato | Compagno Selvatico. |
| DR2c | Completato | Forma Selvatica, azioni, ritorno e PF. |
| DR2d | Completato | Ritorno per perdita di sensi o morte con PF residui. |
| DR3a | Completato | Luna, cura in forma e slot. |
| DR3b | Completato | Luna, Mille Forme. |
| DR4a | Completato | Terra, Recupero Naturale. |
| DR4b | Completato | Terra, Andatura sul Territorio. |
| DR4c | Completato | Terra, Interdizione della Natura. |
| DR4d | Completato | Terra, Rifugio della Natura. |
| DR5a | Completato | Sogni, Balsamo. |
| DR5b | Completato | Sogni, Focolare e Sentieri Nascosti. |
| DR5c | Completato | Sogni, Viandante dei Sogni. |
| DR6 | Aperto | Pastore. |
| DR7 | Aperto | Spore. |
| DR8 | Aperto | Stelle. |
| DR9 | Aperto | Fiamma. |
| DR10 | Aperto | Verifica finale, multiclasse, importazione e registro dei dubbi. |

## DR1 · Preparazione e lista di classe

Il [libro](../../src/druidSpells.js) propone 110 incantesimi PHB e 40 di Xanathar, inclusi i 18 trucchetti. Le sedici aggiunte di Tasha e Versatilità dei Trucchetti sono [opzioni separate](../../src/druidOptions.js), disattivate in partenza. Il cambio al passaggio di livello si fa nel libro. La sostituzione resta al giocatore, che conosce il momento dell’aumento di caratteristica.

Nel calcolo della preparazione contano livello da Druido e Saggezza. I trucchetti hanno soglie 2, 3, 4 ai livelli 1, 4, 10 e la Terra ne aggiunge uno al 2°. Le magie concesse dal circolo rimangono preparate e libere dal limite. Le eccezioni manuali sono conservate. Il multiclasse usa la classe d’origine già presente nel libro.

[Prove di lista, preparazione e rituali](../../test/druidSpells.test.js). Nel VTT verificati il Druido della Fiamma di 20°, la Terra di 2° con Warlock di 18° e la scheda Ladro e Mago. Salvataggio e rilettura di Individuazione del Magico con origine Druido.

## DR2a · Incantesimi Bestiali e Arcidruido

Il [controllo dei lanci](../../src/druidCasting.js) si applica alla Forma Selvatica animale ed elementale. Fino al 17° sospende i nuovi lanci. Dal 18° accetta le magie da Druido prive di materiali e al 20° ammette anche i materiali senza costo che non si consumano. Considera origine, lista selezionata e concessioni del circolo. Se manca un’origine esplicita, conserva le magie della lista del Druido. Gli attacchi di un incantesimo già lanciato restano separati. La verifica si ripete alla conferma, prima di spendere lo slot.

[Prove di trasformazione e componenti](../../test/druidCasting.test.js) con i dati locali di riferimento. Nel VTT il Druido di 20° mantiene Bacche Benefiche e perde Ristorare Superiore in forma. Sul Druido 18 e Warlock 2 spariscono anche Bacche Benefiche e Sortilegio.

## DR2b · Compagno Selvatico

La terza opzione di Tasha è indipendente dalle altre e si può abilitare dal 2°. L’attivazione consuma un’azione e un uso di Forma Selvatica senza spendere slot, interrompere la concentrazione o trasformare il Druido. Il famiglio è un folletto e si segue in Attive per metà livello da Druido in ore, arrotondato per difetto. Si termina prima se scompare. La scelta dell’animale e il posizionamento restano al tavolo come per Trova Famiglio.

[Prove di riserva, turno e annullamento](../../test/druidCompanion.test.js). Nel VTT un Druido 7 e Guerriero 13 ha usato un’azione e una carica per tre ore. Verificata anche la scheda senza opzione e senza Druido.

## DR2c · Forma Selvatica e ritorno volontario

La trasformazione usa l’azione oppure il bonus se il privilegio della Luna lo prevede. Per Forma Elementale si mantiene il costo già adottato dal progetto, un’azione e due usi. Tornare volontariamente richiede il bonus nel proprio turno. In Attive la rimozione del GM rimane distinta per scadenze e correzioni.

[Prove di turno e PF](../../test/druidShapeTurn.test.js). Le prove precedenti ora attivano la forma nel turno del Druido. Verificati anche ritorno fuori turno per scadenza, due Annulla separati, slot, danno in eccesso e difese. Nel VTT il ritorno ha ripristinato 29 PF su 36 senza cambiare la scheda di controllo.

## DR2d · Perdita di sensi o morte in forma

Se si applica Privo di sensi o Morto anche quando la forma ha ancora PF, il comando rimuove la trasformazione da Druido e ripristina i PF messi da parte. Restano le condizioni e la carica spesa. Non si usa il bonus del ritorno volontario. Lo stordimento da solo non interrompe la forma.

[Verifiche di condizione e Annulla](../../test/druidShapeTurn.test.js). Prima della correzione il lupo conservava 11 PF su 11 invece di ripristinare i 17 su 31 del personaggio. Nel VTT verificato il ritorno dal menu delle condizioni anche fuori dalla console.

## DR3a · Cura in forma della Luna

Il selettore degli slot distingue quelli normali da quelli del Patto anche a parità di livello. La cura accetta solo Forma Selvatica e Forma Selvatica Elementale. Richiede il bonus libero e il risultato fisico dei d8. La conferma ricontrolla forma, turno e risorse. Annulla ripristina insieme PF della forma, slot scelto e bonus.

[Prove di cura e turno](../../test/druidShapeTurn.test.js). Nel VTT verificato un Druido 17 e Warlock 3 con entrambi gli slot di 2°. Spendendo lo slot del Patto e il bonus il lupo è passato da 3 a 12 su 20 PF. Le prove precedenti ora usano la cura nel turno successivo alla trasformazione con il bonus.

## DR3b · Mille Forme

Dal 14° livello della Luna la scheda e la console aprono Alterare Se Stesso su chi lo lancia. Il pannello identifica la capacità del Druido e mantiene le scelte dell’incantesimo. Il lancio ricontrolla circolo e livello, senza consumare slot del Druido o del Patto né aggiungere una voce al libro. In Forma Selvatica valgono i limiti di Incantesimi Bestiali.

[Prove di Mille Forme](../../test/druidMoon.test.js). Nel VTT un Druido 14 e Warlock 6 ha applicato Adattamento acquatico senza spendere slot. La capacità resta assente con tredici livelli nella Luna e sul personaggio senza Druido.

## DR4a · Terra e Recupero Naturale

Dal 2° livello del Circolo della Terra, il riposo breve della scheda e quello di gruppo offrono solo combinazioni di slot già spesi, fino al 5° livello e per un totale massimo di metà del livello da Druido arrotondata per eccesso. La scelta iniziale conserva l’uso. Annulla interrompe il riposo prima delle scritture. La conferma ricontrolla disponibilità e livello, ripristina gli slot scelti e consuma l’uso insieme alle altre operazioni del riposo. Gli slot del Patto seguono il loro recupero ordinario.

[Prove di Recupero Naturale](../../test/druidRecovery.test.js). Un solo Annulla per PF, slot e uso del gruppo. Nel VTT verificati entrambi i punti di accesso, la rinuncia e il lancio del riposo da scheda per un Druido 5, Warlock 3 e Mago 12. Sei combinazioni valide, recuperati un 1° e un 2° più entrambi gli slot del Patto, nessuna nuova proposta prima del riposo lungo.

## DR4b · Andatura sul Territorio

Il Circolo della Terra dal 6° livello usa la regola del Ranger per il costo del terreno difficile non magico. Restano attivi il terreno magico e i vincoli come Trattenuto. Il pannello segnala il vantaggio al TS per Intralciare, Colpo Intrappolante e Rampicante Afferrante. La presenza di spine e altri ostacoli vegetali privi di un effetto sulla mappa si valuta al tavolo.

[Prove di movimento e tiri salvezza](../../test/druidStride.test.js). Prima della modifica entrambe le prove fallivano. Nel VTT il vantaggio compare sulla riga del solo Druido con sei livelli nella Terra, anche con quattordici livelli da Mago. Rimane assente per il Druido di 5° e per il personaggio senza Druido.

## DR4c · Interdizione della Natura

Dal 10° della Terra al veleno e ad Avvelenato si aggiungono le malattie identificate e la protezione contro charme e paura da folletti ed elementali. Si legge il tipo della fonte, inclusa la trasformazione attiva. Un tipo sconosciuto o ancora da scegliere resta al tavolo. Il pannello segnala la protezione per gli incantesimi pertinenti. La risoluzione evita anche gli effetti che dipendono da charme e paura e la registrazione di un incantesimo senza più effetti sul Druido. Gli altri bersagli e gli effetti indipendenti restano invariati.

[Prove di immunità](../../test/druidWard.test.js) con origini miste, livelli di classe e multiclasse, malattie, Trama Ipnotica, Paura, Modificare Memoria e Corona di Follia. Nel VTT, a parità di tiro fallito contro Charme su persone da un folletto, lo slot è stato speso e il Druido non ha conservato né Affascinato né un incantesimo attivo.

## DR4d · Rifugio della Natura

Dal 14° della Terra le console del personaggio e del mostro segnalano il TS Saggezza prima dell’attacco di una bestia o di un vegetale. Usano la CD del Druido calcolata con Saggezza e la competenza del personaggio. Se manca il tipo della creatura si verifica al tavolo. Fallito imposta un mancato modificabile nella bozza, lasciando possibile il cambio del bersaglio. Negli attacchi multipli si registra il mancato direttamente sulla riga. Superato concede all’attaccante l’immunità contro quel solo Druido. Una volta trascorse 24 ore di gioco il GM la rimuove come per Presenza Intimidatoria.

[Prove di Rifugio](../../test/druidSanctuary.test.js) con più Druidi, soglia di livello, Annulla, cambio di turno, tipo e CD. Nel VTT verificati entrambi gli esiti con una bestia nella console del personaggio e la riga del solo Druido fra i due bersagli di un vegetale nella console del mostro.

## DR5a · Balsamo della Corte dell’Estate

La scheda apre Cura in Attacchi. Si indica un alleato visibile entro 36 m, il numero di d6 e il totale fisico. Il limite per azione è metà dei livelli da Druido arrotondata per eccesso e comunque non più della riserva rimasta. Recupero dei PF, PF temporanei (uno per dado, conservando il valore maggiore), dadi e azione bonus si annullano insieme. Il riposo lungo ripristina la riserva.

[Prove di Balsamo](../../test/druidSummerBalm.test.js) con Druido 5 / Mago 15, PF a zero e al massimo, cambio turno prima della conferma, portata, consumo, riposi e Annulla. Nel VTT verificati 2d6, totale 9, da 5 a 14 PF con 2 PF temporanei, 3 dadi residui e azione bonus spesa.

## DR5b · Focolare e Sentieri Nascosti

Il Focolare resta un riferimento per il riposo, la copertura, le fiamme e le prove fisiche. Dal 10° livello Sentieri Nascosti usa i due comandi della mappa già presenti. Con l’azione bonus il Druido si sposta entro 18 m. Con l’azione sposta una creatura consenziente a contatto entro 9 m dalla creatura. Il GM verifica consenso e visibilità scegliendo la casella. Sono controllati abilitazione, cecità, portata, occupazione, turno e usi condivisi (modificatore di Saggezza, minimo uno per riposo lungo). Annulla ricompone insieme spesa e posizione. La reazione a un teletrasporto considera la pedina che viaggia.

[Prove di Sentieri](../../test/druidPaths.test.js) con le due modalità nello stesso turno, fuori portata, casella occupata, cambio turno, livello 9, riposi e Annulla. Nel VTT un Druido 10 / Mago 10 ha scelto una casella libera a due quadretti, speso un uso su tre e conservato l’azione per un’altra creatura.

## DR5c · Viandante dei Sogni

Dal 14° di Sogni, al termine di un riposo breve, Scrutare passa dalla scheda o dalla console al pannello incantesimi con Saggezza e senza consumare slot né materiali. Sogno e il Cerchio speciale condividono la registrazione di un uso al tavolo. Il Druido è il messaggero di Sogno. Il GM verifica il piano e l’ultimo riposo lungo prima di confermare il Cerchio. In mancanza di una destinazione valida non si conferma la spesa. Il riposo breve permette di usare la capacità, solo quello lungo la ricarica. Corretta la riserva alla fonte e rigenerato il catalogo.

[Scelta e costo](../../test/druidWalker.test.js) e [consumo, riposi e Annulla](../../test/druidWalkerRest.test.js). Nel VTT verificati il Druido 14 / Warlock 6 e la soglia al 13° da Druido. Scrutare ha registrato la concentrazione per 100 round, senza slot e con l’unico uso consumato.
