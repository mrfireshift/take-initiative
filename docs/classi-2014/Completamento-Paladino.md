# Paladino 2014 · audit e piano P0–P10

[Indice](README.md) · [Registro comune](Registro-revisione.md)

## P0 · punto di partenza

Confronto fra [classe del PHB 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Paladin), [opzioni di classe](https://dnd5e.wikidot.com/paladin), tabelle importate e comportamento del plugin. Il perimetro comprende i giuramenti dei tre manuali. Esclude il Paladino della Guida del Dungeon Master, le opzioni di altri volumi e la revisione 2024.

| Fonte | Importate | Giuramenti | Riscontro iniziale |
| --- | ---: | --- | --- |
| PHB | 32 | [Devozione](https://dnd5e.wikidot.com/paladin:devotion), [Antichi](https://dnd5e.wikidot.com/paladin:ancients), [Vendetta](https://dnd5e.wikidot.com/paladin:vengeance) | 25 meccaniche, 3 ausili, 2 scelte e 2 solo in scheda |
| Xanathar | 12 | [Conquista](https://dnd5e.wikidot.com/paladin:conquest), [Redenzione](https://dnd5e.wikidot.com/paladin:redemption) | 6 voci per giuramento, da qualificare |
| Tasha | 12 | [Gloria](https://dnd5e.wikidot.com/paladin:glory), [Sentinelle](https://dnd5e.wikidot.com/paladin:watchers) | 6 voci per giuramento. Mancano le opzioni di classe base |
| Totale | 56 | 7 | 140 profili dal 1° al 20° |

Il confronto iniziale trova tutte le voci importate alle soglie previste. Le 24 voci delle espansioni comprendono quattro raggruppamenti di Incanalare Divinità. Il rapporto iniziale le lascia senza classificazione. Alcune hanno già effetti distribuiti fra scheda, attacchi, aure e reazioni. Per esempio Punizione Ispiratrice ha un costo in scheda e dadi nella console attacchi. Verificare anche la distribuzione dei PF temporanei.

La [prova dei giuramenti](../../test/paladinProgression.test.js) verifica 70 concessioni, due per soglia ai livelli 3, 5, 9, 13 e 17. Controlla gli identificativi in ogni profilo con i livelli rimanenti attribuiti al Guerriero. I duplicati fra giuramenti contano separatamente. La presenza nel libro non dimostra l’automazione di ogni incantesimo.

## Piano

| Lotto | Stato | Criteri di verifica |
| --- | --- | --- |
| P0 | Completato | Fonti, accesso, incantesimi e soglie dei sette giuramenti. |
| P1 | Completato | Percezione del Divino, Imposizione delle Mani, Salute Divina e Tocco Purificatore. Verificare azioni, condizioni, riserva, cura e annullamento. |
| P2 | Completato | Stili PHB, Attacco Extra, Punizione Divina e migliorata. Controllare colpo, critico, bersaglio, slot del Patto, limiti e danni. |
| P3 | Completato | Incantesimi, preparazione, progressione, multiclasse, Incanalare Divinità condiviso e recupero. |
| P4 | Completato | Aure di Protezione e Coraggio. Verificare sovrapposizioni, coscienza della fonte, alleati, distanze e ampliamento al 18°. |
| P5 | Completato | Devozione. Verificare Arma Consacrata, scacciare, aura, Purezza di Spirito e Nube Sacra. |
| P6 | Completato | Antichi e Vendetta. Verificare i due usi di ogni giuramento, resistenze, reazioni, sopravvivenza e trasformazioni finali. |
| P7 | Completato | Conquista e Redenzione, comprese le esclusioni individuali di Emissario di Redenzione. |
| P8 | Completato | Opzioni di Tasha con adesione esplicita. Incantesimi aggiuntivi, stili, recupero slot e versatilità. |
| P9 | Completato | Gloria e Sentinelle. Verificare PF temporanei, prove, velocità, iniziativa, TS, reazioni e forme finali. |
| P10 | Completato | Audit esteso, profili, importazione, riposi, annullamento e dubbi residui nel registro comune. |

## P1a · Percezione del Divino

L’azione consuma un uso e resta attiva fino alla fine del turno successivo. Il GM può aggiornare Cerca presenze anche dopo spostamenti, senza altre spese. Vede tipo e posizione relativa dei celestiali, immondi e non morti entro 18 m. Il rapporto include l’intersezione con aree di Santificare. Non memorizza le identità nel tracker. Il tavolo verifica copertura totale, tipi assenti e luoghi o oggetti privi di dati.

[Prove di accesso, distanza, riservatezza e annullamento](../../test/paladinSense.test.js) e [durata](../../test/paladinDevotionFeatureRuntime.test.js). In Chrome sul VTT un Paladino di 1° con Carisma +2 passa da tre usi a due. Il rapporto mostra un non morto tre caselle a destra senza il suo nome.

Entrambe le build riuscite. Su 8168 test, Owlbear ne supera 8159 e ne salta 9, VTT ne supera 8167 e ne salta uno.

## P1b–P1d · Imposizione delle Mani, Salute Divina e Tocco Purificatore

- Imposizione delle Mani usa il percorso comune di cura e controlla azione, contatto, riserva e tipo registrato. Non ha effetto su costrutti e non morti. Il GM può scegliere più condizioni attive fra malattie e veleni, al costo di 5 punti ciascuna. La console richiede la scelta in scheda se il numero è ambiguo. Solo al tavolo registra la spesa per effetti esterni. Un singolo annullamento ripristina azione, punti e conseguenze.
- Dal 3° livello di Paladino Salute Divina impedisce le nuove malattie classificate, senza bloccare veleni o cancellare condizioni pregresse.
- Dal 14° Tocco Purificatore usa un’azione e una carica per terminare un incantesimo su una creatura consenziente a contatto o su se stessi. La selezione scaduta non viene sostituita da un effetto omonimo. Gli altri bersagli conservano l’incantesimo.
- [Cura e condizioni](../../test/layOnHandsZeroHp.test.js), [immunità](../../test/paladinSense.test.js), [purificazione](../../test/paladinPurify.test.js) e [effetti visivi](../../test/paladinVisual.test.js). In Chrome sul VTT il Paladino passa da 25 punti a 20 per rimuovere Avvelenato e conserva la febbre.

Entrambe le build riuscite. Su 8175 test, Owlbear ne supera 8166 e ne salta 9, VTT ne supera 8174 e ne salta uno.

## P2 · Punizioni, stili e azione Attacco

- [Punizioni](../../test/pcAttackSmites.test.js). La console distingue lo slot ordinario da quello del Patto anche a parità di livello. La riserva scelta deve avere disponibilità. Il limite base di Punizione Divina è 5d8 anche per slot dal 6° al 9°. Il tipo della creatura determina il dado aggiuntivo contro immondi e non morti quando noto. Il tavolo conferma i casi incerti. I limiti dei danni tengono conto del critico.
- [Regole 2014 e chiarimenti](https://www.dndbeyond.com/sources/dnd/sac/sage-advice-compendium). Serve un’arma. La Punizione Divina Migliorata si applica al colpo con arma da mischia. Per un’arma lanciata il GM può confermare che si tratti di un’arma da mischia.
- [Spesa e annullamento](../../test/pcAttackExecutionIntegration.test.js). Punizione Occulta e Divina insieme possono costare due slot del Patto. Una riserva insufficiente blocca l’intera spesa. In Chrome sul VTT un Paladino 4 / Warlock 5 sceglie uno slot del Patto di 3° contro un non morto. La console indica 5d8. Il colpo da 13 danni porta il bersaglio da 20 PF a 7 e gli slot da due a uno. Annulla ripristina PF, slot e attacchi.
- [Stili e azioni](../../test/paladinCombat.test.js). Verificati i quattro stili PHB, l’azione dal 1° livello, il secondo attacco dal 5°, i colpi mancati e l’alternativa a Imposizione delle Mani. Attacco Extra di più classi non si somma.

Entrambe le build riuscite. Su 8185 test, Owlbear ne supera 8176 e ne salta 9, VTT ne supera 8184 e ne salta uno.

## P3a · Incanalare Divinità condiviso

La [regola multiclasse 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/customization-options#ChannelDivinity) mantiene le opzioni delle due classi e una sola riserva. Un Paladino dal 3° con almeno due livelli da Chierico dispone di un uso, due dal 6° da Chierico e tre dal 18° se il tavolo supera il limite complessivo di livello.

La [prova di integrazione](../../test/paladinChannel.test.js) verifica spese dalle due classi, rifiuto a zero, recuperi individuali e di gruppo, reazioni e annullamento. I vecchi contatori separati conservano le spese fino al massimo condiviso. Una volta sincronizzati vengono letti una volta sola.

Entrambe le build riuscite. Su 8189 test, Owlbear ne supera 8180 e ne salta 9, VTT ne supera 8188 e ne salta uno.

## P3b · Lista e preparazione dal 2° al 20° livello

In **Modifica → Incantesimi** il comando **Prepara da Paladino** propone i 45 incantesimi del PHB e i tre di Xanathar della [lista 2014](https://dnd5e.wikidot.com/spells:paladin). Le cinque aggiunte opzionali di Tasha sono disponibili da P8. Il selettore esclude le voci già presenti, comprese le concessioni dei giuramenti. Le aggiunte fuori lista restano disponibili al GM.

La [prova della lista](../../test/paladinSpells.test.js) verifica i 48 identificativi, i livelli massimi agli scatti 2, 5, 9, 13 e 17, la progressione separata dagli slot degli altri incantatori, Carisma e il minimo di un preparato. Gli incantesimi del giuramento sono sempre disponibili senza incidere sul limite.

Entrambe le build riuscite. Su 8192 test, Owlbear ne supera 8183 e ne salta 9, VTT ne supera 8191 e ne salta uno.

## P3c · Origine delle magie nel libro condiviso

La sezione **Classe degli incantesimi** in Modifica permette di assegnare una voce alla classe che la fornisce. I selettori del Paladino e del Ranger impostano direttamente la classe. La scheda distingue limite e preparati di ciascuna classe, tiene separati i conosciuti e controlla i rituali. Restano valide le preparazioni dei libri precedenti fino a quando il GM sceglie l’origine. Una classe rimossa non conferisce benefici.

[Prove di assegnazione, importazione, preparazione e rituali](../../test/spellbookClass.test.js). In Chrome sul VTT un Paladino 4 / Warlock 5 assegna Individuazione del Magico al Warlock e prepara Benedizione dal selettore del Paladino. Dopo il salvataggio entrambe le associazioni sono presenti e il Paladino occupa un solo posto su quattro.

Entrambe le build riuscite. Su 8196 test, Owlbear ne supera 8187 e ne salta 9, VTT ne supera 8195 e ne salta uno.

## P4 · Aure di Protezione e Coraggio

La scheda, il riepilogo del gruppo e i tiri salvezza in attacco e in concentrazione includono il bonus di Protezione. Vale il maggiore fra quelli presenti, con minimo +1 per una fonte di Carisma noto. L’aura si aggiorna anche quando cambia il Carisma senza movimento. Se manca il modificatore, la scheda invita a verificarlo al tavolo. Per la sovrapposizione vale la [regola degli effetti omonimi](https://www.dndbeyond.com/sources/dnd/sae/dungeon-masters-guide-2014).

Coraggio impedisce una nuova condizione Spaventato e sospende quella in corso. Il tempo continua a trascorrere e all’uscita torna efficace solo la paura ancora presente. Il GM conserva il comando per mostrare o togliere le aree sulla mappa proiettata.

[Prove di bonus, variazioni e immunità](../../test/paladinAura.test.js). In Chrome sul VTT due fonti da +2 e +4 assegnano il beneficio più alto. Spostando la seconda fonte rimane il +2.

Entrambe le build riuscite. Su 8199 test, Owlbear ne supera 8190 e ne salta 9, VTT ne supera 8198 e ne salta uno.

## P5a · Arma Consacrata e Aura di Devozione

Il Paladino sceglie l’arma in scheda o registra un’arma usata al tavolo. Per dieci round soltanto l’arma selezionata ottiene il bonus di Carisma al tiro per colpire, minimo +1, e supera le difese contro armi non magiche. L’attivazione consuma l’azione e un uso di Incanalare Divinità. Perdere i sensi termina il beneficio nella stessa operazione, ripristinabile con Annulla.

L’aura impedisce Affascinato e ne sospende gli effetti già presenti finché la creatura è protetta. [Prove dell’arma](../../test/paladinWeapon.test.js) e [dell’aura](../../test/paladinAura.test.js). In Chrome sul VTT il Paladino di 5° sceglie la spada, passa da +6 a +8 al tiro, conserva 1d8+3 danni e vede l’arma magica. La riserva scende a zero e la console segnala l’azione già usata.

Entrambe le build riuscite. Su 8204 test, Owlbear ne supera 8195 e ne salta 9, VTT ne supera 8203 e ne salta uno.

## P5b · Purezza di Spirito

Dal 15° livello la protezione passiva usa il tipo della fonte per lo svantaggio agli attacchi, la prevenzione di fascino, paura e possessione e il vantaggio ai nuovi tiri salvezza contro effetti già presenti. [Prove della protezione](../../test/paladinWard.test.js).

## P5c · Scacciare

[Devozione](https://dnd5e.wikidot.com/paladin:devotion), [Antichi](https://dnd5e.wikidot.com/paladin:ancients) e [Sentinelle](https://dnd5e.wikidot.com/paladin:watchers) condividono la selezione entro 9 m con filtri specifici per tipo, vista e udito. Anche quando tutti superano il TS si consumano azione e uso. Il tracker limita attacchi e azioni, lascia le reazioni alle creature colpite dalle Sentinelle e libera ogni bersaglio quando subisce danni. [Prove e annullamento](../../test/paladinTurning.test.js).

## P5d · Nube Sacra

Al 20° l’azione spende la carica per riposo lungo e attiva dieci round di luce. All’inizio del turno di ciascun nemico entro 9 m il tracker propone 10 danni radiosi, evitando duplicati e applicando le difese alla conferma. In Chrome sul VTT un nemico resistente passa da 20 a 15 PF senza avvisi residui. Vantaggio ai TS contro incantesimi di immondi e non morti riconosciuti. [Prove](../../test/paladinDevotionFeatureRuntime.test.js).

Su Windows [il comando dei test locali](../../scripts/test-local-store.mjs) suddivide gli elenchi troppo lunghi per il processo e conserva gli errori dei gruppi precedenti.

Entrambe le build riuscite. Su 8222 test, Owlbear ne supera 8213 e ne salta 9, VTT ne supera 8221 e ne salta uno.

## P6a–P6b · Sentinella Imperitura, Aura di Interdizione e Collera della Natura

Al 15° il Paladino che scende a zero senza morire può spendere Sentinella per restare a 1 PF. La scelta resta distinta da altre capacità di sopravvivenza. Verificate resistenza ai danni da incantesimi e interazione con Annulla.

Per Collera della Natura si seleziona sulla mappa una creatura visibile entro 3 m. Entrambi gli esiti consumano azione e Incanalare Divinità. Un fallimento applica Trattenuto e permette un nuovo TS su Forza o Destrezza a fine turno, con la CD del Paladino anche nei multiclasse.

## P6c–P6d · Campione degli Antichi

Una carica per riposo lungo e un’azione attivano dieci round di trasformazione. Il tracker propone 10 PF a inizio turno anche a zero PF, escludendo morti e personaggi già al massimo. Entro 3 m segnala ai nemici lo svantaggio ai TS contro Incanalare Divinità e incantesimi del Paladino trasformato.

Il pannello di lancio permette di usare l’azione bonus per un incantesimo da Paladino da un’azione. Alla conferma ricontrolla turno, trasformazione e disponibilità. Un’unica operazione registra lancio, slot, azione bonus ed effetti. Il pannello controlla le limitazioni agli altri lanci nello stesso turno. [Prove del giuramento](../../test/paladinAncients.test.js) e [del pannello](../../test/spellUnifiedPanelController.test.js).

Entrambe le build riuscite. Su 8238 test, Owlbear ne supera 8229 e ne salta 9, VTT ne supera 8237 e ne salta uno.

## P6e–P6f · [Giuramento di Vendetta](https://dnd5e.wikidot.com/paladin:vengeance)

Abiurare Nemico controlla la selezione entro 18 m e segnala lo svantaggio di immondi e non morti al TS Saggezza. Contro un immune si registrano comunque azione e uso. Il danno libera il bersaglio sia dal rallentamento sia dalla paura con velocità zero. Voto di Inimicizia usa l’azione bonus entro 3 m, conferisce vantaggio al solo Paladino e termina a zero PF o alla perdita dei sensi.

## P6g–P6h · Vendicatore Implacabile e Anima di Vendetta

Dopo un attacco di opportunità a segno il Paladino può registrare il movimento senza provocare altri attacchi, senza spendere una seconda reazione. Il tavolo sposta il token fino a metà velocità. Le due console propongono la reazione contro il nemico marchiato quando attacca, anche se manca. La conferma ricontrolla marchio, portata e disponibilità. [Prove degli attacchi](../../test/pcAttackExecutionIntegration.test.js) e [delle reazioni](../../test/reactionCandidates.test.js).

## P6i · Angelo Vendicatore

L’azione consuma la carica per riposo lungo e concede volo a 18 m per 600 round. L’aura di 9 m chiede un TS Saggezza per nemico alla prima entrata o inizio turno di ogni battaglia. Il fallimento applica paura per dieci round e vantaggio agli attacchi contro il bersaglio finché l’effetto è attivo. Subire danni pone fine all’effetto. Il tracker azzera le prove effettuate quando si svuota l’ordine, anche se la trasformazione continua. [Prove](../../test/paladinVengeance.test.js) e [seconda battaglia](../../test/classFeatureAuraReminderCore.test.js).

Entrambe le build riuscite. Su 8250 test, Owlbear ne supera 8215 e ne salta 35, VTT ne supera 8223 e ne salta 27. Fra i test saltati su ciascuna piattaforma, 26 richiedono i testi privati non disponibili.

## P7a–P7d · Giuramento di Conquista

- Presenza Conquistatrice registra l’azione e Incanalare Divinità anche quando tutti superano il tiro. Il GM seleziona i fallimenti visibili entro 9 m. La scheda usa la CD del Paladino e propone il nuovo tiro a fine turno. Colpo Guidato usa il +10 già disponibile nella console prima di confermare l’esito.
- Aura di Conquista blocca il movimento quando l’origine della paura è il Paladino. Il raggio sale da 3 a 9 m al 18°. All’inizio del turno il GM conferma la copertura e il danno psichico proposto.
- Le console del personaggio e del boss applicano Intimorire Sprezzante al colpo. Conquistatore Invincibile occupa l’azione, dura dieci round e si ricarica al riposo lungo. Controllare resistenza, terzo attacco e critico al 19 soltanto in mischia con arma.
- [Regole di Conquista](https://dnd5e.wikidot.com/paladin:conquest) e [prove automatiche](../../test/paladinConquest.test.js).

## P7e–P7h · Giuramento di Redenzione

- Emissario di Pace registra l’azione bonus, l’uso comune e i dieci minuti. La prova di Persuasione e il suo +5 restano al tavolo.
- Intimorire i Violenti propone la reazione dopo danni da attacco a un’altra creatura. Il GM conferma l’esito del TS Saggezza dell’attaccante. Il plugin ricontrolla i 9 m, spende reazione e risorsa e applica i danni radiosi.
- Con Aura del Guardiano il Paladino può prendere il danno già risolto di una creatura entro 3 m, oppure 9 m dal 18°. Niente seconda riduzione. Gli altri effetti rimangono sulla vittima. Se un’area colpisce entrambi si distinguono i due danni nell’unico comando.
- Spirito Protettivo verifica a fine turno la soglia strettamente inferiore a metà dei PF, l’incapacità e le cure impedite. Il recupero fa parte del cambio turno e si annulla con esso.
- [Regole di Redenzione](https://dnd5e.wikidot.com/paladin:redemption), [prove del giuramento](../../test/paladinRedemption.test.js) e [interazione con le aree](../../test/spellDamageReactionIntegration.test.js).

## P7i · Emissario di Redenzione

Al 20° il privilegio è passivo. Le console PG e Boss e il pannello incantesimi confrontano la fonte con le creature ancora protette. La resistenza non si somma a un’altra resistenza. Su un colpo, la metà per difetto del danno ricevuto diventa danno radioso per l’attaccante, con le sue difese. I PF temporanei assorbono danno ricevuto. Un TS da solo non provoca ritorsioni.

Un attacco anche mancato, un incantesimo anche benefico o altri danni attribuiti al Paladino escludono la singola creatura. Il riflesso del privilegio non la esclude. L’identità segue PG e PNG ricorrenti fra mappe. Per i mostri ordinari conta il singolo token. Annulla e riposo lungo, individuale o collettivo, gestiscono le esclusioni.

Le prove coprono attacco mancato, colpo critico, danno riflesso resistito, PF temporanei, lancio amico, Palla di Fuoco, Dardo Tracciante, archivio e riposi. Se si correggono direttamente i PF senza fonte o si risolve tutto fuori dal plugin, il tavolo gestisce anche le conseguenze.

### Verifica della scheda di P7

Confronto nel VTT con `b36b89fe` su due Paladini di livello 20 e una Ladra 11/Maga 9. Verificati i comandi dei fallimenti, i passivi, la larghezza della scheda e l’assenza di controlli dei giuramenti sulla multiclasse. Non servono nuove scelte di abilità.

## P8 · Opzioni del Paladino di Tasha

Le [opzioni di classe 2014](https://dnd5e.wikidot.com/paladin) si scelgono separatamente. Una scheda già salvata mantiene le sue scelte.

- Dal 2° l’opzione degli incantesimi aggiuntivi estende la [lista da preparare](https://dnd5e.wikidot.com/spells:paladin) di tre magie di 2°, una di 3° e una di 5°. Si applicano i normali limiti del Paladino.
- I tre stili condividono la scelta con quelli del PHB. Combattere alla Cieca alimenta i sensi entro 3 m. Intercettazione si risolve nella reazione al colpo. Equipaggiamento e visibilità sono verificati al tavolo.
- Guerriero Benedetto mostra i due selettori solo nello stile scelto. I trucchetti della [lista del Chierico](https://dnd5e.wikidot.com/spells:cleric) dei tre manuali passano al libro come trucchetti del Paladino con Carisma. Al nuovo livello si può sostituirne uno. Il cambio di stile rimuove la concessione e conserva la selezione se si torna allo stile.
- Dal 3° Sfruttare il Potere Divino usa l’azione bonus, una carica condivisa di Incanalare Divinità e un uso proprio. Il massimo giornaliero sale da uno a due al 7° e a tre al 15°. Il livello massimo recuperabile dipende dalla competenza complessiva. Il selettore distingue gli slot ordinari da quelli del Patto quando entrambi sono recuperabili. Con una sola possibilità resta il comando diretto. L’operazione si annulla in blocco.
- Versatilità Marziale rimanda alla scelta di stile esistente al 4°, 8°, 12°, 16° e 19° livello. Il tavolo verifica quando avviene l’avanzamento. La scheda non tiene uno storico dei livelli.

[Prove di P8](../../test/paladinOptions.test.js) con soglie, multiclasse, CD, cambio di stile, risorse, riposi e Annulla.

## P9a · Gloria dal 3° al 7° livello

[Giuramento di Gloria](https://dnd5e.wikidot.com/paladin:glory), Tasha.

- Atleta Impareggiabile registra azione bonus, Incanalare Divinità e dieci minuti. Prove, carichi e salti si risolvono con la scheda del giocatore.
- Punizione Ispiratrice richiede danni effettivi di Punizione Divina. Attacchi verifica il totale di 2d8 più il livello da Paladino e la distanza di 9 m anche alla conferma. Può ricevere PF temporanei anche il bersaglio del colpo. Si risolve prima il danno, poi si tiene il valore maggiore dei PF temporanei. Annulla ripristina insieme danno, PF temporanei, slot, azione bonus e carica. Chi risolve l’attacco con i dadi fisici può registrare la sola spesa.
- Aura di Alacrità aumenta sempre di 3 m la velocità a piedi del Paladino. Con l’aura attiva sulla mappa, l’alleato deve iniziare il turno entro 1,5 m, o 3 m dal 18°, da una fonte non incapacitata. Uscire non toglie il beneficio in corso. Entrare a turno iniziato non lo concede. Più aure omonime non si sommano.

[Prove dei privilegi](../../test/paladinGlory.test.js) e [dell’attacco](../../test/pcAttackExecutionIntegration.test.js).

## P9b · Difesa Gloriosa

Dal 15° livello, [Difesa Gloriosa](https://dnd5e.wikidot.com/paladin:glory) protegge il Paladino o una creatura visibile entro 3 m, anche neutrale. L’avviso esclude il critico. Il bonus alla CA e gli usi per riposo lungo hanno minimo 1. La CA della scheda non cambia. Attacchi riusa il d20 già risolto. Con dadi fisici il GM può indicare il totale oppure scegliere l’esito. Se la CA non si può determinare, decide il tavolo.

Dopo la registrazione di un mancato, Attacchi e Boss offrono l’attacco con un’arma in portata. L’apertura mantiene il bersaglio e la stessa reazione. Il comando verifica di nuovo turno, identità della reazione, arma e distanza. Senza gittata in una vecchia scheda, il tavolo controlla la portata. Se la difesa si risolve a voce si può registrare la sola spesa.

[Avviso](../../test/reactionPrompt.test.js) e [sequenza completa con Annulla](../../test/pcAttackExecutionIntegration.test.js).

## P9c · Leggenda Vivente e riuso dei privilegi di 20° di Tasha

[Leggenda Vivente](https://dnd5e.wikidot.com/paladin:glory) e [Baluardo dei Mortali](https://dnd5e.wikidot.com/paladin:watchers) richiedono l’azione bonus, durano dieci round e si recuperano con il riposo lungo. Esaurito l’uso giornaliero, scheda e console offrono esplicitamente il costo di uno slot di 5°. La conferma ricontrolla la disponibilità e rifiuta il cambio di costo a finestra aperta. Annulla comprende risorsa e azione bonus.

Con Leggenda attiva, Attacchi consente di trasformare un mancato con arma in un colpo normale una volta in ciascun turno del Paladino. Il secondo esito di un TS fallito si registra nel promemoria spendendo la reazione. Per i TS al tavolo si può registrare la sola reazione nella capacità. Le prove di Carisma con vantaggio restano al giocatore.

[Durata, riposi e riuso](../../test/paladinCapstone.test.js), [attacchi](../../test/pcAttackExecutionIntegration.test.js) e [tiri salvezza](../../test/reminderResolutionCore.test.js).

## P9d · Incanalare Divinità delle Sentinelle

[Volontà della Sentinella](https://dnd5e.wikidot.com/paladin:watchers) include sempre il Paladino. Si selezionano solo le altre creature visibili entro 9 m, fino al modificatore di Carisma con minimo uno. Anche senza selezione si può proteggere il solo Paladino. Per dieci round i beneficiari vedono il vantaggio negli avvisi dei TS su Intelligenza, Saggezza e Carisma. La visibilità effettiva si conferma scegliendo sulla mappa. Accecato impedisce la scelta degli altri.

L’azione, l’uso condiviso e i benefici si annullano insieme. [Prove di selezione e TS](../../test/paladinWatchers.test.js). Per Abiurare Creature Extraplanari resta il [flusso di P5c](../../test/paladinTurning.test.js) con TS su Saggezza, udito obbligatorio ed effetto interrotto dal danno sul singolo bersaglio. Restano disponibili le reazioni.

Verifica nel VTT con un Paladino di 3°, uno di 20° e un Ladro 11 / Mago 9. Attivazione dalla scheda con il solo secondo Paladino selezionato, beneficio su entrambi e consumo di azione e risorsa sul primo.

## P9e · Aura della Sentinella

Il [privilegio di 7° livello](https://dnd5e.wikidot.com/paladin:watchers) indica sulla mappa 3 m, che diventano 9 m dal 18° da Paladino. Il cerchio si sospende per incapacità, anche derivata da altre condizioni, e ritorna al recupero. Non occorre riattivare la capacità.

Alla chiamata dell’iniziativa il Paladino sceglie chi beneficia insieme a lui del suo bonus di competenza. Il tracker riceve i totali già comprensivi del bonus. Il movimento successivo non modifica l’iniziativa. Rimossi i vecchi effetti continui che indicavano il bonus a tutti gli alleati nell’area, anche dopo il tiro.

[Prove di sospensione e pulizia](../../test/classFeatureAuraCore.test.js) e [soglie del raggio](../../test/paladinOathsFeatureRuntime.test.js).

## P9f · Punizione Solerte

Dal 15°, la [reazione delle Sentinelle](https://dnd5e.wikidot.com/paladin:watchers) si risolve nella scheda. Il GM conferma che il Paladino o una creatura visibile entro 9 m ha superato un TS su Intelligenza, Saggezza o Carisma. Seleziona chi ha imposto il tiro, anche a distanza maggiore, e indica la somma dei due d8.

Il sistema somma il modificatore di Carisma, applica le difese contro la forza e scala i PF temporanei prima dei PF. La reazione è spesa anche se il danno è nullo. Un solo Annulla ripristina la reazione e i PF. [Prove](../../test/paladinVigilant.test.js) e verifica nel VTT con due Paladini e un Ladro 11 / Mago 9.

## P9g · Baluardo dei Mortali

Il [privilegio di 20°](https://dnd5e.wikidot.com/paladin:watchers) attivo concede vista pura a 36 m. La console segnala il vantaggio contro aberrazioni, celestiali, elementali, folletti e immondi. Per tipi ignoti decide il tavolo.

Su un tiro per colpire a segno che infligge danni, contro qualsiasi tipo, puoi imporre un TS su Carisma. Un successo protegge dall’esilio per 24 ore. Se la creatura fallisce, indica se viene esiliata o se è già sul piano natale. Il registro conserva l’esito insieme al colpo. Annulla ripristina insieme danni e condizioni.

[Prova integrata](../../test/pcAttackExecutionIntegration.test.js). Nel VTT un elementale riceve il colpo, passa da 18 a 8 PF e diventa immune dopo il TS superato. Controllati anche raggio della vista pura, danni nulli, condizioni rimosse e costi di P9c.

## P10 · verifica conclusiva

| Fonte | Importate | Aggiunte | Meccaniche | Scelte | Ausili |
| --- | ---: | ---: | ---: | ---: | ---: |
| PHB | 32 | 0 | 28 | 2 | 2 |
| Xanathar | 12 | 0 | 10 | 2 | 0 |
| Tasha | 12 | 6 | 14 | 3 | 1 |
| Totale | 56 | 6 | 52 | 7 | 3 |

Le 62 voci del catalogo comprendono anche le opzioni e i raggruppamenti di Incanalare Divinità. Le sei aggiunte di Tasha sono tre stili, la lista ampliata, Sfruttare il Potere Divino e la sostituzione dello stile. Le voci meccaniche includono sia effetti automatici sia risorse, durate e risoluzioni assistite. L’aura delle Sentinelle è un ausilio perché il totale di iniziativa viene dal tavolo.

Eseguire `node scripts/audit-class2014.mjs paladino` e `npm run audit:phb`. Zero problemi nel catalogo esteso dei sette giuramenti e nei 4.277 confronti PHB. Il [test conclusivo](../../test/paladinCompletion.test.js) verifica 140 profili, inclusa l’importazione multiclasse e il passaggio da Sentinelle a Gloria e ritorno. [Progressione](../../test/paladinProgression.test.js), [opzioni](../../test/paladinOptions.test.js) e [privilegi di 20°](../../test/paladinCapstone.test.js) verificano le 70 concessioni dei giuramenti, le risorse e i riposi. Le decisioni affidate al tavolo sono raccolte nel [registro comune](Registro-revisione.md).
