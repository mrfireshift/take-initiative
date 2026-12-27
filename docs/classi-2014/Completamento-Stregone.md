# Stregone 2014 · audit e piano ST0–ST10

## ST0 · Stato alla partenza

Confrontati PHB 2014, Guida Omnicomprensiva di Xanathar e Calderone Omnicomprensivo di Tasha con il catalogo di Take Initiative. Escluse le versioni di prova e le regole 2024. Le fonti di confronto per [classe e Metamagia](https://dnd5e.wikidot.com/sorcerer), [lista base](https://dnd5e.wikidot.com/spells:sorcerer-core) e [opzioni di Tasha](https://www.nerdsandscoundrels.com/tashas-cauldron-of-everything-sorcerer/) distinguono i privilegi opzionali dalle aggiunte automatiche. Le due opzioni definitive di Metamagia sono Seeking Spell e Transmuted Spell. La variante UA omonima di Seeking Spell ha un effetto diverso ed è esclusa.

I dati importati comprendono 24 voci PHB, 21 di Xanathar e 11 di Tasha. Le 56 voci includono 15 voci comuni e 41 delle origini, comprese le alternative di Magia Divina. 26 voci hanno una funzione di esecuzione esplicita, di cui 14 gestiscono il solo consumo. La presenza di questa funzione non misura da sola la copertura. Per esempio Furia della Tempesta passa dal catalogo delle reazioni.

L’audit iniziale con `node scripts/audit-class2014.mjs stregone` segnala 35 verifiche da fare. Si tratta di Antenato Draconico, Resilienza Draconica, Bombardamento Magico e tutte le 32 voci dei supplementi ancora da classificare. Il conteggio esclude le opzioni assenti dal catalogo. Non indica 35 capacità inutilizzabili.

### Classe

- **Incantesimi e Origine Stregonesca**. La progressione degli slot è quella dell’incantatore pieno. Mancano la verifica della lista personale, i limiti di incantesimi conosciuti e trucchetti e l’ampliamento facoltativo di Tasha. Per il confronto sono state individuate 184 voci PHB e Xanathar e 21 aggiunte facoltative nel catalogo incantesimi.
- **Fonte di Magia e Ripristino Stregonesco**. Sono presenti creazione e conversione degli slot, punti e recupero manuale di quattro punti. Verificare che ogni conversione consumi una sola azione bonus, i limiti, la durata degli slot, il riposo breve automatico al 20° e Annulla.
- **Metamagia**. Otto opzioni PHB e soglie di scelta 3°, 10° e 17°. Il consumo dei punti è separato dal lancio. Mancano le due aggiunte di Tasha. Verificare le combinazioni consentite, il costo di Raddoppiato, l’origine del lancio, i tiri fisici e il talento Adepto di Metamagia.
- **Aumenti e privilegi opzionali**. Conservare le soglie. Versatilità Stregonesca e Guida Magica sono assenti. La prima riguarda le sostituzioni. La seconda può spendere un punto dopo una prova fallita al tavolo. Non occorre digitalizzare la prova.

### Origini

| Origine | Voci | Riscontro e lavoro necessario |
|---|---:|---|
| [Discendenza Draconica](https://dnd5e.wikidot.com/sorcerer:draconic-bloodline) | 5 | Legare l’antenato al danno e alla resistenza. Verificare CA e PF già inclusi nell’importazione, Ali e Presenza con concentrazione. |
| [Magia Selvaggia](https://dnd5e.wikidot.com/sorcerer:wild-magic) | 5 | Impulso e Onde hanno un flusso dedicato. Verificare innesco a discrezione del DM, ripristino, Piegare la Fortuna, Caos Controllato, Bombardamento e interazioni degli esiti. |
| [Anima Divina](https://dnd5e.wikidot.com/sorcerer:divine-soul) | 10 | Le cinque affinità sono scelte di catalogo. Manca il collegamento al libro per l’incantesimo gratuito e la lista del Chierico. Verificare Prescelto, Guarigione, Ali e Recupero. |
| [Magia delle Ombre](https://dnd5e.wikidot.com/sorcerer:shadow-magic) | 5 | Oscurità non compare tra le concessioni al 3°. Verificare la via a punti, la vista, Forza della Tomba, Segugio, Camminare e Forma d’Ombra. |
| [Stregoneria della Tempesta](https://dnd5e.wikidot.com/sorcerer:storm-sorcery) | 6 | Lingua e meteo restano al tavolo. Verificare volo breve, reazione, danno ad area, difese e volo condiviso. |
| [Mente Aberrante](https://dnd5e.wikidot.com/sorcerer:aberrant-mind) | 6 | Presenti 11 concessioni. Verificare sostituzioni e pagamento psionico, telepatia, difese e Implosione. Nel VTT Rivelazione della Carne mostra «Non disponibile». |
| [Anima Meccanica](https://dnd5e.wikidot.com/sorcerer:clockwork-soul) | 5 | Presenti 10 concessioni. Verificare sostituzioni, reazione, dadi di Bastione, Trance e ripartizione delle cure della Cavalleria. |

### Piano di completamento

| Lotto | Stato | Risultato atteso |
|---|---|---|
| ST0 | Completato | Soglie delle sette origini e incantesimi iniziali di Tasha. |
| ST1 | Completato | Lista, libro, limiti, ampliamento facoltativo e Versatilità. |
| ST2 | Aperto | Fonte di Magia, punti, Guida Magica, conversioni, riposi e Ripristino. |
| ST3 | Aperto | Dieci opzioni di Metamagia, scelte, talento e applicazione al lancio. |
| ST4 | Aperto | Discendenza Draconica. |
| ST5 | Aperto | Magia Selvaggia e tabella degli esiti. |
| ST6 | Aperto | Anima Divina. |
| ST7 | Aperto | Magia delle Ombre. |
| ST8 | Aperto | Stregoneria della Tempesta. |
| ST9 | Aperto | Mente Aberrante e Anima Meccanica, incluse le sostituzioni. |
| ST10 | Aperto | Copertura di tutte le voci, importazione, multiclasse e registro finale. |

[Prove di progressione](../../test/sorcererProgression.test.js) su 140 profili, con livelli da Mago fino al 20° complessivo. Verificate le soglie 1, 6, 14 e 18 e i singoli incantesimi concessi ai livelli 1, 3, 5, 7 e 9. Superati 124 test mirati e le due build. VTT 14/14 prima e dopo, con confronto di Mente Aberrante 20, Ombre 14 con Warlock 6 e Ladro 11 con Mago 9.

## ST1 · Incantesimi conosciuti, trucchetti e Versatilità

Il libro offre la [lista da Stregone](../../src/sorcererSpells.js) nei limiti del livello della classe. Alle 129 voci PHB e 55 di Xanathar si possono aggiungere 21 incantesimi con l’[opzione di Tasha](../../src/sorcererOptions.js). Versatilità Stregonesca è indipendente. La sostituzione di un trucchetto o di una scelta di Metamagia si effettua negli editor esistenti. Il DM verifica al tavolo il passaggio di livello.

L’editor tiene separati trucchetti e incantesimi conosciuti. Gli avvisi non cancellano scelte importate. Le concessioni di sottoclasse non occupano posti e un libro multiclasse conserva la classe di apprendimento. Le eccezioni delle singole origini sono previste nei lotti ST6–ST9.

[Prove del libro](../../test/sorcererSpells.test.js) incluse nei 188 test mirati superati. Riuscite entrambe le build. VTT 16/16 prima e 22/22 dopo. Mente Aberrante 20 esclude le concessioni già presenti. Ombre 2 con Warlock 18 può apprendere Individuazione del Magico e conserva la classe dopo il salvataggio, senza accedere a Passo Velato dalla lista da Stregone. La scheda del Ladro 11 con Mago 9 rimane invariata.
