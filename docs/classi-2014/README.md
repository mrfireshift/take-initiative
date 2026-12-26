# Capacità del Manuale del Giocatore 2014

[Audit e piano](Piano-classi-2014.md) · [Revisione e dubbi finali](Registro-revisione.md) · [Registro interattivo iniziale](Registro-classi-2014.html) · [Warlock](Audit-Warlock-2014.md)

I documenti e i dati iniziali fotografano il commit `6e7a4464`. Per misurare il codice corrente eseguire `npm run audit:phb` dalla radice. Per l’esportazione completa usare `node scripts/audit-phb2014.mjs --json`. Il programma termina con un errore se trova discrepanze. I conteggi per gruppo in `groups` misurano le opzioni contemporaneamente conservabili anche in deroga, non il numero di opzioni permesse dalle regole.

## Scheda personaggio · revisione del 22 dicembre 2026

Le istruzioni di interfaccia nei resoconti precedenti descrivono le prove di quei lotti. Per le dodici classi e il Ranger Revised vale ora questo criterio. In **Modifica** si chiede una scelta quando cambia un’azione, una risorsa, il libro, un valore della scheda o un effetto che Take Initiative gestisce. Le competenze nelle abilità, le lingue, i giochi e gli strumenti restano al tavolo. Le schede esistenti conservano le annotazioni già salvate.

- **Capacità** riepiloga specie, dono, classi e talenti. Le indicazioni operative accompagnano la capacità interessata e fanno da testo breve se manca la descrizione. I comandi per gli effetti in corso compaiono solo mentre servono.
- **Ladro e Bardo** conservano le descrizioni della Maestria. Colpo di Fortuna e Abilità Psicorinforzata si usano dalle rispettive capacità. Per la seconda, il comando di spesa compare solo quando il dado recupera la prova.
- **Guerriero, Barbaro e Monaco** conservano fra l’altro stili, trucchetto dell’Arciere Arcano, tiri salvezza, armatura, armi del Kensei, ki e Furia Divina. L’aumento dei punteggi si apre su richiesta in Statistiche.
- **Ranger e Ranger Revised** conservano nemici, stirpi, terreni e trucchetti che intervengono nei calcoli o nel libro. **Warlock e Druido** conservano le scelte di patto, suppliche e terreno del circolo.

[Prove di regressione della scheda](../../test/classSheetChoices.test.js)

## Risultato dopo C0–C2, W1–W11, M0–M10, G1–G10, BA1–BA10, L0–L10, R0–R12 e P0–P6

| Perimetro PHB 2014 | Voci | Meccanica | Ausilio | Scelta | Solo scheda |
|---|---:|---:|---:|---:|---:|
| Tutte le classi | 440 | 293 | 52 | 33 | 62 |
| Barbaro e due cammini | 32 | 26 | 2 | 4 | 0 |
| Guerriero e tre archetipi | 46 | 41 | 1 | 4 | 0 |
| Ladro e tre archetipi | 28 | 22 | 5 | 1 | 0 |
| Monaco e tre tradizioni | 49 | 41 | 4 | 4 | 0 |
| Paladino e tre giuramenti | 32 | 28 | 2 | 2 | 0 |
| Ranger e due archetipi | 36 | 27 | 2 | 7 | 0 |
| Warlock e tre patroni | 54 | 44 | 7 | 3 | 0 |
| Di cui suppliche | 32 | 28 | 4 | 0 | 0 |

Una meccanica può coprire solo parte della regola. Per esempio il pannello può registrare un lancio e spendere le risorse mentre il GM risolve gli effetti. Le 54 voci del Warlock nel PHB e le 54 suppliche disponibili sommando i tre manuali sono due conteggi diversi. Le suppliche sono 32 del PHB, 14 di Xanathar e 8 di Tasha.

### Chierico · CH0 completato

L’[audit e piano CH0–CH10](Completamento-Chierico.md) confronta dodici domini e 120 concessioni. CH0 rileva un incantesimo errato nel Dominio della Tomba. Il Santuario alternativo del tavolo è contato a parte.

