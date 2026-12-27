# Chierico 2014 · audit e piano CH0–CH10

[Indice](README.md) · [Registro comune](Registro-revisione.md)

## CH0 · confronto iniziale

Il riferimento è il [Chierico 2014](https://dnd5e.wikidot.com/cleric), con i domini di Xanathar e Tasha e le [opzioni di Tasha](https://www.nerdsandscoundrels.com/tashas-cauldron-of-everything-cleric/). Le regole 2024 restano fuori dal confronto. Il Santuario alternativo del tavolo è un’opzione indipendente, disattivata all’origine. Conservare il comportamento di entrambi i Santuari.

| Fonte | Domini | Voci importate | Incantesimi di dominio |
|---|---:|---:|---:|
| PHB | 7 | 47 | 70 |
| Xanathar | 2 | 12 | 20 |
| Tasha | 3 | 19 | 30 |
| Totale | 12 | 78 | 120 |

Le voci includono gruppi e opzioni. Le 120 concessioni contano le coppie ai livelli 1, 3, 5, 7 e 9 per ogni dominio, anche se un incantesimo ricorre in più domini. La [prova di progressione](../../test/clericProgression.test.js) verifica 240 combinazioni di dominio e livello con eventuali livelli residui da Guerriero. Controlla separatamente la variante del tavolo.

Il catalogo contiene i dodici domini. Il confronto dei nomi individua una concessione errata su 120. Al 3° livello il Dominio della Tomba dà Raggio di Infermità di 1° al posto di Raggio di Affaticamento di 2°. L’anomalia è presente nella tabella sorgente di Xanathar e nel catalogo generato. Il confronto per solo numero di voci non la rileva.

La riserva di Incanalare Divinità tiene già conto del Paladino multiclasse. Controllare recupero breve e lungo, azione e modalità. Scacciare registra i fallimenti, mentre il GM esclude manualmente le vittime di Distruggere. Le quattro opzioni di Tasha da verificare separatamente sono lista aggiuntiva, recupero di slot con Incanalare, sostituzione di un trucchetto e alternativa a Colpo Divino o Incantesimi Potenti. Intervento Divino richiede una decisione del GM sull’aiuto ricevuto e una distinzione fra successo e fallimento.

### Domini e verifiche da svolgere

| Dominio | Riscontro iniziale e verifica |
|---|---|
| [Conoscenza](https://dnd5e.wikidot.com/cleric:knowledge) | Incanalare registra competenze temporanee o lettura. Controllare durata, TS e passaggio a Suggestione. Lingue e visioni al tavolo. |
| [Guerra](https://dnd5e.wikidot.com/cleric:war) | Colpo Guidato disponibile prima dell’esito. Controllare attacco bonus, beneficio al tiro di un alleato e resistenze dell’Avatar. |
| [Inganno](https://dnd5e.wikidot.com/cleric:trickery) | Benedizione e duplicato hanno effetti attivi. Verificare concentrazione, origine del lancio, numero di duplicati e interruzione dell’invisibilità. |
| [Luce](https://dnd5e.wikidot.com/cleric:light) | Verificare trucchetto, reazione su sé e alleati, danni del Fulgore e svantaggio ai TS nella Corona. |
| [Natura](https://dnd5e.wikidot.com/cleric:nature) | Controllare trucchetto da Druido, tipi, charme, ordini, reazione elementale e tipo di Colpo Divino. |
| [Tempesta](https://dnd5e.wikidot.com/cleric:tempest) | Collera ha un innesco. Verificare TS, danni massimizzati, spinta per fulmine e limiti del volo. |
| [Vita](https://dnd5e.wikidot.com/cleric:life) | Preservare Vita è collegato alla riserva, ma nella prova della scheda il comando risulta indisponibile. Mancano distribuzione fino a metà dei PF, controlli delle cure aggiuntive e massimizzazione dei dadi. |
| [Forgia](https://dnd5e.wikidot.com/cleric:forge) | Benedizioni con riserva. Verificare oggetto, durata, CA, danni e resistenze legate all’equipaggiamento. Costruzione al tavolo. |
| [Tomba](https://dnd5e.wikidot.com/cleric:grave) | Correggere il raggio. Verificare cure a 0 PF, trucchetto, percezione dei non morti, vulnerabilità al colpo, critici e cura alla morte. |
| [Ordine](https://dnd5e.wikidot.com/cleric:order) | Verificare attacco di reazione, TS, costo dell’incantesimo accelerato, Ira e danni del prossimo alleato. |
| [Pace](https://dnd5e.wikidot.com/cleric:peace) | Legame e movimento del Balsamo esistono. Controllare portata fra membri, dado, cure, reazione, teletrasporto e resistenza. |
| [Crepuscolo](https://dnd5e.wikidot.com/cleric:twilight) | Verificare scurovisione condivisa, iniziativa, aura a fine turno, PF temporanei o rimozione dell’effetto, volo e mezza copertura. |

## Piano

Suddividere i lotti in parti verificabili quando una meccanica coinvolge più flussi. Prima di ogni commit eseguire le prove mirate, le due suite e le due build. Confrontare le schermate nel VTT con un personaggio multiclasse e uno estraneo. Registrare nel [documento unico](Registro-revisione.md) le scelte dubbie.

| Lotto | Stato | Criterio di verifica |
|---|---|---|
| CH0 | Completato | Dodici domini, 240 profili, confronto delle 120 concessioni e variante locale. |
| CH1a | Completato | Correggere il raggio della Tomba e verificare le 120 concessioni. |
| CH1b | Completato | Libro, rituali, preparazione e lista facoltativa. |
| CH2a | Completato | Riserva condivisa, recuperi e opzione per lo slot. |
| CH2b | Completato | Intervento Divino. |
| CH3a | Completato | Scacciare Non Morti. TS, durata, danno e reazioni. |
| CH3b | Completato | Distruggere Non Morti. GS e casi da confermare al tavolo. |
| CH4a | Completato | Colpo Divino e Incantesimi Potenti. Tipo, origine, limiti e multiclasse. |
| CH4b | Completato | Alternativa di Tasha, bersaglio e limite fino al proprio turno. |
| CH5a | Completato | Vita. Distribuzione di 30 PF al 6° con un solo Annulla. |
| CH5b | Completato | Discepolo della Vita, Guaritore Benedetto e Guarigione Suprema al lancio. |
| CH5c | Completato | Bacche Benefiche e Aura di Vitalità. |
| CH5d | Completato | Rigenerazione, Spirito Guaritore e Aura di Vita. |
| CH5e | Completato | Debilitazione e Tocco del Vampiro. |
| CH5f | Completato | Trasferimento di Vita. |
| CH6a | Completato | Conoscenze Secolari e Visioni del Passato. |
| CH6b | Completato | Lettura del Pensiero, TS e immunità. |
| CH6c | Completato | Passaggio dalla lettura a Suggestione. |
| CH6d | Completato | Natura. Trucchetto aggiuntivo dell’Accolito. |
| CH6e | Completato | Natura. Charme su Animali e Vegetali. |
| CH6f | Completato | Natura. Maestro della Natura e Mitigare Elementi. |
| CH6g | Completato | Inganno. Benedizione e Manto di Ombre. |
| CH6h | Completato | Inganno. Concentrazione e copie di Invocare Duplicato. |
| CH6i | Completato | Inganno. Movimento e uso delle copie. |
| CH7a | Completato | Guerra. Sacerdote di Guerra. |
| CH7b | Completato | Guerra. Benedizione del Dio della Guerra, Colpo Guidato e Avatar. |
| CH7c | Completato | Tempesta. Collera e danni. |
| CH7d | Completato | Tempesta. Movimento e volo. |
| CH7e | Completato | Luce. Trucchetto Bonus. |
| CH7f | Completato | Luce. Lampo e avvisi delle due console. |
| CH7g | Completato | Luce. Fulgore dell’Alba. |
| CH7h | Completato | Luce. Corona di Luce. |
| CH8a | Completato | Forgia. Difese, armatura e Benedizione dell’Artigiano. |
| CH8b | Completato | Forgia. Benedizione della Forgia e oggetto del portatore. |
| CH8c | Completato | Tomba. Salvare i Morenti. |
| CH8d | Completato | Tomba. Massimo delle cure a 0 PF. |
| CH8e | Completato | Tomba. Occhi della Tomba. |
| CH8f | Completato | Tomba. Verso la Tomba sugli attacchi. |
| CH8g | Completato | Tomba. Incantesimi al lancio. |
| CH8g2 | Completato | Tomba. Incantesimi già attivi. |
| CH8h | Completato | Tomba. Sentinella alla Porta della Morte. |
| CH8i | Completato | Tomba. Custode delle Anime. |
| CH9a | Completato | Pretesa dell’Ordine. |
| CH9b | Completato | Incarnazione della Legge. |
| CH9c | Completato | Voce dell’Autorità. |
| CH9c2 | Completato | Ira dell’Ordine. |
| CH9d | Completato | Pace. Legame Incoraggiante e portata del Legame Espansivo. |
| CH9e | Completato | Pace. Balsamo della Pace, movimento e cure. |
| CH9f | Completato | Pace. Legame Protettivo e resistenza del Legame Espansivo. |
| CH9g | Completato | Crepuscolo. Scurovisione personale e condivisa. |
| CH9g2 | Completato | Crepuscolo. Benedizione Vigile e tiro di iniziativa. |
| CH9h | Completato | Crepuscolo. Passi nella Notte. |
| CH9h2 | Completato | Santuario, variante del tavolo e fine per incapacità o morte. |
| CH9h3 | Completato | Sudario del Crepuscolo e mezza copertura. |
| CH9h4 | Completato | Fine di un singolo effetto nel Santuario ufficiale. |
| CH9i | Completato | Ordine. Attacchi dei mostri, singoli e di gruppo. |
| CH9i2 | Completato | Ordine. Attacchi nel pannello di lancio. |
| CH9i3 | Completato | Ordine. Attacchi di incantesimi attivi e applicazioni preparate. |
| CH10 | Completato | Audit trasversale dei domini, opzioni, importazione, riposi e dubbi residui. |

CH0 nel VTT confronta Vita 6, Crepuscolo 17/Paladino 3 e Ladro 11/Mago 9. L’audit per fonte parte da 31 voci dei supplementi ancora da classificare. Le classificazioni PHB preesistenti saranno riesaminate durante i lotti.

## CH1a · Dominio della Tomba

Corretto il dato di Xanathar e rigenerato il catalogo con `npm run generate:class-features`. Nel [Dominio della Tomba](https://dnd5e.wikidot.com/cleric:grave), dal 3° livello, il libro concede Riposo Inviolato e Raggio di Affaticamento (`ray-of-enfeeblement`). La modifica riguarda le concessioni derivate e lascia intatte le altre fonti di Raggio di Infermità e le scelte salvate.

La prova sulle dodici progressioni richiede ora la corrispondenza di tutte le coppie per ID e livello. VTT prima e dopo con Tomba 3, Crepuscolo 17/Paladino 3 e Ladro 11/Mago 9, oltre alle due build e suite.

## CH1b · Preparazione e rituali

La [lista base del Chierico](https://dnd5e.wikidot.com/spells:cleric-core) è limitata qui ai 106 incantesimi PHB e ai 7 di Xanathar, inclusi i 9 trucchetti. Gli [otto di Tasha](https://www.nerdsandscoundrels.com/tashas-cauldron-of-everything-cleric/) si aggiungono soltanto attivando l’opzione. Versatilità dei Trucchetti resta un riferimento indipendente dal 4° livello. La selezione del libro assegna l’origine di classe, utile anche per la preparazione in multiclasse.

Il limite di preparazione deriva da livello da Chierico e Saggezza, minimo uno. Concessioni e trucchetti non occupano posti. Il livello massimo accessibile deriva dalla singola classe. Il libro segnala le anomalie mantenendo le eccezioni manuali. Un rituale attribuito al Chierico deve essere preparato. Gli incantesimi di dominio contano come preparati anche per il lancio rituale.

[Prove di lista, preparazione e multiclasse](../../test/clericSpells.test.js), suite e build delle due versioni. VTT con Tomba 3, Crepuscolo 17/Paladino 3 e Ladro 11/Mago 9. Verificati soglie, concessioni escluse dalla scelta, salvataggio della provenienza e confronto visivo.

## CH2a · Incanalare Divinità e Sfruttare il Potere Divino

L’opzione di Tasha dal 2° usa la stessa scelta di slot del Paladino. Compare quando uno slot speso è recuperabile entro metà della competenza totale arrotondata per eccesso. Se ne manca uno solo, il pulsante lo indica direttamente. Si spendono l’azione bonus, un uso di Incanalare e uno dell’opzione. Le due riserve del Chierico hanno uno, due e tre usi al 2°, 6° e 18° livello. Solo Incanalare torna anche al riposo breve.

[Prove di riserve, Annulla, riposi e Patto](../../test/clericChannel.test.js), build e suite delle due versioni. Prova VTT con Vita 6, Crepuscolo 17/Paladino 3 e Ladro 11/Mago 9. Verificati slot recuperato, spesa e assenza di comandi sulle schede senza opzione.

## CH2b · Intervento Divino

Il GM indica l’esito fisico quando è richiesta l’azione. Al 20° da Chierico il successo è automatico. Il fallimento consuma l’uso fino al riposo lungo. Il successo attiva un’attesa in Attive che il GM termina al passaggio di sette giorni di gioco. Il tempo della campagna non è desumibile dal numero di riposi. La natura dell’aiuto resta al tavolo.

[Prove di esito, riposi e Annulla](../../test/clericIntervention.test.js), console, suite e build delle due versioni. Prova VTT con Vita 20, Crepuscolo 17/Paladino 3 e Ladro 11/Mago 9. Verificati successo automatico, entrambi gli esiti al 17° e durata manuale.

## CH3a · Scacciare Non Morti

Una sola azione e un uso di Incanalare per il gruppo, anche senza fallimenti. Il DM indica i non morti che hanno fallito il TS fisico su Saggezza. Basta vedere o sentire il Chierico. La console controlla tipo, portata e impedimenti conosciuti, mostra la CD e limita le azioni. La fuga e la direzione restano al tavolo. Il primo danno libera il singolo bersaglio e gli restituisce la possibilità di reagire.

[Prove di selezione, reazioni, durata e Annulla](../../test/clericTurning.test.js), console, suite e build delle due versioni. Prova VTT su Vita, Crepuscolo/Paladino e Ladro/Mago con controllo della spesa e della condizione.

## CH3b · Distruggere Non Morti

Al 5°, 8°, 11°, 14° e 17° da Chierico il limite di GS è rispettivamente 1/2, 1, 2, 3 e 4. La scheda e la console verificano i fallimenti prima di applicare gli esiti. Il DM conferma esplicitamente la distruzione se tipo o GS sono ignoti. PF e turni vengono ricontrollati. La distruzione porta a Morto senza danni, lascia la pedina sulla mappa e condivide la voce di cronologia con i superstiti scacciati. L’animazione manuale resta disponibile per gli esiti al tavolo.

[Prove di soglie, selezione, spesa e Annulla](../../test/clericTurning.test.js), suite e build delle due versioni. Prova VTT con Chierico 6, scheletro con PF temporanei, secondo bersaglio scacciato e due multiclasse di controllo.

## CH4a · Danni dei domini

Colpo Divino conserva il tipo degli otto domini, la scelta della Natura, il secondo dado al 14° e il limite al proprio turno. La console esclude tiri salvezza e attacchi con incantesimo. Per Conoscenza, Luce, Tomba e Pace, Incantesimi Potenti riconosce i trucchetti da Chierico. La Saggezza positiva viene proposta una volta con il tipo di danno attuale. Se negativa il DM la sottrae al totale fisico. Se manca l’origine in multiclasse il GM può spuntare il bonus. Un’origine diversa lo esclude. Nel libro l’assegnazione al Chierico determina anche la CD.

[Prove dei dodici domini](../../test/clericStrikes.test.js), console, suite e build delle due versioni. Prova VTT su Luce 8/Mago 12, Natura 14 e Ladro 11/Mago 9. Verificato il passaggio da Dardo di Fuoco a Fiamma Sacra e ritorno, compreso il tipo visualizzato sul bonus.

## CH4b · Colpi Benedetti

L’opzione di Tasha sostituisce il privilegio di danno del dominio all’8°. Il d8 radioso è facoltativo sul danno di un trucchetto anche di un’altra classe o di un attacco con arma. Il suo limite dura fino all’inizio del prossimo turno del Chierico anche se usato come reazione. Su un’area, il DM sceglie uno solo fra più bersagli che hanno fallito. Se ne resta uno solo la console lo assegna direttamente. La difesa del singolo bersaglio si applica al danno del suo tipo.

[Prove di sostituzione, reazione, critico e area](../../test/clericStrikes.test.js), console, suite e build delle due versioni. Prova VTT con Parola Radiosa su due creature. Verificati 3 e 7 danni, il limite sul Chierico e l’assenza di modifiche sulle altre schede.

## CH5a · Preservare Vita

Dalla scheda si apre la console sulla capacità. Sulla selezione entro 9 m si distribuiscono fino a cinque PF per livello da Chierico. Sono ammessi il Chierico e chi si trova a zero PF. Ogni destinatario può arrivare al massimo a metà dei suoi PF massimi, arrotondando per difetto. Costrutti e non morti identificati vengono esclusi. Se il tipo è ignoto lo verifica il DM. Le cure lasciano intatti i PF temporanei e richiedono un solo destinatario per riserva condivisa. La risoluzione verifica di nuovo i PF.

[Prove di distribuzione, massimi e Annulla](../../test/clericLife.test.js), console, suite e build delle due versioni. Prova VTT dalla scheda di Vita 6 alla distribuzione di 15 PF ciascuno a due multiclasse, con un uso di Incanalare e una sola azione.

## CH5b · Cure al lancio

Per Parola Guaritrice, Cura Ferite, Preghiera di Guarigione, le due forme di massa, Guarigione, Guarigione di Massa e Parola del Potere Guarire, il pannello considera lo slot e i privilegi attivi. Discepolo della Vita aggiunge 2 più il livello dello slot alla cura di ogni destinatario. Guaritore Benedetto cura il lanciatore una sola volta se almeno un altro recupera PF. Il beneficio si somma alla sua quota nelle cure di gruppo. Guarigione Suprema mostra il massimo dei dadi nella formula. Il DM indica il totale di base con eventuali modificatori, anche in multiclasse.

[Prove di anteprima e risoluzione](../../test/clericHealing.test.js), suite e build di entrambe le versioni. Nel VTT Parola Guaritrice di 2° con totale base 11 porta il bersaglio da 5 a 20 e il Chierico da 5 a 9 PF. Confrontate le schede di Vita, di un altro dominio e di un multiclasse.

## CH5c · Bacche e Aura di Vitalità

Discepolo della Vita si applica al consumo di ogni bacca, per 4 PF con uno slot di 1° secondo il [Sage Advice Compendium 2014](https://www.dndbeyond.com/sources/dnd/sac/sage-advice-compendium). Per Aura di Vitalità ogni azione bonus cura 2d6 più il bonus dello slot usato, anche se superiore al 3°. Con Guarigione Suprema il valore dei dadi è già 12. Il totale nell’azione mostra il bonus automatico. Nessuna delle due attivazioni ripete Guaritore Benedetto.

[Prove di risoluzione delle attivazioni](../../test/spellActiveResolutionExecution.test.js), suite e build delle due versioni. Nel VTT l’aura lanciata con slot di 4° porta il bersaglio da 5 a 23 PF. Il lanciatore rimane a 5 PF. Confrontati il comando e le tre schede prima e dopo.

## CH5d · Cure periodiche

Rigenerazione calcola i benefici del lancio una volta. Per le cure successive il promemoria legge il livello dello slot dall’effetto e riconosce l’incantesimo anche sull’istanza principale. A inizio turno applica Discepolo della Vita ai PF correnti, senza ripetere Guaritore Benedetto. Lo stesso criterio vale per Spirito Guaritore e Aura di Vita, con i rispettivi vincoli. Per lo spirito, Guarigione Suprema usa il massimo dei d6 dello slot. Ignora conserva i PF.

[Prove di lancio, turno e Annulla](../../test/tempHpIntegration.test.js) e [promemoria di zona](../../test/reminderResolutionCore.test.js), suite e build delle due versioni. Prova VTT di Rigenerazione di 7° con Guarigione Suprema. Un totale base di 47 porta il bersaglio da 5 a 61 PF e il Chierico da 5 a 14. Verificate le anteprime e le schede multiclasse.

## CH5e · Cure da danni necrotici

Con Debilitazione, al lancio e nelle azioni successive, e con Tocco del Vampiro in console, la cura usa la metà dei danni finali del solo incantesimo, arrotondata per difetto. A una cura positiva Discepolo della Vita aggiunge 2 più il livello dello slot originale. Guarigione Suprema non modifica i dadi di danno. Il lanciatore è l’unico beneficiario.

[Prove di attacco con resistenza](../../test/pcAttackSpells.test.js), [Debilitazione](../../test/clericHealing.test.js), suite e build delle due versioni. Prova VTT con 17 danni da slot di 6° e 16 PF recuperati. Confrontati il pannello e le schede multiclasse.

## CH5f · Trasferimento di Vita

Restano le decisioni R-D1–R-D3. Il lanciatore subisce il danno intero a partire dai PF temporanei. Il bersaglio recupera il doppio più Discepolo della Vita. Se recupera PF e il Chierico resta sopra zero si applica Guaritore Benedetto. La concentrazione considera il danno intero e la riserva condivisa riceve separatamente danno e cura. A zero, gli effetti del danno restano e il DM decide come risolvere la cura personale.

[Prove di esecuzione e Annulla](../../test/capRelationIntegration.test.js), [anteprime](../../test/capRelation.test.js), suite e build delle due versioni. Prova VTT con 17 danni e slot di 3°. Il lanciatore passa da 50 a 38 PF e il bersaglio da 5 a 44. Confrontati il pannello e le schede multiclasse.

## CH6a · Conoscenze Secolari e Visioni del Passato

Benedizioni della Conoscenza rimane sulla scheda del giocatore. Conoscenze Secolari consuma un uso di Incanalare per 100 round. Quale competenza usare è una scelta del tavolo. Per Visioni del Passato si indicano i minuti di meditazione, al massimo pari al punteggio di Saggezza che il giocatore verifica sulla propria scheda. Il numero stabilisce la durata della concentrazione. In caso di sostituzione si vede un avviso e il comando ricontrolla la concentrazione prima di consumare la risorsa. Il riposo breve o lungo ripristina l’uso.

[Prove di durata, spesa, riposo e Annulla](../../test/clericKnowledge.test.js), suite e build delle due versioni. Prova VTT di tre minuti di meditazione, 30 round di concentrazione e un uso. Controllate anche le schede multiclasse di Crepuscolo e Ladro.

## CH6b · Lettura del Pensiero

Dalla scheda o dalla console si indica l’esito del TS Saggezza su una creatura visibile entro 18 m. Il DM verifica la linea di vista. Entrambi gli esiti consumano l’azione e un uso di Incanalare Divinità. Un fallimento attiva la lettura per dieci round. Se il bersaglio supera il tiro il Chierico non può ripetere il tentativo su quella creatura fino al proprio riposo lungo. L’esclusione usa l’identità del personaggio se presente, altrimenti il token. Il contenuto dei pensieri rimane al tavolo.

[Prove di archivio, Annulla e riposi individuali e di gruppo](../../test/clericKnowledge.test.js), suite e build di entrambe le versioni. Prova VTT del TS superato con conferma di azione, costo e blocco. Confrontate le tre schede.

## CH6c · Suggestione da Lettura del Pensiero

Dalla lettura attiva, il Chierico usa un’azione per lanciare [Suggestione](https://dnd5e.wikidot.com/spell:suggestion) sullo stesso bersaglio entro 9 m. Non occorrono slot, un altro uso di Incanalare o un secondo tiro salvezza. Il comando verifica azione, durata, portata, percezione e immunità note e avvisa se occorre sostituire la concentrazione. Comprensione, ragionevolezza, completamento e danni causati dal gruppo rimangono al tavolo come nel lancio ordinario. La scheda indica anche la meditazione per Visioni del Passato.

[Prove di portata, costo, scadenza, sordità e Annulla](../../test/clericKnowledge.test.js), suite e build delle due versioni. Prova VTT dal TS fallito al lancio in Attive il round successivo. Verificati fine della lettura, effetto e concentrazione, schede multiclasse.

## CH6d · Accolito della Natura

Il libro del Chierico offre un trucchetto da Druido tramite il selettore abituale. Il trucchetto aggiuntivo non consuma un posto. Se più scelte sono comuni alle due liste, la precedenza va al trucchetto esclusivo da Druido. In multiclasse il beneficio richiede l’origine Chierico nel libro. Attacchi e CD usano Saggezza. Abilità e competenza nelle armature pesanti restano sulla scheda del giocatore.

[Prove di selezione e conteggio](../../test/clericSpells.test.js), suite e build di entrambe le versioni. Prova VTT di salvataggio dell’origine di Produrre Fiamma. Verificati anche Frusta di Spine e l’assenza di estensioni nelle altre schede.

## CH6e · Charme su Animali e Vegetali

Il DM indica chi fallisce il TS di Saggezza o conferma che nessuno fallisce. In entrambi i casi si spendono l’azione e un uso di Incanalare Divinità. Il sistema controlla tipo noto, distanza di 9 m, condizioni di vista e immunità. Il tavolo verifica chi vede il Chierico sulla mappa. Il fascino dura un minuto e termina individualmente al danno.

[Prove di gruppo e Annulla](../../test/clericNature.test.js), suite e build delle due versioni. Nel VTT verificati il caso senza fallimenti e le schede di controllo.

## CH6f · Maestro della Natura e Mitigare Elementi

Al 17° l’ordine nella riga del fascino in Attive impegna una sola azione bonus. Richiede che almeno una creatura sia ancora affascinata e possa udire. Ciascun ordine per il turno successivo viene dato a voce. Mitigare Elementi usa la reazione esistente entro 9 m per acido, freddo, fuoco, fulmine e tuono. La scelta relativa ai destinatari dell’avviso è nel registro comune.

[Prove di ordine e Annulla](../../test/clericNature.test.js), [avvisi](../../test/reactionCandidates.test.js) e [danno](../../test/damageReactions.test.js), suite e build delle due versioni. Nel VTT verificati comando, costo ed effetto ancora attivo.

## CH6g · Benedizione dell’Ingannatore e Manto di Ombre

La Benedizione si applica con un’azione a un’altra creatura a contatto (1,5 m). Il DM verifica il consenso. Il vantaggio a Furtività dura un’ora o termina al riuso. Annulla ripristina la benedizione precedente. Il Manto costa un’azione e un uso di Incanalare Divinità. L’invisibilità termina alla fine del prossimo turno, al primo attacco o al lancio di un incantesimo, anche innocuo, dal pannello unificato.

[Prove di sostituzione e lancio](../../test/clericTrickery.test.js), [attacchi](../../test/classInvisibilityEndsOnAttack.test.js), suite e build delle due versioni. Nel VTT verificati invisibilità, uso e azione sulla scheda di Inganno.

## CH6h · Invocare Duplicato

Azione, Incanalare Divinità e concentrazione condividono la stessa attivazione di dieci round. Se necessario il DM conferma la sostituzione della concentrazione. Chiudere il duplicato libera la concentrazione e interromperla chiude il duplicato. L’animazione usa le pedine selezionate entro 9 m, una fino al 16° e fino a quattro dal 17°. Il tavolo verifica che gli spazi siano liberi e visibili. Le copie facoltative sulla mappa rimangono sotto il controllo del DM.

[Prove di interruzione e Annulla](../../test/clericTrickery.test.js), [limiti delle copie](../../test/clericVisual.test.js), suite e build delle due versioni. Nel VTT verificati concentrazione, azione e singola spesa di Incanalare.

## CH6i · Uso delle copie

Nella riga Attive il comando Muovi impegna una sola azione bonus per tutte le copie, sul turno del Chierico con la concentrazione ancora valida. Il DM sposta le pedine fino a 9 m ciascuna in spazi visibili entro 36 m. Il tavolo verifica se il bersaglio vede una copia entro 1,5 m ed è anche entro 1,5 m dal Chierico per il vantaggio al tiro fisico. Per lanciare dalla copia si usano i sensi del Chierico, con verifica al tavolo della gittata e dell’area. Il pannello permette di ammettere bersagli fuori gittata quando serve.

[Prove di turno e Annulla](../../test/clericTrickery.test.js), suite e build delle due versioni. Nel VTT verificati il comando contestuale e la conservazione del duplicato.

## CH7a · Sacerdote di Guerra

In Attacchi, dopo aver registrato almeno un attacco dell’azione Attacco, il Chierico può spendere l’azione bonus per un attacco con arma. Il selettore del turno compare anche per un Chierico della Guerra di 1°. Gli usi dipendono da Saggezza con minimo uno e recupero al riposo lungo. L’attacco spende l’uso anche se manca. La scheda non offre un secondo pulsante per la stessa spesa.

[Prove di Attacco Extra, risorse, riposi e Annulla](../../test/clericWar.test.js), suite e build delle due versioni. Nel VTT verificati attacco mancato, opzione contestuale e blocco della ripetizione.

## CH7b · Benedizione del Dio della Guerra, Colpo Guidato e Avatar della Battaglia

L’avviso per la Benedizione compare prima dell’esito per un altro attaccante alleato entro 9 m. Il Chierico spende reazione e Incanalare Divinità insieme. Il tavolo applica +10 al tiro fisico e può confermare la spesa dalla scheda anche per altri attaccanti. Per Colpo Guidato il totale corretto resta nella console Attacchi. Quando sono presenti correzioni al tiro la sezione si chiama Tiro per colpire, per consentire la scelta dopo aver visto il dado. Sacerdote di Guerra rimanda al selettore del turno. Avatar applica già la resistenza ai danni contundenti, perforanti e taglienti da attacchi non magici dal 17°.

[Prove di riserva condivisa e reazione](../../test/clericWar.test.js), [resistenze](../../test/classFeatureNonmagicalDefenses.test.js), [console](../../test/pcAttackPopover.test.js), suite e build delle due versioni. Nel VTT verificati costo, consumo della reazione, assenza di doppio uso e intestazione del tiro.

## CH7c · Collera della Tempesta

Dopo un colpo entro 1,5 m la console Attacchi offre fulmine o tuono, totale dei 2d8 e TS Destrezza con CD del Chierico. Il DM verifica la vista. Dal 2° si può scegliere il massimo spendendo Incanalare Divinità. Reazione, usi, danni, resistenza e arrotondamento si risolvono insieme. Per i danni già risolti al tavolo il comando della capacità registra uso e reazione. Sugli altri tiri di fulmine e tuono si può confermare la spesa in Collera Distruttiva e indicare il massimo al posto dei dadi.

[Prove di risorse, TS, difese e Annulla](../../test/clericTempest.test.js), suite e build delle due versioni. Nel VTT verificati sia il danno originale sia i 16 PF di ritorno.

## CH7d · Nato dalla Tempesta e spinta

Dal 17° il DM attiva All’aperto in Nato dalla Tempesta e termina il beneficio da Attive al coperto o nel sottosuolo. La velocità di volo segue quella a piedi, conserva fonti di volo superiori e non cambia la quota. Nessuna azione o etichetta aggiuntiva. Per Colpo del Tuono e del Fulmine la console richiama la spinta su danno da fulmine. Dimensioni del bersaglio, direzione e spostamento fino a 3 m restano al tavolo.

[Prove di movimento e Annulla](../../test/clericTempest.test.js), [tipo del danno](../../test/pcAttackActivations.test.js), suite e build delle due versioni. Nel VTT verificato il comando solo nella scheda della Tempesta.

## CH7e · Trucchetto Bonus

Il Dominio della Luce concede Luce a partire dal 1° livello. Il libro riunisce le concessioni e le copie già apprese senza eliminare la scelta salvata. Restano 120 incantesimi delle coppie di dominio e si aggiunge questa concessione di livello zero, separata dai trucchetti a scelta.

[Prove di progressione](../../test/clericProgression.test.js), [libro e multiclasse](../../test/clericSpells.test.js), suite e build delle due versioni. Nel VTT verificati elenco dei privilegi, concessione nel libro e assenza di doppioni.

## CH7f · Lampo di Interdizione e Lampo Migliorato

Le due console propongono la reazione prima dell’esito se il Chierico vede l’attaccante entro 9 m e questi può essere accecato. Dal 6° livello protegge anche altre creature. Il DM applica lo svantaggio al tiro fisico. La conferma rivaluta i requisiti e spende reazione e un uso giornaliero. La console dei mostri usa la stessa risoluzione della Tempesta e verifica anche la portata della Benedizione della Guerra.

[Prove di reazione](../../test/clericLight.test.js), suite e build delle due versioni. Nel VTT verificati avviso, consumo singolo e assenza di controlli sulle altre classi.

## CH7g · Fulgore dell’Alba

La scheda apre la console sull’area centrata sul Chierico. Propone i nemici entro 9 m. Il DM esclude chi ha copertura totale e può correggere le ostilità. Un tiro fisico di 2d10 più il livello da Chierico, TS Costituzione su CD Saggezza, metà per chi supera. La conferma ricontrolla la distanza e registra danni, azione e Incanalare in un’unica voce annullabile. Solo oscurità spende le stesse risorse senza bersagli. Il DM termina le aree di oscurità magica coinvolte.

[Prove di risoluzione](../../test/clericLight.test.js), [distanze e ripetizione](../../test/pcAttackExecutionIntegration.test.js), suite e build delle due versioni. Nel VTT verificati proposta dei nemici, danno e spesa singola.

## CH7h · Corona di Luce

Attivare o congedare l’aura dalla scheda costa un’azione. La scadenza dopo dieci round e la rimozione correttiva del DM restano gratuite. Entro 18 m la luce solare intensa interessa i nemici. I 9 m ulteriori di luce fioca restano al tavolo. Le console riportano lo svantaggio ai TS per gli incantesimi con danni da fuoco o radiosi identificabili. Per danni non tipizzati il DM valuta il tiro.

[Prove di turno e annullamento](../../test/clericLight.test.js), [TS nel pannello](../../test/spellUnifiedPanelViewCore.test.js), suite e build delle due versioni. Nel VTT verificati spesa, sola creatura ostile e congedo nel turno successivo.

## CH8a · Santo della Forgia e del Fuoco, Anima della Forgia e Artigiano

Dal 6° livello resistenza al fuoco, dal 17° immunità indipendente dall’equipaggiamento. La riduzione dei danni fisici degli attacchi non magici al 17° richiede armatura pesante. Il controllo esistente di equipaggiamento compare anche in presenza di Santo. I profili senza indicazione conservano l’immunità al fuoco. Occorre indicare l’armatura pesante per attivare la resistenza fisica. La CA totale digitata comprende l’eventuale +1 di Anima della Forgia. La realizzazione dell’oggetto e le competenze restano al tavolo. Benedizione dell’Artigiano registra Incanalare al termine del rituale di un’ora.

[Prove di difesa](../../test/classFeatureNonmagicalDefenses.test.js), [Artigiano](../../test/clericForge.test.js), suite e build delle due versioni. Nel VTT verificati salvataggio dell’armatura, CA invariata e assenza di comandi aggiuntivi nelle altre classi.

## CH8b · Benedizione della Forgia

Il DM conferma la fine del riposo lungo e l’idoneità dell’oggetto. Seleziona un portatore a contatto o usa la scheda del Chierico senza selezione. Per l’armatura la CA effettiva guadagna +1. Per un’arma in scheda la console applica +1 al tiro e ai danni e la considera magica. I valori permanenti restano identici. Per un oggetto gestito al tavolo si registra solo la risorsa. Il riposo lungo o la morte del Chierico concludono il beneficio sulla scena anche quando il portatore è un alleato. La perdita di sensi e il riposo del solo alleato lo conservano.

[Prove di risoluzione e Annulla](../../test/clericForge.test.js), suite e build delle due versioni. Nel VTT verificati scelta della spada alleata e passaggio da +6 a +7 al tiro e da 5 a 6 danni.

## CH8c · Cerchio di Mortalità e Salvare i Morenti

Il libro concede il trucchetto al 1° livello senza occupare un posto. Il pannello ne estende la portata a 9 m e offre il lancio come azione bonus. La stessa conferma verifica il turno e l’azione rimasta, stabilizza e applica il limite di lancio alle altre magie del turno. Il lancio ordinario rimane disponibile. Nessun comando di attivazione separato sulla scheda.

[Prove di distanza e turno](../../test/clericGrave.test.js), [libro](../../test/clericSpells.test.js), suite e build delle due versioni. Nel VTT verificati portata, azione bonus, condizione Stabile e permanenza a 0 PF.

## CH8d · Cerchio di Mortalità e cure

Il pannello sostituisce i dadi con il massimo nel titolo della cura a 0 PF. Il totale include i modificatori fisici del giocatore. Solo se la stessa magia cura anche altre creature con PF positivi compare il secondo totale per chi è a 0. Anteprima e risoluzione separano i destinatari. Aura di Vitalità e Spirito Guaritore hanno dadi senza modificatori e usano direttamente il massimo a 0 PF. Le cure fisse e i danni convertiti in PF restano invariati.

[Prove di cura](../../test/clericHealing.test.js), suite e build delle due versioni. Nel VTT verificati Parola Guaritrice di Massa, anteprime e recuperi distinti di 5 e 7 PF.

## CH8e · Occhi della Tomba

L’azione consuma un uso (modificatore di Saggezza, minimo uno, riposo lungo) e dura fino alla fine del prossimo turno. Il DM può aggiornare da scheda e console le posizioni entro 18 m. Il rapporto esclude le protezioni dalla divinazione registrate e lascia al tavolo copertura totale, tipi ignoti e protezioni esterne.

[Prove di dominio](../../test/clericGrave.test.js), suite e build delle due versioni. Nel VTT verificati il consumo e la posizione del non morto senza nome né immondo vicino.

## CH8f · Verso la Tomba

L’azione di Incanalare richiede un’altra creatura visibile entro 9 m. Accecato la impedisce. La maledizione scade alla fine del prossimo turno del Chierico. Nelle console degli attacchi, il primo colpo del Chierico o di un alleato applica la vulnerabilità ai tipi di danno del colpo, anche su un critico. Il calcolo conserva immunità, resistenze e priorità dei modificatori. L’effetto termina anche se il danno è zero. Un mancato, un TS e un attaccante ostile lo conservano.

[Prove di attacco](../../test/clericPath.test.js), suite e build delle due versioni. Nel VTT verificati 5 danni taglienti diventati 10 e fine dell’effetto.

## CH8g · Verso la Tomba al lancio

Il pannello degli incantesimi e il registro distinguono il colpo diretto dagli effetti ulteriori. Solo la scheggia di Coltello di Ghiaccio ha vulnerabilità, l’esplosione conserva il proprio TS. Freccia Acida mancata conserva la maledizione e dimezza normalmente. Nel pannello la vulnerabilità usa lo stesso controllo delle altre difese. Verificata anche la descrizione di Cerchio di Mortalità.

[Prove di lancio](../../test/clericPath.test.js) e [attacchi dei mostri](../../test/bossActionExecutionCore.test.js), suite e build delle due versioni. Nel VTT verificati anteprima e applicazione di Dardo Tracciante da 18 a 8 PF.

## CH8g2 · Verso la Tomba negli incantesimi attivi

La finestra di risoluzione e l’applicazione delle magie attive usano la maledizione sul primo colpo a segno per bersaglio. Un mancato della Lama del Disastro la lascia disponibile per il secondo colpo. L’operazione comprende anche la rimozione dell’effetto per consentire Annulla.

[Prove di attacco](../../test/clericPath.test.js), suite e build delle due versioni. Nel VTT verificati 5 danni da forza diventati 10 con Arma Spirituale.

## CH8h · Sentinella alla Porta della Morte

L’avviso sul critico controlla l’alleato visibile entro 9 m oppure il Chierico stesso. Alla conferma ricontrolla bersaglio, portata, reazione e usi (modificatore di Saggezza, minimo uno per riposo lungo). Le console dei personaggi e dei mostri ripristinano l’esito normale. Il tiro dei danni normali rimane al tavolo.

[Prove di reazione](../../test/clericSentinel.test.js), suite e build delle due versioni. Nel VTT verificati il passaggio da Critico a Colpito, la reazione e la spesa di un uso.

## CH8i · Custode delle Anime

Il DM seleziona il nemico morto a 0 PF e, per curare un alleato, anche il destinatario. Il comando Cura verifica le fazioni, la portata di 9 m, la vista e l’incapacità del Chierico. Chiede conferma della morte, poi legge i Dadi Vita dalla formula dei PF del mostro o dai livelli del personaggio. Se mancano, chiede soltanto il numero di dadi. Distingue il nemico da un alleato anche quando entrambi sono a terra. La disponibilità torna all’inizio del turno del Chierico. Fuori combattimento la cadenza resta al tavolo.

[Prove di cura](../../test/clericSoul.test.js), suite e build delle due versioni. Nel VTT verificati 20 Dadi Vita da Ladro 11 e Mago 9, tetto dei PF e limite per turno.

## CH9a · Pretesa dell’Ordine

Il DM sceglie i fallimenti del TS Saggezza entro 9 m. Basta che il bersaglio veda o senta il Chierico. La scheda e la console usano la CD di classe e prevedono anche il caso in cui nessuno fallisca. L’azione e Incanalare restano spesi in entrambi i casi. Il fascino dura fino al termine del turno successivo del Chierico e termina individualmente al danno. Il DM gestisce gli oggetti lasciati cadere.

[Prove di dominio](../../test/clericOrder.test.js), suite e build delle due versioni. Nel VTT verificati il comando Nessun fallimento e la spesa senza applicare condizioni.

## CH9b · Incarnazione della Legge

Il pannello di lancio offre l’azione bonus per una magia di Ammaliamento da un’azione con slot. Alla conferma ricontrolla privilegio, usi, slot e turno. Un solo Annulla ripristina la spesa dello slot, l’uso e l’azione bonus. Il limite di un altro trucchetto da un’azione segue il controllo già usato da Campione degli Antichi e Cerchio di Mortalità. In scheda resta il consumo per un lancio risolto al tavolo.

[Prove di dominio](../../test/clericOrder.test.js), suite e build delle due versioni. Nel VTT verificati Eroismo a contatto, slot di primo livello, riserva e azione bonus.

## CH9c · Voce dell’Autorità

Dopo un lancio confermato con slot nel pannello incantesimi, il Chierico sceglie al massimo un alleato fra i bersagli ancora in grado di reagire. L’elenco viene ricalcolato dopo le cure e la disponibilità viene ricontrollata alla conferma nello stesso turno. Si può ignorare la proposta. La reazione ha un proprio Annulla. Il tavolo risolve l’attacco con arma contro una creatura visibile indicata dal Chierico.

[Prove di Voce dell’Autorità](../../test/clericAuthority.test.js), suite e build delle due versioni. Nel VTT verificati Eroismo, spesa dello slot e reazione della sola alleata scelta.

## CH9c2 · Ira dell’Ordine nella console degli attacchi

La console verifica che Colpo Divino abbia inflitto danni e conserva lo schieramento di chi maledice. Il primo alleato che colpisce inserisce i danni psichici nello stesso attacco, 2d8 o 4d8 in caso di critico. Il totale passa dalle difese del bersaglio. Un colpo mancato, il Chierico stesso o un avversario lasciano la maledizione. Per un tiro fisico esterno alla console resta il comando Colpo subito.

[Prove di attivazione](../../test/pcAttackActivations.test.js) e [conferma con Annulla](../../test/clericOrder.test.js), suite e build delle due versioni. Il primo giro nel VTT ha rivelato la perdita del tiro fra anteprima e conferma. Corretta la trasmissione, il colpo da 5 più 7 psichici porta Clara da 18 a 6 PF e chiude la maledizione.

## CH9d · Legame Incoraggiante

L’attivazione spende l’azione e un uso. La selezione entro 9 m comprende il Chierico se selezionato e il massimo segue la competenza totale. Un nuovo legame chiude il precedente, anche sui destinatari cambiati. La console degli attacchi ricorda il d4 per il tiro per colpire e i TS solo in presenza di un altro partecipante dello stesso legame entro 9 m, o 18 m con Legame Espansivo. Il giocatore tiene conto del dado già usato nel turno, comprese le prove sulla propria scheda. Strumento di Pace conferisce una competenza gestita al tavolo.

[Prove di distanza, multiclasse e Annulla](../../test/clericPeace.test.js), suite e build delle due versioni. Nel VTT verificati il legame a due, la portata estesa e il richiamo del d4 sulla spada dell’alleato.

## CH9e · Balsamo della Pace

Dalla scheda Muovi e cura apre la capacità nella console. Il DM indica chi viene raggiunto entro 1,5 m sul percorso e il totale dei 2d6 per ciascuno. L’azione e Incanalare Divinità si spendono una volta, anche per il solo movimento. Si aggiunge Saggezza con minimo 1 PF e si controllano duplicati, gruppi con PF condivisi, variazioni di PF e selezione. Il Chierico si muove senza provocare attacchi di opportunità e non può curarsi con questo privilegio. Un solo Annulla comprende cure, risorsa e azione. La posizione della pedina resta gestita al tavolo.

[Prove di Balsamo](../../test/clericBalm.test.js), suite e build delle due versioni. Nel VTT verificati l’accesso dalla scheda e il passaggio da 5 a 15 PF per entrambi i destinatari con una sola spesa.

## CH9f · Legame Protettivo e Legame Espansivo

La reazione è di un altro partecipante allo stesso legame. Controlla origine, istanza, portata e possibilità di reagire. Nelle console PG, avversari e incantesimi il danno passa una volta sola. Conserva i tipi dopo il tiro salvezza e applica le difese di chi prende il colpo, compresa la resistenza al 17° senza raddoppiare riduzioni identiche. Il DM verifica lo spazio libero e sposta la pedina accanto al protetto. Annulla comprende reazione e PF.

[Prove di Pace](../../test/clericPeace.test.js), [danni ad area](../../test/spellDamageReactionIntegration.test.js), suite e build delle due versioni. Nel VTT controllati anteprima, spesa e riepilogo. Su 9 danni Alessia resta a 18 PF e Bruno ne perde 4.

## CH9g · Occhi della Notte

La scurovisione personale arriva a 90 m. Condividi concede la stessa portata per un’ora alle creature consenzienti visibili entro 3 m scelte dal giocatore, fino al modificatore di Saggezza con minimo uno. Una sola azione per il gruppo. Dopo l’uso gratuito giornaliero il selettore esistente propone gli slot disponibili, compresi quelli del Patto. Annulla ripristina risorse e destinatari.

[Prove di Occhi della Notte](../../test/clericNight.test.js), suite e build delle due versioni. Nel VTT verificati dalla scheda la condivisione, la durata, il consumo gratuito e l’azione. Il controllo dei rinvii ha segnalato un passaggio superfluo alla scheda. Ora anche la console usa la selezione del gruppo e, dopo l’uso gratuito, lo slot scelto.

## CH9g2 · Benedizione Vigile

Un’azione per toccare una sola creatura entro 1,5 m, anche se stessi. La benedizione successiva sostituisce la precedente. Il giocatore tira l’iniziativa con vantaggio al tavolo e il GM conclude l’effetto dopo il tiro. Un ritocco del valore nel tracker non consuma il beneficio. Annulla ripristina il destinatario precedente.

[Prove di Benedizione Vigile](../../test/clericNight.test.js), suite e build delle due versioni. Nel VTT verificati l’azione e il trasferimento del beneficio dalla scheda alla creatura selezionata.

## CH9h · Passi nella Notte

Il giocatore conferma luce fioca o oscurità attivando Passi nella Notte. Il volo usa la velocità sul terreno per dieci round. L’azione bonus è condivisa con le altre capacità, gli usi seguono la competenza totale e tornano al riposo lungo. Controllo del turno, impedimenti e Annulla sullo stesso comando.

[Prove di Passi nella Notte](../../test/clericNight.test.js), suite e build delle due versioni. Nel VTT verificati il volo, il bonus e uno dei sei usi speso al 17°.

## CH9h2 · Santuario del Crepuscolo e variante del tavolo

Entrambi richiedono un’azione e un uso di Incanalare Divinità. Il centro segue il Chierico per dieci round e il Santuario termina per incapacità o morte. Il promemoria di fine turno mantiene distinti i due regolamenti. Il Santuario ufficiale consente il beneficio anche alle creature ostili, senza addebitare la reazione. La variante privata esclude le creature ostili e spende la reazione del Chierico. Restano alternativi i PF temporanei e la rimozione della condizione.

[Prove di attivazione](../../test/clericNight.test.js), [confronto dei regolamenti](../../test/twilightSanctuaryHomebrew.test.js), suite e build delle due versioni. Nel VTT verificati l’azione, la durata e il passaggio da due a un uso al 17°.

## CH9h3 · Sudario del Crepuscolo

Dal 17° livello da Chierico il Santuario attivo, ufficiale o del tavolo, concede mezza copertura al Chierico e ai suoi alleati. Il beneficio segue la stessa area e lo schieramento. Ingresso, uscita e disattivazione aggiornano la condizione esistente. Il +2 alla CA e ai TS su Destrezza usa i controlli comuni della mezza copertura, senza cumulo con un secondo beneficio uguale. Nessun comando in più.

[Prove di Sudario](../../test/clericTwilightFeatureRuntime.test.js), suite e build delle due versioni. Nel VTT verificato il beneficio sul partecipante all’area al 17°.

## CH9h4 · Un effetto alla volta nel Santuario ufficiale

Se più effetti causano la stessa condizione, il promemoria di fine turno distingue le origini. Il comando controlla che l’istanza scelta sia ancora presente. Una sola origine lascia invariato il pulsante. La variante privata conserva la rimozione dell’intera condizione e la propria regola della reazione.

[Prove di risoluzione e di scelta scaduta](../../test/twilightSanctuaryHomebrew.test.js), suite e build delle due versioni. Nel VTT due effetti causavano Spaventato. Terminato quello del Drago, è rimasto solo quello dell’Ombra.

## CH9i · Ira dell’Ordine nella console dei mostri

Sui colpi a segno di un alleato si indicano i danni psichici nello stesso gruppo dei danni del colpo. L’attacco singolo distingue il critico. Le azioni con più attacchi hanno un tiro separato per ciascun bersaglio colpito. La conferma ricontrolla la maledizione e lo schieramento, applica le difese pertinenti e termina l’effetto con il danno. I tiri salvezza e i colpi mancati lo conservano.

[Attacchi singoli](../../test/bossActionExecutionCore.test.js), [gruppi](../../test/bossActionTranche9.test.js), [console](../../test/bossActionsPopover.test.js), suite e build delle due versioni. Nel VTT verificati 4 danni da freddo, 4 necrotici e 7 psichici nello stesso colpo da 18 a 3 PF.

## CH9i2 · Ira dell’Ordine al lancio

Dopo la conferma di un attacco con incantesimo, solo per il colpo idoneo, il pannello chiede il totale dei dadi psichici. Le difese si applicano per tipo. In Coltello di Ghiaccio il danno aggiuntivo riguarda solo il frammento. L’esplosione si risolve a parte. Annullare la domanda lascia intatti PF, maledizione e risorse.

[Prove di lancio e Annulla](../../test/clericPath.test.js), suite e build delle due versioni. Nel VTT verificati il tiro contestuale e i PF dopo Dardo Tracciante da 5 più 7 psichici.

## CH9i3 · Ira dell’Ordine con incantesimi attivi e preparati

Per un attacco risolto da un incantesimo attivo o preparato si chiede il tiro al primo colpo idoneo. In caso di critico si usano quattro dadi. I colpi successivi della Lama del Disastro sulla stessa creatura non ripetono il beneficio. La spesa può coincidere con Verso la Tomba e Annulla ripristina gli effetti e i PF.

[Incantesimi attivi e Punizione Marchiante](../../test/clericPath.test.js), suite e build delle due versioni. Il primo giro nel VTT ha rivelato che mancava il collegamento alla domanda del tiro fisico. Corretto e riprovato con Arma Spirituale da 5 e 7 psichici, da 18 a 6 PF.

## CH10 · Verifica finale dei dodici domini

L’audit su 240 profili di classe copre gli 82 privilegi e opzioni. Al PHB corrispondono 47 voci, a Xanathar 12, a Tasha 19 di dominio e quattro opzioni. Per 68 voci il plugin interviene nelle meccaniche, per quattro conserva la scelta e per dieci assiste il tavolo. La variante privata del Santuario resta separata. Il controllo PHB ha verificato 4.297 casi senza anomalie. I venti casi in più controllano la concessione di Luce.

[Verifiche di copertura, importazione e cambio di dominio](../../test/clericCompletion.test.js) con [classificazione per l’audit](../../src/clericCoverage.js). Provate le due build, il Chierico della Pace di 20° e il multiclasse Crepuscolo e Warlock nel VTT. Dal confronto visivo sono emerse nove descrizioni mancanti in assenza del pacchetto privato. Ora il testo di riserva lascia la precedenza a quello importato.
