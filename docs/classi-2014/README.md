# Capacità del Manuale del Giocatore 2014

[Audit e piano](Piano-classi-2014.md) · [Registro interattivo iniziale](Registro-classi-2014.html) · [Warlock](Audit-Warlock-2014.md)

I documenti e i dati iniziali fotografano il commit `6e7a4464`. Per misurare il codice corrente eseguire `npm run audit:phb` dalla radice. Per l’esportazione completa usare `node scripts/audit-phb2014.mjs --json`. Il programma termina con un errore se trova discrepanze. I conteggi per gruppo in `groups` misurano le opzioni contemporaneamente conservabili anche in deroga, non il numero di opzioni permesse dalle regole.

## Risultato dopo C0–C2 e W1–W4

| Perimetro PHB 2014 | Voci | Meccanica | Ausilio | Scelta | Solo scheda |
|---|---:|---:|---:|---:|---:|
| Tutte le classi | 440 | 167 | 76 | 31 | 166 |
| Warlock e tre patroni | 54 | 37 | 6 | 3 | 8 |
| Di cui suppliche | 32 | 23 | 4 | 0 | 5 |

Una meccanica può coprire solo parte della regola. Per esempio il pannello può registrare un lancio e spendere le risorse mentre il GM risolve gli effetti. Le 54 voci del Warlock nel PHB e le 54 suppliche disponibili sommando i tre manuali sono due conteggi diversi. Le suppliche sono 32 del PHB, 14 di Xanathar e 8 di Tasha.

### Cosa resta da fare

1. **Bersagli e scelte.** Per Catene di Carceri verificare il tipo di creatura e ricordare ogni bersaglio fino al riposo lungo. Per gli Arcani conservare la scelta esplicita di un solo incantesimo per livello anche nelle schede multiclasse. Verificare che un cambio con Versatilità Occulta non restituisca l’uso.
2. **Patti e suppliche PHB.** Restano descrittive Influenza Seducente, Occhi del Custode delle Rune, Sguardo delle Due Menti, Tutt’Uno con le Ombre e Vista Stregata. Per Deflagrazione Respingente verificare il movimento di ogni bersaglio colpito.
3. **Altre tre voci PHB descrittive.** Aumento dei Punteggi di Caratteristica, Benedizione dell’Oscuro e Mente Risvegliata. Per i privilegi narrativi indicare cosa risolve il tavolo.
4. **Tasha.** Collegare i nomi annotati ai token, verificare i bersagli di Inviare, gestire le reazioni e gli effetti sul famiglio. Oggi Dono del Protettore ha una riserva condivisa e il GM corregge i PF. Le opzioni sono indipendenti e il consenso del DM resta al tavolo.

## Avanzamento

- **C0.** La scheda indica dove si applicano gli effetti. Il registro e la scheda usano le stesse regole di classificazione in `src/phbCoverage.js`. Per i testi assenti resta il rimando al pacchetto privato. Verifiche in `test/phbCoverage.test.js`.
- **C1.** In Modifica → Capacità, ogni gruppo interessato mostra selezioni, limite e prerequisiti mancanti. Il numero dipende dal livello di classe. I controlli lasciano salvare deroghe del GM. Le suppliche contano anche Xanathar. Prove in `test/classChoiceCore.test.js`.
- **C2.** Gli otto terreni del Circolo della Terra concedono le coppie di incantesimi al 3°, 5°, 7° e 9° livello secondo le [regole del 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#CircleoftheLand). Il libro e la scheda seguono la scelta senza scrivere sulla lista manuale. Prove in `test/landCircleSpells.test.js`.
- **W1.** Tasha aggiunge otto suppliche, il Talismano, la lista facoltativa di 20 incantesimi e il promemoria di Versatilità Occulta. Le scelte restano del giocatore. La scheda suggerisce le magie del Genio secondo il tipo scelto. Patto, Protezione, Legame e Dono del Protettore hanno contatori indipendenti. Mente Occulta entra nel promemoria di concentrazione. Vista del Diavolo funziona sulla mappa anche tramite Adepto Occulto. Prove in `test/warlockTasha.test.js` e `test/featBorrowedOptions.test.js`.
- **W1, lancio delle suppliche.** Per le 19 suppliche del [Manuale 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#EldritchInvocations), tre di Xanathar e due di Tasha, il pulsante Lancia apre il pannello al livello previsto. Sette spendono insieme l’uso e lo slot del Patto, tre consumano solo un uso. Il giocatore controlla ancora il tipo e lo storico dei bersagli di Catene di Carceri, i firmatari del Tomo e gli effetti non gestiti dal singolo incantesimo. Prove in `test/warlockSpells.test.js`.
- **W2.** Gli Arcani di 6°, 7°, 8° e 9° hanno un uso separato ciascuno e conservano anche il totale delle vecchie schede. Il GM sceglie dal libro solo la magia appresa per quel livello. In una scheda con usi già spesi il vecchio totale non permette di ricostruire quali fossero. Si possono allineare i contatori a mano oppure attendere il prossimo riposo lungo. Maestro dell’Occulto recupera solo gli slot del Patto su conferma del minuto trascorso. Fortuna dell’Oscuro ha un uso per riposo breve o lungo, il d10 resta al tavolo. Prove in `test/warlockArcana.test.js`.
- **W3.** In Modifica → Attacchi indica l’unica arma del [Patto della Lama](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Warlock). La console supera le difese non magiche e propone Succhiavita solo su quell’arma finché il patto è attivo. Lama Assetata ricorda i due attacchi, da registrare singolarmente. La console calcola la gittata di Lancia Occulta anche con Cecchino Magico. Il GM controlla la distanza, il legame e la scomparsa dell’arma. Prove in `test/pcAttackMagicWeapon.test.js`.
- **W4.** In Modifica → Incantesimi il Tomo conserva tre trucchetti (Carisma in console), due rituali iniziali con Libro degli Antichi Segreti e le trascrizioni consentite dal livello. Tempi e costi sono indicati, il GM li registra. I rituali trascritti non consumano slot. Nelle schede multiclasse indica quali rituali conosci come warlock. La Catena concede Trova famiglio anche come rituale. I nomi del famiglio, del portatore e delle due pagine separate di Tasha appaiono in Capacità. Voce del Signore delle Catene segue il famiglio indicato. Il tavolo verifica possesso, distanze e piano. Le scelte inattive rimangono salvate. Prove in `test/warlockPact.test.js` e `test/pcAttackMagicWeapon.test.js`.
