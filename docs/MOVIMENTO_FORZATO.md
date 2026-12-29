# Movimento forzato sul tavolo

## Come provarlo

Dalla console Attacchi scegli Deflagrazione occulta e attiva Deflagrazione Respingente sul raggio interessato. Se il raggio va a segno, il GM sceglie i passi sulla mappa. Dal grimorio, indica per ciascun raggio il bersaglio e l'esito. Con la supplica abilitata in scheda il GM può decidere separatamente per ogni colpo se spingere e di quanto. **Termina** rinuncia ai metri rimasti, anche senza muovere il token. **Stretta di Hadar** si dichiara nella console Attacchi, che ne verifica l'uso nel turno.

Una freccia consuma una casella secondo scala e diagonali della scena. **Ripeti** ripropone il passo precedente se ancora legale. **Direzione libera** deroga al verso per un passo. Il GM controlla ostacoli, spazio libero, taglia effettiva quando il ritratto non è in scala e vincoli di gittata. In assenza di una casella intera, usa **Termina**, **Ostacolo** o **A mano** per una risoluzione fuori griglia. Il movimento verticale resta nei controlli di quota.

Per una regola decisa al tavolo, seleziona uno o più bersagli, apri le proprietà del token e scegli **Movimento forzato**. Sono disponibili distanze e versi preimpostati, oltre all'inserimento libero. Per una spinta o attrazione seleziona la creatura d'origine. Il comando registra solo il movimento. L'esito del dado, le condizioni, le risorse e i danni vanno risolti nella rispettiva azione. Non avviare anche questo comando se le frecce sono già comparse.

## Verifica dei testi

Sono stati confrontati il catalogo italiano degli incantesimi (`src/spell-reference-it.json`), le descrizioni delle capacità (`src/class-features-descriptions.json`), le opzioni e le azioni compilate con le voci locali di `spells`, `class`, `optionalfeatures`, `feats` e `races` della biblioteca. Le pagine indicano i manuali originali per le regole 2014. PHB indica il Manuale del Giocatore, XGE la Guida Omnicomprensiva di Xanathar, TCE il Calderone Omnicomprensivo di Tasha. Per le distanze si usano 1,5 m ogni 5 piedi.

### Quando si aprono le frecce

| Fonte | Evento | Percorso |
| --- | --- | --- |
| PHB 111, XGE 57 | Deflagrazione Respingente e Stretta di Hadar su un raggio a segno | Fino a 3 m in linea retta in allontanamento per ogni colpo oppure 3 m verso il warlock una volta nel proprio turno |
| PHB 282, 248 | Onda tonante al fallimento del TS, Folata di vento al TS di inizio turno | 3 m dal lanciatore, 4,5 m lungo la linea |
| XGE 154, 160 | Diavoletto di polvere a fine turno, Maelstrom a inizio turno, TS fallito | 3 m dalla zona o verso il centro |
| XGE 157, 160 | Folata su creatura, cubo di Investitura del vento, TS fallito | Fino a 1,5 m per taglia Media o inferiore, fino a 3 m per Grande o inferiore dal centro del cubo |
| XGE 158 | Infestazione su TS fallito | 1,5 m nella direzione del d4. In assenza di un esito direzionale registrato, il GM conferma la direzione cardinale del tiro |
| PHB 246, 282, TCE 107 | Rampicante afferrante al TS della frusta, Frusta di spine al colpo, Lenza elettrizzante al TS fallito | 6 m verso il rampicante, fino a 3 m verso l'incantatore per la frusta su Grande o inferiore e per la lenza in linea retta |
| PHB 282 | Punizione tonante al colpo e TS fallito | 3 m da chi colpisce, Grande o inferiore. Prono è gestito dall'effetto |
| PHB 218, 280 | Mano possente e Telecinesi su contesa vinta | Mano fino a 1,5 m × (1 + modificatore da incantatore) se ricavabile dalla scheda. Telecinesi fino a 9 m. Il GM gestisce la mano al seguito e il limite dei 18 m |
| PHB 195, 74, 79 | Spingere riuscito, Attacco con Spinta o Tecnica della Mano Aperta dopo TS fallito | 1,5 m per la manovra base, fino a 4,5 m per le altre due |
| PHB 62, XGE 15, TCE 79 | Colpo del Tuono e del Fulmine con danni da fulmine, Virtuosismo Mobile, Martello vivente | 3 m, fino a 1,5 m più il dado in piedi, 1,5 m in uno spazio libero |
| PHB 81 | Frusta d'acqua o Pugno dell'aria, fallimento e distanza scelta | Attrazione fino a 7,5 m oppure spinta fino a 6 m |
| TCE 42, 59 | Spinta e Movimento Telecinetico del Guerriero, Sciame Riunito del Ranger | Fino a 3, 9 e 4,5 m rispettivamente. Il movimento volontario con potere psionico richiede il consenso al tavolo |
| XGE 51, TCE 71 | Furia della Tempesta e Castigo del Talismano con distanza scelta | Fino a 6 m in linea retta e fino a 3 m dal portatore |
| Fizban 12 | Soffio repulsivo metallico al TS fallito | 6 m lontano dal dragonide |
| Schede di mostri e boss | Colpi con spinta in piedi riconosciuta, trascinamento scelto, lancio, emanazione o cuciture con spinta al fallimento | Distanza del profilo. Per le cuciture il GM determina il lato casuale e la perpendicolare |

