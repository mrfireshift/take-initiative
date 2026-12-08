# Contratto delle meccaniche di movimento

Questo documento definisce il comportamento del profilo di movimento usato
dallo Speed Tracker. Zone, aure e attivazioni secondarie hanno controller
indipendenti, ma i loro effetti di appartenenza possono contribuire al profilo
di movimento tramite lo stesso contratto.

## Modalità supportate

Il profilo espone cinque modalità:

- `walk`: camminare;
- `fly`: volare;
- `swim`: nuotare;
- `climb`: scalare;
- `burrow`: scavare.

La velocità salvata nella scheda personaggio rimane la velocità base di
camminare. Le altre modalità esistono soltanto quando un effetto le concede o
le copia da una modalità esistente.

Le velocità dello statblock di un mostro (`monster.speeds` nella scheda) entrano
nel profilo come un effetto passivo che le concede, quindi condizioni e
incantesimi valgono anche per loro. Se la velocità base è nulla, quell'effetto
toglie anche `walk` (`suppressModes`) e la creatura parte dalla prima modalità
che ha.

Lo Speed Tracker segue ogni creatura con almeno una modalità a velocità base
positiva, qualunque sia la sua fazione; le altre restano spente e il loro token
si muove libero. Le voci virtuali dell'ordine (tana, azioni epiche) non hanno un
token e restano spente. Ogni turno extra di un Paragon è un turno dello stesso
token, con il suo movimento.

Il cambio modalità non azzera il movimento consumato. Tutte le modalità
condividono la distanza totale già percorsa nel turno, come previsto dalle
regole 2014 per l'uso combinato di velocità differenti.

## Schema `mechanics.movement`

I campi scalari già esistenti restano validi:

```js
movement: {
  addMeters: 3,
  multiplier: 0.5,
  costMultiplier: 2,
  maximumMeters: 9,
  setMeters: 0,
  appliesTo: ["walk"],
  label: "Descrizione"
}
```

Senza `appliesTo`, i campi scalari si applicano a tutte le modalità
disponibili. `appliesTo` limita invece quei campi alle modalità elencate.
`multiplier` applica un moltiplicatore dopo i modificatori additivi,
mantenendo l'arrotondamento per difetto a caselle intere.
`costMultiplier` non cambia la velocità disponibile: moltiplica invece il costo
delle caselle percorse, come nel terreno difficile.

Un effetto può dichiarare immunità selettive e un costo legato alla direzione
del segmento:

```js
movement: {
  immunities: ["difficult-terrain", "magical-speed-reduction"],
  directional: {
    direction: "toward-source",
    costMultiplier: 2,
    sourceId: casterId,
    instanceId: spellInstanceId,
    zoneId: zoneItemId,
    label: "Folata di vento: movimento verso il caster ×2"
  }
}
```

`difficult-terrain` ignora soltanto i costi dichiarati come terreno difficile;
`magical-speed-reduction` ignora riduzioni magiche della velocità, ma non la
velocità base nulla, Prono o impedimenti non coperti dall'effetto. Il costo
direzionale è risolto sui segmenti reali, usando la posizione corrente della
`sourceId` e, quando presente, la geometria della `zoneId`.

Le modalità aggiuntive sono dichiarate in `modes`:

```js
movement: {
  modes: {
    fly: { grantMeters: 18 },
    swim: { copyFrom: "walk" },
    climb: { maximumMeters: 0 }
  }
}
```

- `grantMeters` concede la modalità con la velocità indicata;
- `copyFrom` usa la velocità base della modalità indicata;
- `addMeters`, `multiplier`, `maximumMeters` e `setMeters` possono essere applicati anche
  alla singola modalità;
- un limite su una modalità inesistente non la concede.

Un effetto trasformativo può limitare i metodi utilizzabili:

```js
movement: {
  modes: { fly: { grantMeters: 3 } },
  exclusiveModes: ["fly"]
}
```

Più concessioni della stessa modalità non si sommano: viene usata la velocità
base più alta. Più limiti usano invece il valore più restrittivo.

## Ordine di risoluzione

Per ogni modalità il resolver applica:

1. velocità base, concessioni e copie;
2. bonus e penalità additive;
3. moltiplicatori, come Velocità e Lentezza;
4. limiti massimi;
5. valori imposti;
6. condizioni che impediscono completamente il movimento.

Il costo delle caselle viene risolto separatamente. Se più effetti dichiarano
`costMultiplier`, viene usato il valore più alto invece di moltiplicarli tra
loro. I modificatori direzionali indipendenti si moltiplicano soltanto sulla
porzione di segmento interessata; la stessa combinazione di sorgente, istanza,
zona, direzione e moltiplicatore viene applicata una sola volta. Prono e
scalata aggiungono ciascuno 1,5 metri per casella al costo, anche nel terreno
difficile: Prono nella Cucitura costa il triplo, come scalare nella Ragnatela.