### Bardo · BD0–BD10 completati

L’[audit del Bardo e il piano BD0–BD10](Completamento-Bardo.md) distinguono le 46 voci importate e le tre opzioni di classe di Tasha. BD10 verifica tutte le 49 voci senza anomalie. I sette collegi sono provati dal 1° al 20° livello. BD1 collega Ispirazione all’azione bonus e il recupero a riserva vuota al tiro di iniziativa. BD2 integra Segreti Magici e rituali nel libro condiviso. BD3 collega il Canto al riposo del gruppo e Controfascino ai TS pertinenti. BD4a verifica Parole Taglienti e Abilità Impareggiabile. BD4b integra il dado del Valore per la CA. BD4c collega Magia da Battaglia al lancio e all’attacco bonus. BD5a applica i PF temporanei del Manto e separa le reazioni individuali. BD5b gestisce i fallimenti e la fine del fascino di Esibizione Estasiante. BD5c collega il Manto di Maestà a Comando e concentrazione. BD5d verifica il TS di Maestà Inviolabile e lo svantaggio nel turno successivo. BD6a applica il movimento delle Spade con l’azione Attacco. BD6b limita i Virtuosismi al turno e gestisce il d6 gratuito del Maestro. BD6c collega la CA, la spinta e la seconda creatura al dado. BD7a verifica l’uso delle Lame Psichiche nel round. BD7b distingue TS e interruzioni dei due effetti segreti. BD7c separa cattura e uso dell’ombra. BD8a integra le tre opzioni di Tasha. BD8b gestisce il Granello alla spesa del dado. BD8c integra Compimento e Crescendo. BD8d collega Creazione Animata a una sola pedina. BD8e applica la forma temporanea. BD8f inserisce l’oggetto dopo il Bardo. BD8g gestisce ordini e Schivata. BD8h integra la Danza. BD9a collega Parole Inquietanti ai TS. BD9b gestisce i destinatari e gli slot di Linguaggio Universale. BD9c collega Ispirazione Contagiosa al dado usato.

### Paladino · P0–P10 completati

Il [piano del Paladino](Completamento-Paladino.md) comprende sette giuramenti e 70 concessioni di incantesimi. P1a collega Percezione del Divino a un rapporto riservato al GM. P1b–P1d gestiscono le cure, l’immunità alle malattie e la rimozione selettiva degli effetti. P2 collega punizioni, slot del Patto, stili e conteggio degli attacchi. P3a unifica gli usi di Incanalare Divinità per Paladino e Chierico. P3b propone gli incantesimi preparabili al livello da Paladino. P3c separa i limiti e i rituali nei libri condivisi. P4 applica le aure ai tiri salvezza e alla paura. P5a collega Arma Consacrata agli attacchi e Aura di Devozione al fascino. P5b–P5d completano Devozione, compresa la gestione dei bersagli scacciati. P6a–P6d coprono il Giuramento degli Antichi. P6e–P6i completano Vendetta. P7 copre Conquista e Redenzione, fino al tracciamento per creatura di Emissario di Redenzione. P8 aggiunge le opzioni facoltative di Tasha, compresi i trucchetti di Guerriero Benedetto e il recupero degli slot. P9a–P9g completano Gloria e Sentinelle, compreso il riuso dei privilegi di 20° con uno slot di 5°. P10 verifica le 62 voci del catalogo e i 140 profili.

### Ranger Revised · UA 2016

[Audit e piano RR0–RR10](Completamento-Ranger-Revised.md) per la variante di Curse of Strahd, separata dai conteggi PHB.

### Ranger · R0–R12 completati

