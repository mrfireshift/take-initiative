# Piano di automazione degli incantesimi

Verifica del **22 ottobre 2026**, sul codice dopo il libro degli incantesimi e
gli slot (commit `932c079`) e con la registrazione dei lanci descritta nella
sezione 2. Riparte dall'[audit del 14 settembre](AUDIT_AUTOMAZIONE_INCANTESIMI.md)
e dalla sua [matrice semantica](../data/spell-implementation-status.json),
li aggiorna con il lavoro di ottobre e risponde a due domande:

1. quali incantesimi del catalogo il plugin può ancora automatizzare, e come;
2. come registrare l'uso di **qualunque** incantesimo nel sistema a slot,
   anche di quelli che non si automatizzano.

La seconda è risolta (sezione 2). La prima è un piano a lotti: i lotti L1–L4
sono fatti (sezioni 5.1 e 5.2), L5+ procede una capacità per volta (sezione 5.3,
CAP-LINK, CAP-HP-BRANCH, CAP-CLEANSE, CAP-RESOURCE, CAP-REACTION, CAP-TEMP, CAP-STABILIZE, CAP-TERRAIN, CAP-MULTIAREA, CAP-TELEPORT, CAP-STRUCTURE e CAP-ORIGIN fatte, con sei capacità singole). Chi lavora a
un lotto parte dalle note pratiche della sezione 8.

Il perimetro è quello di sempre: un **tracker assistito**. Dadi, linea di
vista, immunità finali e decisioni narrative restano al tavolo; il plugin
registra, propone i dadi, applica danni, cure, condizioni e durate che il GM
conferma.

## 1. In breve

| Categoria | Incantesimi | Che cosa fa oggi il plugin |
| --- | ---: | --- |
| Automatizzati | 314 | Lancio e risoluzione assistiti: pannello, console ad area o console attacchi. |
| Tracciati, nessuna automazione utile | 112 | Pill con durata e concentrazione; informazioni, evocazioni e ambiente al tavolo. |
| Solo registrazione, nessuna automazione utile | 34 | Istantanei di utilità: lo slot e il registro di combattimento. |
| **Pronti: bastano i dati** | **0** | Si lanciano e registrano; l'automazione richiede soltanto dati e test. |
| **Dopo una capacità condivisa** | **4** | Si lanciano e registrano; serve prima una capacità del motore. |
| Su misura | 12 | Si lanciano e registrano; lo stato è troppo specifico per un'automazione generica. |
| Da verificare | 1 | Resta da definire il perimetro di Imprigionare. |
| **Totale** | **477** | **Tutti lanciabili dal libro, dalle azioni rapide e dal pannello, con il loro slot.** |

Il lavoro di automazione residuo è di **16 incantesimi** (4 + 12) più Imprigionare da
verificare, contro i 152 di settembre: nel frattempo la console attacchi ha
chiuso 17 trucchetti, Prigione Mentale è stata completata, i lotti L1–L4
hanno chiuso altri 50 incantesimi, CAP-LINK altri 8, CAP-HP-BRANCH altri 5, CAP-CLEANSE altri 4, CAP-RESOURCE altri 5, CAP-REACTION altri 6, CAP-TEMP altri 5, CAP-STABILIZE altri 6, tre capacità singole altri 3, CAP-TERRAIN altri 4, CAP-MULTIAREA altri 2, CAP-TELEPORT altri 4, CAP-STRUCTURE altri 3, CAP-ORIGIN altri 4, altre tre capacità singole (CAP-RELATION, CAP-ALLOCATION, CAP-CARRIAGE) altri 3 e CAP-MAXHP altri 4.

Ordine consigliato, dal più sicuro al più costoso:

| Lotto | Incantesimi | Contenuto | Tocca i PF |
| --- | ---: | --- | --- |
| L1 ✓ | 17 | Benefici passivi e un'aura (fatto il 22 ottobre) | Solo le difese di 3 incantesimi, nelle console attacchi e boss |
| L2 ✓ | 14 | Cure, TS con danno, condizioni che finiscono al danno, TS ripetuti (fatto il 22 ottobre) | Sì, dal comando ad area esistente |
| L3 ✓ | 12 | Zone e aree persistenti, due azioni ad area ripetibili (fatto il 22 ottobre) | Sì, dai percorsi di zona e azioni attive esistenti |
| L4 ✓ | 7 | Incantesimi d'attacco nella console attacchi, con il loro slot (fatto il 22 ottobre) | Sì, dalla console attacchi; Tocco del vampiro cura il caster |
| L5+ | 8 | Una capacità condivisa per volta (sezione 5.3); CAP-LINK fatta il 22 ottobre, CAP-HP-BRANCH e CAP-CLEANSE il 23, CAP-RESOURCE e il lotto 1 di CAP-REACTION il 28, il lotto 2 il 31, CAP-TEMP tra il 31 ottobre e il 3 novembre, CAP-STABILIZE, tre capacità singole e CAP-TERRAIN il 3 novembre, CAP-MULTIAREA, Minuscole meteore e CAP-TELEPORT il 6 novembre, CAP-STRUCTURE il 7, CAP-ORIGIN, CAP-RELATION, CAP-ALLOCATION e CAP-CARRIAGE l'11 | Spesso |

## 2. Registrare il lancio di qualunque incantesimo (fatto)

Fino al 21 ottobre 84 incantesimi non si potevano lanciare: il libro li
mostrava come «Solo riferimento» e il pannello li escludeva. Erano gli
istantanei senza area né tracciamento: Controincantesimo, Cura ferite,
Desiderio, Dardo incantato, Rinascita, Identificare… Per loro lo slot si
scalava soltanto a mano dai pallini.

Ora **ogni incantesimo del catalogo si lancia** dalla scheda, dal menu 🪄
della card, dalle azioni rapide ⚡ e dal pannello incantesimi. Per quelli che
il plugin non automatizza (75 dopo il lotto L2) il lancio è una
**registrazione**:

- un solo comando spende ciò che il lancio costa (lo slot del livello
  scelto, la Magia del Patto al suo livello, un uso dell'azione rapida), con
  la sua voce in History e il suo Undo;
- il registro di combattimento mostra «Incantesimo: X», il livello dello
  slot, **Speso: slot di N° livello** ed **Effetti: risolti al tavolo**;
- nessuna pill fittizia sui bersagli; i bersagli sono facoltativi e, se il
  GM ne seleziona, finiscono nel registro con il loro nome;
- un lancio che non spende nulla (trucchetto, mostro senza classi,
  **Senza slot** per un rituale) non cambia nulla e non ha voce History:
  va soltanto nel registro di combattimento;
- se l'incantesimo ha un'animazione Embers, ne parte la parte istantanea.

Dalla scheda il pulsante registra subito (slot del livello base, bersagli
selezionati); ⚙ apre il pannello per scegliere lo slot superiore, il Patto o
**Senza slot** e i bersagli: il pulsante si chiama **Registra lancio**. Dal
menu 🪄 un lancio registrato mostra un avviso con lo slot speso, perché sulla
mappa non cambia nulla. Un trucchetto d'attacco (Dardo di fuoco…) apre la
console attacchi quando la card ha un'azione Trucchetto, come già faceva la
scheda; altrimenti se ne registra il lancio. Dal 5 novembre l'azione non serve
più: la console la costruisce dal libro ([P4 del polishing](PIANO_POLISH_INCANTESIMI.md)).

Anche i lanci automatizzati guadagnano qualcosa: la causalità di ogni lancio
(pannello, console ad area, azioni rapide) riporta ciò che ha speso, e i lanci
ad area riportano il livello dello slot, che prima mancava. Nel pannello,
«Spendi: Patto» lancia ora l'incantesimo al livello dello slot del Patto,
come già facevano le azioni rapide.

Dove sta nel codice:

- `isSpellCastRecordOnly` e `getRecordOnlySpellOptions` in
  `src/spells-srd.js`: sono gli incantesimi né tracciati né risolti dal
  comando ad area (popover o set delle cure); quando un lotto ne automatizza
  uno (per esempio Cura ferite nel set delle cure) esce da solo dalla
  registrazione;
- `src/spellCastRecordCore.js` (puro) e `src/spellCastRecord.js`: causalità,
  comando e scrittura nel registro; `executeSpellApplication` vi delega quando
  la richiesta è `recordOnly`, quindi il compositore di buff continua a
  creare le sue pill;
- il contratto del pannello (`execution.recordOnly`, bersagli facoltativi,
  «Registra lancio»), il piano delle azioni rapide e il catalogo del pannello
  (terza fonte `cast-record`);
- test: `test/spellCastRecord.test.js`, i casi reali con coordinatore,
  History, Undo e registro in `test/spellSlotSpendUndo.test.js`, il pannello
  in `test/spellUnifiedPanelController.test.js`.

## 3. Che cosa è cambiato dal 14 settembre

- **Il blocco sugli attacchi è risolto.** L'audit segnalava che
  `getSpellAttackResolution` aggiungeva il danno differito di Freccia acida a
  Tocco gelido, Raggio di gelo e Dardo tracciante: ora il rider appartiene
  soltanto a Freccia acida (`src/spellAttackResolutionCore.js`). Gli
  incantesimi d'attacco non sono più bloccati.
- **La console attacchi dei PG** registra 25 trucchetti con tiro per colpire,
  TS, arma o area, scalati sul livello del personaggio, con le pill dal
  catalogo incantesimi. Ne chiude 17 che l'audit dava incompleti: Fiotto
  acido, Tocco gelido, Deflagrazione occulta, Dardo di fuoco, Spruzzo
  velenoso, Produrre fiamma, Raggio di gelo, Fiamma sacra, Stretta folgorante,
  Beffa crudele, Ferocia Primordiale, Infestazione, Morsa del Gelo, Rintocco
  dei Morti, Lama Verdefiamma, Lenza Elettrizzante, Frusta di Spine. Lama
  Roboante resta parziale: manca l'avviso automatico quando il bersaglio si
  muove.
- **Prigione Mentale** è completa: TS, 5d10 psichici, pill dei sensi e
  risoluzione dell'attraversamento da 10d10.
- **Slot**: scheda, pallini, riposi, Fonte di Magia, Punizioni e costo delle
  azioni rapide (fasi 2a–2e). La registrazione della sezione 2 li estende a
  tutto il catalogo.

Le altre classificazioni dell'audit restano valide e sono riprese qui.

## 4. Come leggere le categorie

- **Pronti: bastano i dati.** La primitiva esiste e un incantesimo simile la
  usa già; servono dati nei registri del catalogo e test di famiglia.
  Esempio: Inaridire era un TS discreto con danno, come Scheggia della Mente,
  e il lotto L2 l'ha chiuso con i soli dati.
- **Dopo una capacità condivisa.** Manca un pezzo del motore usato da più
  incantesimi (sigla CAP-…). Si costruisce una volta, con i suoi test, e poi
  la famiglia si completa con i dati.
- **Su misura.** Metamorfosi, Campo anti-magia, Fermare il tempo…: lo stato
  della creatura o del mondo è troppo specifico. Restano lanciati, registrati e
  tracciati con la loro pill; il resto al tavolo.
- **Tracciati** e **Solo registrazione**: informazioni, evocazioni (le
  creature sono token ordinari), viaggi, ambiente. Automatizzarli non darebbe
  nulla di utile al tavolo.

## 5. Come automatizzarli

### 5.1 Lotti con soli dati (L1–L3)

Gli strumenti esistono tutti. Ogni lotto aggiunge dati ai registri del
catalogo, i test di famiglia sui veri pianificatori e un controllo nel
browser per incantesimo rappresentativo.

| Lotto | Famiglia | Registri da toccare | Modello già funzionante |
| --- | --- | --- | --- |
| L1 ✓ | Benefici passivi (16) | `SPELL_EFFECTS` e summaryParts in `src/spells-srd.js`, `supplementSpellRules.js` | Benedizione, Scudo della fede |
| L1 ✓ | Aura sui bersagli scelti (1) | aura mobile in `src/spellAreaCatalog.js` e `src/spellAreaRules.js` | Aura di vita |
| L2 ✓ | Cure discrete (4) | `AREA_HEALING_SPELL_ID_SET` in `src/areaSaveSpellRules.js`, limite bersagli | Cura ferite di massa |
| L2 ✓ | TS con danno (4) | `MULTI_TARGET_SAVE_SPELL_IDS`, `SPELL_SAVE_WORKFLOW_RULES`, `SPELL_CAST_RESOLUTION_RULES` | Scheggia della Mente, Prigione Mentale |
| L2 ✓ | Condizioni dal TS (4) | `AUTOMATION` e `SPELL_EXPIRY`, `mechanics.endsOnDamage` | Sguardo penetrante (Addormentato) |
| L2 ✓ | TS ripetuti (2) | `saveReminder.damage` con `baseSlot` e `additionalPerSlotAbove` | Colpo intrappolante |
| L3 ✓ | Zone (10) | `SPELL_AREA_RULES`, varianti, terreno e marker | Ragnatela, Crescita di spine |
| L3 ✓ | Aree ripetibili (2) | `SPELL_ACTIVE_RESOLUTION_ACTIONS` con save-area | Invocare il fulmine, Investitura della fiamma |

**L1, fatto il 22 ottobre.** I 15 benefici hanno la pill e le mini pill del
testo 2014; Protezione dall'energia le aveva già, per variante. CA, tiri e
vantaggi restano informativi. Le difese di Protezione dai veleni (veleno),
Protezione dall'energia (il tipo scelto) e Invulnerabilità (tutti i tipi) sono
**effettive**: la pill porta `mechanics.damageDefenses`, che la console attacchi
e la console boss applicano ai danni, con il chip che il GM può ignorare; la
difesa finisce con l'incantesimo. Pelle di pietra resta informativa, perché
vale solo per i danni non magici e il motore non li distingue; i danni scritti
nel pannello incantesimi e nella console HP restano il valore finale del GM.
Suggestione e Suggestione di massa finiscono quando il
caster o un alleato danneggia il bersaglio, non a qualunque danno: la pill si
rimuove a mano. Faro di speranza ed Estasiare accettano qualunque numero di
creature. Passare senza tracce è un'aura mobile di 9 m: +10 Furtività alle
creature dello schieramento del caster (PG e alleati per un PG), caster
compreso; la pill segue i movimenti. Test: `test/spellPassiveBenefits.test.js`.

**L2, fatto il 22 ottobre.** Nessun percorso HP nuovo: cure e danni passano
dal comando ad area che già usavano Cura ferite di massa e Scheggia della
Mente, con il calcolo della console HP, una voce History e l'Undo.

- Cura ferite, Parola guaritrice (1 creatura), Preghiera di guarigione e
  Parola guaritrice di massa (fino a 6) sono nel set delle cure senza
  sagoma: il GM sceglie le creature e scrive la cura, mai oltre i PF massimi.
  Non morti e costrutti restano al tavolo.
- Catapulta (nessun danno se il TS riesce), Intimorire infernale, Sussurri
  dissonanti e Inaridire (metà) sono TS su una creatura, con la gittata e i
  dadi dello slot; la reazione dei Sussurri e le piante di Inaridire restano
  al tavolo. Come per gli altri incantesimi del pannello, il danno scritto è
  il valore finale del GM: le difese non si applicano da sole.
- Sonno e Trama ipnotica finiscono quando la creatura subisce danno, da
  qualunque fonte, come dice il testo; la sveglia a mano rimuove la pill. La
  fine vale solo per quella creatura: gli altri restano addormentati o
  affascinati e la concentrazione di Trama ipnotica continua.
- Spruzzo colorato acceca fino alla fine del prossimo turno del caster: la
  scadenza dell'incantesimo ora coincide con quella della condizione.
- Risveglio è tracciato per 30 giorni con la pill «Affascinato dal caster»,
  da togliere se il caster o un compagno gli fa del male; Allucinazione
  mortale scala i 4d10 del promemoria con lo slot; Labirinto mette la pill
  «Nel labirinto» con «Azione: prova Int CD 20», che rimossa termina la
  spell.

Test: `test/spellHealingAndSaves.test.js`.

**L3, fatto il 22 ottobre.** Una sola modifica al motore: gli effetti per
variante delle zone del catalogo (`membershipEffectsByChoice`), prima scritti
a mano per Controllare venti, sono ora un elenco di dati
(`CATALOG_MEMBERSHIP_EFFECTS_BY_CHOICE` in `src/spellAreaRules.js`).

- Muro di sabbia (dentro Accecato, movimento ×3), Muro di forza (pannelli o
  cupola, «Nulla attraversa») e Globo di invulnerabilità (zona immobile sul
  caster, come dice il testo) sono zone sulla mappa.
- Cerchio magico (protezione o prigione, +1 ora per slot sopra il 3°) e
  Santificare (la protezione più l'effetto scelto, con il promemoria del TS
  Carisma) mettono la pill della variante a chi è dentro; i tipi di creatura
  restano al tavolo.
- Antipatia/simpatia chiede il TS Saggezza a chi si avvicina, secondo la
  variante, e non mostra più il campo HP. Proibizione infligge 5d10 radiosi o
  necrotici, scelti al lancio, all'ingresso e a inizio turno, senza TS: il GM
  salta le creature che non sono dei tipi scelti.
- Bagliore solare («Nuova linea»: TS Costituzione, 6d8 radiosi, Accecato) e
  Drago illusorio («Soffio» con l'azione bonus: TS Intelligenza, 7d6) hanno
  l'azione ripetibile e il promemoria di inizio turno. Dall'11 novembre il drago
  è una pedina e il tipo del soffio quello scelto al lancio (CAP-ORIGIN, O6).
- Tempesta di ghiaccio e Scossa tellurica sono zone: il TS e il danno del
  lancio, poi il terreno difficile fino alla fine del prossimo turno del
  caster (Tempesta) o finché non viene sgomberato (Scossa). Anche il boss
  Auril lascia la zona quando lancia la Tempesta.
- Pirotecnica è una zona con la sagoma della variante: Fuochi d'artificio
  entro 3 m dalla fiamma (TS Costituzione, Accecato), Fumo di 6 m oscurato per
  1 minuto. Con il Fumo il GM segna ogni esito come superato.

Test: `test/spellZonesAndRepeatedAreas.test.js`.

### 5.2 Incantesimi d'attacco nella console attacchi (L4)

L'audit proponeva di portare gli attacchi nel pannello incantesimi
(CAP-ATTACK). Oggi la strada più breve è un'altra: la **console attacchi** ha
già tiro per colpire, critico e mancato, danni tipizzati, rider (Sortilegio,
Marchio del cacciatore), un comando per raggio (Deflagrazione occulta) e lo
**slot speso nel comando dell'attacco** (Punizione divina). Mancano tre cose:

1. una «fonte incantesimo» di livello accanto ai trucchetti: dadi e
   incremento per slot dalla tabella curata, come `PC_ATTACK_CANTRIPS`;
2. lo slot speso **una volta per lancio**, alla prima registrazione, anche
   quando il lancio ha più raggi (Raggio rovente) o dardi (Dardo incantato);
3. i dardi senza tiro per colpire.

Così si chiudono Dardo tracciante, Infliggi ferite, Dardo incantato, Raggio
rovente, Globo cromatico, Tocco del vampiro (con la cura del caster) e Dardo
di caos, che l'audit dava RED: con la console il rimbalzo è soltanto una
nuova registrazione dello stesso lancio. Colpo del Vento d'Acciaio aggiunge
il teletrasporto (CAP-TELEPORT), Dissolvi il bene e il male il congedo
(CAP-CLEANSE).

**L4, fatto il 22 ottobre.** La console ha una nuova fonte, «Incantesimo
d'attacco», accanto a quella dei trucchetti: la tabella curata
`PC_ATTACK_SPELLS` (`src/pcAttackSpellCatalog.js`) con dadi, aumento per
slot, raggi o dardi, tipi a scelta. Sulla card si aggiunge un attacco con
questa fonte; il libro e il menu 🪄 aprono la console sull'incantesimo scelto,
e senza quell'attacco il libro continua a registrare il lancio. Dal 5 novembre
quell'attacco la console lo costruisce dal libro ([P4 del polishing](PIANO_POLISH_INCANTESIMI.md)).

- Lo slot (o il Patto) si sceglie nella console e si spende **nel comando
  della prima registrazione**, come la Punizione divina: un Undo restituisce
  danno e slot insieme. Il lancio aperto vive in `pcAttackState.spellCast` e i
  raggi o dardi successivi lo continuano senza slot; un altro attacco lo
  chiude. Senza slot la console chiede conferma, come per le Punizioni.
- Infliggi ferite e Dardo tracciante (con la pill del vantaggio al colpo):
  un attacco per lancio. Raggio rovente e Dardo incantato: un raggio o dardo
  per registrazione, anche sullo stesso bersaglio, così ogni colpo ha il suo
  avviso di concentrazione. Dardo incantato non ha tiro per colpire ed è
  bloccato da Scudo. Dal 24 ottobre il pannello incantesimi lo lancia intero
  (`src/magicMissileCore.js`): un tiro per dardo scritto sul suo bersaglio,
  resistenza e Scudo per dardo, un TS di concentrazione e un
  fallimento dei TS contro la morte per dardo.
- Globo cromatico (nessun rimbalzo nel testo 2014) e Dardo di caos chiedono il
  tipo; con due d8 uguali il Dardo di caos balza su un'altra creatura senza
  nuovo slot, mai due volte sulla stessa.
- Tocco del vampiro si lancia con **Lancia** o dal pannello, che spende lo slot e
  tiene la concentrazione; la console registra i tocchi finché la concentrazione è
  attiva, e il caster recupera metà del danno necrotico (dopo le difese del
  bersaglio) nello stesso comando, con barra, testo e memoria HP.
- I rider dei trucchetti (Incantesimi potenti, Deflagrazione agonizzante) e
  quelli da arma non valgono sugli incantesimi di livello; i danni extra si
  aggiungono a mano.

Test: `test/pcAttackSpells.test.js` e i casi con il coordinatore vero in
`test/pcAttackExecutionIntegration.test.js`.

### 5.3 Capacità condivise (L5+)

Una capacità per volta, con i suoi test di contratto, poi la famiglia.
«Da sola» conta gli incantesimi che non aspettano altro.

| Capacità | Incantesimi (da sola) | Che cosa serve | Rischio |
| --- | --- | --- | --- |
| CAP-LINK ✓ | 9 (8) | Legame mantenuto o spostato e fine su evento: Marchio del cacciatore, Sortilegio, Dardo stregato, Duello obbligato, Corona di follia, Debilitazione, Invisibilità, Lama roboante, tutti fatti | Medio |
| CAP-HP-BRANCH ✓ | 5 (5) | Soglie di PF prima e dopo il danno: Disintegrazione, Dito della morte, Parola del potere uccidere, Regressione mentale, Parola divina, tutti fatti | Alto: HP |
| CAP-CLEANSE ✓ (6 di 7) | 7 (5) | Scegliere e terminare effetti attivi: Ristorare inferiore, Dissolvi magie, Guarigione, Parola del potere guarire, Rimuovi maledizione fatti, Guarigione di massa con CAP-ALLOCATION; resta Dissolvi il bene e il male (lotto a parte, con la console attacchi) | Medio |
| CAP-RESOURCE ✓ | 5 (5) | Contatore consumato: Bacche benefiche, Guardiano della fede, Immagine speculare, Cordone di frecce, Minuscole meteore, tutti fatti | Medio |
| CAP-REACTION ✓ | 6 (6) | Reazione assistita al danno o all'attacco: Scudo di fuoco, Santuario, Interdizione primordiale, Ombra di Moil, Interdizione alla morte, Vincolo di interdizione, tutti fatti | Alto: HP |
| CAP-TEMP ✓ | 5 (5) | PF temporanei consumati dal danno: Vita falsata, Eroismo, Armatura di Agathys, Trasformazione di Tenser, Flusso di energia negativa, tutti fatti | Alto: HP |
| CAP-MAXHP ✓ | 4 (4) | PF massimi reversibili: Aiuto, Banchetto degli eroi, Ferire, Ristorare superiore, tutti fatti (docs/PIANO_CAP_MAXHP.md) | Alto: HP e barre |
| CAP-TERRAIN ✓ (4 di 6) | 6 (4) | Modalità di terreno: Crescita vegetale, Muro d'acqua, Trasmutare roccia, Simbolo, tutti fatti; Parlare con i vegetali è tra i tracciati e Boschetto druidico tra i su misura (decisione T6) | Medio |
| CAP-STABILIZE ✓ | 6 (6) | Stabilizzare, riportare a 1 PF, penalità che scendono ai riposi: Salvare i morenti, Rinascita, Rianimare morti, Reincarnazione, Resurrezione, Resurrezione pura, tutti fatti | Alto: HP |
| CAP-TELEPORT ✓ | 4 (4) | Teletrasporto attivo o composito: Passo del tuono, Passo remoto, Portale arcano, Colpo del Vento d'Acciaio (in console), tutti fatti | Alto |
| CAP-ORIGIN ✓ | 4 (4) | Azione da un'origine diversa dal caster: Sfera congelante, Soffio del drago, Rampicante afferrante, Segugio fedele, tutti fatti | Medio |
| CAP-MULTIAREA ✓ | 2 (2) | Più aree in un lancio, ogni creatura una volta: Tempesta di fuoco, Sciame di meteore, tutti fatti; Minuscole meteore non ne ha bisogno (ogni meteora è un'esplosione a sé) ed è in CAP-RESOURCE | Medio |
| CAP-STRUCTURE ✓ | 3 (3) | Segmenti con PF e crollo: Muro di ghiaccio, Muro di pietra, Ossa della terra, tutti fatti | Alto |
| CAP-SEQUENCE | 2 (2) | Effetto che cambia a ogni round: Tempesta di vendetta, Tsunami | Medio |
| Singole | 1 ciascuna | CAP-MODE ✓ (Alterare sé stesso), CAP-DURATION ✓ (Scagliare maledizione), CAP-REPEAT-HEAL ✓ (Rigenerazione), CAP-CARRIAGE ✓ (Sfera acquea), CAP-RELATION ✓ (Trasferimento di vita), CAP-ALLOCATION ✓ (Guarigione di massa), CAP-SUPPRESSION tolta (Calmare emozioni: studiata l'11 novembre, si gestisce al tavolo e resta tracciato), CAP-CALENDAR (Costrizione) | Vario |

**CAP-LINK, primo lotto, fatto il 22 ottobre.** Una sola parte di motore: lo
spostamento del bersaglio di un incantesimo (`replaceSpellTargets` in
`src/spellActiveActionCore.js`, finora mai usato) mette sulla nuova creatura
l'istanza e le pill del lancio, compresa la variante scelta
(`effectsFromCast`), e toglie la vecchia dalla concentrazione.

- Marchio del cacciatore e Sortilegio hanno l'azione bonus «Sposta»; il
  promemoria di inizio turno del caster la propone solo quando la creatura
  marchiata è a 0 PF o non è più sulla scena. Sortilegio conserva la
  caratteristica scelta. Il Marchio dura 8 ore dal 3° e 24 ore dal 5°.
- Dardo stregato ha l'azione ripetuta di Debilitazione: 1d12 fulmine
  automatici a inizio turno; gittata, copertura e azione usata per altro le
  decide il GM, che termina l'incantesimo.
- Corona di follia chiede al caster, a inizio turno, «Mantieni (azione)» o
  «Termina»; Duello obbligato, a fine turno, «Entro 9 m» o «Termina». Gli
  altri eventi di fine li gestisce il GM togliendo la pill.
- Invisibilità finisce per la creatura la cui pill viene tolta (quando attacca
  o lancia un incantesimo) e prende un bersaglio in più per ogni slot sopra
  il 2°. Debilitazione era già automatizzata: la fine per azione non usata è
  il «Termina» generico.

Test: `test/spellLinks.test.js` e lo spostamento di Sortilegio con il
coordinatore vero in `test/spellSlotSpendUndo.test.js`.

**CAP-LINK, secondo lotto, fatto il 22 ottobre.** Gli eventi di fine che il
plugin vede davvero: un attacco registrato nella console attacchi e il
movimento del token nel suo turno.

- Lama roboante: il colpo lascia sul bersaglio la pill con i danni di
  movimento al livello del caster (`mechanics.movementDamage`). Quando la
  creatura si muove durante il proprio turno compare l'avviso con i danni da
  tuono da confermare; la conferma li applica e toglie la pill. Il plugin non
  distingue lo spostamento forzato: in quel caso il GM chiude l'avviso.
- Invisibilità finisce da sola quando il suo portatore attacca o lancia dalla
  console attacchi, nello stesso comando dell'attacco (un Annulla la rende).
  Un incantesimo lanciato altrove resta la pill tolta a mano. Invisibilità
  superiore non finisce: si legge l'incantesimo dall'istanza, non il nome
  della condizione.
- Duello obbligato finisce quando il caster attacca un'altra creatura, o
  quando una creatura alleata del caster danneggia il bersaglio del duello.
  Gli incantesimi ostili su altre creature lanciati fuori dalla console
  restano al GM.

Test: `test/spellLinks.test.js` (avvisi di Lama roboante, le fini di
Invisibilità e del Duello) e l'attaccante invisibile con il coordinatore vero
e un Annulla in `test/pcAttackExecutionIntegration.test.js`.

**CAP-HP-BRANCH, fatta il 23 ottobre.** Le regole sono in
`src/hpBranchSpellRules.js`; l'esecutore ad area le applica con i PF letti
dagli item vivi al momento della conferma, i temporanei esclusi. Prima del
danno: Parola del potere uccidere (nessun TS, si muore con 100 PF o meno) e
Parola divina (al TS Carisma fallito: ≤50 assordato 1 minuto, ≤40 anche
accecato 10 minuti, ≤30 anche stordito 1 ora, ≤20 morto; celestiali,
elementali, folletti e immondi respinti sul loro piano per 24 ore). Dopo il
danno: Disintegrazione (portato a 0 PF dal TS Destrezza fallito: polvere) e
Dito della morte (un umanoide ucciso si rianima come zombi all'inizio del
prossimo turno del caster, con un promemoria). Un campo «Tipo» per bersaglio
nella console, o il tipo di creatura del token, dice umanoide o immondo.

La morte istantanea è una scrittura dei PF a 0 con `instantDeath`: la pill
«Morto» per qualsiasi creatura, per un PG anche i tre fallimenti ai TS
contro la morte, mai Privo di sensi. Regressione mentale non ha soglie: 4d6
psichici comunque e, al TS Intelligenza fallito, la pill da togliere a mano.

Correzione dei TS contro la morte: la console ad area scrive i PF da sé
(`updateHP`), fuori dal blocco PF del coordinatore, quindi le sue cure, i
suoi danni a 0 PF e le sue morti istantanee non toccavano il conteggio.
`planAreaDeathSaves` applica ora le stesse regole nel piano del comando, con
il conteggio scritto insieme ai PF e nella Cronologia. Test:
`test/hpBranchSpells.test.js` (le regole sul piano vero) e
`test/hpBranchSpellsIntegration.test.js` (esecutore e coordinatore veri, con
Annulla).

**CAP-CLEANSE, fatta il 23 ottobre.** Le regole sono in
`src/cleanseSpellRules.js`; l'esecutore ad area le applica a una creatura,
senza TS, leggendo gli item vivi alla conferma: le pill tolte con
`condition:remove-instances` (e il riallineamento delle derivate), gli
incantesimi terminati con `spell:remove-requested` (che spezza anche la
concentrazione del caster su quel bersaglio), le cure come scrittura dei PF
del comando, con i TS contro la morte.

- Guarigione: 70 PF, +10 per slot sopra il 6°, calcolati dal plugin; termina
  Accecato, Assordato e le malattie (le pill di Contagio).
- Parola del potere guarire: tutti i PF (i temporanei non contano) e la fine
  di Affascinato, Paralizzato, Spaventato e Stordito. Entrambe senza effetto
  su costrutti e non morti (il tipo sul token).
- Ristorare inferiore: la condizione o la malattia la sceglie il GM nel campo
  «Termina» della console.
- Dissolvi magie: gli incantesimi sulla creatura di 3° livello o inferiore (o
  fino al livello dello slot) terminano; sopra decide il campo «Prova», con un
  esito per la creatura; senza, restano e il messaggio del pannello li elenca
  con la CD. Oggetti e zone: il «Termina» del registro.
- Rimuovi maledizione (aggiunta il 5 novembre, polish P4): Scagliare maledizione,
  Sortilegio e Costrizione sulla creatura che tocca; lo dicono i loro testi.

Test: `test/cleanseSpells.test.js` e `test/cleanseSpellsIntegration.test.js`
(esecutore e coordinatore veri, con Annulla).

**CAP-RESOURCE, fatta il 28 ottobre.** Il contatore era già nel motore
(`castContext.uses`, quello delle Frecce infuocate e della Corona di stelle):
`initialSpellUses` in `src/spellApplicationPlanCore.js` lo imposta al lancio,
la pill mostra quanti ne restano, un'azione con `resource` lo consuma e a zero
termina l'incantesimo.

- Immagine speculare: 3 duplicati; «Duplicato colpito» ne toglie uno, con le
  soglie del d20 (6, 8, 11) nel dettaglio dell'azione.
- Bacche benefiche: ora tracciata sul caster per 24 ore, con 10 bacche; «Mangia
  una bacca» è una cura `single-heal` con `anyCreature` (qualunque creatura
  della scena, senza aura) di 1 PF già compilato.
- Cordone di frecce e Guardiano della fede: il contatore sta sull'istanza
  proprietaria della zona sul caster; ogni trigger di zona lo consuma nel
  comando ad area (`src/zoneResourceCore.js`): una munizione per creatura, anche
  col TS superato (4, +2 per slot sopra il 2°), o il danno inflitto (60 in
  tutto, l'ultimo colpo per intero). A zero l'incantesimo termina e la zona
  sparisce (`static-zone:remove-ended`), tutto nella stessa voce annullabile.

Test: `test/spellResources.test.js`. Minuscole meteore di Melf si è aggiunta il 6
novembre, con CAP-MULTIAREA (sotto).

**CAP-REACTION, lotto 1, fatto il 28 ottobre.** Nessuna nuova scrittura dei
PF del bersaglio: difese e avvisi dove l'attacco si registra, nella console
attacchi e nella console Boss (`src/attackReactionsCore.js`, sotto il
bersaglio come Immagine speculare).

- Difese vere nelle pill (`mechanics.damageDefenses`), lette dalle console:
  Scudo di fuoco con la scelta Ardente (res. freddo) o Gelido (res. fuoco),
  Ombra di Moil (radiosi), Interdizione primordiale (cinque elementi),
  Vincolo di interdizione (tutti i danni, +1 CA e TS sul bersaglio),
  Assorbire elementi (il tipo scelto).
- Ritorsione: dopo un colpo, in mischia per Scudo di fuoco o entro 3 m per
  Ombra di Moil, la console propone i 2d8 sull'attaccante; «Applica» li scrive
  con la sua difesa, in un comando suo con la voce nella Cronologia
  (`src/attackReactionsRuntime.js`).
- Santuario: la pill sul protetto e, sotto il bersaglio, il TS Saggezza con la
  CD del caster; un attacco del protetto dalla console lo termina (come
  Invisibilità, `pcAttackLinkEnds`).
- Interdizione primordiale: cinque azioni «Immunità: tipo», un clic dal ⚡;
  spendono la Reazione (`spendsReaction`), tolgono le resistenze e danno
  l'immunità fino alla fine del prossimo turno, con cui l'incantesimo termina.
- Reazioni proposte al trigger, se il bersaglio ha l'incantesimo (libro
  preparato, azione rapida o tratto di specie) e la Reazione libera: Scudo
  dopo un colpo (si lancia subito, con slot e Reazione), Assorbire elementi
  su un danno dei suoi tipi e Intimorire infernale dopo un danno (aprono il
  pannello già impostato). Controincantesimo, Caduta morbida e Gabbia
  dell'anima restano al lancio dal pannello: il loro trigger è al tavolo.

Test: `test/attackReactions.test.js`.

**CAP-REACTION, lotto 2, fatto il 31 ottobre.** Le scritture dei PF, nei due
punti dove già si pianificano i TS contro la morte: il blocco HP del
coordinatore (console attacchi e Boss, PF rapidi, promemoria, ritorsioni) e la
scrittura propria della console ad area. Le regole sono in
`src/reactionHpCore.js`.

- Interdizione alla morte (pill `mechanics.deathWard` sul bersaglio): il primo
  danno che porterebbe a 0 PF lascia 1 PF e l'interdizione termina, nello
  stesso comando. Una morte senza danni (Parola del potere uccidere, Parola
  divina) non avviene e l'interdizione termina; Disintegrazione e Dito della
  morte lasciano 1 PF, senza polvere né zombi (`planAreaHpBranch`).
- Vincolo di interdizione (pill `mechanics.wardingBond`, con il caster come
  fonte): ogni danno al bersaglio lo subisce anche il caster, aggiunto alla
  stessa scrittura dei PF (`withWardingBondWrites` nel coordinatore,
  `applyAreaReactionHp` nella console ad area), con i suoi TS contro la morte,
  l'avviso di concentrazione e la stessa voce della Cronologia. A 0 PF del
  caster il vincolo termina. La distanza di 18 m resta al tavolo.
- Le modifiche a mano dei PF sulla card del tracker non passano di lì, come
  per i TS contro la morte.

Test: `test/reactionHpIntegration.test.js` (coordinatore, esecutore e
Cronologia veri, con Annulla).

**CAP-TEMP, fatta tra il 31 ottobre e il 3 novembre.** I PF temporanei in un
campo proprio, `meta.tempHp`, approvato dal proprietario del progetto: `meta.hp`
resta entro `meta.hpMax`, così una creatura ferita che li riceve non viene
curata. Il vecchio formato (`hp` sopra `hpMax`) si legge come massimo più
temporanei e migra alla prima scrittura (`quickHPStateOf` in
`src/quickHpCore.js`).

- Il modello: non si sommano, resta il più alto; il danno li consuma per primi;
  il danno che resta arriva ai PF, con i TS contro la morte e l'avviso di
  concentrazione calcolati su di lui. `meta.tempHpSource` è l'id della pill che
  li ha dati: quando la pill termina, nello stesso comando, si porta via quelli
  rimasti (coordinatore in `src/effectsMutations.js`). `src/hpMemory.js` non li
  salva e il riposo lungo li toglie.
- Dove si vedono: «+N» azzurro su card, editor, console e mappa, un tratto dentro
  le barre proporzionale al totale (`quickHPBarSegments`), le parole del registro
  di combattimento (aggiunti, alzati, assorbiti, tolti, persi, scaduti, dal
  record `payload.tempHp` della Cronologia). I giocatori li vedono solo con i PF
  esatti.
- Vita falsata (l'1d4 tirato, dal pannello), Resistenza dell'orso di Caratteristica
  potenziata (i 2d6 tirati, un tiro per tutti i bersagli), Armatura di Agathys (la pill
  termina quando finiscono, ritorsione nelle console) e Trasformazione di Tenser (la
  pill è la fonte: quelli rimasti finiscono con l'incantesimo, decisione del 4/11 che
  rovescia la D3 di CAP-TEMP) al lancio, in `src/spellTemporaryHpRules.js`.
- Eroismo: un promemoria a inizio turno, non automatico; il valore proposto viene
  dalla scheda del caster (CD - 8 - competenza, `spellcastingModifierFromProfile`),
  e senza livello il campo resta vuoto.
- Flusso di Energia Negativa: il terzo esito del pannello si chiama «Non morto»
  (`immune` nel comando) e dà metà del tiro; lo zombi è un promemoria, nel ramo di
  `src/hpBranchSpellRules.js`. Nessuna parte del plugin scrive `meta.creatureType`:
  il tipo lo indica sempre il GM. Scriverlo all'import dei mostri da 5eTools
  servirebbe anche a Guarigione e agli altri controlli sul tipo.
- Sei capacità di classe li danno da sole (`temporaryHp` in
  `data/class-features/runtime-feature-overrides.json`): Entità Simbiotica, Tomba di
  Levistus, Totem spirituale (Orso), Aura tempestosa (Tundra, solo all'attivazione),
  Impeto selvaggio e Santuario del crepuscolo, che usa un promemoria a fine turno.
  Non hanno fonte: non scadono con la pill.
- Scartato dal proprietario: il divieto di cure e temporanei del Gelo di Auril, che
  sarebbe una funzione per un solo mostro.

Test: `test/tempHpIntegration.test.js` (coordinatore, esecutore e Cronologia veri,
con Annulla), `test/spellTemporaryHp.test.js`, `test/tempHpPresentation.test.js`,
`test/classFeatureTemporaryHp.test.js`, `test/hpBarTempHp.test.js` e, per il Flusso,
`test/hpBranchSpells.test.js`. Le barre e il testo sulla mappa non si montano nel
banco: restano da provare in una stanza vera.

**CAP-STABILIZE, fatta il 3 novembre.** Le regole sono in
`src/stabilizeSpellRules.js`, applicate da `planAreaStabilize` nella console ad
area, sul modello di Guarigione: un bersaglio, nessun TS, nessun valore da
inserire. Le decisioni approvate sono D1–D5.

- D1: un bersaglio non valido rifiuta il lancio prima di scrivere, quindi lo slot
  non si spende, e il pannello mostra il motivo.
- D2: morto vuol dire pill Morto, o non PG a 0 PF (`creatureIsDead`). Un alleato non
  PG a 0 PF conta dunque come morto.
- D3: i limiti di tempo (1 minuto, 10 giorni, un secolo) restano al tavolo.
- D4: il disintegrato torna solo con Resurrezione pura; un ritorno in vita toglie la
  pill «Si rianima come zombi» e il suo promemoria.
- D5: Reincarnazione torna a 1 PF, con una nota per i PF e la razza.
- Salvare i morenti dà Stabile e azzera il conteggio dei TS senza cambiare i PF:
  una voce della scrittura dei PF della console ad area con i soli TS.
- Resurrezione pura toglie veleni, malattie e maledizioni: pill e incantesimi
  (Scagliare maledizione, Sortilegio), con la concentrazione di chi li ha lanciati.
  Le maledizioni scritte come etichetta libera restano a mano.
- Di CAP-CALENDAR serve solo la penalità di Rianimare morti e Resurrezione: la pill
  «Ritorno dalla morte −4», con il valore nel nome perché i dadi si tirano al tavolo.
  Il riposo lungo di Riposo del gruppo la abbassa di 1 nello stesso comando
  (`planGroupRestReturnFromDeath`), a 0 la toglie. Chi è morto o a 0 PF non ne
  beneficia; un mostro non riposa, e il GM la toglie a mano. Di Costrizione restano i
  5d10 al giorno: Affascinato e le durate per slot sono del lotto 7 del polish.
- Le pill di un incantesimo istantaneo non hanno `effectKind`: la card mostra buff e
  debuff solo dentro la pill del loro incantesimo, che qui non c'è. Vale anche per lo
  zombi e per le condizioni di Parola divina (`hpBranchSpellRules.js`).
- Restano al tavolo il costo dei componenti, l'anima consenziente, il token del corpo
  nuovo, lo sfinimento di chi lancia Resurrezione per un morto da oltre un anno (una
  nota) e il PG stabile che torna a 1 PF dopo 1d4 ore.

Test: `test/stabilizeSpells.test.js`, `test/cleanseSpellsIntegration.test.js`
(coordinatore, esecutore e Cronologia veri, con Annulla), `test/groupRestCore.test.js`
e `test/spellSlotSpendUndo.test.js` per il riposo.

**Tre capacità singole, fatte il 3 novembre.** Tre incantesimi a basso rischio, su
meccanismi già presenti.

- CAP-DURATION, Scagliare maledizione: lo slot decide durata e concentrazione
  (`spellForCastContext`, che già la toglieva con la Magia Selvaggia, legge
  `durationBySlot.concentrationBelowSlot` e `manualFromSlot`). Al 9° la pill non ha
  scadenza (decisione R1).
- CAP-MODE, Alterare sé stesso: tre azioni nel ⚡ della pill, `replacesEffectIds`
  toglie la forma attiva senza errori se non c'è (R2); incantesimo e concentrazione
  restano.
- CAP-REPEAT-HEAL, Rigenerazione: il totale di 4d8 + 15 nel campo «Cura» del pannello,
  scritto nel comando della pill (`buildCastHealingMutation`); a inizio turno un
  promemoria con 1 PF già inserito (`saveReminder.fixedHealing`, R3), non su un morto
  né a PF pieni (R4). Se il bersaglio è a PF pieni a inizio turno e subisce un danno
  in quel turno, il promemoria può comparire in ritardo: il GM preme Ignora.

Test: `test/castModeSpells.test.js` e `test/tempHpIntegration.test.js`.

**CAP-MAXHP, fatta il 13 novembre** (docs/PIANO_CAP_MAXHP.md, lotti X0–X6, decisioni M0–M11).
Lo studio del 3 novembre era stato fermato perché troppo rischioso. Il 13 novembre è stato
ripreso, con i rischi verificati sul codice e una regola per la memoria dei PG.

- **X0, memoria (M0):** la memoria tiene il PG senza gli effetti in corso; il ripristino
  aggiunge il bonus delle pill di quel token (`maxHpModifierCore.js`, `hpMemory.js`,
  `actorVitalsStore.js`).
- **X1, motore:** nel coordinatore. Una pill con `mechanics.maxHp` che arriva o finisce scrive
  massimo e PF nello stesso comando, sopra quello che il comando già scrive
  (`planCommandMaxHpWrites`). Aiuto è la prima pill di questo tipo.
- **X2–X4:** Ferire, Ristorare superiore e Banchetto degli eroi passano dalla corsia del
  comando, come la pulizia (CAP-CLEANSE).
- **X5, riposo:** il riposo del gruppo chiude le pill che la sua durata esaurisce (`restEnds`).

Test: `test/maxHpModifier.test.js`, `test/maxHpMemory.test.js`, `test/maxHpIntegration.test.js`.

**Tre capacità singole, fatte l'11 novembre.** Scelte dal proprietario del progetto tra
le cinque rimaste: Calmare emozioni è stata studiata e poi tolta dal backlog, perché al
tavolo si gestisce facilmente ed è soprattutto sociale; resta tracciata. Decisioni R-D1–R-D3, A-D1–A-D4 e
C-D1–C-D5.

- CAP-RELATION, Trasferimento di vita (`spellHpRelationCore.js`): nel comando ad area,
  un bersaglio entro 9 m; il caster no, l'esecuzione lo rifiuta (R-D3). Il tiro scritto
  in «Danno al caster · 4d8 necrotici» (1d8 in più per slot sopra il 3°) va tutto sul
  caster, senza difese né reazioni: così dice il testo inglese, quello italiano non lo
  dice (R-D1). I PF temporanei assorbono come sempre e il bersaglio recupera il doppio
  del danno subito, anche la parte oltre lo 0 (R-D2). Le due righe prendono il posto
  del danno sul bersaglio in `buildPlan`; l'anteprima mostra anche quella del caster.
- CAP-ALLOCATION, Guarigione di massa (`massHealCore.js`): una casella «PF» per
  bersaglio, come i dardi di Dardo incantato. Vuota, parte dai PF che mancano al
  bersaglio, nell'ordine dei bersagli, finché bastano i 700; scritta, si ferma a quanto
  gli manca (A-D1). Il contatore «PF assegnati N/700» diventa rosso oltre i 700, e il
  comando rifiuta. Il ramo di `planCleanseTarget` toglie Accecato, Assordato e le
  malattie di Contagio a ogni bersaglio, anche a PF pieni (A-D2). Costrutti e non morti
  (dal token) e i morti restano come sono, con una nota, e non consumano i 700
  (`massHealSkipped`, A-D3 e A-D4).
- CAP-CARRIAGE, Sfera acquea (`zoneCarriageCore.js`): il ⚡ «Sposta la sfera» è la prima
  azione `zone-movement` dichiarata (le altre zone si trascinano). Il movimento della
  zona (azione, 9 m, `carriedEffectIds`) sposta la radice e i trattenuti in un solo
  `static-zone:move`, con un solo Annulla e senza voci «Movimento» dei trattenuti
  (C-D1). L'urto usa `failureAutomation: "spell-save"`, cioè lo stesso Trattenuto del
  lancio (C-D2). La capienza (`mechanics.carriage`) espande l'aggiunta di Trattenuto nel
  coordinatore (`expandStateDependentOperations`): la taglia viene dalla misura del
  token, una Grande conta 4, un'Enorme supera da sola; oltre, una creatura già
  trattenuta, a caso, perde Trattenuto e cade Prona (C-D3 e C-D4). La pill non parla più
  di una prova con un'azione, che il testo non prevede (C-D5).
- I resti della sfera, il 12 novembre (SA-D1–SA-D7, approvate come consigliato). Chi
  supera il TS (lancio, urto, fine turno) e chi è troppo grande escono nello spazio
  libero più vicino fuori dalla sfera, nello stesso comando (`zoneEjectionCore.js`,
  effetto collaterale `token:eject-from-zone` preparato come teletrasporto senza
  animazione); chi cade fuori atterra entro 1,5 m (SA-D1, SA-D2). Trascinata a mano, la
  sfera si porta dietro le trattenute: il reconcile confronta la radice con
  `movementControl` (SA-D5). La quota resta al tavolo con una riga nella pill e nella
  zona (SA-D3); a fine incantesimo il caster riceve il promemoria «Fiamme spente (9 m)»
  (SA-D4). Sfera acquea, Onda di marea e Vento di interdizione hanno il colore della
  loro scuola, non del fuoco (SA-D6). Il Turbine, verificato al banco (SA-D7), non aggancia
  più le sue trattenute: le porta come la sfera (T1).
- La quota, il 12 novembre (H-1–H-5, approvate come consigliato; rovescia SA-D3). La sfera
  ha la sua quota, fino a due caselle (3 m, 10 ft), con **Imposta quota…** sulla zona
  (`static-zone:set-hover`): le trattenute la seguono, chi viene catturato entra a quella
  quota. Ogni rilascio da una zona che solleva (sfera, Turbine) riporta a terra nello stesso
  comando; da due caselle in su la caduta è una pill con promemoria immediato, 1d6 ogni due
  caselle, Prona se subisce danni (`zoneLandingCore.js`). Per la sfera cade solo chi esce
  col TS superato; la salita del Turbine ora è in caselle. Lo scagliamento della prova di
  fuga del Turbine resta a mano (H-5).

Test: `test/capRelation.test.js`, `test/capRelationIntegration.test.js`,
`test/capAllocation.test.js`, `test/capAllocationIntegration.test.js` (coordinatore,
esecutore e Cronologia veri, con Annulla) e `test/capCarriage.test.js`. Provati al banco
l'11 novembre: Trasferimento di vita e Guarigione di massa dal pannello vero, la sfera
che porta due goblin e li riporta con Annulla, cinque creature nella sfera con una che
cade fuori. I resti della sfera: `test/zoneEjection.test.js`,
`test/zoneEjectionIntegration.test.js` (coordinatore e Cronologia veri, con Annulla) e
`test/capCarriage.test.js`; provati al banco il 12 novembre con lo strumento vero (uscita
al lancio con Annulla, trasporto a mano, urto superato, TS di fine turno superato, caduta
fuori al lancio, promemoria delle fiamme).

**CAP-TERRAIN, fatta il 3 novembre.** Quattro incantesimi su sei, senza scrivere PF
fuori dal comando ad area esistente. Decisioni T1–T6.

- G1, Crescita vegetale e Muro d'Acqua: zone con `difficultTerrainEffect` (×4 e ×2).
  L'uso da 8 ore di Crescita vegetale si lancia senza zona (T1); la zona è intera,
  senza scadenza, e la toglie il GM (T2). Muro d'Acqua dà solo il terreno difficile:
  svantaggio a distanza e fuoco dimezzato sono una nota, il ghiaccio resta al tavolo
  (T3).
- G2, Trasmutare Roccia: tre varianti in `AREA_SAVE_RULE_CHOICES` (T4). Nuovi campi:
  `zonePolicy.initialSaveByChoice` (il TS del lancio cambia con la variante),
  `zonePolicy.instantChoices` (la variante non lascia zona) e `initialHPChoices` nelle
  regole di lancio (il danno vale solo per una variante).
- G3, Simbolo: in due tempi (T5). È il primo incantesimo con fase preparata senza
  concentrazione e il primo in `SPELL_UNIFIED_PREPARED_AREA_SPELL_IDS`: `prepareOnly`,
  `resolveLabel` e `preparedExpiry` in `spellCastPhaseCore.js`. L'esecutore cerca il
  glifo tra le pill del caster, non nella concentrazione. Attivando, la pill resta la
  stessa istanza e passa a 100 round. Sedici promemoria, generati da
  `SYMBOL_ZONE_EFFECTS`, applicano la variante con `failureAutomation: "spell-save"`.
- T6: Parlare con i vegetali resta pill e aura; Boschetto Druidico resta lanciato e
  tracciato, con la zona senza effetti.

Non automatizzati: le sottoaree escluse di Crescita vegetale, l'innesco del glifo e
la prova per scorgerlo, i movimenti di Follia, l'obbligo di allontanarsi di Paura.
Il caster dentro la sfera non è tra i bersagli attivi.

Test: `test/spellZonesAndRepeatedAreas.test.js` e `test/spellSlotSpendUndo.test.js`.

**CAP-MULTIAREA, fatta il 6 novembre.** Studio e decisioni D1–D6 del 6 novembre. È una
regola generale, scritta per gli incantesimi e separata dal caso di Auril: le esplosioni
della Proiezione Fatata restano un caso a sé (`context.areaBatch` delle Azioni Boss),
non toccato.

- La regola d'area dichiara `placement.multiArea` (`count`, `minCount`, `adjacency`,
  `noun`), validata in `validateSpellAreaRule`; la logica pura è in
  `src/spellMultiAreaCore.js` (parole per il GM, numeri, adiacenza, unione).
  Solo cerchi o quadrati, su punti liberi, di un incantesimo istantaneo.
- Lo strumento delle aree (`src/aoeTargetTool.js`) ha una strada sua: ogni sagoma
  rilasciata resta con il suo numero, il clic o la pressione sul numero la toglie, una
  conferma le prende tutte. Il risultato porta `areas` e i bersagli uniti, ognuno una
  volta; la riga di stato del pannello mostra il conteggio dello strumento.
- Sciame di meteore: quattro esplosioni di 12 m, tutte e quattro per confermare (D1);
  il fuoco e i contundenti hanno una casella ciascuno, con la propria difesa, dal lotto
  delle due caselle del 6 novembre (piano di polishing, P4 lotto 2).
- Tempesta di fuoco: da uno a dieci cubi di 3 m (D2); un cubo che non tocca un altro
  cubo con un lato blocca la conferma, sovrapporsi va bene, l'angolo da solo no (D3).
- Minuscole meteore di Melf (D5, D6): ogni meteora è un'esplosione a sé, quindi niente
  unione. Il contatore (6, più 2 per slot sopra il 3°) parte con la meteora del lancio
  già spesa e sta su una pill del caster: un incantesimo d'area con contatore e senza
  zona la mette lì (`casterHoldsAreaCounter` nell'esecutore ad area). Il ⚡ «Lancia
  meteora» è un'azione `save-area` con `resource`, ripetibile e con il promemoria a
  inizio turno; una meteora nel vuoto si spende; l'ultima chiude incantesimo e
  concentrazione.

Non automatizzati: l'altezza dei cubi, le piante risparmiate dalla Tempesta, il fuoco
agli oggetti.

Test: `test/spellMultiArea.test.js` e `test/melfMinuteMeteors.test.js`.

**CAP-TELEPORT, fatta il 6 novembre.** Studio e decisioni D1–D7 del 6 novembre, in quattro
lotti. Colpo del Vento d'Acciaio non aspetta più CAP-ATTACK: i suoi attacchi stanno nella
console attacchi. Il motore riusa ciò che c'era: il side effect `token:teleport` (il token
sparisce e ricompare, Annulla lo rimette a posto, il controllo della velocità non lo conta
come movimento) e la scelta della casella con un clic.

- **Passo remoto (T1).** È un incantesimo di teletrasporto come Passo velato, entro 18 m
  (`SPELL_TELEPORT_RULES` in `src/spellTeleportCore.js`); un teletrasporto che dura tiene la
  pill con la concentrazione sul caster. Dal turno dopo il ⚡ «Teletrasportati» (azione
  bonus, proposto all'inizio del turno del caster) è un'azione attiva nuova,
  `resolutionKind: "teleport"`: un clic sulla casella entro 18 m e lo spostamento, con la
  nebbia di Passo velato, in una voce della Cronologia. Nessun conteggio di una volta per
  turno (D4).
- **Passo del tuono (T2).** Non è un incantesimo di teletrasporto: il tuono resta l'area
  attorno al caster, con i suoi bersagli e i suoi PF. Il teletrasporto è un passo del lancio
  (`SPELL_TELEPORT_STEP_RULES`): nel pannello il blocco «Teletrasporto» chiede il
  passeggero facoltativo, una creatura adiacente, e la casella d'arrivo entro 27 m
  (`xanathar-passo-del-tuono:destination`). Il passeggero esce dai bersagli del tuono
  (D1: il campo di sessione `stepPassengerId`, mai tra i `targetIds`), arriva nella stessa
  posizione rispetto al caster, e tutto sta nella stessa voce della Cronologia: un Annulla
  rimette PF e posizioni (D2). La nebbia parte prima del commit, come per Passo velato.
- **Colpo del Vento d'Acciaio (T3).** Nella tabella della console attacchi
  (`src/pcAttackSpellCatalog.js`): fino a cinque attacchi in mischia con incantesimo da
  6d10 forza, ognuno su una creatura diversa (D5, `distinctTargets`), con lo slot speso dal
  primo. Il lancio resta aperto (`teleportPending`) e il pulsante «Teletrasportati» sceglie
  la casella: una casella non entro 1,5 m da una creatura attaccata riceve un avviso, mai
  un rifiuto (D3). Il teletrasporto chiude il lancio, in una voce che Annulla rimette.
- **Portale arcano (T4).** Il primo portale è una zona entro 3 m, al lancio; il secondo, entro
  150 m dal caster, si apre subito dal ⚡ «Secondo portale», una zona figlia
  (`childKind: "portal"`, l'unica che non deve stare dentro la madre). «Attraversa» è un
  teletrasporto della creatura selezionata sulla mappa verso la casella scelta accanto
  all'altro portale; lo preme il GM, perché il lato attivo lo conosce solo lui (D6, D7).

Non automatizzati: lo spazio libero e visibile, il carico e il consenso del passeggero, il
lato attivo e la rotazione dei portali, il fallimento di Portale arcano su uno spazio occupato.

Test: `test/capTeleport.test.js`.

**CAP-STRUCTURE, fatta il 7 novembre.** Studio e decisioni D1–D8 del 6 novembre, in tre
lotti. Pannelli e colonne sono **zone figlie** dell'incantesimo (D1), disegnate sotto una
radice invisibile e intoccabile che le tiene insieme: un segmento distrutto lascia un buco
sulla mappa. I loro PF stanno nella pill del caster (`castContext.structure`, regole in
`src/spellStructureCore.js`), mai in `meta.hp`, quindi niente barre HP e niente bersagli in
più nelle liste: la pill dice quanti ne restano in piedi («9/10 pannelli»). Un ⚡
`resolutionKind: "structure-segment"` sceglie il segmento con un clic sulla mappa, applica
le difese degli oggetti (D4: immuni a veleno e psichici, il ghiaccio vulnerabile al fuoco;
la CA si legge, il tiro per colpire resta al tavolo) e a 0 PF toglie il segmento e mette al
suo posto il residuo, in una sola voce della Cronologia che Annulla rimette.

- **Muro di pietra (S1).** Una linea dritta di 30 m entro 36 m, divisa in tratti (D2; dal 7 novembre anche pannello per pannello):
  pannelli da 3 m spessi 15 cm con 180 PF, oppure da 6 m spessi 7,5 cm con 90 PF e la linea
  di 60 m (D3; dal 7 novembre sempre dieci pannelli, non più «fino a»); CA 15, concentrazione. ⚡ «Danneggia pannello» e ⚡ «Fai crollare un
  pannello», a mano, per i pannelli collegati che il GM decide di far cadere (D5). Nessun TS
  al lancio: solo una creatura racchiusa lo fa, al tavolo.
- **Muro di ghiaccio (S2).** Stessa linea, dieci pannelli da 3 m con 30 PF e CA 12; il TS
  Destrezza del lancio resta com'era. La cortina gelida non scatta più su tutto il muro: compare
  come zona figlia solo dove un pannello è distrutto, con il TS Costituzione e i 5d6 freddo a chi
  la attraversa (D6).
- **Ossa della Terra (S3).** Il posizionamento multiplo di CAP-MULTIAREA vale ora anche per una
  zona, ma solo se ogni sagoma diventa un segmento di una struttura; il numero cresce con lo
  slot (`additionalPerSlotAbove`, `baseSlot`): sei colonne di una casella entro 36 m, due in
  più per ogni slot sopra il 6°. Ogni colonna ha 30 PF e CA 5, la pill non scade (le colonne
  restano finché non vengono distrutte). Chi è sotto una colonna fa il TS Destrezza e, se
  fallisce, prende «Sulla colonna», legata alla pill. Il ⚡ «Soffitto», parte del lancio, dà a
  chi è sulla colonna 6d6 contundenti e Trattenuto, con la prova di Forza o Destrezza per
  liberarsi; il ⚡ «Danneggia colonna» a 0 PF lascia le macerie, un cerchio di 3 m (D8).

Rilettura del testo del Muro di ghiaccio con l'utente, 7 novembre (D1–D6):
- **D1.** I muri sono sottili sulle linee della griglia, come Muro di fuoco: partono da un angolo
  (`snapOrigin: "vertex"`) e le loro caselle sono quelle su un lato (`widthAnchor: "edge"`).
  Il ghiaccio è spesso 30 cm, la pietra 15 cm o 7,5 cm. Sulla mappa ogni pannello è una lastra
  (`spellStructureSlab`), non una fila di caselle. Il TS del lancio va a chi sta in quelle caselle.
- **D2.** La cortina gelida è la lastra del pannello distrutto, con il TS di chi la attraversa (un
  solo trigger `requiresCrossing`, una volta per turno), come i danni del Muro di fuoco.
- **D3.** Due modi di posa: in fila, o pannello per pannello (CAP-MULTIAREA con linee, adiacenza
  `touch`: ognuno deve toccare un altro).
- **D4.** Cupola o sfera di 3 m come terza forma del ghiaccio: un anello di una casella sul lato
  interno, con il TS al lancio e senza pannelli; i PF delle sezioni al tavolo.
- **D5.** Il Muro di pietra segue le stesse regole, con quattro varianti (3 m o 6 m, in fila o
  uno per uno).
- **D6.** Restano al tavolo i pannelli impilati in altezza e i muri orizzontali.

Sotto ogni pezzo una barra PF larga una casella, vista da tutti e senza numeri (decisione del 7
novembre): due figli `bar` e `bar-fill` senza regola, legati al pezzo, che lancio, ⚡, Termina e
Annulla portano con sé. Ogni pezzo ha il suo angolo di griglia (`gridCornerNear`): con quello del
lancio i pannelli oltre il terzo non trovavano caselle e sparivano dalla mappa (trovato in stanza
il 7 novembre).

Le zone figlie si chiamano ora in italiano anche nei promemoria: «Muro di ghiaccio · cortina
gelida», e non più con il tipo inglese; lo stesso per vortice, fessura e portale.

Non automatizzati: il costo del terreno difficile delle macerie (sono disegnate, ma il costo di
movimento viene dalla membership della radice di una zona, non dalle sue figlie), l'altezza delle
colonne e l'elevazione dei token, i pannelli impilati o ad angolo, cupola e sfera del Muro di
ghiaccio, le creature racchiuse, la permanenza del Muro di pietra dopo 10 minuti (D7).

Test: `test/capStructure.test.js`.

**CAP-ORIGIN, fatta l'11 novembre.** Studio e decisioni D1–D9 del 10 novembre, approvate
«come consigli», in quattro lotti. Le azioni che non partono dal caster sono di due tipi: da
una cosa sulla mappa (il segugio, il rampicante), che il motore misura già dalla radice
(`rangeOrigin: "root"`), e da un'altra creatura che usa la sua azione (il Soffio, il globo).

- **Rampicante Afferrante (O1).** Una pedina di una casella entro 9 m (`spellBoardTokenCore.js`,
  con l'immagine data dall'utente), concentrazione. ⚡ «Frusta», disponibile già al lancio e poi
  come azione bonus a ogni turno del caster, anche dal promemoria: TS Destrezza di una creatura
  entro 9 m dal rampicante, nessun danno. Se fallisce, accanto al pulsante del popup compare
  «Trascinala di 6 m in linea retta verso il rampicante: il token lo sposti tu» (`failureNotice`,
  D6: ogni spinta resta a mano).
- **Segugio fedele (O2).** Una pedina di una casella entro 9 m, 8 ore senza concentrazione, visibile
  a tutti (D4). A ogni inizio turno del caster, dal turno dopo il lancio, il promemoria «Morso»:
  un attacco tirato al tavolo contro una creatura entro 1,5 m dal segugio, 4d8 perforanti, senza
  costo d'azione (economia `gm`). Se a inizio turno il caster è a più di 30 m dal segugio, il
  promemoria offre «Congeda il segugio» al posto del morso (D5, `leash` nel registro dei promemoria,
  misurato solo quando il promemoria si calcola); lo stesso congedo è nel ⚡. L'abbaio resta al
  tavolo. Il testo italiano diceva «Piccola o inferiore»: ora «Piccola o superiore», come il
  manuale (D9).
- **Soffio del Drago (O3).** L'energia si sceglie al lancio (acido, freddo, fuoco, fulmine,
  veleno) e la pill di chi soffia la dice («Soffio: fuoco»). Il soffio è un'azione della creatura
  toccata: compare in «Attacchi» nella sua console attacchi (D1), costruita al volo dalla pill
  (`src/spellGrantedActionsCore.js`) come un'azione con TS di un mostro: cono di 4,5 m dal suo
  token, TS Destrezza con la CD del caster scritta al lancio, 3d6 (+1d6 per slot sopra il 2°),
  metà se superato, con le difese dei bersagli. Conta anche per l'apertura della console nel suo
  turno. Senza la CD del caster il soffio resta al tavolo.
- **Sfera congelante (O4).** Al lancio due fasi: «Scaglia subito», il lancio di sempre, e
  «Trattieni il globo» (`immediateCast` in `spellCastPhaseCore.js`). Il globo è una pill sul
  caster senza scadenza, con il round in cui esplode («Esplode al round 12», D8: niente
  detonazione automatica). Il suo ⚡ «Lancia il globo» apre nel pannello la sfera di 18 m, come
  il glifo di Simbolo: TS Costituzione, 10d6 freddo (+1d6 per slot sopra il 6°), anche su chi
  lancia, che è sempre dentro; la pill si chiude nello stesso comando e Annulla la rimette in mano.
  Il lancio sta nel ⚡ e non nella console perché la console non mette mai l'attaccante nella sua
  area, mentre il globo lo prende sempre. Il ⚡ «Consegna il globo» (D7, deciso l'11 novembre)
  scrive chi lo tiene sulla pill del caster («In mano a: Mira», `castContext.holder`) senza
  spostarla, perché l'esplosione cerca il globo sul caster; restituito al caster, la riga sparisce.
- **Drago illusorio (O6).** Studio dell'11 novembre, D1–D7 approvate, con l'immagine data
  dall'utente. Il drago è una pedina Enorme di 3×3 caselle entro 36 m, che occupa il suo spazio e
  si muove di 18 m nel turno del caster, contati come quelli della Mano arcana; non vola, non ha
  PF né CA. Al lancio si sceglie il tipo del soffio (le sei energie del testo, al posto della
  vecchia variante «Spaventato / solo danno») e, dopo aver posato il drago, il GM spunta i nemici
  che lo vedono: TS Saggezza, Spaventato per 1 minuto con il promemoria a fine turno senza linea
  di vista. Il ⚡ «Soffio», anche nel turno del lancio e dal promemoria sulla pedina, disegna il
  cono di 18 m dal bordo del drago (`placementOrigin: "root"`, D4): TS Intelligenza, 7d6 del tipo
  scelto con le difese, il caster compreso se è nel cono. Il ⚡ «Ha scoperto l'illusione» dà a una
  creatura «Vede oltre il drago», e nel popup del soffio la sua riga dice «vantaggio» (D6).

Rimasti fuori: la gittata di 12 m da chi tiene il globo, il globo posato,
il ghiaccio sull'acqua, l'abbaio del segugio, il trascinamento automatico, un mostro alleato senza
CD del caster che soffia; del drago, la linea di vista, la prova di Indagare e il soffio a metà
movimento (il GM sposta la pedina, soffia e finisce il movimento).

Test: `test/capOrigin.test.js` e, per il globo con la Cronologia vera, `test/spellSlotSpendUndo.test.js`.

L'ordine consigliato resta quello dell'audit (LINK, HP-BRANCH, CLEANSE,
RESOURCE), con CAP-ATTACK sostituita dalla console attacchi (L4). Le capacità
che toccano gli HP (HP-BRANCH, REACTION, TEMP, MAXHP, STABILIZE) vanno
progettate con `src/hpMemory.js`, le barre HP sulla mappa e i PF condivisi:
mai campi HP alternativi a `meta.hp` e `meta.hpMax`, salvo i temporanei in
`meta.tempHp`, decisi con CAP-TEMP.

### 5.4 Su misura

Forme animali, Campo anti-magia, Contingenza, Glifo di interdizione, Giara
magica, Boschetto Druidico, Fuorviare, Metamorfosi, Metamorfosi pura, Trasformazione, Inversione
della gravità, Fermare il tempo. Restano lanciati, registrati e tracciati;
automatizzarli richiederebbe un dominio proprio (forme e statistiche
sostitutive, soppressione della magia, turni extra) che non conviene
costruire per un incantesimo ciascuno. Resta da definire il perimetro di Imprigionare.

**17/12/2026.** Manto del Crociato (PHB 2014). Aura mobile di 9 m per l'incantatore e le creature non ostili. La console propone +1d4 radiosi per ogni colpo con arma, +2d4 sul critico. Le aure sovrapposte non sommano il bonus. Il lancio usa la concentrazione per un massimo di 10 round. Il testo è nel pacchetto privato del Manuale del Giocatore aggiornato.

## 6. Proposte nate dal sistema a slot

Piccole, senza HP, utili subito al tavolo:

1. **Reazioni (fatto il 24 ottobre).** Controincantesimo, Intimorire
   infernale, Scudo, Caduta morbida, Assorbire elementi e Gabbia dell'anima si
   lanciano con una reazione: il lancio segna **Reazione usata** sul caster
   nello stesso comando (`src/spellReactionCore.js` con la condizione di
   `src/reactionTrackerCore.js`, che torna da sola all'inizio del suo turno).
2. **Rituali.** 33 incantesimi del catalogo sono rituali (Identificare,
   Individuazione del magico, Presagio…): nel libro un'opzione «Lancia come
   rituale» registrerebbe il lancio senza slot con un tocco, invece di passare
   da ⚙ e «Senza slot».
3. **Dadi nella registrazione.** Per gli incantesimi registrati che hanno
   dadi (Guarigione) il pannello può
   mostrare i dadi al livello dello slot scelto, come fa per gli altri.
4. **Dati di bersaglio (fatto il 4 novembre).** Guarigione di massa dichiara
   «qualunque numero di creature» (`TARGETING_OVERRIDES`), Ossa della Terra sei
   colonne e due per slot.

## 7. Manutenzione

- La matrice semantica di settembre resta la fonte delle annotazioni per
  incantesimo; questo documento ne aggiorna stato e ordine di lavoro. Quando
  un lotto si chiude, aggiornare le righe della matrice e i conteggi di questo
  documento.
- `npm run audit:spells` rigenera lo snapshot strutturale: dopo la
  registrazione tutti i 477 risultano esposti nel pannello (`UNIFIED`), ma il
  livello di automazione non cambia, perché registrare non è automatizzare.
- Un incantesimo che entra in un registro del pannello (aree, TS, cure)
  smette da solo di essere «solo registrazione»: i test di
  `test/spellCastRecord.test.js` fissano oggi il conteggio a 75 e vanno
  aggiornati con il lotto.

## 8. Note pratiche per lavorare a un lotto

Quello che il lotto L1 ha insegnato e che il codice non dice da solo. Valgono
per ogni lotto, insieme ad `AGENTS.md`.

### 8.1 Prima di cominciare

- **Regole del 2014**: i testi del PHB 2014 e dei supplementi del catalogo,
  mai le revisioni del 2024. Dadi, TS e bersagli di L2–L4 sono nell'elenco
  della sezione 9.
- **Un lotto per volta**, con il via dell'utente. Prima del codice si spiega
  la patch; L2, L3 e L4 toccano gli HP, come molte capacità di L5+, e prima
  di quei lotti ci si ferma a spiegarne il rischio, come chiede `AGENTS.md`.
- **Dati prima di codice nuovo**: in L1–L3 si copia la forma di un
  incantesimo che funziona già (colonna «Modello già funzionante» della
  sezione 5.1); L4 e L5+ aggiungono codice solo dove lo dice la sezione 5. In
  L2–L4 cure e danni passano dai percorsi esistenti, mai da uno nuovo.
- **Nella cartella principale del repository**, non in un worktree (sezione
  8.6).

### 8.2 Trappole del motore

- `mechanics.endsOnDamage` toglie la pill a **qualunque** danno, senza
  guardare chi lo infligge (`resolveDamageEndsConditionRemovals` in
  `src/hpConditionRulesCore.js`): va bene solo se il testo dice così. Quando
  la fine dipende da chi colpisce, come per Suggestione, la pill ha
  `manualRemoval` ed `endsParentOnRemoval` e la toglie il GM.
- Le difese ai danni (`mechanics.damageDefenses`) le applicano soltanto la
  console attacchi dei PG (`src/pc-attack.js`) e la console boss
  (`src/boss-actions.js`). Il pannello incantesimi, la console ad area e la
  console HP prendono il danno come valore finale del GM.
- Le mini pill delle difese si aggiungono da sole (`effectSummaryPartsFor` in
  `src/effectLabelCore.js`), con id `damage-defense-<difesa>-<tipo>`: per
  esempio `damage-defense-resistance-poison`, oppure
  `damage-defense-immunity-all` per tutti i tipi. Se le summaryParts
  configurate ripetono una difesa, usano lo stesso id, altrimenti la mini pill
  compare due volte.
- «Qualunque numero di creature» si dichiara in `TARGETING_OVERRIDES`
  (`src/spells-srd.js`) con `{ unbounded: true }`; senza, vale il limite di
  bersagli predefinito.
- Un'aura mobile si dichiara in più punti: `MOBILE_AURA_SPELL_IDS` e
  `AREA_OVERRIDES` in `src/spellAreaCatalog.js`;
  `SELF_CAST_AURA_TARGETING_BY_SPELL`, `SELF_CAST_AURA_SPELL_IDS` e l'effetto
  di appartenenza (`membershipEffects`) in `src/spellAreaRules.js`; se l'aura
  non chiede TS, anche `AREA_PLACEMENT_ONLY_SPELL_IDS` in
  `src/areaSaveSpellRules.js`. Se l'incantesimo dava già una pill personale
  al caster, il suo id va in `MOBILE_AURA_LEGACY_CASTER_EFFECT_IDS`
  (`src/spellAuraCore.js`), che la toglie quando parte l'aura. Modello:
  Passare senza tracce.
- Il ticking degli incantesimi e il cambio di round possono passare da più di
  un percorso (`AGENTS.md`): per i TS ripetuti di L2 e i danni di zona di L3
  si leggono tutti prima di toccarne uno.

### 8.3 Test

- Test di famiglia sui pianificatori veri, non solo sui dati. Modello:
  `test/spellPassiveBenefits.test.js`, che segue la catena intera: piano
  dell'incantesimo, mutazione degli effetti, pill sul token, console attacchi
  e danno boss, fine con la concentrazione.
- Il pianificatore puro `buildEffectsMutationPlan`
  (`src/effectsMutationCore.js`) vuole le operazioni già preparate:
  `instanceIds` per le condizioni ed `entryIds` per gli incantesimi, come fa
  `prepareOperation` in `src/effectsMutations.js`. Senza id non produce
  condizioni, e il test non prova nulla.
- Coordinatore, History e Undo veri: `test/spellSlotSpendUndo.test.js`.
- Cure e danni sul piano reale del comando ad area: modello
  `test/spellHealingAndSaves.test.js`, che costruisce il comando dal contratto
  del pannello e chiama `buildSpellAreaResolutionExecutionPlan` con un
  runtime minimo (`readItems`, `readAllItems`, `readSceneMetadata`,
  `getInitiativeActorId`, `createSpellInstanceId`); gli HP risultanti sono in
  `sharedHpPreview.updates`, le condizioni tolte dal danno in
  `damageEndsRemovals`.
- Conteggi fissati che un lotto sposta: i 75 incantesimi solo registrabili
  in `test/spellCastRecord.test.js`; in `test/spellAreaRules.test.js`
  `AREA_PLACEMENT_ONLY_SPELL_IDS` (40), `MULTI_TARGET_SAVE_SPELL_IDS` (17),
  `AREA_PLACEABLE_SPELL_IDS` (135) e `AREA_POPOVER_SPELL_IDS` (152); gli
  incantesimi tracciati (361) in tre test e in
  `scripts/check-spell-catalog.mjs`. Si
  aggiornano con il lotto, con un commento che dice perché.
- `test/spellAreaIndex.test.js` fallisce finché `src/spellAreaIndex.js` non è
  rigenerato.

### 8.4 Verifica nel browser

- Server: la configurazione `boss-actions-preview` di `.claude/launch.json`
  (Vite con l'SDK di Owlbear simulato, porta 5199).
- Scheda e libro degli incantesimi:
  `/test-support/boss-actions-browser/class-features-card.html?pc=mago`, con
  il coordinatore degli effetti e la History veri; `?pc=` sceglie il
  personaggio, `?role=PLAYER` mostra la vista giocatore. Hanno un libro
  (`spellbook`) `mago` e `chierico` (le cure di L2); per provare altri
  incantesimi se ne aggiunge uno al personaggio. Gli incantesimi che passano
  dal tracker (aree, cure, TS) restano su «Esecuzione…», perché l'anteprima
  non ha il tracker: il pannello incantesimi si apre in un iframe su
  `/spell-unified-panel.html`, con la
  query di `buildSpellUnifiedPanelRouteQuery`.
- Mappa, aree e aure: `/test-support/boss-actions-browser/frame.html`
  (griglia da 70 px, token, Round +1, console boss e HP, Undo). Il controller
  delle aure non parte da solo: dalla console si importa
  `/src/spellAuraController.js`, si chiama `mountSpellAuraController()` e poi
  `requestSpellAuraReconcile()`.
- Un controllo per incantesimo rappresentativo, con la console del browser
  senza errori.

### 8.5 Chiudere il lotto

1. `npm run generate:spell-area-index` dopo ogni modifica alle regole di
   area o di TS.
2. `npm run audit:spells`: rigenera lo snapshot strutturale e conserva il
   blocco semantico.
3. Righe della matrice semantica e conteggi di questo documento (sezione 7);
   dove cambiano, anche `docs/GUIDA_UTENTE.md`, `docs/INCANTESIMI_E_ZONE.md`,
   `docs/RIFERIMENTO_FUNZIONI.md` e `docs/INDICE.md`.
4. `npm run check:spells`, `npm test`, `npm run build`, `npm run verify:dist`.

### 8.6 Commit, bundle e Windows

- Commit su `main`, uno per lotto, con il messaggio in inglese come i
  precedenti; poi un commit a parte, `build: publish production bundle from
  <sha>`, con il bundle generato da quel commit. Il push lo decide l'utente.
- La build del bundle va fatta con l'albero pulito: `dirty` in
  `dist/build-info.json` viene da `git status --porcelain`
  (`scripts/build-metadata.mjs`). `dist/` è nel `.gitignore` ma tracciato: si
  aggiunge con `git add -A -f -- dist`.
- Windows: il Git di sistema ha `core.autocrlf=true` e `.gitattributes`
  protegge soltanto `dist/`. Un worktree o un checkout nuovo scrive i file
  con fine riga CRLF, e i test che confrontano byte o hash SHA-256
  falliscono senza un vero errore. Se un worktree serve davvero:
  `core.autocrlf=false` prima del checkout; `git ls-files --eol` si legge
  separando sul tab, perché i percorsi contengono spazi; un `node_modules`
  collegato (junction) si toglie con `cmd /c rmdir` prima di
  `git worktree remove --force`, per non rischiare i `node_modules`
  principali.

## 9. Elenco completo

Lotti: L1–L4 come nella sezione 1, L5+ dopo la capacità indicata, — nessun
lotto. Gli incantesimi senza lavoro residuo sono elencati per livello.

### Pronti: bastano i dati (0)

Nessuno: i lotti L1–L3 li hanno chiusi tutti il 22 ottobre.

### Dopo una capacità condivisa (4)

Serve prima una capacità condivisa del motore (sigla CAP-…, sezione 5); poi la famiglia si completa con i dati.

| Incantesimo | Liv. | Come automatizzarlo | Lotto |
| --- | --- | --- | --- |
| Costrizione (`geas`) | 5° | CAP-CALENDAR: limiti per giorno o riposo. | L5+ |
| Dissolvi il bene e il male (`dispel-evil-and-good`) | 5° | CAP-CLEANSE: scegliere un effetto attivo e terminarlo. | L5+ |
| Tsunami (`phb2014-tsunami`) | 8° | CAP-SEQUENCE: effetto che cambia a ogni round. | L5+ |
| Tempesta di vendetta (`storm-of-vengeance`) | 9° | CAP-SEQUENCE: effetto che cambia a ogni round. | L5+ |

### Su misura (12)

Stato proprio dell'incantesimo: restano registrati e tracciati, senza lotto.

| Incantesimo | Liv. | Come automatizzarlo | Lotto |
| --- | --- | --- | --- |
| Glifo di interdizione (`glyph-of-warding`) | 3° | Su misura: incantesimo custodito e lanciato da un innesco. | — |
| Metamorfosi (`polymorph`) | 4° | Su misura: forma, statistiche e PF sostitutivi. | — |
| Fuorviare (`mislead`) | 5° | Su misura: controllo e sensi su un'altra entità. | — |
| Boschetto Druidico (`xanathar-boschetto-druidico`) | 6° | Su misura: quadrati liberi, quattro alberi e un incantesimo aggiuntivo. | — |
| Contingenza (`contingency`) | 6° | Su misura: incantesimo custodito e lanciato da un innesco. | — |
| Giara magica (`magic-jar`) | 6° | Su misura: controllo e sensi su un'altra entità. | — |
| Inversione della gravità (`reverse-gravity`) | 7° | Su misura: salita, sospensione e caduta. | — |
| Campo anti-magia (`antimagic-field`) | 8° | Su misura: soppressione della magia. | — |
| Forme animali (`animal-shapes`) | 8° | Su misura: forma, statistiche e PF sostitutivi. | — |
| Fermare il tempo (`time-stop`) | 9° | Su misura: turni extra consecutivi. | — |
| Metamorfosi pura (`true-polymorph`) | 9° | Su misura: forma, statistiche e PF sostitutivi. | — |
| Trasformazione (`shapechange`) | 9° | Su misura: forma, statistiche e PF sostitutivi. | — |

### Da verificare (1)

| Incantesimo | Liv. | Come automatizzarlo | Lotto |
| --- | --- | --- | --- |
| Imprigionare (`imprisonment`) | 9° | Regole da verificare prima di decidere. | — |

### Automatizzati (314)

Lancio e risoluzione assistiti dal pannello, dalla console ad area o dalla console attacchi.

- **Trucchetti**: Amicizia, Beffa crudele, Colpo accurato, Creare Falò, Dardo di fuoco, Deflagrazione occulta, Ferocia Primordiale, Fiamma sacra, Fiotto acido, Frusta di Spine, Guida, Infestazione, Interdizione alle Lame, Lama Roboante, Lama Verdefiamma, Lenza Elettrizzante, Morsa del Gelo, Parola Radiosa, Produrre fiamma, Raggio di gelo, Resistenza, Rintocco dei Morti, Rombo di Tuono, Salvare i morenti, Scheggia della Mente, Spruzzo velenoso, Stretta folgorante, Tocco gelido, Turbine di Spade.
- **1° livello**: Amicizia con gli animali, Anatema, Armatura di Agathys, Armatura magica, Assorbire Elementi (reazione), Bacche benefiche, Benedizione, Braccia di Hadar, Catapulta, Cerimonia (R), Charme su persone, Colpo dello Zefiro, Colpo Intrappolante, Coltello di Ghiaccio, Comando, Cura ferite, Dardo di Caos, Dardo incantato, Dardo Stregato, Dardo tracciante, Duello Obbligato, Eroismo, Favore divino, Globo Cromatico, Incuti Paura, Infliggi ferite, Intimorire infernale (reazione), Intralciare, Legame con le Bestie, Luminescenza, Mani brucianti, Marchio del cacciatore, Miscela Caustica di Tasha, Nube di nebbia, Onda tonante, Parola guaritrice, Passo veloce, Protezione dal bene e dal male, Punizione Collerica, Punizione Incandescente, Punizione Tonante, Raffica di Spine, Raggio di Infermità, Risata incontenibile, Ritirata rapida, Saltare, Santuario, Scossa Tellurica, Scudo (reazione), Scudo della fede, Sonno, Sortilegio, Spruzzo colorato, Sussurri Dissonanti, Trabocchetto, Unto, Vita falsata.
- **2° livello**: Aculeo Mentale, Aiuto, Allucinazione di Forza, Alterare sé stesso, Arma magica, Arma spirituale, Bagliore lunare, Blocca persone, Caratteristica potenziata, Cecità/sordità, Cordone di Frecce, Corona di Follia, Crescita di spine, Diavoletto di Polvere, Estasiare, Folata di vento, Frantumare, Freccia acida, Immagine speculare, Ingrandire/ridurre, Invisibilità, Levitazione, Movimenti del ragno, Nube di Pugnali, Oscurità, Passare senza tracce, Passo velato, Pelle coriacea, Percezione delle Bestie (R), Pirotecnica, Preghiera di guarigione, Protezione dai veleni, Punizione Marchiante, Raggio di affaticamento, Raggio rovente, Ragnatela, Riscaldare il metallo, Ristorare inferiore, Sciame di Palle di Neve di Snilloc, Scudiscio Mentale di Tasha, Sfera infuocata, Sfocatura, Silenzio (R), Soffio del Drago, Spirito Guaritore, Stretta della Terra di Maximilian, Suggestione, Vampa di Aganazzar, Vento di Interdizione, Vincolo della Terra, Vincolo di interdizione, Zona di verità.
- **3° livello**: Arma Elementale, Aura di Vitalità, Cerchio magico, Crescita vegetale, Dissolvi magie, Eruzione Terrestre, Evoca Raffica, Fame di Hadar, Faro di speranza, Forma gassosa, Fortezza della Mente, Frecce Infuocate, Freccia Folgorante, Fulmine, Guardiani spirituali, Intermittenza, Invocare il fulmine, Lentezza, Luce diurna, Manto del Crociato, Minuscole Meteore di Melf, Morte Apparente (R), Muro d'Acqua, Muro di Sabbia, Muro di vento, Nemici in Abbondanza, Nube maleodorante, Onda di Marea, Palla di fuoco, Parola guaritrice di massa, Passo del Tuono, Paura, Protezione dall'energia, Punizione Accecante, Rinascita, Scagliare maledizione, Sonnellino, Sudario Spirituale, Tempesta di nevischio, Tocco del vampiro, Trama ipnotica, Trasferimento di Vita, Velocità, Volare.
- **4° livello**: Allucinazione mortale, Anatema Elementale, Aura di Purezza, Aura di Vita, Charme sui Mostri, Compulsione, Confusione, Controllare acqua, Dominare bestie, Esilio, Fulgore Nauseante, Guardiano della fede, Guardiano della Natura, Inaridire, Interdizione alla morte, Invisibilità superiore, Libertà di movimento, Muro di fuoco, Ombra di Moil, Pelle di pietra, Porta dimensionale, Punizione Demoralizzante, Rampicante Afferrante, Scudo di fuoco, Segugio fedele, Sfera Acquea, Sfera al Vetriolo, Sfera della Tempesta, Sfera elastica, Tempesta di ghiaccio, Tentacoli neri.
- **5° livello**: Abilità Potenziata, Alba, Animare oggetti, Arma Sacra, Blocca mostri, Cerchio di Potere, Collera della Natura, Colpo del Vento d'Acciaio, Colpo infuocato, Cono di freddo, Contagio, Controllare Venti, Cura ferite di massa, Debilitazione, Dominare persona, Evoca Pioggia di Armi, Flusso di Energia Negativa, Guscio anti-vita, Immolazione, Maelstrom, Mano arcana, Muro di forza, Muro di Luce, Muro di pietra, Nube mortale, Onda Distruttiva, Passo Remoto, Piaga degli insetti, Punizione Esiliante, Reincarnazione, Rianimare morti, Ristorare superiore, Risveglio, Santificare, Scossa Sinaptica, Telecinesi, Trasmutare Roccia.
- **6° livello**: Abito Ultraterreno di Tasha, Bagliore solare, Banchetto degli eroi, Barriera di lame, Camminare nel vento, Carne in pietra, Catena di fulmini, Cerchio di morte, Danza irresistibile, Disintegrazione, Ferire, Globo di invulnerabilità, Guarigione, Interdizione Primordiale, Investitura del Ghiaccio, Investitura del Vento, Investitura della Fiamma, Investitura della Pietra, Muro di ghiaccio, Muro di spine, Ossa della Terra, Portale Arcano, Prigione Mentale, Proibizione (R), Sfera congelante, Sguardo penetrante, Suggestione di massa, Trasformazione di Tenser.
- **7° livello**: Corona di Stelle, Dito della morte, Gabbia di forza, Palla di fuoco ritardata, Parola del Potere Dolore, Parola divina, Resurrezione, Rigenerazione, Simbolo, Spada arcana, Spruzzo prismatico, Tempesta di fuoco, Turbine.
- **8° livello**: Antipatia/simpatia, Aura sacra, Dominare mostri, Drago Illusorio, Esplosione solare, Labirinto, Nube incendiaria, Orrido Avvizzimento di Abi-Dalzim, Oscurità della Follia, Parola del potere stordire, Regressione mentale, Terremoto.
- **9° livello**: Fatale, Guarigione di massa, Invulnerabilità, Lama del Disastro, Muro prismatico, Parola del Potere Guarire, Parola del potere uccidere, Previsione, Resurrezione pura, Sciame di meteore, Urlo Psichico.

### Tracciati: nessuna automazione utile (112)

Il lancio crea la pill con durata e concentrazione; gli effetti (informazioni, evocazioni, ambiente) si risolvono al tavolo. (R) = rituale.

- **Trucchetti**: Illusione minore, Luce, Luci danzanti, Mano magica, Messaggio, Pietra Magica, Prestidigitazione, Randello incantato, Taumaturgia.
- **1° livello**: Allarme (R), Caduta morbida (reazione), Camuffare se stesso, Comprensione dei linguaggi (R), Disco fluttuante (R), Immagine silenziosa, Individuazione del bene e del male, Individuazione del magico (R), Individuazione delle malattie e dei veleni (R), Parlare con gli animali (R), Scritto illusorio (R), Servitore inosservato (R).
- **2° livello**: Animale messaggero (R), Aura magica dell'arcanista, Bocca magica (R), Calmare emozioni, Evocare Bestia, Fiamma perenne, Individuazione dei pensieri, Lama d'Ombra, Lama infuocata, Localizza oggetto, Riposo inviolato (R), Scritta Celeste (R), Scurovisione, Serratura arcana, Trucco della corda, Vedere invisibilità.
- **3° livello**: Anti-individuazione, Camminare sull'acqua (R), Capanna (R), Chiaroveggenza, Destriero fantomatico (R), Evoca animali, Evoca Bestia d'Ombra, Evoca Demoni Minori, Evoca Folletto (Tasha), Evoca Non Morto, Fondersi nella pietra (R), Immagine maggiore, Inviare, Linguaggi, Parlare con i morti, Parlare con i vegetali, Respirare sott'acqua (R), Rimuovi maledizione (vedi anche CAP-CLEANSE), Servitore Minuscolo.
- **4° livello**: Evoca Aberrazione, Evoca Costrutto, Evoca creature boschive, Evoca Demone Maggiore, Evoca Elementale (Tasha), Evoca elementali minori, Insetto gigante, Localizza creatura, Occhio arcano, Santuario privato, Terreno illusorio.
- **5° livello**: Cerchio di teletrasporto, Comunione (R), Contattare altri piani (R), Creazione, Danza Macabra, Evoca Celestiale (Tasha), Evoca elementale, Faretra Rapida, Legame planare, Legame telepatico (R), Modificare memoria, Passapareti, Richiamo Infernale, Scrutare, Sembrare, Sogno, Traslazione arborea.
- **6° livello**: Evoca folletto, Evoca Immondo, Evocazione istantanea (R), Gabbia dell'Anima (reazione), Illusione programmata, Muovere il terreno, Scopri il percorso, Trasporto vegetale, Vigilanza e interdizione, Visione del vero.
- **7° livello**: Celare, Evoca celestiale, Forma eterea, Immagine proiettata, Miraggio arcano, Reggia meravigliosa, Simulacro, Sogno del Velo Celeste, Tempio degli Dèi.
- **8° livello**: Controllare tempo atmosferico, Fortezza Possente, Loquacità, Semipiano, Telepatia, Vuoto mentale.
- **9° livello**: Metamorfosi di Massa, Portale, Proiezione astrale.

### Solo registrazione: nessuna automazione utile (34)

Istantanei: il lancio spende lo slot e finisce nel registro, senza pill. (R) = rituale.

- **Trucchetti**: Artificio druidico, Controllare Fiamme, Folata, Modellare Acqua, Modellare Terra, Riparare.
- **1° livello**: Creare o distruggere acqua, Identificare (R), Purificare cibo e bevande (R), Trova famiglio (R).
- **2° livello**: Localizza animali o vegetali (R), Presagio (R), Scassinare, Scopri trappole, Trova cavalcatura.
- **3° livello**: Animare morti, Controincantesimo (reazione), Creare cibo e acqua.
- **4° livello**: Divinazione (R), Fabbricare, Scolpire pietra, Scrigno segreto, Trova Cavalcatura Superiore.
- **5° livello**: Comunione con la natura (R), Conoscenza delle leggende.
- **6° livello**: Alleato planare, Creare non morti, Creare Omuncolo, Disperdere, Parola del ritiro.
- **7° livello**: Spostamento planare, Teletrasporto.
- **8° livello**: Clone.
- **9° livello**: Desiderio.