Un teletrasporto (Passo velato, Porta dimensionale, Passo del tuono, Passo remoto,
l'attraversamento di Portale arcano, il salto finale di Colpo del Vento d'Acciaio) e il suo
Annulla non consumano e non restituiscono movimento: il passo successivo si
misura dalla casella d'arrivo.

I dimezzamenti vengono arrotondati per difetto a caselle intere da 1,5 metri,
conservando il comportamento precedente.

## Stato e persistenza

Gli incantesimi e le condizioni restano la fonte di verità. Il profilo
risolto è derivato e non viene scritto nei metadata del token.

Le capacità di classe che dichiarano `passiveMechanics.movement` entrano nello
stesso profilo quando la capacità è presente nella build e il relativo adapter
è supportato. Possono concedere una modalità, modificare velocità o costo e
applicare un limite; una voce `not-automated` resta invece un promemoria
manuale.

Nel campo turnale `speedCheckMovement` vengono conservati soltanto:

- turno;
- movimento consumato;
- ultima casella;
- posizione iniziale;
- quota iniziale;
- modalità attiva;
- stato necessario a ricostruire il costo del movimento del turno.

Un PG scrive questo campo a inizio turno. Un'altra creatura lo scrive solo
quando si muove o quando il GM ne cambia la modalità, così un mostro fermo non
scrive nulla. Fa eccezione chi ha `movement.escape` o Libertà di movimento
(`hasMovementEscape`), perché il reminder `Spendi 1,5 m` lavora su quel campo.

Ogni segmento registrato conserva il costo effettivamente addebitato, inclusi
terreno difficile e modificatori direzionali. Il percorso usato da Undo non
ricalcola le condizioni correnti: sottrae il costo già registrato del segmento.

Per un PG la modalità selezionata vale per il turno corrente: il turno dopo
riparte da `walk`. Un'altra creatura riparte dalla modalità dell'ultimo turno,
letta da questo stesso campo. In entrambi i casi la modalità viene abbandonata
automaticamente se l'effetto che la concedeva termina.

## Cosa ricevono gli altri client

Il GM elabora il movimento e trasmette lo stato sul canale `speed-state`.
`speedSnapshotForPlayers` decide cosa ricevono gli altri client:

| Token di turno | Pagine del GM | Altri client | Avvisi di movimento |
|---|---|---|---|
| PG visibile | tutto | tutto (`ALL`, un solo messaggio) | `ALL` |
| Alleato visibile | tutto (`LOCAL`) | il movimento, con la sola modalità in uso (`REMOTE`) | `LOCAL` |
| Nemico, neutrale o token nascosto, anche un PG | tutto (`LOCAL`) | solo il turno e `disabled` (`REMOTE`) | `LOCAL` |

Un token senza fazione conta come neutrale. Se il GM nasconde o mostra il token, o ne
cambia la fazione, durante il turno, lo stato viene ritrasmesso subito. Il filtro riguarda ciò che il plugin mostra: come
per il resto, i metadata di un token nascosto arrivano comunque ai client.

## Quota e volo

Quando la modalità attiva è `fly`, ogni variazione manuale della quota consuma
movimento in entrambe le direzioni. Il delta viene convertito in caselle usando
il moltiplicatore della griglia e poi contabilizzato dallo Speed Tracker.

Il widget della quota può inoltre salvare `climbing: true` nel metadata del
token. In questo caso una variazione di quota viene contabilizzata anche con
`walk`; ogni movimento mentre il flag è attivo costa il doppio, salvo la
presenza di una modalità `climb` con velocità positiva. Il costo della scalata
si somma agli altri costi applicabili, come terreno difficile e Prono.

Le altre modalità non consumano movimento in seguito a una variazione di quota
quando il flag di scalata non è attivo.
Se il limite al movimento è attivo e la distanza verticale eccede il residuo,
la quota precedente viene ripristinata.

## Collegamenti tra i piani (solo nel VTT)

Nel VTT un token passa da un piano all'altro con un collegamento (scala, scala a
pioli, botola, portale, ascensore, passaggio). La finestra del GM chiede a Take
Initiative prima di eseguire (`provide("transfer")`, `src/floorTransferCore.js`):

- paga solo il token di turno in combattimento, con lo Speed Tracker acceso;
  un altro token, un portale o un ascensore (senza modalità) e i passaggi fuori
  dal combattimento non costano;
- la lunghezza del collegamento costa come un passo della stessa lunghezza
  nella modalità del token (`movementCostForSegment`): Prono e la scalata senza
  velocità di scalata aggiungono 1,5 m ogni 1,5 m, il terreno difficile del
  profilo moltiplica. Chi vola passa dove si cammina o si scala; chi cammina
  scala una scala a pioli; un collegamento che non ammette la modalità del token
  viene rifiutato («Qui non si passa in modalità Camminare.»);
- con il limite al movimento acceso, un residuo che non basta rifiuta con
  «Mancano 1,5 m.»; senza il limite il costo supera il residuo come una
  camminata. La deroga del GM («Passa comunque») addebita fino al residuo;
