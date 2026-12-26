# Bardo 2014 · audit e piano BD0–BD10

[Indice](README.md) · [Registro comune](Registro-revisione.md)

## BD0 · situazione iniziale

Confronto fra la [classe del 2014](https://dnd5e.wikidot.com/bard), le [regole base](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Bard), i sette collegi e il catalogo locale. Le opzioni di Tasha sono facoltative e indipendenti. Le regole 2024 restano fuori dal confronto.

| Fonte | Voci importate | Cosa comprende il conteggio |
| --- | ---: | --- |
| PHB | 19 | 11 della classe, 4 della Sapienza e 4 del Valore |
| Xanathar | 18 | 4 dell’Incanto, 10 delle Spade incluse scelte e gruppi, 4 dei Sussurri |
| Tasha | 9 | 4 della Creazione e 5 dell’Eloquenza |
| Totale | 46 | 7 collegi × 20 livelli |

La [prova di progressione](../../test/bardProgression.test.js) verifica l’accesso nei 140 profili, assegnando al Guerriero gli eventuali livelli rimanenti. Tutte le voci importate risultano disponibili alle soglie attese. L’audit iniziale classifica le 19 voci PHB come 8 meccaniche, 3 ausili, una scelta e 7 voci di scheda. Le 27 delle espansioni richiedono ancora classificazione. Questo numero comprende capacità già utilizzabili. Gli adattatori delle condizioni da soli non verificano il rispetto di costi, reazioni e inneschi.

### Classe

- **Ispirazione Bardica**. Sono presenti riserva, progressione del dado, recupero dal 5°, effetto di dieci minuti, blocco di un secondo dado e rimozione manuale. [Prove esistenti](../../test/bardLoreFeatureRuntime.test.js). Mancano controlli specifici di azione bonus e udito. La versione dell’Eloquenza condivide l’identità dell’effetto e richiede una reazione distinta.
- **Incantesimi e Segreti Magici**. Il libro gestisce i lanci. L’origine delle scelte fuori lista deve distinguere incantesimi del Bardo e altre classi. Le coppie al 10°, 14° e 18° rientrano nel totale conosciuto. I due incantesimi ulteriori della Sapienza al 6° ne sono esclusi.
- **Factotum, Maestria e aumenti di caratteristica**. Conservare solo le interazioni già utili alle meccaniche condivise. Abilità, strumenti e prove fisiche restano al tavolo.
- **Riposi e Controfascino**. Il canto dipende dalla spesa di Dadi Vita, da verificare prima di intervenire sui PF. L’aura di Controfascino esiste. Verificare azione, udito, condizioni e durata negli avvisi dei TS. Ispirazione Superiore richiede il tiro di iniziativa e una riserva vuota.
- **[Opzioni di Tasha](https://www.nerdsandscoundrels.com/tashas-cauldron-of-everything-bard/)**. Le 46 voci non includono l’estensione della lista di 15 incantesimi, Ispirazione Magica o Versatilità Bardica. Distinguere accesso al libro e supporto effettivo del singolo incantesimo.

### Collegi

| Collegio | Riscontro e verifica necessaria |
| --- | --- |
| [Sapienza](https://dnd5e.wikidot.com/bard:lore) | Parole Taglienti ha una proposta di reazione. Verificare attacchi, danni e prove, portata, immunità al fascino e udito. Abilità Impareggiabile spende il dado sulla propria prova. Competenze al tavolo. |
| [Valore](https://dnd5e.wikidot.com/bard:valor) | Attacco Extra presente. Verificare uso alternativo del dado sui danni con arma o sulla CA tramite reazione e attacco bonus dopo un incantesimo da Bardo con l’azione. |
| [Incanto](https://dnd5e.wikidot.com/bard:glamour) | Il movimento senza attacchi di opportunità è previsto, i PF temporanei sono separati. Verificare destinatari, reazioni individuali, udito e vista per il Manto. Presente il tracciamento di Esibizione e delle due Maestà. |
| [Spade](https://dnd5e.wikidot.com/bard:swords) | Tre opzioni nella console, effetto di velocità e condizione difensiva. Verificare l’azione Attacco, limite per turno, CA, spostamento, secondo bersaglio e d6 gratuito dal 14°. |
| [Sussurri](https://dnd5e.wikidot.com/bard:whispers) | Lame Psichiche è nella console. Controllare il limite nel proprio turno. Per gli effetti segreti distinguere riservatezza, condizioni di fine e reazione per prendere l’ombra. |
| [Creazione](https://dnd5e.wikidot.com/bard:creation) | Risorsa di creazione e durata dell’animazione presenti. Verificare slot alternativi, Granello di Potenziale, oggetti attivi, turno e comando dell’oggetto animato. Valore e uso narrativo al tavolo. |
| [Eloquenza](https://dnd5e.wikidot.com/bard:eloquence) | Presenti sottrazione al TS, durata del Linguaggio, promemoria di conservazione del dado e Ispirazione Contagiosa. Verificare spesa dello slot alternativo e destinatari. Arte Oratoria resta una prova del giocatore. |

## Piano

| Lotto | Stato | Criteri di verifica |
| --- | --- | --- |
| BD0 | Completato | Fonti, catalogo, accesso e livelli dei sette collegi. |
| BD1 | Completato | Ispirazione, Fonte e Superiore. Verificare anche multiclasse, assordamento, scadenza, riposi e Annulla. |
| BD2 | Completato | Libro, rituali e Segreti Magici della classe e della Sapienza. Verificare apprendimento, limiti e accesso dopo importazione. |
| BD3 | Completato | Canto di Riposo, Controfascino, Factotum e interazioni con le capacità comuni. |
| BD4a | Completato | Sapienza. Parole Taglienti e Abilità Impareggiabile. |
| BD4b | Completato | Valore. Ispirazione in Combattimento e Attacco Extra. |
| BD4c | Completato | Valore. Magia da Battaglia dopo il lancio da Bardo. |
| BD5a | Completato | Incanto. Manto di Ispirazione, PF temporanei e reazioni facoltative. |
| BD5b | Completato | Incanto. Esibizione Estasiante e interruzioni del fascino. |
| BD5c | Completato | Incanto. Manto di Maestà, Comando e concentrazione. |
| BD5d | Completato | Incanto. Maestà Inviolabile e TS di Carisma. |
| BD6a | Completato | Spade. Stili, Attacco Extra e movimento. |
| BD6b | Completato | Spade. Limite per turno e Virtuosismo del Maestro. |
| BD6c | Completato | Spade. Virtuosismo Difensivo, Mobile e Tagliente. |
| BD7a | Completato | Sussurri. Lame Psichiche. |
| BD7b | Completato | Sussurri. Parole di Terrore e Conoscenze dell’Ombra. |
| BD7c | Completato | Sussurri. Manto di Sussurri. |
| BD8a | Completato | Opzioni di Tasha. Lista ampliata, Ispirazione Magica e Versatilità Bardica. |
| BD8b | Completato | Creazione. Granello di Potenziale. |
| BD8c | Completato | Creazione. Compimento e Crescendo Creativo. |
| BD8d | Completato | Creazione Animata. Azione, slot, portata e sostituzione. |
| BD8e | Completato | Oggetto Danzante. Statistiche, PF e fine dell’effetto. |
| BD8f | Completato | Oggetto Danzante. Iniziativa subito dopo il Bardo. |
| BD8g | Completato | Oggetto Danzante. Ordini e Schivata. |
| BD8h | Completato | Oggetto Danzante. Danza. |
| BD9a | Completato | Eloquenza. Arte Oratoria e Parole Inquietanti. |
| BD9b | Completato | Linguaggio Universale. Azione, destinatari e slot. |
| BD9c | Completato | Ispirazione Infallibile e Contagiosa. Conservazione e trasmissione del dado, reazione e usi. |
| BD10 | Completato | Audit esteso, controlli delle due versioni, profili, dubbi e registro comune. |

## BD1 · Ispirazione

La scheda e la console verificano la disponibilità dell’azione bonus in combattimento. Al momento della concessione si ricontrollano turno, incapacità, bersaglio diverso dal Bardo, distanza entro 18 m, assordamento e dado già presente. L’udibilità effettiva oltre le condizioni note resta al tavolo. Il dado dura dieci minuti, si spende sul destinatario e Annulla ripristina anche la disponibilità dell’azione. Fonte ripristina gli usi con un riposo breve dal 5° livello.

Al 20° il GM può confermare un nuovo tiro di iniziativa a riserva vuota dalla capacità o dalla console. Si recupera un solo uso. La proposta della console decade se l’iniziativa cambia. Avanzare il turno non dà usi.

[Prove di turno, spesa, riposi e iniziativa](../../test/bardInspirationTurn.test.js). Verificate entrambe le build e le suite dei due host. Nel VTT, confronto prima e dopo su Sapienza 5, Eloquenza 20 e Ladro 11/Mago 9. Verificati concessione, azione bonus, recupero e assenza di comandi estranei.

## BD2 · Incantesimi, rituali e Segreti Magici

Il libro controlla la [lista del Bardo](https://dnd5e.wikidot.com/spells:bard-core) limitata a PHB e Xanathar, 132 incantesimi compresi i trucchetti. Gli avvisi riguardano il livello da Bardo, la lista e il limite dei conosciuti. L’estensione facoltativa di Tasha è in BD8. Le eccezioni segnate dal GM restano possibili.

Nel libro in modifica, scegli il Segreto nella provenienza dell’incantesimo. Si possono attribuire due incantesimi per soglia del Bardo, trucchetti inclusi. Al 10°, 14° e 18° si arriva al massimo al 5°, 7° e 9° e le scelte contano fra gli incantesimi conosciuti. Al 6° la Sapienza consente due scelte aggiuntive fino al 3°. Il cambio di livello o collegio sospende i Segreti non più disponibili, senza perdere le scelte in modifica. Il lancio usa il libro comune e conserva eventuali concessioni indipendenti.

La provenienza esplicita impedisce che i conosciuti del Bardo consumino preparazioni del Mago. Nei libri condivisi il Bardo può lanciare come rituali gli incantesimi attribuiti alla sua classe. Gli altri privilegi rituali rimangono indipendenti. L’import legge per ogni incantesimo `classId` e, per il Bardo, `bardSecretLevel` numerico. I vecchi libri non vengono riassegnati automaticamente.

[Prove di accesso, importazione, preparazione e attacchi](../../test/bardSpells.test.js). Build e suite su entrambe le versioni. Nel VTT confronto dell’editor prima e dopo su Sapienza 6, Eloquenza 14/Mago 6 e Ladro 11/Mago 9, incluso salvataggio di Allarme come Segreto della Sapienza.

## BD3 · Riposo, Controfascino e privilegi comuni

**Canto di Riposo**. In Riposo del gruppo il promemoria già usato per Cuoco indica il dado del Bardo selezionato. Il d6 diventa d8 al 9°, d10 al 13° e d12 al 17°. Il tavolo verifica chi ha ascoltato l’esibizione e speso Dadi Vita, poi include il tiro nel totale dei PF recuperati. Con più Bardi selezionati compare solo il dado maggiore. Il comando di cura e la sua cronologia restano invariati.

**Controfascino**. L’attivazione richiede l’azione nel proprio turno durante il combattimento. L’esibizione dura fino alla fine del turno successivo. Si può interrompere, termina per incapacità o silenzio della sorgente e riguarda chi sente il Bardo entro 9 m. La sorgente usa il suo effetto e gli alleati l’effetto dell’area. Assordato impedisce il beneficio, anche al Bardo, senza impedire l’esibizione. Attacchi, incantesimi e nuovi TS segnalano il vantaggio contro Affascinato e Spaventato quando l’effetto è identificato. Condizioni di ascolto non rilevabili e varianti degli incantesimi restano al tavolo.

**Factotum e Maestria**. La mezza competenza arrotondata per difetto si applica al modificatore d’iniziativa quando il plugin lo propone. Non si aggiunge una seconda volta con Atleta Straordinario o competenza piena. Le prove fisiche e le scelte di abilità restano al giocatore. Gli aumenti di caratteristica seguono la progressione condivisa.

[Prove di aura, turno e riposo](../../test/bardSongs.test.js), [Factotum](../../test/champion.test.js) e [Maestria](../../test/rogueSkills.test.js). Suite e build per le due piattaforme. Confronto nel VTT di Sapienza 6, Eloquenza 17/Guerriero 3 e Ladro 11/Mago 9, inclusa la selezione del gruppo al riposo.

## BD4a · Sapienza

**Parole Taglienti**. Il tiro dei danni può essere ridotto anche se il Bardo è il solo bersaglio. Un tiro comune riceve una sola sottrazione prima di applicare i TS. Conta la distanza da chi tira, che può essere anche un alleato. La proposta esclude sordità, silenzio, immunità al fascino, indisponibilità di reazione e riserva esaurita. Il GM conferma la visibilità e l’udito effettivi. Per un tiro per colpire o una prova al tavolo, in Attacchi si spende il dado con la reazione prima di conoscere l’esito. Se si seleziona chi tira, il comando ne ricontrolla la portata e le condizioni.

**Abilità Impareggiabile**. Dal 14° il Bardo può spendere il dado sulla propria prova prima dell’esito, anche fuori dal turno e senza consumare la reazione. Le tre competenze restano sulla scheda personale. Segreti Magici Aggiuntivi è in BD2.

[Prove di accesso, reazione, dado e Annulla](../../test/bardLoreActions.test.js). Suite e build per le due versioni. Nel VTT confronto della console e delle schede di Sapienza, Eloquenza/Guerriero e Ladro/Mago.

## BD4b · Valore

Il dado si paga soltanto quando il Bardo lo concede. Sui danni di un’arma il giocatore include il tiro nel totale e il GM conferma la spesa sul dado già assegnato. Per la CA, prima di stabilire se l’attacco colpisce, il GM usa **+ CA** sullo stesso dado. Si consuma la reazione di chi l’ha ricevuto e si rimuove il dado con un solo Annulla. Il bonus riguarda quell’attacco, senza modificare la CA permanente. Al 6° Attacco Extra usa il conteggio condiviso e non si somma a un secondo Attacco Extra. Le competenze si risolvono sulla scheda personale.

[Prove di spesa, reazione, Annulla e progressione](../../test/bardValor.test.js). Build e suite su entrambe le versioni. Prova e confronto nel VTT con Valore 6, Eloquenza 14/Guerriero 6 e Ladro 11/Mago 9.

## BD4c · Magia da Battaglia

Dal 14° del Valore un incantesimo da Bardo lanciato con l’azione nel proprio turno consente un solo attacco con arma come azione bonus. Lo stesso controllo vale per un trucchetto mancato e per i Segreti Magici. Il libro condiviso distingue la provenienza da altre classi. Se il lancio viene risolto al tavolo o manca la provenienza, il GM sceglie **Magia da Battaglia · lancio al tavolo** nel campo Turno per confermare l’azione e registrare l’attacco bonus insieme. Il comando rispetta le azioni già spese.

[Prove di provenienza, turno e Annulla](../../test/bardBattleMagic.test.js). Suite e build sulle due versioni. Confronto della console Attacchi e delle schede nel VTT con Valore 14, Eloquenza 15/Guerriero 5 e Ladro 11/Mago 9.

## BD5a · Manto di Ispirazione

In Attacchi, seleziona sulla mappa fino al modificatore di Carisma in creature, minimo una, entro 18 m. Il tavolo verifica che vedano il Bardo e che il Bardo le veda. A differenza di Esibizione Estasiante, il Manto non richiede udito. I PF temporanei sono 5, 8, 11 e 14 dal 3°, 5°, 10° e 15° livello da Bardo. Si conservano i PF temporanei già pari o superiori e quelli vincolati a una forma.

Se il beneficiario riceve i nuovi PF può usare subito la reazione per muoversi fino alla sua velocità. Il GM indica solo chi si sposta. Il comando spende un’unica Ispirazione, registra l’azione bonus, applica i PF e segna reazione e protezione dagli attacchi di opportunità soltanto a chi si muove. Il tavolo sposta le pedine e verifica la distanza percorsa. La protezione scade alla fine del turno. Senza iniziativa si concedono i PF e si spende il dado, il movimento resta al tavolo.

[Prove di selezione, reazioni, spesa, concorrenza e Annulla](../../test/bardMantle.test.js). Build e suite su entrambe le versioni. Confronto della console e delle schede nel VTT con Incanto 10, Eloquenza 15/Guerriero 5 e Ladro 11/Mago 9.

## BD5b · Esibizione Estasiante

Dopo almeno un minuto, il GM risolve i TS Saggezza al tavolo. La scheda e la console consentono di spendere l’uso anche se tutti superano il tiro. Si selezionano solo i fallimenti fra gli umanoidi che hanno visto e sentito tutta l’esibizione. Il plugin verifica il limite di Carisma, la portata di 18 m, le condizioni, le immunità e il tipo quando noto. Chi supera il TS non riceve alcuna etichetta. Si recupera l’uso con il riposo breve o lungo.

Il fascino dura un’ora e si interrompe individualmente per danno o per un attacco registrato del Bardo contro il soggetto, anche mancato. Il DM interrompe l’effetto se l’umanoide vede il Bardo attaccare o danneggiare un alleato. Resta al tavolo l’interpretazione della reazione del pubblico.

[Prove di selezione, spesa e fine del fascino](../../test/bardPerformance.test.js). Suite e build sulle due versioni. Nel VTT confronto di Incanto 10, Eloquenza 15/Guerriero 5 e Ladro 11/Mago 9. Verificati CD, due fallimenti e un solo uso consumato.

## BD5c · Manto di Maestà

Dal 6° livello la scheda apre Comando nella console. Il Bardo spende l’azione bonus e l’uso per riposo lungo insieme al primo lancio senza slot. Se è già concentrato deve prima confermare la sostituzione. Il Manto dura fino a dieci round e si interrompe con la concentrazione. Nelle azioni bonus successive si può ripetere Comando senza rinnovare il Manto né spendere altri usi.

La console applica le scelte di Comando e la scadenza del singolo ordine. Un bersaglio affascinato dal Bardo fallisce automaticamente il TS Saggezza. Il sistema ricontrolla sorgente del fascino, disponibilità della voce, turno, bersaglio e portata. Al tavolo restano visibilità effettiva, comprensione dell’ordine, eventuale pericolo diretto e istruzioni personalizzate. L’ordine già dato continua a valere se cessa il Manto.

[Prove di lancio, concentrazione, scadenze separate e Annulla](../../test/bardMajesty.test.js). Suite e build sulle due versioni. Nel VTT confronto di Incanto 10, Eloquenza 15/Guerriero 5 e Ladro 11/Mago 9. Verificati CD, Supplica, concentrazione, uso e azione bonus.

## BD5d · Maestà Inviolabile

Al 14° dell’Incanto l’azione bonus attiva la presenza per un minuto, una volta per riposo breve o lungo. Si interrompe per incapacità. Nelle console Attacchi e Boss, contro un singolo bersaglio protetto, il GM registra l’esito del TS Carisma prima di risolvere il primo attacco della creatura in quel turno. Il plugin ricontrolla l’attaccante, il Bardo e il turno alla conferma.

Con un fallimento il GM cambia bersaglio o rinuncia all’attacco. Le due console rifiutano di registrare il colpo sul Bardo fino a fine turno. Se il TS riesce la creatura può attaccare e, nel turno successivo del Bardo, la console e il pannello incantesimi segnalano lo svantaggio ai TS contro le sue magie. Il segno resta per l’intero turno, indipendentemente dal numero di TS. I tiri fisici fuori console, gli attacchi simultanei su più bersagli e l’aspetto soprannaturale permanente restano al tavolo.

[Prove di turno, reazione all’attacco, riposo e Annulla](../../test/bardPresence.test.js). Suite e build sulle due versioni. Nel VTT confronto di Incanto 14, Eloquenza 15/Guerriero 5 e Ladro 11/Mago 9. Attivazione dalla scheda, TS Carisma, fallimento e cambio di bersaglio dalla console di un altro PG.

## BD6a · Collegio delle Spade

Al 3° il Bardo sceglie Duellare o Combattere con Due Armi. La scheda controlla doppioni, anche multiclasse, e Attacchi usa lo stile indicato sull’arma. Armature, competenze e focus restano sulla scheda del giocatore.

Nel proprio turno l’azione Attacco dà 3 m in più a piedi anche su un mancato. L’effetto termina a fine turno. Il pulsante della capacità resta disponibile per l’azione risolta al tavolo. Attacco Extra dal 6° e Azione Impetuosa non sommano il bonus. Un attacco isolato non lo concede.

[Prove di stile, azioni, scadenza e Annulla](../../test/bardSwords.test.js). Suite e build sulle due versioni. Confronto nel VTT di Spade 3, Eloquenza 15/Guerriero 5 e Ladro 11/Mago 9. Verificati la console, il mancato e i 3 m a piedi.

## BD6b · Virtuosismo del Maestro

[Spade, Xanathar](https://dnd5e.wikidot.com/bard:swords). La console ammette un Virtuosismo per turno su un colpo con arma dell’azione Attacco del Bardo. Il limite è condiviso fra le tre opzioni, anche con Attacco Extra o Azione Impetuosa. Un’azione bonus, una reazione, un mancato o un colpo senz’armi non consentono di spenderlo.

Dal 14° nelle Spade il dado proposto è 1d6 gratuito. Se rimane Ispirazione si può scegliere il dado ordinario nella stessa riga. Cambiare dado azzera il danno inserito. La conferma ricontrolla il privilegio e la spesa, anche sul Difensivo che crea un effetto personale.

[Prove di turno, spesa e Annulla](../../test/bardSwords.test.js). Suite e build sulle due versioni. Confronto nel VTT di Spade 14, Eloquenza 15/Guerriero 5 e Ladro 11/Mago 9. Verificati cambio del dado, danni e riserva intatta con il Maestro.

## BD6c · Effetti delle Spade

- **Difensivo**. Il dado inserito aumenta anche la CA fino all’inizio del turno seguente. La console ne tiene conto contro il Bardo. La scheda non offre una seconda attivazione.
- **Tagliente**. Un solo tiro determina il danno aggiuntivo al bersaglio e il danno a un’altra creatura. La console verifica 1,5 m dal Bardo e l’accecamento. Il GM conferma la visibilità scegliendo la creatura, anche in assenza di una misura valida.
- **Mobile**. Scelta la spinta, la pedina si allontana in linea retta fino a 1,5 m più 30 cm per punto del dado. Le opzioni comprendono le caselle intere e il massimo esatto, con possibilità di spingere a mano. Solo «Segui» spende la reazione. Il giocatore sceglie il percorso entro la velocità a piedi e termina in uno spazio libero entro 1,5 m dal bersaglio.

[Prove di CA e reazione](../../test/bardSwords.test.js) e [prove di spinta, distanza, danni e Annulla](../../test/pcAttackExecutionIntegration.test.js). Suite e build sulle due versioni. Confronto nel VTT di Spade 14, Eloquenza 15/Guerriero 5 e Ladro 11/Mago 9. Verificati la spinta, i PF e «Segui» nel VTT.

## BD7a · Lame Psichiche

[Sussurri, Xanathar](https://dnd5e.wikidot.com/bard:whispers). Sul colpo con arma si spende un’Ispirazione per 2d6, 3d6, 5d6 o 8d6 psichici dal 3°, 5°, 10° e 15° livello da Bardo. La console controlla un uso per round nel proprio turno anche se il Bardo attacca di nuovo o usa una reazione nel frattempo. «Spendi» in Capacità serve al colpo risolto al tavolo. Occupa lo stesso uso senza infliggere di nuovo i danni. Fuori iniziativa il conteggio dei round resta al tavolo.

[Prove di progressione, turni, spesa e Annulla](../../test/bardWhispers.test.js). Suite e build sulle due versioni. Confronto nel VTT di Sussurri 5, Eloquenza 15/Guerriero 5 e Ladro 11/Mago 9. Verificati 3d6, PF, spesa e secondo uso escluso nel VTT.

## BD7b · Parole di Terrore e Conoscenze dell’Ombra

Il GM conferma l’esito del TS Saggezza in scheda o in Capacità. Anche un successo o un’immunità spende l’uso. Solo il fallimento applica la condizione. Sulla mappa e nel tracker dei giocatori resta il nome della condizione. I dettagli restano riservati al GM e le animazioni al GM e al giocatore del Bardo.

- **Parole di Terrore**. Il GM conferma la conversazione privata di almeno un minuto. Il plugin esclude i tipi noti diversi da umanoide. La paura dura un’ora e si interrompe anche su un attacco mancato nelle console o per danni. Chi incute paura e la vista di un attacco o di danni agli alleati restano al tavolo. Recupero breve o lungo.
- **Conoscenze dell’Ombra**. Azione, 9 m, otto ore, recupero lungo. Il GM conferma la lingua comune. Chi non sente supera il tiro. Un attacco o un danno del Bardo interrompe il fascino. In Attacchi vale anche per gli alleati riconoscibili dalla fazione sul singolo bersaglio. Un semplice TS non basta. Per effetti risolti fuori console, modifiche dirette ai PF o alleanze che la scena non rappresenta, il GM termina l’effetto se c’è motivo. Il Bardo non apprende il segreto.

[Prove di esito, riposo e interruzione](../../test/bardWhispers.test.js) e [riservatezza](../../test/secretFeature.test.js). Suite e build sulle due versioni. Confronto nel VTT di Sussurri 14, Eloquenza 15/Guerriero 5 e Ladro 11/Mago 9. Verificati la CD e il fallimento con un solo bersaglio.

## BD7c · Manto di Sussurri

Con «Cattura ombra» il GM conferma la morte di un umanoide entro 9 m. La reazione e l’uso si spendono insieme. Il riposo breve rende disponibile un’altra cattura. Il riposo lungo ripristina l’uso e rimuove le ombre conservate, anche nel riposo di gruppo.

«Usa ombra» impiega un’azione e consuma una delle ombre per un travestimento di un’ora. Si può terminare nel proprio turno con un’azione bonus. L’identità, i ricordi comuni, la prova contrapposta con +5 e la scelta dell’ombra da usare sono del tavolo. Il token conserva solo il numero necessario a stabilire se l’azione è possibile.

[Prove di riserva, reazione, riposi e Annulla](../../test/bardWhispers.test.js). Suite e build sulle due versioni. Confronto di Sussurri 14, Eloquenza 15/Guerriero 5 e Ladro 11/Mago 9. Verificate cattura e trasformazione dalla scheda nel VTT.

## BD8a · Opzioni di Tasha

Le tre opzioni si abilitano separatamente d’accordo con il GM. I profili esistenti le lasciano disattivate.

- Al 1° la lista ampliata ammette 15 incantesimi aggiuntivi nel libro. Impararli richiede ancora una scelta e rispettare il livello massimo. Il supporto al lancio resta quello della singola magia. Per Magia da Battaglia si riconoscono anche le aggiunte apprese come Bardo.
- Dal 2° Ispirazione Magica è ricordata sul dado concesso. Si include il risultato fisico nelle cure o nei danni per un solo bersaglio dell’incantesimo lanciato dal destinatario e si conferma «Dado speso». La riserva è già stata pagata. I promemoria di Valore ed Eloquenza restano leggibili entro il limite della condizione.
- Al 4°, 8°, 12°, 16° e 19° Versatilità Bardica permette di sostituire un trucchetto nel libro o cambiare un’abilità con Maestria sulla scheda personale. Nessuna registrazione separata delle abilità.

[Prove di accesso e lista](../../test/bardSpells.test.js) e [dado del Valore](../../test/bardInspirationTurn.test.js). Suite e build sulle due versioni. Confronto nel VTT con Sapienza 6, Eloquenza 14/Mago 6 e Ladro 11/Mago 9. Verificati Comando e le tre opzioni isolate sul primo personaggio.

## BD8b · Granello di Potenziale

La concessione del dado continua a costare una sola Ispirazione. Il granello è facoltativo. La riga del dado ricevuto permette al GM di confermare la spesa semplice, compreso l’eventuale nuovo tiro sulla prova, o di inserire il risultato fisico per uno dei due effetti.

- Sul TS il destinatario riceve il tiro più il modificatore di Carisma del Bardo in PF temporanei, almeno 1. Si conserva un totale precedente più alto.
- Sul tiro per colpire, anche se manca, chi usa il dado sceglie quali creature visibili entro 1,5 m dal bersaglio tentano il TS di Costituzione. Il GM seleziona sulla mappa solo chi ha fallito. Il tuono applica il valore del dado e le difese di ciascuno. Se nessuno fallisce basta «Dado speso».

Un solo Annulla ripristina sia il dado sia i PF coinvolti. [Prove](../../test/bardInspirationTurn.test.js) di annullamento, limiti del dado, selezione, resistenza e altri collegi. Suite e build sulle due versioni. Nel VTT confronto della scheda del destinatario e spesa del d8 sul TS con 7 PF temporanei, senza un secondo addebito.

## BD8c · Compimento della Creazione e Crescendo Creativo

L’azione consuma prima l’uso gratuito per riposo lungo. Dopo la spesa, scheda e console offrono gli slot disponibili dal 2° livello, distinguendo il Patto. Il comando verifica nuovamente disponibilità e turno. La durata è in ore di competenza complessiva, comprese le altre classi. Prima di Crescendo un nuovo uso chiude il precedente. Con Crescendo abilitato possono coesistere più scadenze. Il GM termina una creazione in Attive quando sparisce l’ultimo oggetto di quell’uso.

Posizione su un sostegno valido entro 3 m, valore, taglia, quantità ed eventuale scelta di quali oggetti far sparire si risolvono al tavolo. Non si aggiungono inventari né si cancellano pedine. L’animazione rimane agganciabile a una pedina selezionata entro 3 m.

[Prove di turno, durata, costi e Annulla](../../test/bardCreation.test.js) e [fine e riavvio degli effetti visivi](../../test/bardCollegesVisual.test.js). Suite e build sulle due versioni. Confronto VTT con Creazione 14, Eloquenza 15/Guerriero 5 e Ladro 11/Mago 9.

## BD8d · Creazione Animata

Il GM sceglie la pedina dell’oggetto non magico entro 9 m. Verifica al tavolo che sia al massimo Grande e che nessuno lo indossi o trasporti. La conferma impegna l’azione e l’uso gratuito per riposo lungo, poi uno slot a scelta dal 3° livello, anche del Patto. Sono esclusi il Bardo, altri personaggi con livelli, gruppi con PF condivisi e gli oggetti già animati da un altro Bardo.

Resta un solo oggetto animato per Bardo, per un’ora. Una nuova animazione chiude la precedente anche cambiando bersaglio. Un unico Annulla ripristina la condizione precedente e il costo. [Prove](../../test/bardCreation.test.js) di azione, selezione, sostituzione, costo e annullamento. Suite e build sulle due versioni. Nel VTT verificati dalla scheda l’oggetto in mappa, la durata, l’azione e gli slot dal 3° al 7° del Bardo di 14°.

## BD8e · Oggetto Danzante

La condizione sull’oggetto usa la forma temporanea. Mantiene l’immagine e la taglia della pedina. CA 16, costrutto, 10 + 5 PF per livello da Bardo, cammino e volo con fluttuazione 9 m, caratteristiche proprie, immunità a veleno e psichico, fascino, paura, avvelenamento e indebolimento. Forma Immutabile esclude le trasformazioni dal pannello incantesimi. Schianto di Forza usa il bonus agli attacchi con incantesimi del Bardo e infligge 1d10 + competenza. Portata 1,5 m e visibilità da verificare al tavolo.

Usare una pedina libera con PF e massimo iniziali impostati e identità distinta da quella del Bardo. La conferma blocca i duplicati dello stesso profilo e verifica che la scheda non sia cambiata. Lo scambio di PF segue i limiti delle forme del plugin. Lo stato originale torna alla fine, a 0 PF dell’oggetto o alla morte del Bardo, senza trasferire all’oggetto inerte danni in eccesso. Il Bardo privo di sensi può essere ancora vivo.

[Prove di statistiche, difese e Annulla](../../test/bardCreation.test.js) e [rimozione dell’animazione](../../test/bardCollegesVisual.test.js). Suite e build sulle due versioni. Nel VTT verificati 80 PF per Creazione 14, CA e recuperabilità degli 8 PF della pedina originale.

## BD8f · Iniziativa dell’Oggetto Danzante

Finché il Bardo è in iniziativa, la condizione fa comparire l’oggetto al suo stesso valore subito dopo di lui, anche in parità. Si conserva l’ordine relativo delle altre creature. Il tracker usa il normale aggiornamento dell’ordine e mantiene il turno in corso. L’azione resta spesa anche se l’oggetto era già prima del Bardo e lo spostamento cambia l’indice del turno. In assenza dell’effetto tornano a valere le impostazioni originali della pedina.

[Prove di ordine](../../test/bardDancingOrder.test.js), parità, varianti Paragon, rimozione durante il turno e aggiornamento locale dei PF. Suite e build sulle due versioni. Nel VTT verificati il tracker prima e dopo l’animazione, il mantenimento del turno e i due personaggi a iniziativa 16.

## BD8g · Ordini e Schivata

In Attive sulla scheda del Bardo compare Ordina nel suo turno. Consuma l’azione bonus, oppure si unisce a Ispirazione Bardica appena concessa. La scelta dell’azione si fa nel turno dell’oggetto. Non occorre anticipare i bersagli. Una conferma fuori turno o con costo cambiato viene respinta.

Senza ordini al proprio turno l’oggetto usa Schivata. Il richiamo esistente informa sugli attacchi e sui TS di Destrezza. La console blocca un altro attacco ordinario o un’altra azione. Restano movimento e reazione. Il Bardo incapacitato lascia agire l’oggetto liberamente. [Prove](../../test/bardCreation.test.js) di turni, spesa condivisa, recupero di Schivata e Annulla. Suite e build sulle due versioni. Prova di due turni nel tracker VTT.

## BD8h · Danza dell’Oggetto Danzante

Il tracker controlla all’inizio del turno quali oggetti non incapacitati sono entro 3 m dalla creatura attiva. In Attive sulla scheda del Bardo compare soltanto allora la scelta di modificare la velocità a piedi di 3 m. Ignorarla lascia la velocità invariata. L’effetto termina a fine turno, non si somma a se stesso e non segue chi entra più tardi nel raggio. Una scelta si annulla dalla cronologia.

[Prove di distanza, durata, cammino e volo](../../test/bardCreation.test.js). Suite e build sulle due versioni. Nel VTT verificati la scelta sull’oggetto stesso, il rallentamento e la scadenza.

## BD9a · Arte Oratoria e Parole Inquietanti

Il minimo di 10 sul d20 di Persuasione e Inganno si applica al tavolo. Parole Inquietanti usa l’azione bonus e un solo dado di Ispirazione. Il Bardo deve vedere la creatura entro 18 m. Il GM controlla la linea di vista, il motore impedisce l’uso da Accecato. Il bersaglio può essere Assordato.

Il risultato fisico compare fra i promemoria ai TS in console e nel pannello incantesimi. Al primo TS il GM conferma «Dado sottratto» in Attive, anche per tiri fuori dal plugin. La penalità residua scade all’inizio del prossimo turno del Bardo. Annulla ripristina il valore anche da una condizione salvata senza identificatore della scelta.

[Prove di Eloquenza](../../test/bardEloquenceTurn.test.js), suite e build sulle due versioni. Nel VTT verificati consumo e malus con Eloquenza 5, Sussurri 15/Guerriero 5 e Ladro 11/Mago 9.

## BD9b · Linguaggio Universale

Un’azione per rendersi comprensibili per un’ora alle creature scelte entro 18 m. Conta tutti i destinatari, compreso il Bardo se selezionato, fino al modificatore di Carisma con minimo uno. Il record di importazione indica la vista fra i requisiti. La regola di [Eloquenza](https://dnd5e.wikidot.com/bard:eloquence) richiede solo la distanza. La scheda non chiede conferma di visibilità o scelta di lingue.

La prima attivazione spende l’uso a riposo lungo. Solo dopo compare lo slot da scalare, anche del Patto. I gruppi distinti hanno scadenze autonome. Selezione vuota, incompleta o fuori portata, azione occupata e slot indisponibile lasciano intatte le risorse. Annulla ripristina lo stato precedente.

[Prove di Eloquenza](../../test/bardEloquenceTurn.test.js), console, suite e build per le due versioni. Prova VTT con due destinatari e slot dal 1° al 3° dopo l’uso gratuito, confronto con Sussurri 15/Guerriero 5 e Ladro 11/Mago 9.

## BD9c · Ispirazione Infallibile e Contagiosa

Dal 6° chi fallisce una prova, un attacco o un TS dopo aver aggiunto il dado può conservarlo. Il GM lascia attivo il dado originario, senza ricariche o proroghe. Dal 14° il GM può confermare un successo con «Trasmetti» in Attive sul dado appena usato. Il comando compare per i dadi che il Bardo ha effettivamente assegnato, anche con una precedente trasmissione. Il tavolo verifica che il nuovo destinatario possa sentire il Bardo.

Il plugin ricontrolla la presenza del dado, la distanza di entrambi i destinatari dal Bardo e l’assenza di un altro dado sulla nuova creatura. La reazione, l’uso dedicato a riposo lungo e lo scambio dei due effetti sono riuniti in una sola operazione annullabile. La riserva ordinaria rimane invariata.

[Prove di Eloquenza](../../test/bardEloquenceTurn.test.js) e [sequenze visive](../../test/bardCollegesVisual.test.js), console, suite e build delle due versioni. Prova VTT con Eloquenza 14, Sussurri 15/Guerriero 5 e Ladro 11/Mago 9. Verificato il passaggio del dado fra due alleati e il ritiro del comando dopo la reazione.

## BD10 · Esito della revisione

| Fonte | Importate | In gioco | Meccanica | Scelta | Ausilio |
|---|---:|---:|---:|---:|---:|
| PHB | 19 | 19 | 13 | 3 | 3 |
| Xanathar | 18 | 18 | 15 | 2 | 1 |
| Tasha | 9 | 12 | 8 | 1 | 3 |
| Totale | 46 | 49 | 36 | 6 | 7 |

Il confronto di identificatori, livelli, dipendenze, riserve e file si ripete con `node scripts/audit-class2014.mjs bardo`. Le tre aggiunte sono le opzioni indipendenti di Tasha. Le 49 voci includono gruppi e alternative. Il conteggio meccanico include gli interventi assistiti e la compatibilità con dati preesistenti. Prove fisiche, lingue e competenze restano sulla scheda del giocatore.

La [verifica conclusiva](../../test/bardCompletion.test.js) comprende 140 profili puri, importazione, passaggio fra tutti i collegi, ritorno al primo e calo sotto il 3° livello. La [prova di progressione](../../test/bardProgression.test.js) copre anche il multiclasse. Audit PHB trasversale senza anomalie su 4.277 confronti. Build e suite complete su entrambe le versioni. Nel VTT, confronto prima e dopo con Creazione 20, Eloquenza 14/Warlock 6 e Ladro 11/Mago 9. I casi che richiedono un giudizio di progetto sono nel [registro comune](Registro-revisione.md).