### Altri effetti con frecce automatiche

| Fonte | Evento | Movimento |
|---|---|---|
| PHB 227 | Controllare acqua · Crea Vortice. Il GM conferma quali token entro il raggio sono in acqua, a prescindere dal TS per i danni | 3 m verso il centro |
| PHB 284 | Tsunami con sagoma. All'inizio dei turni successivi dell'incantatore, prima di spostare il muro, per chi è nella sagoma | 15 m nella direzione dal mago al centro del muro. Il GM gestisce il muro, l'altezza e i danni successivi |
| PHB 165 | Carica nella manovra Spinta, con il talento e una prova riuscita. Sceglila dopo Scatto e 3 m in linea retta | Fino a 3 m al posto della spinta ordinaria |
| TCE 81 | Telecinetico, nella console come Telecinesi · spinta telecinetica. Seleziona un bersaglio entro 9 m e indica l'esito del TS Forza o la rinuncia | 1,5 m in linea retta verso il personaggio o lontano da lui |
| GGR 18, MPMM 27 | Corna martellanti del minotauro, dopo un colpo in mischia entro 1,5 m nel proprio turno. Conferma l'azione bonus solo per un colpo dell'azione Attacco e un TS Forza fallito | Fino a 3 m lontano dal minotauro |

Per le capacità senza una voce attivabile sulla scheda, il GM seleziona un token, apre **Capacità di spinta** nelle proprietà, spunta le voci e salva. La configurazione è per token e si può annullare. Per disattivarla, togli la spunta e salva.

| Fonte | Token da configurare | Quando compare il controllo |
|---|---|---|
| TCE 17 | Cannone mistico, sul token dedicato alla Balista di forza | Quando un suo attacco a distanza colpisce, 1,5 m lontano dal cannone. Una spinta già presente nel profilo del colpo ha precedenza |
| TCE 23 | Portatore dello Scudo respingente | Colpito in mischia, può reagire e respingere l'attaccante di 4,5 m |
| Fizban 17 | Portatore del Dono del drago di gemme | Danno da una creatura entro 3 m. Reazione e TS Forza fallito, fino a 3 m lontano dal portatore |
| TCE 15 | Artefice con Armatura perfetta · Guardiano | Un'altra creatura di taglia fino a Enorme termina il turno entro 9 m. Reazione e TS Forza fallito, fino a 7,5 m verso il Guardiano |
| EGW 185 | Incantatore con Pozzo gravitazionale | Al lancio su una creatura, colpo o TS fallito. Negli altri casi conferma il consenso. Scegli una casella libera entro 1,5 m |

Le proposte usano gli attacchi, gli esiti e i cambi turno registrati dal plugin. **Passa** scarta la singola proposta. Il GM verifica visibilità, occupazione, azioni, cariche, usi e reazioni disponibili. Il controllo gestisce il movimento e lascia al tavolo i costi e gli eventuali danni della capacità. Se per lo stesso colpo puoi usare lo Scudo o il Dono, passa sul primo per scegliere il secondo.

### Casi confermati dal GM e regole distinte

- **Movimento forzato** resta disponibile con tutti i preset per azioni narrate, variazioni manuali dei PF senza una sorgente registrata, posizionamenti senza sagoma e altre situazioni decise al tavolo.
- Per gli effetti con arrivo già determinato, come espulsioni da muri, gabbie o Sfera acquea (PHB 243, 285–287, XGE 170), e per l'Implosione (TCE 66), vale il flusso specifico. Una seconda spinta farebbe percorrere due volte la stessa distanza. Sollevamenti, cadute e trasporto con zona restano separati.
- Comando, Paura, Sussurri dissonanti, Compulsione, Confusione e analoghi impongono azioni, reazioni o uso della velocità. Trattarli come spostamento gratuito altererebbe movimento e possibili attacchi di opportunità.
- La presenza di una descrizione o di un'animazione non prova da sola un colpo o un TS fallito. Per un'opzione priva del relativo automatismo, il GM può sempre avviare le frecce dal menu.

## Cronologia

La richiesta è un campo del token nella stessa operazione dell'esito. Il comando GM indipendente ha la sua voce. Ogni passo salva posizione e coda insieme. Annullando si ritrovano posizione, metri residui e bersaglio. Gli effetti successivi sullo stesso token ripartono dalla posizione raggiunta. Non si generano nuovi danni dai clic e non si spende velocità. I client che non supportano i pulsanti intorno al token espongono le otto direzioni nel pannello.