Il [piano del Ranger](Completamento-Ranger.md) copre sette archetipi. R1–R4 integrano esplorazione, combattimento e incantesimi. R5–R6 completano Cacciatore e Signore delle Bestie del PHB. R7–R8 coprono Cacciatore delle Tenebre, Viandante dell’Orizzonte e Uccisore di Mostri di Xanathar. R9a–R9b aggiungono Esploratore Esperto e Instancabile. R9c–R9d integrano gli stili opzionali e Consapevolezza Primeva. R9e–R9f completano le sostituzioni opzionali con Velo della Natura e Avversario Prescelto. R10a introduce il Compagno Primordiale. R10b distingue gli ordini del compagno PHB da quelli della bestia di Tasha. R10c1–R10c2 applicano Colpo Vincolante e Carica. R10c3 integra Sorvolo e la scelta dell’andatura. R10d gestisce morte e ritorno in vita della bestia. R10e chiude il Compagno Primordiale con il cambio di mappa e la sostituzione al riposo lungo. R11a–R11b integrano le prove di Carisma, Colpi Terribili e Scambio Seducente. R11c–R11d chiudono il Viandante Fatato con i lanci gratuiti, la concentrazione e il passeggero. R11e–R11f collegano danni e movimento di Sciame Riunito a un uso condiviso. R11g–R11h completano il Custode degli Sciami con volo, resistenza e teletrasporto. R12 chiude il catalogo esteso con 69 meccaniche, 10 scelte e 5 ausili. Verificati 7 archetipi, 84 voci e 140 profili.

### Ladro · L0–L10 completati

Il [piano del Ladro](Completamento-Ladro.md) copre i nove archetipi. L1 integra Maestria anche per il Bardo, Survivalista, Dote Affidabile e Gergo Ladresco. L2a controlla l’arma e i dadi di Attacco Furtivo. L2b integra Mira Stabile, Azione Scaltra e Maestro di Tattiche. L3a collega le difese ai sensi, alle reazioni e alle console. L3b integra Colpo di Fortuna. L4a integra Mani Veloci, salti, scalata e Furtività Suprema. L4b aggiunge il secondo turno del Furfante. L5 integra Assassinare e Colpo Mortale. L6a integra Mano Magica, Ingannatore Versatile e Imboscata Magica. L6b1 collega il furto al libro e alla console. L6b2 completa Ladro di Incantesimi nel pannello di lancio. L7a integra Combattimento Intuitivo e Individuare il Punto Debole. L7b integra le prove e i sensi dell’Indagatore. L7c integra Fuorviare. L7d completa il Pianificatore. L8a collega movimento e iniziativa dell’Esploratore. L8b offre Schermagliatore al GM. L8c applica automaticamente Maestro di Imboscate. L8d aggiunge Colpo Improvviso. L8e e L8f integrano il duello e Manovra Elegante dello Spadaccino. L8g e L8h completano Spavalderia. L9a–L9c integrano competenze, pegni e tiri salvezza del Fantasma. L9d integra i Lamenti dalla Tomba negli attacchi. L9e e L9f integrano Cammino Fantasma e il terreno difficile. L9g e L9h integrano riserva, prove, Sussurri e Velo della Lama Spirituale. L9i–L9k integrano Lame Psichiche e poteri offensivi e di movimento. L9l conserva i pegni nell’archivio del personaggio. L10 completa il controllo di 64 voci senza residui di sola scheda. Nove archetipi e 180 profili verificati.

### Barbaro · BA1–BA10 completati

Il [piano del Barbaro](Completamento-Barbaro.md) copre i sette cammini. BA1–BA4 coprono la classe base, compresi equipaggiamento, Ira, attacchi, iniziativa, sopravvivenza e progressione. BA5 completa i quattro privilegi del Berserker. BA6 copre rituali, aure, azioni bonus, aspetti e volo del Combattente Totemico. BA7 completa i tre cammini di Xanathar, inclusi la protezione degli antenati, le aure dei tre ambienti e i tiri contro morte dello Zelota. BA8 aggiunge le due opzioni di classe di Tasha. BA9a1 genera Morso, Artigli e Coda secondo la forma attiva. BA9a2 risolve la reazione della Coda e gli adattamenti di Anima Bestiale. BA9a3 controlla i beneficiari e gli usi di Chiamata alla Caccia. BA9a4 completa la Bestia con Furia Contagiosa. BA9b1 aggiunge Consapevolezza Magica. BA9b2 gestisce la scelta tra beneficio a tempo e recupero di uno slot. BA9b3 applica il d3 al totale delle prove e al tiro per colpire. BA9b4 risolve i TS e i danni degli esiti 1 e 8. BA9b5 collega il movimento e lo scoppio agli esiti 2 e 3. BA9b6 rende disponibile il lancio dell’arma infusa. BA9b7 risolve i danni di Ritorsione della Forza. BA9b8 applica la CA delle Luci e i costi dei Rampicanti. BA9b9 gestisce il doppio tiro di Impeto Controllato. BA9b10 sostituisce l’Impeto con una reazione. BA9b11 segnala la reazione dopo i danni e accanto ai TS. BA10 verifica i 140 profili. Tra le 76 voci ci sono 62 meccaniche, 11 scelte e 3 ausili. Per il dettaglio eseguire `node scripts/audit-class2014.mjs barbaro --json`.