- il costo è una modifica di `speedCheckMovement` del token, scritta dal VTT
  nello stesso gruppo del passaggio: il tracker la adotta, e Ctrl+Z del VTT
  riporta piano, posizione e costo insieme. Nella History di Take Initiative
  non c'è una voce; il Combat Log ha una riga per passaggio («Scala → Mura
  4,5 m», con «· deroga» quando serve);
- lo spostamento nel piano (arrivo al centro di un portale) è annunciato come
  ricollocazione: non si paga come camminata.

## Cadute tra i piani (solo nel VTT)

Nel VTT un token a quota 0 su un piano sopra il terreno, in un punto dove niente
lo sostiene (una botola aperta, fuori dal pavimento di un piano «Vuoto»), perde
il sostegno. Il VTT lo vede, Take Initiative decide (`provide("fall")`,
`src/floorFallCore.js`):

- chi ha una velocità di volo non cade, e il GM non vede niente;
- un altro cade: il GM legge «Caduta da 4,5 m · 1d6» con «Cade» e «Resta». I dadi
  vengono dall'altezza assoluta (base del piano più quota) fino al primo piano
  che sostiene: 1d6 ogni 3 m interi, al massimo 20d6, come le cadute delle zone;
- con «Cade» il VTT scrive in un solo gruppo il token sul piano che lo sostiene
  e la quota riportata a 0, in un solo passo dell'Annulla del VTT («Caduta»);
- a caduta avvenuta (`onTransfer` con `reason: "fall"`) il token riceve la
  pillola della caduta: i danni chiesti subito, Prono se li subisce. La
  pillola è un passo dell'Annulla a sé: il primo Ctrl+Z la toglie, il secondo
  riporta il token;
- un token che smette di volare sopra il vuoto propone la caduta allo stesso
  modo (`proposeFall`).

## Volo tra i piani (solo nel VTT)

Nel VTT, con «Il volo cambia piano» acceso nella scena (lo è da sé quando c'è
un'apertura), un token che vola resta sul piano alla sua altezza. Take
Initiative scrive la quota come sempre: frecce, finestra Quota, Speed Tracker,
con la sua Cronologia e il suo Annulla. Poi lo sfondo del GM
(`src/floorTransfer.js`, `src/floorFlightCore.js`) chiede al VTT `floorAt`:

- se a quell'altezza assoluta c'è un altro piano sotto il token (un piano
  «Pieno» nella sua estensione, una superficie, un'apertura che sostiene),
  chiede `requestTransfer` con `reason: "flight"`: il token passa a quel piano
  con la stessa altezza assoluta, ricalcolata come quota sul piano nuovo. Nel
  cortile, passata la base delle Mura a 6 m, una quota di 7 diventa 1 sulle
  Mura; scendendo a 0 sopra il cortile torna su Terra a 6;
- all'aperto, fuori dall'estensione di un piano, il piano non cambia: il drago
  accanto alla torre resta sul suo, e il VTT lo disegna anche al livello del
  piano alla sua altezza;
- la riscrittura del VTT porta il campo `floorRebase`: la Cronologia e lo
  Speed Tracker la saltano, e il volo non costa movimento in più. È un passo
  dell'Annulla del VTT a sé («Volo»): il primo Ctrl+Z riporta il piano, il
  secondo la quota;
- quando la quota passa il solaio di un piano dove questo sostiene, il GM legge
  «… attraversa il solaio di Mura» per qualche secondo. Niente si blocca.

## Limiti intenzionali

- Il resolver non determina se il token si trovi in aria, acqua o su una
  parete: la modalità viene scelta dal DM.
- Fuori dal VTT la caduta e la discesa forzata non vengono automatizzate; nel
  VTT solo la caduta tra i piani, confermata dal GM.
- Le zone supportate possono dichiarare terreno difficile tramite un effetto
  di appartenenza. Il profilo lo riceve come `costMultiplier` e ne conserva la
  categoria per le immunità selettive.
- Libertà di movimento blocca le applicazioni magiche di `Paralizzato` e
  `Trattenuto`. Se sul bersaglio resta una restrizione non magica `Afferrato` o
  `Trattenuto`, all'inizio del suo turno il sistema propone il reminder
  `Spendi 1,5 m`: la scelta rimuove quella singola istanza e, quando il relativo
  `Speed Tracker` è attivo sullo stesso turno, aggiorna anche il movimento
  consumato. In assenza del tracker il reminder resta una conferma manuale del
  costo RAW.
- Una creatura a velocità 0 viene riportata indietro anche con il limite al
  movimento spento, che sia un PG o no: per spostarla a mano si spegne lo Speed
  Tracker.
- Le zone leggono le modalità dalla scheda sul token: un omonimo che le ha solo
  nel registro della stanza non vola per loro, ma vola per lo Speed Tracker.
- Le trasformazioni che consentono di alternare forma normale e speciale
  richiederanno un'azione esplicita in una fase successiva.

I casi ancora aperti sono tracciati nel [Backlog](../BACKLOG.md).
