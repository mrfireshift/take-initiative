# Importare una scheda personaggio

La scheda personaggio può essere compilata da un blocco JSON ricavato da una
scheda esistente: un PDF, una scheda cartacea o un export. Il blocco si
prepara a mano oppure chiedendolo a un assistente (ChatGPT, Claude…) con il
prompt in fondo a questa pagina.

## Come si usa

1. Apri la scheda personaggio del token e premi **Modifica**.
2. Premi **Importa**, incolla il JSON e premi **Leggi**.
3. Il pannello elenca le sezioni trovate, ognuna con un riepilogo. Togli la
   spunta a quelle che non vuoi applicare. Per incantesimi e attacchi scegli
   **Aggiungi** (aggiunge i mancanti all'elenco attuale) o **Sostituisci**.
4. Premi **Applica al modulo**: i campi delle varie schede si compilano.
5. Controlla e premi **Salva**. Fino a quel momento nulla è salvato e
   **Annulla** scarta tutto.

I nomi che il plugin non riconosce (classi, sottoclassi, incantesimi, tipi di
danno) sono elencati in rosso e vanno sistemati a mano: non vengono indovinati.

Regole di applicazione:

- statistiche, modificatori e tiri salvezza scrivono solo i valori presenti
  nel blocco; gli altri campi restano come sono;
- classi, specie e difese ai danni sostituiscono quelle attuali;
- le capacità di classe abilitate di default per le nuove classi si attivano
  come quando si aggiunge una classe a mano;
- i punti ferita **non** si importano: vivono nei metadata canonici del token,
  con le barre HP sulla mappa e la memoria HP, e si impostano dal tracker.

## Formato

Tutte le chiavi sono facoltative. I numeri possono essere scritti anche come
testo (`"+7"`, `"15"`).

```json
{
  "name": "Nyx",
  "classes": [
    { "class": "Mago", "level": 5, "subclass": "Scuola di Divinazione" }
  ],
  "species": { "name": "Dragonide cromatico", "ancestry": "Bianco" },
  "feats": ["Robusto", { "name": "Adepto Elementale", "damageType": "fuoco" }],
  "armorClass": 15,
  "speed": "9 m",
  "passivePerception": 13,
  "spellSaveDC": 15,
  "spellAttackBonus": 7,
  "abilities": { "str": 8, "dex": 14, "con": 14, "int": 18, "wis": 12, "cha": 10 },
  "savingThrows": { "int": 7, "wis": 4 },
  "damageDefenses": { "resistances": ["freddo"], "immunities": [], "vulnerabilities": [] },
  "cantrips": ["Dardo di fuoco", "Mano magica"],
  "spells": ["Scudo", "Armatura magica", { "name": "Palla di fuoco", "pinned": true }, { "name": "Volare", "prepared": false }],
  "attacks": [
    { "label": "Pugnale", "range": "melee", "attackBonus": 5, "components": [{ "type": "perforanti", "formula": "1d4+2" }] }
  ],
  "notes": "Familiare: gufo."
}
```

| Chiave | Contenuto |
| --- | --- |
| `classes` | Fino a quattro classi con livello della singola classe e sottoclasse. Classi in italiano o in inglese (`Wizard`, `Fighter`…); sottoclassi con il nome italiano del catalogo, anche parziale (`Divinazione`). Per una sola classe valgono anche `class`, `level` e `subclass` al primo livello. |
| `species` | Testo o `{ "name", "ancestry" }`: `ancestry` è l'ascendenza draconica, la sottorazza o la variante (accettati anche `subrace` e `variant`). Il nome può essere già la sottorazza ("Elfo oscuro (drow)", "Hill Dwarf"). Per una specie presente in più manuali, `source` sceglie la versione ("Volo", "Mostri del Multiverso", "Tomo dei Nemici", "Costa della Spada", "Elemental Evil", "Eberron", "Ravnica", "Theros", "Witchlight", "Strixhaven", "Tortle Package", "Wildemount", "Van Richten", "Spelljammer", "Dragonlance", "Tasha"); senza, vale la prima e l'import lo segnala. Le specie fuori dal [catalogo](SPECIE.md) vengono segnalate. |
| `supernaturalGift` | Testo o `{ "name" }` (accettati anche `gift` e `dono`): il dono soprannaturale che si aggiunge alla specie, per ora "Hollow One". Un dono sconosciuto viene segnalato. |
| `feats` | I talenti del Manuale del Giocatore, di Xanathar e di Tasha: nomi in italiano o in inglese (`"Robusto"`, `"Great Weapon Master"`), oppure `{ "name", "ability", "damageType" }` (accettata anche la chiave `talenti`). `ability` è la caratteristica del +1 di un mezzo talento che ne offre più d'una (`str`… o il nome, anche in italiano): il +1 non si somma, perché è già nei modificatori. `damageType` è il tipo scelto per Adepto Elementale: acido, freddo, fuoco, fulmine o tuono. `spells` è l'incantesimo di 1° livello scelto con Contaminazione Fatata (divinazione o ammaliamento) o Contaminazione Ombrosa (illusione o necromanzia): un incantesimo fuori da quella lista viene segnalato. Per Iniziato alla Magia, Rudimenti da Artefice e Magia degli Elfi dei Boschi: `class` è la classe di Iniziato alla Magia (bardo, chierico, druido, stregone, warlock o mago, anche in inglese), che dà la caratteristica dei suoi incantesimi; `cantrips` sono i trucchetti scelti, due per Iniziato alla Magia e uno per gli altri; `spell` (o `spells`) è l'incantesimo di 1° livello di Iniziato alla Magia e di Rudimenti da Artefice. Cecchino Magico ha `class` come Iniziato alla Magia e in `cantrips` un trucchetto con tiro per colpire (Dardo di fuoco, Deflagrazione occulta, le due lame, Pietra Magica…). Incantatore Rituale ha `class` e in `rituals` i rituali del suo libro, di qualsiasi livello: uno che non è un rituale viene segnalato, uno oltre metà del livello del personaggio resta, con l'avviso della scheda. Maestro delle Armi su Asta ha `reach` (o `portata`): `3` (metri) o `"10 ft"` con falcione, alabarda o picca; 1,5 m è il valore di base e non serve scriverlo; un altro valore viene segnalato. Rudimenti da Guerriero ha `style` (o `stile`), il nome italiano dello stile di combattimento (`"Difesa"`); Adepto Occulto ha `invocation` (o `supplica`), il nome italiano della supplica (`"Vista del Diavolo"`); Adepto di Metamagia ha `metamagic` (o `metamagia`), le due opzioni (`["Incantesimo Rapido", "Incantesimo Celato"]`); Adepto Marziale ha `maneuvers` (o `manovre`), le due manovre (`["Parata", "Attacco Preciso"]`). Un nome fuori lista viene segnalato; i prerequisiti di una supplica li controlla il GM. Le liste di classe non sono controllate: basta un trucchetto, o un incantesimo di 1° livello, del catalogo. Una classe fuori lista, un nome che non è un trucchetto, un trucchetto senza tiro per colpire per Cecchino Magico e un trucchetto di troppo vengono segnalati. L'elenco importato sostituisce quello della scheda; un talento sconosciuto viene segnalato. |
| `armorClass`, `passivePerception`, `spellSaveDC`, `spellAttackBonus` | Numeri. |
| `speed` | Metri (`9`, `"9 m"`) oppure piedi con l'unità (`"30 ft"`, `"30 piedi"`: 1,5 m ogni 5 piedi). |
| `abilities` | Punteggi (`"int": 18`) oppure `{ "score": 18, "modifier": 4 }`. In alternativa `abilityScores` (punteggi) o `abilityModifiers` (modificatori). Chiavi `str dex con int wis cha` oppure `for des cos int sag car`, anche per esteso. |
| `savingThrows` | Bonus totali dei tiri salvezza, stesse chiavi. |
| `damageDefenses` | Liste `resistances`, `immunities`, `vulnerabilities` di tipi di danno, con l'id inglese (`fire`) o il nome italiano (`fuoco`). |
| `cantrips`, `spells` | Nomi in italiano o in inglese. `spells` può essere una lista o un oggetto per livello (`{ "1": [...], "3": [...] }`). `"pinned": true` mette l'incantesimo tra i preferiti del menu 🪄; `"prepared": false` lo tiene nel libro ma non preparato (il grimorio del mago). |
| `attacks` | Come l'import della scheda Attacchi: `label`, `range` (`melee` o `ranged`), `attackBonus` (facoltativo: il bonus al tiro per colpire, da −30 a +30, che la console mostra sopra il danno), `components` (1-3, con `type` e `formula` facoltativa). Il tipo di danno può essere anche in italiano. I trucchetti e gli incantesimi d'attacco del libro non servono qui: la console li risolve da sola. Per un trucchetto fuori dal libro, da una specie o da un talento: `source: { "kind": "cantrip", "spellIds": ["ray-of-frost"] }`. |
| `notes` | Testo breve, fino a 280 caratteri. |

Gli incantesimi concessi da specie o oggetti vanno nelle **Azioni rapide**, non
nel libro: non includerli in `spells`. Quelli propri di un talento di `feats`
arrivano con il talento, tra le capacità: non vanno né in `spells` né nelle
Azioni rapide. Sono quelli di Alta Magia Drow, Magia degli Elfi dei Boschi,
Teletrasporto Fatato, Telecinesi e Telepatia, e i due delle Contaminazioni: il
Passo velato o l'Invisibilità, e l'incantesimo di 1° livello scelto, scritto in
`spells` dentro il talento. Lo stesso vale per i trucchetti e l'incantesimo di
1° livello di Iniziato alla Magia e di Rudimenti da Artefice, e per il
trucchetto degli Elfi dei Boschi e di Cecchino Magico, scritti in `cantrips` e
`spell` dentro il talento: i trucchetti vanno nel libro come «Talento»,
l'incantesimo di 1° livello fra le capacità. Tutti questi incantesimi hanno la
CD e il bonus d'attacco della caratteristica del talento, non `spellSaveDC` e
`spellAttackBonus`. I rituali di Incantatore Rituale, scritti in `rituals`,
vanno nel libro come «Talento» e si lanciano solo come rituali, senza slot.

## Prompt per un assistente

Allega il PDF della scheda e incolla:

```text
Leggi la scheda personaggio di D&D 5e allegata e restituisci SOLO un oggetto
JSON, senza commenti né testo intorno, con queste chiavi (ometti quelle che
la scheda non riporta):

name; classes: [{ class, level, subclass }] con il livello della singola
classe; species: { name, ancestry, source } con ancestry = ascendenza
draconica, sottorazza o variante e source = manuale della specie;
supernaturalGift: il dono soprannaturale, se c'è (es. "Hollow One"); feats:
i nomi dei talenti, con { name, ability } per la caratteristica del +1 di un
mezzo talento, { name, damageType } per Adepto Elementale, { name, spells }
per l'incantesimo di 1° livello scelto con Contaminazione Fatata o Ombrosa,
{ name, class, cantrips, spell } per Iniziato alla Magia con la classe scelta,
{ name, class, cantrips } per Cecchino Magico, { name, class, rituals } per
Incantatore Rituale, { name, cantrips, spell } per Rudimenti da Artefice e
{ name, cantrips } per Magia degli Elfi dei Boschi, { name, reach: 3 } per
Maestro delle Armi su Asta con falcione, alabarda o picca, { name, style } per
Rudimenti da Guerriero, { name, invocation } per Adepto Occulto, { name,
metamagic } per Adepto di Metamagia e { name, maneuvers } per Adepto Marziale,
con il nome italiano dello stile, della supplica, delle opzioni o delle
manovre; armorClass; speed in metri ("9 m") o in
piedi con l'unità ("30 ft"); passivePerception; spellSaveDC;
spellAttackBonus; abilities: punteggi di caratteristica con chiavi
str dex con int wis cha; savingThrows: bonus totali con le stesse chiavi;
damageDefenses: { resistances, immunities, vulnerabilities } con i tipi di
danno; cantrips: nomi dei trucchetti (escludi quelli dei talenti); spells:
nomi degli incantesimi conosciuti o preparati della classe (escludi quelli
concessi da talenti,
specie od oggetti), con { name, prepared: false } per quelli scritti nel
grimorio ma non preparati; attacks: [{ label, range: "melee" o "ranged",
attackBonus, components: [{ type, formula }] }] per ogni attacco con arma,
con il bonus al tiro per colpire scritto sulla scheda, il tipo di danno e la
formula del danno; notes: al massimo 280 caratteri di note utili al
combattimento.

Usa i nomi italiani del Manuale del Giocatore quando la scheda è in italiano,
altrimenti quelli inglesi. Non inventare valori assenti.
```

## Importare lo statblock di un mostro

Lo stesso pannello **Importa** legge lo statblock di un mostro: le sue azioni
diventano attacchi che la console esegue al turno del mostro (tiro per
colpire, oppure tiro salvezza con CD, area e condizione propri), il
multiattacco compare sopra gli attacchi della console.

La scheda di un nemico o di un neutrale si apre dal tracker **solo per il
GM**; i giocatori aprono soltanto quelle di personaggi e alleati.

Un blocco è uno statblock quando ha `"kind": "monster"` oppure una lista
`actions`. Le altre chiavi (`armorClass`, `speed`, `abilities`,
`savingThrows`, `damageDefenses`, `notes`) sono quelle della scheda
personaggio; in più `speeds` (le velocità oltre la camminata, in piedi o in
metri come `speed`: `{ "fly": "80 ft", "swim": "40 ft", "climb": "20 ft",
"burrow": "10 ft" }`, con `"hover": true` se vola stazionario; vale anche uno
`speed` a oggetto, `{ "walk": "40 ft", "fly": "80 ft" }`), `size` (la taglia,
in inglese o in italiano: `"large"`, `"Grande"`; propone la [dimensione del
token](GUIDA_UTENTE.md#console-attacchi-per-i-mostri)), `conditionImmunities` (le condizioni a cui il mostro è
immune, in inglese o in italiano: la console lo segna «Immune») ed
`"evasion": true` (il tratto Elusione). Le distanze sono in piedi come negli statblock (`10`,
`"10 ft"`) oppure in metri (`"3 m"`). Le velocità di `speeds` compaiono nel
riquadro **Altre velocità** della scheda e diventano le modalità del
[tracker movimento](GUIDA_UTENTE.md#8-movimento-e-condizioni-di-dd-2014).

Una difesa valida solo contro le armi non magiche va nelle liste di
`damageDefenses` come le altre, con due chiavi accanto: `nonmagical` (i suoi
tipi di danno: contundenti, perforanti o taglienti, gli altri non contano) e
`nonmagicalExcept` (i materiali che la superano: `silvered`, `adamantine`, anche
in italiano). Valgono anche `nonMagici` e `nonMagiciTranne`. Un diavolo con la
resistenza «from nonmagical attacks not made with silvered weapons»:

```json
"damageDefenses": {
  "resistances": ["cold", "bludgeoning", "piercing", "slashing"],
  "immunities": ["fire", "poison"],
  "nonmagical": ["bludgeoning", "piercing", "slashing"],
  "nonmagicalExcept": ["silvered"]
}
```

La difesa vale sempre: un'arma magica la supera con **✦ Magica** nella console,
un'arma di quel materiale [con un clic](GUIDA_UTENTE.md#console-attacchi-per-i-mostri).

Uno statblock completo:

```json
{
  "kind": "monster",
  "name": "Drago rosso adulto",
  "size": "huge",
  "armorClass": 19,
  "hitPoints": { "average": 256, "formula": "19d12+133" },
  "speed": "40 ft",
  "speeds": { "fly": "80 ft", "swim": "40 ft" },
  "abilities": { "str": 27, "dex": 10, "con": 25, "int": 16, "wis": 13, "cha": 21 },
  "savingThrows": { "dex": 6, "con": 13, "wis": 7, "cha": 11 },
  "damageDefenses": { "immunities": ["fire"] },
  "multiattack": "Usa Presenza terrificante, poi un morso e due artigli.",
  "actions": [
    { "name": "Morso", "attack": { "bonus": 14, "type": "melee", "reach": 10 },
      "damage": [{ "type": "piercing", "formula": "2d10+8" }, { "type": "fire", "formula": "2d6" }] },
    { "name": "Arco lungo", "attack": { "bonus": 6, "type": "ranged", "range": { "normal": 150, "long": 600 } },
      "uses": 3, "damage": [{ "type": "piercing", "formula": "1d8+2" }] },
    { "name": "Soffio di fuoco", "recharge": 5,
      "save": { "ability": "dex", "dc": 21, "half": true }, "area": { "shape": "cone", "size": 60 },
      "damage": [{ "type": "fire", "formula": "18d6" }] },
    { "name": "Presenza terrificante", "save": { "ability": "wis", "dc": 19 },
      "area": { "shape": "sphere", "size": 120 }, "onFail": { "condition": "frightened" },
      "note": "Ripete il TS a fine turno; immune per 24 ore dopo un successo." }
  ]
}
```

| Chiave dell'azione | Contenuto |
| --- | --- |
| `name` | Nome dell'azione. Un'azione chiamata "Multiattack" o "Multiattacco" diventa il testo del multiattacco (dal suo `note`). Un'azione bonus finisce con "(bonus action)" o "(azione bonus)", per esempio "Crushing Grip (bonus action)": la console la segna **Azione bonus**. Dal testo e da 5eTools il segno arriva da sé. |
| `attack` | Attacco con tiro per colpire: `bonus`, `type` (`melee` o `ranged`), `reach` (portata) oppure `range: { normal, long }` (gittata). Bonus, portata e gittata si mostrano, non si controllano: i dadi si tirano al tavolo. |
| `save` | Tiro salvezza al posto del tiro per colpire: `ability` (`str`… o il nome, anche in italiano), `dc`, `half: true` se chi supera subisce metà danni. Senza `area` vale per una creatura. |
| `area` | `shape` (`cone`, `line`, `sphere`, `cube`, `cylinder` o `target`) e `size` in piedi (raggio per sfera e cilindro, lato per il cubo); `width` per la linea; per `target`, `targets` è il numero di creature. `origin`: `"self"` (un soffio, «each creature within 30 feet of the dragon») o `"point"` (una sfera su un punto); `"choice": true` per «each creature of its choice». La console disegna l'area alla sua misura, o propone da sola le creature attorno al mostro. |
| `onFail` | La condizione di chi fallisce il TS (nome inglese o italiano): `condition`, `also` (fino a due condizioni in più), `duration` (`{ "rounds": 10 }` per un minuto, oppure `{ "until": "turn-end", "anchor": "target" }` per «fino alla fine del suo prossimo turno», `"source"` se è il turno del mostro) e `repeat` (`{ "timing": "turn-end", "ends": true }`: il tiro ripetuto che chiude l'effetto). Con una condizione l'azione può non avere danni. Un effetto che non è una condizione del manuale («dazed», «−1d4 al prossimo tiro») va in `effect`, al posto di `condition`: il testo dell'effetto, fino a 400 caratteri. Chi fallisce prende una pill con il nome dell'azione e quel testo, con la `duration` e il `repeat` dati. Dal testo e da 5eTools arriva da sé, per i TS senza dadi di danno. |
| `immuneHours` | Le ore di immunità a questa azione che dà un successo (`24` per la Presenza terrificante). |
| `onHit` | Su un attacco: ciò che aggiunge il colpo. `save` (`ability`, `dc`, `half`, `damage` come sopra, `conditions` in inglese o italiano, `duration` e `repeat` come in `onFail`), `grapple` (`{ "escapeDC": 13, "conditions": ["restrained"] }` se resta anche trattenuto), `prone: true`, `pushFeet`, `conditions` e `duration` (fuori dal TS: le condizioni che il colpo dà da sé, con la loro durata, senza tiro ripetuto; per esempio `"conditions": ["poisoned"], "duration": { "until": "turn-start", "anchor": "source" }`). |
| `magical` | `true` su un attacco con un'arma magica o con un incantesimo: supera le difese ai danni non magici (**✦ Magica** nella console, che la scheda ricorda). Da 5eTools arriva da sé sugli attacchi con arma di un mostro con «weapon attacks are magical» e su ogni attacco con incantesimo. |
| `damage` | Da 1 a 3 componenti `{ type, formula }`, come gli attacchi della scheda. |
| `recharge` | Ricarica: `5` per "Ricarica 5–6". Dopo l'uso la console scrive «usata»; non blocca mai: se al tavolo si ricarica, si usa di nuovo. |
| `uses` | Usi al giorno (`3` o `"3/giorno"`): finiti gli usi la console blocca l'azione; tornano con il riposo lungo. |
| `note` | Fino a 280 caratteri: la parte dell'azione che il plugin non automatizza, mostrata sotto i danni. |

### Statblock originale

Importando un mostro di 5eTools, il plugin conserva anche il suo statblock
completo, in inglese come nel libro: tipo, CA, PF, velocità, caratteristiche,
sensi, tratti, incantesimi, azioni, reazioni e azioni leggendarie. Lo trovi in
fondo alla tab **Statistiche** della scheda, nel riquadro **Statblock
originale** (chiuso: un clic lo apre).

- Compare solo sulle schede dei PNG (alleati, neutrali, nemici), mai su
  quella di un personaggio, e solo per il GM.
- Il testo resta **nel browser del GM** (come i libri dell'archivio), mai sul
  token, nella scena o nella room. I token con lo stesso nome lo ritrovano da
  soli, perché la scheda ricorda il mostro (`Goblin|MM`).
- Per un mostro dei libri tenuti nell'archivio il testo si ritrova anche
  senza reimportarlo. Altrimenti, su un altro browser o dopo una finestra in
  incognito, il riquadro dice di reimportare il mostro.
- Nel formato del plugin la chiave facoltativa `text` porta lo statblock come
  testo libero (al massimo 20.000 caratteri), conservato nello stesso modo.

### Capacità e leggendarie

- **Nella console**, scheda **Capacità**: i tratti, le reazioni e le azioni
  leggendarie del mostro, ognuno con il suo testo (dallo statblock originale)
  e, per le leggendarie, il costo («Leggendaria (2)»). Si leggono soltanto:
  le azioni leggendarie si segnano sui diamanti del tracker, gli attacchi
  restano nella scheda Attacchi.
- **Nella scheda**, tab **Capacità**: per un PNG (alleato, neutrale, nemico)
  con uno statblock di mostro, le stesse voci al posto di specie, classi e
  capacità di classe, che restano dei personaggi. Le risorse compaiono solo
  se il mostro ne ha.
- **Modalità Leggendario**: per un mostro con azioni leggendarie il pannello
  Importa mostra la riga **Leggendario: 3 azioni, 3 resistenze**, spuntata.
  Dopo **Salva** accende la modalità del tracker (diamanti e scudi) sul token
  e sugli altri token con lo stesso nome, con i numeri dello statblock (da 1
  a 5). Non tocca mai un token che ha già una modalità boss (Leggendario,
  Paragon o Epic: i diamanti già spesi restano tali) né un personaggio, e
  importare uno statblock senza leggendarie non la spegne: si toglie dal menu
  del tracker. Come il menu, non passa dalla Cronologia.
- Nel formato del plugin: `"legendary": { "actions": 3, "resistances": 3 }`.
- Un mostro con «Legendary Resistance» ma senza azioni leggendarie (il
  Marut) non può avere solo gli scudi: le resistenze restano al tavolo.

### Incantesimi del mostro

Gli incantesimi dello statblock usano le chiavi della scheda personaggio più
una propria:

- `spellSaveDC` e `spellAttackBonus`: CD e bonus degli incantesimi;
- `classes` (`[{ "class": "wizard", "level": 9 }]`) e `spells`: un
  incantatore a slot («è un incantatore di 9° livello… incantesimi da mago»).
  Classe e livello danno gli slot, calcolati dal plugin come per un
  personaggio; per un mostro le **capacità della classe partono spente**
  (resta solo la magia). Gli incantesimi vanno nel libro, tutti preparati: la
  console risolve da sola, con dadi e slot, i trucchetti e gli incantesimi
  d'attacco del libro (Dardo di fuoco, Dardo incantato…);
- `innateSpells`: gli incantesimi innati, `[{ "name": "Darkness",
  "perDay": 1 }, { "name": "Detect Magic" }]`; senza `perDay` sono a
  volontà. Ognuno diventa un'**azione rapida** (⚡): «Gratuito» a volontà,
  «Usi propri» con `perDay` usi (tornano con il riposo lungo). Un trucchetto
  a volontà va invece nel libro, dove la console lo trova tra i Trucchetti.
  `level` (facoltativo) è il livello a cui si lancia, per uno statblock
  2024 con «(level 5 version)»: diventa il livello dello slot dell'azione
  rapida, solo se più alto di quello dell'incantesimo.
  Da 5eTools, un incantesimo che l'intestazione nomina senza un elenco
  («The mephit can innately cast sleep») ha gli usi del nome del blocco
  («Innate Spellcasting (1/Day)») o dell'intestazione («misty step up to
  three times per day»); se non li dice, è a volontà.
  Dal testo e da 5eTools, un'azione che lancia soltanto un incantesimo
  («Morgantha casts lightning bolt», «casts hold person (DC 15) at 3rd
  level») diventa un innato: gli usi dal nome («(2/day)»), il livello dal
  testo, e la CD o il bonus del testo se la scheda non ne ha. Una scelta fra
  più incantesimi, un lancio con una condizione e un'azione con dadi propri
  («dealing 10 (3d6) piercing damage») restano al tavolo; un danno in più
  («an additional 5 (2d4) necrotic damage») lo dice il rapporto.
  Un incantesimo che la scheda ha già fra quelli preparati non diventa un
  innato: si lancia con gli slot, e il rapporto lo dice.
  `recharge` (facoltativo, da 2 a 6, senza `perDay`) è la ricarica di un
  innato: «Entangling Plants (Recharge 5–6)» del Vine Blight del 2024, da
  5eTools o da un'azione che lancia l'incantesimo, diventa `{ "name":
  "Entangle", "recharge": 5 }`. L'azione rapida è gratuita, e l'incantesimo
  compare anche nella scheda Incantesimi della console attacchi. Il lancio
  spende la ricarica come quella di un attacco; quando è usata, la console
  lo dice e il GM tira il d6 al tavolo.
  Le azioni rapide sono al massimo 12: quelle in più vanno in rosso.

Uno statblock di un mostro importato sopra un altro sostituisce anche classe,
libro e incantesimi innati: un mostro senza incantesimi non tiene quelli di
prima. Le azioni rapide che non sono incantesimi innati restano.

Ciò che il plugin non riconosce va in rosso, non viene indovinato. Un'azione
senza danni né tiro salvezza (un teletrasporto) è segnalata e resta da
gestire al tavolo.

### Nella console: aree, esiti, condizioni ed effetti al colpo

- **L'area.** Per un'azione ad area, **Disegna** mette la sagoma sulla mappa
  alla misura dello statblock: cono, linea e cubo partono dal token del
  mostro, una sfera su un punto si piazza dove serve; le creature dentro si
  spuntano da sole (mai il mostro). Una sfera attorno al mostro («within 30
  feet of») propone le creature senza disegnare; con «of its choice» togli
  quelle che il mostro risparmia. Si può sempre spuntare a mano.
- **Gli esiti.** Accanto a ogni creatura il suo bonus al tiro salvezza (quello
  della scheda, o il modificatore di un mostro; i dadi restano vostri),
  «Elusione» (ladro di 7° o tratto Evasion, su un TS di Destrezza che dimezza)
  e «immune a …». Oltre a «TS fallito» e «TS superato» c'è **Immune**: niente
  danni, niente condizione. Chi è immune all'unico effetto dell'azione, o ha
  già superato un'azione che dà l'immunità di 24 ore, parte su Immune.
- **Le condizioni.** Durano quanto dice lo statblock. Con il tiro ripetuto
  («can repeat the saving throw at the end of each of its turns») la
  condizione porta il promemoria del TS, con caratteristica e CD, a fine o
  inizio turno della creatura: superato, toglie la condizione (e dà
  l'immunità, se l'azione la prevede). Senza tiro ripetuto scade da sola,
  dopo i suoi round o alla fine del prossimo turno giusto. Chi supera
  un'azione con immunità prende la pillola «Immune · azione».
- **Gli effetti al colpo.** Su Colpito o Critico, sotto i danni dell'arma, il
  riquadro **Effetto del colpo**: il TS del bersaglio con il suo bonus, il danno di
  quel TS (metà o niente se superato) e le sue condizioni; «Afferrato (fuga
  CD N)», con Trattenuto finché dura la presa; Prono; la spinta da fare a
  mano (resta nel Combat Log come passo manuale). Tutto nello stesso comando
  dell'attacco: una voce di Cronologia, un Undo.

Il plugin legge queste regole dal testo dello statblock, mai dal nome del
mostro: valgono per qualunque libro. `scripts/monster-heuristics-coverage.mjs`
misura quanto copre ogni regola su un bestiario di 5eTools prima di usarlo:

```bash
node scripts/monster-heuristics-coverage.mjs bestiary-mm.json bestiary-idrotf.json --samples
```

I punti ferita (`hitPoints`, `{ "average", "formula" }` o un numero) compaiono
come riga **Punti ferita** con la media dello statblock, modificabile (il
plugin non tira la formula). Si scrivono dopo **Salva**, come PF attuali e
massimi, con lo stesso comando delle modifiche PF del tracker (una voce di
cronologia, annullabile):

- un token che ha già i suoi PF li tiene, a meno di spuntare **Sostituisci i
  PF attuali**;
- **Anche agli altri token** imposta gli stessi PF sulle altre creature con lo
  stesso nome (senza PF, o tutte con «Sostituisci»);
- i personaggi e i token con PF condivisi non vengono mai toccati: i loro PF
  si impostano dal tracker.

La scheda di un mostro resta sul suo token e nella memoria locale del browser
del GM, che la ritrova per nome su un nuovo token: non entra nella memoria
condivisa della room, il cui spazio resta alle schede dei personaggi. Su un
altro dispositivo del GM la scheda del mostro si reimporta.

### Da 5eTools

Lo stesso pannello legge il JSON di [5eTools](https://5e.tools) dei manuali
2014; quelli delle regole 2024 solo con l'opzione apposita (vedi
[Statblock 2024](#statblock-2024-opzionali)):

- incolla in **Importa** il JSON di un mostro e premi **Leggi**, oppure
- premi **Carica file** e scegli uno o più file `.json` (un bestiario intero,
  un file homebrew). Poi cerca il mostro per nome o libro e sceglilo.

Un mostro **derivato** da un altro (molti di Icewind Dale derivano dal
Manuale dei Mostri) si ricostruisce se carichi insieme anche il bestiario
della sua base; se manca, il messaggio dice quale caricare.

Sopra le sezioni compare cosa la console registra e, in **Al tavolo**, cosa
resta da gestire a mano: le azioni senza danni né tiro salvezza, gli effetti
al colpo che le regole non leggono (malattie, trascinamenti, riduzione dei PF
massimi: restano nella nota), le difese che dipendono da altro («while in dim
light or darkness», Pelle di pietra, le vulnerabilità alle armi magiche:
segnalate e non importate), le velocità valide solo in una forma o in
un caso («owl form only»), che non diventano modalità. Tratti e reazioni sono elencati con il
rimando alla scheda Capacità della console. Nomi di mostri e azioni restano in
inglese.

Le difese contro le armi non magiche («from nonmagical attacks», anche «that
aren't silvered» o «adamantine») entrano nella scheda come le altre, con la
scritta «(non magici né d'argento)». **Al tavolo** lo ricorda: per un'arma
magica o di quel materiale si ignorano nella console. Un mostro importato prima
di questa versione le riceve reimportandolo.

Gli incantesimi si leggono dai blocchi «Spellcasting» e «Innate
Spellcasting» come descritto sopra. In **Al tavolo** compaiono:

- gli slot dello statblock diversi da quelli della classe (alcuni mostri,
  come l'Acolyte o il Flameskull, ne hanno di propri: la console usa quelli
  della classe);
- una CD diversa tra i due blocchi (la scheda tiene quella del blocco a slot);
- gli usi «in comune» («3/day» senza «each»: ogni incantesimo ha i suoi usi,
  il totale si tiene al tavolo);
- un incantatore senza classe, i cui slot restano al tavolo.

Il catalogo del plugin è quello dell'SRD: gli incantesimi con il nome di un
mago (Melf's Acid Arrow, Evard's Black Tentacles…) si trovano con il nome
dell'SRD, quelli fuori dall'SRD (Witch Bolt, Chromatic Orb…) vanno in rosso.

Il plugin non contiene dati di 5eTools: i file restano in memoria solo
mentre modifichi la scheda.

### Da testo

Lo stesso pannello legge anche il **testo** di uno statblock in inglese,
delle regole 2014: incollalo in **Importa** e premi **Leggi**. Va bene il
testo copiato da un PDF, da D&D Beyond, da Homebrewery o da GM Binder (anche
il loro Markdown), fino a 20.000 caratteri. La prima riga è il nome del
mostro, e servono «Armor Class» e «Hit Points».

Il plugin lo legge come un mostro di 5eTools: stesse sezioni, stesse regole
per azioni, tiri salvezza, aree, incantesimi e leggendarie, e sopra le sezioni
la riga «Da testo: …» con cosa registra la console. In **Al tavolo** compaiono
anche le righe che non ha capito («riga non letta: …») e le sezioni che non
legge (azioni di tana, effetti regionali). Il loro testo finisce nel tratto
**Testo non letto**, così nello Statblock originale e nella scheda Capacità
non si perde niente.

Dopo **Salva**, lo statblock resta nel browser del GM come quello di 5eTools,
diviso in voci, per lo Statblock originale, la scheda Capacità e gli avvisi di
reazione. Il token tiene la sua immagine: dal testo non arriva nessun
ritratto.

Per ora non legge gli statblock in italiano né quelli delle regole 2024: per
quelli servono il JSON di 5eTools o il prompt per un assistente, qui sotto.

### Statblock 2024 (opzionali)

I mostri delle regole 2024 (il Monster Manual 2025, `XMM`, e i derivati da
una sua base) si importano solo se accendi **Importa anche i mostri delle
regole 2024** in **Opzioni → Console attacchi**. L'opzione è di questo
browser e parte spenta: spenta, l'elenco li esclude e dice quanti sono.
Accesa, compaiono con «· 2024» accanto al nome.

Il mostro si gioca con le **regole 2014 del plugin**: condizioni,
indebolimento, riposi e incantesimi del catalogo SRD. **Al tavolo** lo dice
per primo («regole 2024: condizioni e regole del tracker restano quelle del
2014»). Le regole leggono il testo 2024 come quello 2014:

- **attacchi**: bonus, portata e gittata; «has the Poisoned condition until
  the start of the assassin's next turn» mette la condizione al colpo con la
  sua durata, senza tiro salvezza; la presa con ciò che dura finché si è
  afferrati; prono. Un danno solo in certi casi («if the attack roll had
  Advantage») resta nella nota, mai sommato;
- **tiri salvezza**: caratteristica, CD e area (cono, linea, sfera, cubo,
  cilindro; un'«Emanation» è una sfera attorno al mostro); dal fallimento i
  danni, le condizioni con la durata e il tiro ripetuto; «Half damage» dà
  metà danni al successo; l'immunità dopo il successo. «Second Failure»,
  «Failure by 5 or More» e «Failure or Success» restano nella nota con la
  loro etichetta;
- **incantesimi**: a volontà e X/giorno come gli innati del 2014; «(level 5
  version)» è il livello a cui l'azione rapida lancia l'incantesimo. I nomi
  si cercano nel catalogo SRD: quelli che mancano (Mind Spike, Ice Knife,
  Vitriolic Sphere…) vanno in rosso. La «Coven Magic» delle megere e gli
  incantesimi a ricarica restano al tavolo;
- **leggendarie**: sulla scheda i numeri **fuori dalla tana** (azioni e
  resistenze leggendarie); quelli nella tana sono in **Al tavolo** e si
  cambiano dal tracker quando lo scontro è lì.

Restano al tavolo, come nel 2014, le scelte del mostro («Charmed or Poisoned
(pixie's choice)», un tipo di danno a scelta), le condizioni solo in certi
casi (dopo una carica, con il Vantaggio, «While …»), le maledizioni e le
azioni senza danni né condizioni. Lo statblock originale nella tab
Statistiche è stampato come nel manuale 2025.

### Archivio 5eTools

Invece di copiare ogni volta un JSON, il plugin può leggere i bestiari da un
archivio online di 5eTools. L'indirizzo si scrive **una volta** in
**Opzioni → Console attacchi → Archivio 5eTools** (vale solo per questo
browser) e si controlla con **Prova**. È l'indirizzo della cartella dei dati
di un mirror di 5eTools, per esempio quello su GitHub:

```text
https://raw.githubusercontent.com/5etools-mirror-3/5etools-src/main/data/
```

Il plugin non porta con sé nessun indirizzo: se il mirror cambia o sparisce
basta scriverne un altro, e **Carica file** resta come ripiego.

Poi, nella scheda: **Modifica** → **Importa** → **Archivio online** →
**Leggi l'elenco**, scegli un libro e **Aggiungi libro**. Lo fai **una volta
per libro**: i libri restano nel browser del GM (mai nella scena o nella
room) e i loro mostri compaiono nell'elenco dell'import ogni volta che apri
**Importa**, anche senza rete. Per Icewind Dale basta aggiungere il libro
della campagna: quando scegli un mostro che deriva dal Manuale dei Mostri, il
plugin scarica da solo anche quello. **Aggiorna** riscarica un libro,
**Rimuovi** lo toglie dalla memoria. In una finestra in incognito i libri
valgono solo per quella sessione.

### Immagini 5eTools (ritratto del token)

Facoltativa. In **Opzioni → Console attacchi → Immagini 5eTools** si scrive
l'indirizzo della cartella delle immagini di un mirror (quella che contiene
`bestiary/tokens/`) e si controlla con **Prova**, per esempio:

```text
https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/
```

Quando importi un mostro di 5eTools che ha un'immagine del token, il
pannello Importa mostra la sua anteprima con la casella **Usa il ritratto di
5eTools come immagine del token**, spenta di default. Spuntata, dopo
**Salva** cambia l'immagine del solo token aperto (non degli omonimi): il
token tiene il suo ingombro sulla mappa e il tracker mostra il nuovo
ritratto. L'immagine resta sul mirror: il token ne salva solo l'indirizzo,
quindi se il mirror sparisce il token resta senza immagine finché non ne
scegli un'altra in Owlbear Rodeo.

### Nel VTT: la copia di 5eTools del server

Nella versione per il VTT (take-initiative-vtt), il server del VTT può tenere
una copia di 5eTools, che si attiva dal suo portale. Quando c'è, la finestra del
GM legge dati e immagini da lì, senza GitHub, e la copia vale prima dei due
indirizzi delle opzioni. Sotto i due campi le opzioni scrivono **In uso: Copia
del VTT del …**. Gli indirizzi scritti restano come ripiego per un server
senza copia. La copia la vede solo la finestra del GM: in Owlbear Rodeo,
sul tavolo e nelle finestre dei giocatori non c'è.

**Archivio online**, **Aggiungi libro**, **Aggiorna**, la base di un mostro
derivato, l'anteprima del ritratto e il ritratto di una forma in **Altra
forma…** prendono tutti l'indirizzo della copia. Sul laptop la copia tiene solo
i libri già aggiunti: un libro nuovo, e il suo ritratto finché il server non ha
copiato le sue immagini, arrivano dagli indirizzi delle opzioni.

Un ritratto della copia scelto per un token, nell'import o in **Altra forma…**,
diventa un file della campagna prima di essere scritto sul token. Così viaggia
con la campagna (anche senza rete sul laptop) e si vede nelle finestre dei
giocatori. Un ritratto preso dallo specchio delle opzioni resta invece un
indirizzo, come su Owlbear Rodeo.

### Prompt per un assistente

Allega lo statblock (testo, immagine o PDF) e incolla:

```text
Leggi lo statblock di D&D 5e allegato e restituisci SOLO un oggetto JSON,
senza commenti né testo intorno, con queste chiavi (ometti quelle assenti):

kind: "monster"; name; size: la taglia in inglese (tiny, small, medium, large,
huge o gargantuan; di due la prima); armorClass; hitPoints: { average, formula };
speed in piedi ("40 ft"); speeds: le altre velocità, { fly, swim, climb, burrow }
in piedi, con hover: true se vola stazionario; abilities: punteggi con chiavi str dex con int
wis cha; savingThrows: bonus totali con le stesse chiavi; damageDefenses:
{ resistances, immunities, vulnerabilities } con i tipi di danno in inglese,
compresi quelli validi solo contro attacchi non magici, che vanno anche in
nonmagical, con in nonmagicalExcept i materiali che li superano (silvered,
adamantine);
multiattack: il testo del Multiattacco; actions: una voce per azione con
name e, a seconda dell'azione:
- attacco con tiro per colpire: attack: { bonus, type: "melee" o "ranged",
  reach in piedi oppure range: { normal, long } in piedi } e damage:
  [{ type, formula }] con i tipi di danno in inglese (al massimo 3);
- azione a tiro salvezza: save: { ability: str/dex/con/int/wis/cha, dc,
  half: true se chi supera subisce metà danni }, area: { shape: cone, line,
  sphere, cube, cylinder o target, size in piedi, width per la linea,
  targets per target, origin: "self" se parte dal mostro o lo circonda,
  "point" se è su un punto, choice: true per "of its choice" }, damage come
  sopra, onFail: { condition in inglese, also: altre condizioni,
  duration: { rounds } oppure { until: "turn-end", anchor: "target" o
  "source" }, repeat: { timing: "turn-end" o "turn-start", ends: true } }
  se chi fallisce subisce una condizione; immuneHours se un successo dà
  un'immunità a quell'azione;
- effetti al colpo di un attacco: onHit: { save: { ability, dc, half,
  damage, conditions, duration, repeat }, grapple: { escapeDC,
  conditions }, prone: true, pushFeet, conditions, duration } (conditions
  e duration fuori dal TS: le condizioni che il colpo dà da sé, come il
  2024 "has the Poisoned condition until …", senza tiro ripetuto);
- recharge: il numero minimo della ricarica (5 per "Recharge 5-6"); uses:
  gli usi al giorno;
- note: al massimo 280 caratteri con ciò che resta da fare al tavolo
  (ciò che le chiavi sopra non dicono).
conditionImmunities: le condizioni a cui il mostro è immune; evasion: true
se ha Elusione.
Incantesimi: spellSaveDC e spellAttackBonus; per un incantatore a slot
classes: [{ class, level }] con la classe in inglese e spells: i nomi
inglesi degli incantesimi; per gli innati innateSpells: [{ name, perDay,
level }], senza perDay se a volontà, level solo se si lancia a un livello
più alto del suo.
Non inventare valori assenti. Usa le regole del Manuale dei Mostri 2014.
```