### Guerriero · G1–G10 completati

Il [piano del Guerriero](Completamento-Guerriero.md) copre gli otto archetipi e le opzioni di Tasha. Su 160 profili, 123 voci verificate nelle tre fonti, di cui 93 con meccaniche, 27 scelte e 3 ausili. Per il dettaglio eseguire `node scripts/audit-class2014.mjs guerriero --json`.

### Warlock · stato corrente

Il [piano W6–W11](Completamento-Warlock.md) descrive i comandi e i controlli manuali per Arcani, benefici di classe, patti, suppliche e Adepto Occulto. Il [registro di Xanathar e Tasha](Audit-Warlock-espansioni.md) copre i quattro patroni, le suppliche e le opzioni aggiuntive.

Il Warlock non ha più voci PHB limitate alla scheda. Restano al tavolo le decisioni narrative, gli inneschi non osservabili, la verifica delle deroghe, la geometria degli spostamenti e parte della gestione del famiglio. Occorre ancora confrontare i testi integrali delle espansioni non disponibili e fare la prova in stanza prima di pubblicare su Owlbear.

### Monaco · M0–M10 completati

L’[audit del Monaco](Audit-Monaco-2014.md) confronta 49 voci PHB, 17 di Xanathar e 13 di Tasha su otto tradizioni. Il PHB conta ora 41 meccaniche, 4 ausili, 4 scelte e nessuna voce di sola scheda. M9a aggiunge separatamente le quattro opzioni di Tasha. Il catalogo del Monaco comprende così 83 voci.

Il [piano M0–M10](Completamento-Monaco.md) descrive come configurare equipaggiamento e attacchi, usare il ki e registrare le alternative dell’azione bonus. M4 copre le difese, la presa e il rilancio dei proiettili. M5 integra la Via della Mano Aperta. M6 collega la Via dell’Ombra al pannello incantesimi e alla mappa. M7a collega le 12 discipline magiche a scelte, ki e lancio. M7b completa le altre cinque discipline. M8 copre i privilegi superiori. M9 e M10 chiudono le cinque tradizioni delle espansioni e le quattro opzioni. Sulle tre fonti risultano 69 meccaniche, 8 ausili e 6 scelte. Per ripetere i controlli eseguire `node scripts/audit-monk2014.mjs` e `node --test test/monkAudit.test.js`.

## Avanzamento storico

- **C0.** La scheda indica dove si applicano gli effetti. Il registro e la scheda usano le stesse regole di classificazione in `src/phbCoverage.js`. Per i testi assenti resta il rimando al pacchetto privato. Verifiche in `test/phbCoverage.test.js`.
- **C1.** In Modifica → Capacità, ogni gruppo interessato mostra selezioni, limite e prerequisiti mancanti. Il numero dipende dal livello di classe. I controlli lasciano salvare deroghe del GM. Le suppliche contano anche Xanathar. Prove in `test/classChoiceCore.test.js`.
- **C2.** Gli otto terreni del Circolo della Terra concedono le coppie di incantesimi al 3°, 5°, 7° e 9° livello secondo le [regole del 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#CircleoftheLand). Il libro e la scheda seguono la scelta senza scrivere sulla lista manuale. Prove in `test/landCircleSpells.test.js`.
- **W1.** Tasha aggiunge otto suppliche, il Talismano, la lista facoltativa di 20 incantesimi e il promemoria di Versatilità Occulta. Le scelte restano del giocatore. La scheda suggerisce le magie del Genio secondo il tipo scelto. Patto, Protezione, Legame e Dono del Protettore hanno contatori indipendenti. Mente Occulta entra nel promemoria di concentrazione. Vista del Diavolo funziona sulla mappa anche tramite Adepto Occulto. Prove in `test/warlockTasha.test.js` e `test/featBorrowedOptions.test.js`.
- **W1, lancio delle suppliche.** Per le 19 suppliche del [Manuale 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#EldritchInvocations), tre di Xanathar e due di Tasha, il pulsante Lancia apre il pannello al livello previsto. Sette spendono insieme l’uso e lo slot del Patto, tre consumano solo un uso. Il giocatore controlla ancora il tipo e lo storico dei bersagli di Catene di Carceri, i firmatari del Tomo e gli effetti non gestiti dal singolo incantesimo. Prove in `test/warlockSpells.test.js`.
- **W2.** Gli Arcani di 6°, 7°, 8° e 9° hanno un uso separato ciascuno e conservano anche il totale delle vecchie schede. Il GM sceglie dal libro solo la magia appresa per quel livello. In una scheda con usi già spesi il vecchio totale non permette di ricostruire quali fossero. Si possono allineare i contatori a mano oppure attendere il prossimo riposo lungo. Maestro dell’Occulto recupera solo gli slot del Patto su conferma del minuto trascorso. Fortuna dell’Oscuro ha un uso per riposo breve o lungo, il d10 resta al tavolo. Prove in `test/warlockArcana.test.js`.
- **W3.** In Modifica → Attacchi indica l’unica arma del [Patto della Lama](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Warlock). La console supera le difese non magiche e propone Succhiavita solo su quell’arma finché il patto è attivo. Lama Assetata ricorda i due attacchi, da registrare singolarmente. La console calcola la gittata di Lancia Occulta anche con Cecchino Magico. Il GM controlla la distanza, il legame e la scomparsa dell’arma. Prove in `test/pcAttackMagicWeapon.test.js`.
- **W4.** In Modifica → Incantesimi il Tomo conserva tre trucchetti (Carisma in console), due rituali iniziali con Libro degli Antichi Segreti e le trascrizioni consentite dal livello. Tempi e costi sono indicati, il GM li registra. I rituali trascritti non consumano slot. Nelle schede multiclasse indica quali rituali conosci come warlock. La Catena concede Trova famiglio anche come rituale. I nomi del famiglio, del portatore e delle due pagine separate di Tasha appaiono in Capacità. Voce del Signore delle Catene segue il famiglio indicato. Il tavolo verifica possesso, distanze e piano. Le scelte inattive rimangono salvate. Prove in `test/warlockPact.test.js` e `test/pcAttackMagicWeapon.test.js`.
- **W5.** Il pannello verifica i 90 m di Lancia Occulta (180 m con Cecchino Magico) in selezione e al lancio, come controllato in `test/spellCasterRange.test.js`. In Statistiche, Influenza Seducente calcola Inganno e Persuasione con una sola competenza. Occhi del Custode delle Rune indica la capacità di leggere tutte le scritture, senza tradurre il contenuto. Vista Stregata misura i 9 m per il GM su una creatura selezionata. Il GM controlla la linea di vista e la vera forma. Sguardo delle Due Menti applica al warlock uno stato fino a fine turno successivo. Scegli al tavolo l’umanoide consenziente, poi usa Rinnova con un’azione da W8. Tutt’Uno con le Ombre applica Invisibile e termina con un attacco registrato, anche mancato. Il tavolo verifica luce, movimento, azioni e reazioni fuori console. Nessuna modifica alla visione della mappa. Prove in `test/warlockInvocations.test.js` e `test/classInvisibilityEndsOnAttack.test.js`.
