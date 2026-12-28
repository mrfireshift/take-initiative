// Reaction prompts, lot R0 (docs/STUDIO_AVVISI_REAZIONE.md): the reactions the plugin can notice, by the moment it
// sees (PHB 2014 and the 2014 supplements). Pure data: nothing here is spent or written. reactionCandidatesCore.js reads
// it against an event; the prompt (lot R1 on) shows the candidates and its Usa opens the flow named by `flow`.
//
// trigger, the moment the plugin sees:
// - "targeted": an attack roll has a target but no outcome yet (Misdirection).
// - "hit": the GM picks Hit or Critical in the attack console or the Boss console;
// - "damage": an outcome with damage (a hit, a failed or a passed save), before Registra;
// - "miss": the GM picks Miss;
// - "spell-cast": a creature casts a spell (the spell panel, the 🪄 menu, the attack console);
// - "move-leave" / "move-enter": a creature leaves or enters another's reach (the Speed Tracker, lot R5);
// - "move-enter-reach": a creature enters the reach of one with Polearm Master (lot F6-3, opportunityAttackCore.js);
// - "turn-end-near": a creature ends its turn near another.
// timing: "before" changes the outcome or the damage of the trigger, so it is decided before the write (the console
// stops); "after" answers without changing it, so it is a notice.
// protects: "self" (the reactor is the target), "self-or-ally" (the reactor or a friendly creature within
// rangeMeters of it), "ally" (a friendly creature other than the reactor, within rangeMeters), "other" (a creature
// other than the reactor, the attacker hostile to the reactor and within attackerRangeMeters of it).
// requiresReactorCondition / requiresAttackerCondition: an active pill on the reactor (Rage, Bladesong) or, from the
// reactor, on the attacker (Hexblade's Curse).
// attackerRangeMeters: the attacker within this distance of the reactor (unknown distance: the reaction stays).
// unlessProtectedHasFeature: the creature attacked keeps it out when it has one of the entry's features too (Sentinel).
// opportunityAttack: an opportunity attack, which a reactor with War Caster may replace with a spell (lot F6-4).
// filters: range ("melee" | "ranged"), attackRoll (an attack with a roll), critical, damageTypes (any of them).
// flow: what Usa opens, an existing flow: "cast-spell" (castReactionSpell), "spell-panel" (openReactionSpellPanel),
// "use-feature" (the Capacità tab's use: resource and reaction), "off-turn-attack" (the console off turn, with the
// reaction), "counterspell" (openCounterspellPopover), "note" (the rule only: the GM applies it at the table),
// "modifier" (lot R3b: a line on the console's draft, the damage changed and the reaction and its resource spent in the
// attack's own command, damageReactionCore.js), "activate-feature" (the feature's own activation: Tomb of Levistus).
// effect: what the reaction does, for the prompt's text and, from lot R3, the modifier ("ac-bonus", "halve",
// "reduce", "resistance", "downgrade-critical", "reroll", "retaliation", "attack", "counter", "other").
// lot: the lot of the study that wires it. R2b: the spell fails and its caster loses the slot (Magic-User's Nemesis), or
// it has no effect on the thief, who leaves its targets (Spell Thief). F6: the feats' reactions (docs/STUDIO_TALENTI.md
// §7.15), records of featCatalog.js with the ids "talento-…"; an "ac-bonus" with proficiency adds the reactor's
// proficiency bonus (Defensive Duelist).

export const REACTION_TRIGGERS = Object.freeze(["targeted", "hit", "damage", "miss", "spell-cast", "teleport", "move-leave", "move-enter", "move-enter-reach", "move-within", "move-brace",
  "turn-end-near"]);
export const REACTION_TIMINGS = Object.freeze(["before", "after"]);
// "monster-cast" (27/11, Gift of the Gulthias): the monster casts the spell its reaction names on itself, its slot and
// its reaction spent, without concentration when the text says so (monsterReactionRuntime.js); "monster-form" (27/11,
// Guardian of the Gulthias): the monster takes the form its reaction names, one of its card's quick forms, keeping its
// own hit points.
export const REACTION_FLOWS = Object.freeze(["cast-spell", "spell-panel", "use-feature", "off-turn-attack", "counterspell", "note",
  "modifier", "trinket", "pact", "activate-feature", "feature-sheet", "monster-cast", "monster-form"]);

// The option switch of each trigger (reactionPromptOptions in reactionCandidatesCore.js).
export const REACTION_TRIGGER_OPTION = Object.freeze({
  targeted: "hit", hit: "hit", damage: "damage", miss: "miss", "spell-cast": "spellCast", teleport: "spellCast",
  "move-leave": "move", "move-enter": "move", "move-enter-reach": "move", "move-within":"move", "move-brace":"move", "turn-end-near": "move",
});

export const ELEMENTAL_DAMAGE_TYPES = Object.freeze(["acid", "cold", "fire", "lightning", "thunder"]);

const entry = (value) => Object.freeze({
  protects: "self",
  rangeMeters: null,
  attackerRangeMeters: null,
  filters: Object.freeze({}),
  ...value,
  ...(value.filters ? { filters: Object.freeze({ ...value.filters }) } : {}),
  triggers: Object.freeze([...value.triggers]),
  ...(value.featureIds ? { featureIds: Object.freeze([...value.featureIds]) } : {}),
  effect: Object.freeze({ ...value.effect }),
});
const spell = (value) => entry({ source: "spell", ...value });
const feature = (value) => entry({ source: "class-feature", flow: "use-feature", ...value });
// Lot R4: a monster's reaction read from its stat block (monsterReactionParseCore.js); the amount and the melee
// requirement of a Parry come from the text, the rule shown is the stat block's own.
const monster = (value) => entry({ source: "monster", flow: "use-feature", lot: "R4", ...value });

export const REACTION_TRIGGER_CATALOG = Object.freeze([
  // A. Hit, before the damage: they change the outcome.
  spell({ id: "shield", label: "Scudo", spellId: "shield", slotLevel: 1, triggers: ["hit"], timing: "before",
    filters: { attackRoll: true }, skipIfActiveSpell: true, flow: "cast-spell", lot: "R1",
    effect: { kind: "ac-bonus", amount: 5 }, short: "+5 CA",
    rule: "+5 CA fino al suo prossimo turno, anche contro questo attacco." }),
  feature({ id: "beast-tail", label: "Coda", featureIds: ["barbaro-cammino-della-bestia-forma-della-bestia-coda"],
    triggers: ["hit"], timing: "before", filters: { attackRoll: true }, attackerRangeMeters: 3, targetsAttacker:true, lot: "R3a",
    effect: { kind: "ac-bonus", dice: "1d8" }, short: "+1d8 CA",
    rule: "Colpito da un attacco con tiro entro 3 m: tira 1d8 e lo aggiunge alla CA, anche contro questo attacco." }),
  feature({ id: "arcane-deflection", label: "Deviazione Arcana", featureIds: ["mago-magia-della-guerra-deviazione-arcana"],
    triggers: ["hit"], timing: "before", filters: { attackRoll: true }, lot: "R3a",
    effect: { kind: "ac-bonus", amount: 2 }, short: "+2 CA",
    rule: "+2 CA contro l'attacco; fino alla fine del suo prossimo turno lancia solo trucchetti." }),
  feature({ id: "glorious-defense", label: "Difesa Gloriosa", featureIds: ["paladino-giuramento-di-gloria-difesa-gloriosa"],
    triggers: ["hit"], timing: "before", protects: "self-or-ally", rangeMeters: 3, filters: { attackRoll: true }, lot: "R3a",
    effect: { kind: "ac-bonus", ability: "cha" }, short: "+ Car alla CA",
    rule: "Tu o una creatura visibile entro 3 m. Aggiungi Carisma alla CA contro il colpo, minimo +1. Se manca puoi attaccare con un’arma in portata." }),
  feature({ id:"interception",label:"Intercettazione",featureIds:["guerriero-stile-di-combattimento-interception","paladino-stile-di-combattimento-interception",
    "talento-rudimenti-da-guerriero-interception"],triggers:["hit"],timing:"before",rangeMeters:1.5,targetsHitCreature:true,
    filters:{attackRoll:true},lot:"R3b",flow:"modifier",effect:{kind:"reduce",dice:"1d10",proficiency:true},
    short:"− 1d10 + competenza",rule:"Con scudo o arma semplice o da guerra e attaccante visibile. Riduci il danno a un altro bersaglio entro 1,5 m." }),
  feature({ id:"hawk-spirit",label:"Spirito Falco",featureIds:["druido-circolo-del-pastore-totem-spirituale-spirito-falco"],
    triggers:["targeted"],timing:"before",targetsAttacker:true,filters:{attackRoll:true},lot:"R3a",
    effect:{kind:"other"},short:"Vantaggio al tiro per colpire",
    rule:"Se il bersaglio è nell’aura, puoi dare vantaggio a chi lo attacca." }),
  feature({ id:"warding-flare",label:"Lampo di Interdizione",featureIds:["chierico-dominio-della-luce-lampo-di-interdizione"],
    triggers:["targeted"],timing:"before",targetsAttacker:true,attackerRangeMeters:9,
    filters:{attackRoll:true},lot:"R3a",effect:{kind:"other"},short:"Svantaggio al tiro per colpire",
    rule:"Prima dell’esito, se vedi chi attacca e può essere accecato, imponi svantaggio al tiro per colpire." }),
  feature({ id:"bend-luck",label:"Piegare la Fortuna",
    featureIds:["stregone-magia-selvaggia-piegare-la-fortuna"],
    triggers:["targeted"],timing:"before",flow:"activate-feature",targetsAttacker:true,
    filters:{attackRoll:true},lot:"R3a",effect:{kind:"other"},short:"±1d4 · 2 punti",
    rule:"Dopo il tiro di un’altra creatura visibile, prima dell’esito, aggiungi o sottrai 1d4." }),
  feature({ id:"cosmic-omen",label:"Profezia Cosmica",
    featureIds:["druido-circolo-delle-stelle-profezia-cosmica"],
    triggers:["targeted"],timing:"before",flow:"activate-feature",targetsAttacker:true,attackerRangeMeters:9,
    filters:{attackRoll:true},lot:"R3a",effect:{kind:"other"},short:"Presagio pari +1d6, dispari −1d6",
    rule:"Prima del tiro di una creatura visibile, applica il presagio del riposo lungo. Pari +1d6, dispari −1d6." }),
  feature({ id:"war-blessing",label:"Benedizione del Dio della Guerra",
    featureIds:["chierico-dominio-della-guerra-incanalare-divinita-benedizione-del-dio-della-guerra"],
    triggers:["targeted"],timing:"before",flow:"activate-feature",targetsAttacker:true,attackerRangeMeters:9,
    filters:{attackRoll:true},lot:"R3a",effect:{kind:"other"},short:"+10 al tiro per colpire",
    rule:"Dopo il tiro e prima dell’esito, aggiungi +10 al tiro per colpire dell’attaccante." }),
  feature({ id:"shadowy-dodge", label:"Schivata dell’Ombra",
    featureIds:["ranger-cacciatore-delle-tenebre-schivata-dell-ombra",
      "ranger-revised-conclave-del-cacciatore-delle-profondita-schivata-del-cacciatore"],
    triggers:["targeted"],timing:"before",filters:{attackRoll:true},lot:"R3a",
    effect:{kind:"other"},short:"Senza vantaggio · imponi svantaggio prima dell’esito",
    rule:"Se l’attaccante non ha vantaggio, spendi la reazione prima di conoscere l’esito e imponi svantaggio a questo tiro." }),
  feature({ id:"protection", label:"Protezione", featureIds:["guerriero-stile-di-combattimento-protezione",
    "paladino-stile-di-combattimento-protezione","talento-rudimenti-da-guerriero-protezione"],
    triggers:["hit","miss"], timing:"before", rangeMeters:1.5, protects:"ally", filters:{attackRoll:true}, lot:"R3a",
    effect:{kind:"other"}, short:"Svantaggio al tiro per colpire",
    rule:"Con scudo e attaccante visibile, dichiara prima del tiro lo svantaggio contro un altro bersaglio entro 1,5 m. Conferma l’esito al tavolo." }),
  feature({ id: "warding-maneuver", label: "Manovra Protettrice", featureIds: ["guerriero-cavaliere-errante-manovra-protettrice"],
    triggers: ["hit"], timing: "before", protects: "self-or-ally", rangeMeters: 1.5, filters: { attackRoll: true }, lot: "R3b", flow: "modifier",
    effect: { kind: "resistance", acBonusDice: "1d8" }, short: "+1d8 CA, poi resistenza",
    rule: "Lui o una creatura entro 1,5 m colpita: +1d8 alla CA; se l'attacco colpisce lo stesso, resistenza al suo danno." }),
  feature({ id: "sentinel-at-deaths-door", label: "Sentinella alla Porta della Morte",
    featureIds: ["chierico-dominio-della-tomba-sentinella-alla-porta-della-morte"],
    triggers: ["hit"], timing: "before", protects: "self-or-ally", rangeMeters: 9, filters: { critical: true }, lot: "R3a",
    effect: { kind: "downgrade-critical" }, short: "Critico → colpo normale",
    rule: "Una creatura entro 9 m subisce un critico: diventa un colpo normale." }),
  feature({ id: "armor-of-hexes", label: "Armatura dei Sortilegi", featureIds: ["warlock-la-lama-del-sortilegio-armatura-dei-sortilegi"],
    triggers: ["hit"], timing: "before", filters: { attackRoll: true },
    requiresAttackerCondition: "Maledizione della Lama del Sortilegio", lot: "R3a",
    effect: { kind: "other" }, short: "d6: con 4+ manca",
    rule: "Colpito dal bersaglio della sua maledizione: tira un d6, con 4 o più l'attacco manca." }),
  feature({id:"cloud-rune",label:"Runa delle Nuvole",featureIds:["guerriero-cavaliere-runico-intagliatore-di-rune-runa-delle-nuvole"],
    triggers:["hit"],timing:"before",protects:"self-or-ally",rangeMeters:9,filters:{attackRoll:true},lot:"R3a",
    effect:{kind:"other"},short:"Devia il tiro su un altro bersaglio entro 9 m",
    rule:"Il bersaglio colpito e il nuovo devono essere entro 9 m dal Cavaliere. Conserva il tiro e verifica la nuova CA."}),
  feature({ id: "runic-shield", label: "Scudo Runico", featureIds: ["guerriero-cavaliere-runico-scudo-runico"],
    triggers: ["hit"], timing: "before", protects: "ally", rangeMeters: 18, filters: { attackRoll: true }, lot: "R3a",
    effect: { kind: "reroll" }, short: "L'attaccante ritira il d20",
    rule: "Un’altra creatura entro 18 m colpita: l'attaccante ritira il d20 e usa il nuovo tiro." }),
  // Lot F6-1, the feats: Defensive Duelist as Arcane Deflection, Second Chance as Runic Shield (its use and the reaction).
  feature({ id: "defensive-duelist", label: "Duellante Difensivo", featureIds: ["talento-duellante-difensivo"],
    triggers: ["hit"], timing: "before", filters: { range: "melee", attackRoll: true }, lot: "F6",
    effect: { kind: "ac-bonus", proficiency: true }, short: "+ competenza alla CA",
    rule: "Colpito in mischia mentre impugna un'arma accurata in cui è competente: + bonus di competenza alla CA contro questo attacco." }),
  feature({ id: "second-chance", label: "Seconda Possibilità", featureIds: ["talento-seconda-possibilita"],
    triggers: ["hit"], timing: "before", filters: { attackRoll: true }, lot: "F6",
    effect: { kind: "reroll" }, short: "L'attaccante ritira il d20",
    rule: "Colpito da un attacco con tiro di una creatura che vede: l'attaccante ritira il d20 e usa il nuovo tiro. Un uso fino all'iniziativa o al riposo breve o lungo." }),

  // B. Hit or damage, before the write: they change the damage.
  spell({ id: "absorb-elements", label: "Assorbire elementi", spellId: "xanathar-assorbire-elementi", slotLevel: 1,
    triggers: ["damage"], timing: "before", filters: { damageTypes: ELEMENTAL_DAMAGE_TYPES }, skipIfActiveSpell: true,
    flow: "spell-panel", lot: "R1", effect: { kind: "resistance", variantByType: true }, short: "Resistenza al tipo",
    rule: "Resistenza al tipo del danno, anche contro questo danno; +1d6 al suo prossimo colpo in mischia." }),
  feature({ id: "uncanny-dodge", label: "Schivata Prodigiosa", featureIds: ["ladro-schivata-prodigiosa",
    "ranger-cacciatore-difesa-del-cacciatore-superiore-schivata-prodigiosa",
    "ranger-revised-conclave-del-cacciatore-difesa-superiore-del-cacciatore-schivata-prodigiosa",
    "ranger-revised-conclave-della-bestia-difesa-superiore-della-bestia"],
  triggers: ["hit"], timing: "before", filters: { attackRoll: true }, lot: "R3b", flow: "modifier",
  effect: { kind: "halve" }, short: "Danno dimezzato",
  rule: "Colpito da un attaccante che vede: dimezza il danno di questo attacco." }),
  feature({id:"stone-endurance",label:"Resistenza della pietra",
    featureIds:["specie-goliath-resistenza-della-pietra","specie-goliath-multiverso-resistenza-della-pietra"],
    triggers:["damage"],timing:"before",flow:"modifier",lot:"R3b",effect:{kind:"reduce",dice:"1d12",ability:"con"},
    short:"− 1d12 + Cos",rule:"Riduci i danni di 1d12 + Costituzione prima di registrarli."}),
  feature({id:"hadozee-dodge",label:"Schivata hadozee",featureIds:["specie-hadozee-schivata-hadozee"],
    triggers:["damage"],timing:"before",flow:"modifier",lot:"R3b",effect:{kind:"reduce",dice:"1d6",proficiency:true},
    short:"− 1d6 + competenza",rule:"Riduci i danni di 1d6 + competenza prima di registrarli."}),
  // Lot F9-3: Martial Adept's maneuver too (featCatalog.js), with the feat's die.
  feature({ id: "parry-maneuver", label: "Parata", featureIds: ["guerriero-maestro-di-battaglia-manovre-parata", "talento-adepto-marziale-parata","tecnica-superiore-parata"],
    triggers: ["damage"], timing: "before", filters: { range: "melee", attackRoll: true }, lot: "R3b", flow: "modifier",
    effect: { kind: "reduce", dice: "superiority", ability: "dex" }, short: "− dado di superiorità + Des",
    rule: "Danneggiato da un attacco in mischia: riduce il danno di un dado di superiorità + modificatore di Destrezza." }),
  feature({ id: "opportunist", label:"Opportunista", featureIds:["monaco-via-dell-ombra-opportunista"],
    triggers:["hit"], timing:"after", filters:{attackRoll:true}, flow:"off-turn-attack", lot:"R3c",
    rangeMeters:1.5, targetsHitCreature:true, effect:{kind:"attack"}, short:"Attacco in mischia",
    rule:"Un’altra creatura ha colpito il bersaglio entro 1,5 m dal monaco. Usa la reazione per attaccarlo in mischia." }),
  feature({ id: "deflect-missiles", label: "Deviare Proiettili", featureIds: ["monaco-deviare-proiettili"],
    triggers: ["hit"], timing: "before", filters: { range: "ranged", attackRoll: true }, lot: "R3b", flow: "modifier",
    effect: { kind: "reduce", dice: "1d10", ability: "dex", plusLevel: "monaco" }, short: "− 1d10 + Des + livello",
    rule: "Colpito da un attacco con arma a distanza: riduce il danno di 1d10 + Destrezza + livello da monaco." }),
  feature({ id: "song-of-defense", label: "Canzone di Difesa", featureIds: ["mago-canto-della-lama-canzone-di-difesa"],
    triggers: ["damage"], timing: "before", requiresReactorCondition: "Melodia della Lama", lot: "R3b", flow: "modifier",
    effect: { kind: "reduce", perSlotLevel: 5 }, short: "− 5 per livello dello slot",
    rule: "Subisce danni con il Canto della Lama attivo: spende uno slot e riduce il danno di 5 per livello dello slot." }),
  feature({ id: "protective-field", label: "Campo Protettivo", featureIds: ["guerriero-guerriero-psionico-potere-psionico-campo-protettivo"],
    triggers: ["damage"], timing: "before", protects: "self-or-ally", rangeMeters: 9, lot: "R3b", flow: "modifier",
    effect: { kind: "reduce", dice: "psionic", ability: "int" }, short: "− dado psionico + Int",
    rule: "Lui o una creatura entro 9 m subisce danni: li riduce di un dado psionico + modificatore di Intelligenza." }),
  feature({ id:"protective-bond",label:"Legame Protettivo",featureIds:["chierico-dominio-della-pace-legame-protettivo"],
    triggers:["damage"],timing:"before",protects:"ally",rangeMeters:9,lot:"R3b",flow:"modifier",
    effect:{kind:"transfer"},short:"Prendi i danni",
    rule:"Scegli uno spazio libero entro 1,5 m da chi proteggi. Sposta lì la pedina quando confermi i danni." }),
  feature({ id:"aura-of-guardian",label:"Aura del Guardiano",featureIds:["paladino-giuramento-di-redenzione-aura-del-guardiano"],
    triggers:["damage"],timing:"before",protects:"ally",rangeMeters:3,lot:"R3b",flow:"modifier",
    effect:{kind:"transfer"},short:"Danno al Paladino",
    rule:"Il Paladino subisce il danno al posto della creatura entro 3 m (9 m dal 18°). Gli altri effetti restano sulla creatura." }),
  feature({ id:"projected-ward",label:"Interdizione Proiettata",featureIds:["mago-scuola-di-abiurazione-interdizione-proiettata"],
    triggers:["damage"],timing:"before",protects:"ally",rangeMeters:9,lot:"R3b",flow:"modifier",
    effect:{kind:"reduce"},short:"Interdizione Arcana",
    rule:"Proteggi una creatura visibile entro 9 m. L’interdizione assorbe i danni fino a esaurire i suoi PF." }),
  feature({ id: "spirit-shield", label: "Spiriti Protettori", featureIds: ["barbaro-cammino-del-guardiano-ancestrale-spiriti-protettori"],
    triggers: ["damage"], timing: "before", protects: "ally", rangeMeters: 9, requiresReactorCondition: "Ira", lot: "R3b", flow: "modifier",
    effect: { kind: "reduce", dice: "2d6" }, short: "− 2d6 (3d6, 4d6)",
    rule: "Un’altra creatura visibile entro 9 m subisce danni, con l’Ira attiva: li riduce di 2d6 (3d6 al 10°, 4d6 al 14°)." }),
  feature({ id: "guardian-coil", label: "Spirale Guardiana", featureIds: ["warlock-l-insondabile-spirale-guardiana"],
    triggers: ["damage"], timing: "before", lot: "R3b", flow: "modifier",
    effect: { kind: "reduce", dice: "1d8" }, short: "− 1d8 (2d8)",
    rule: "Una creatura entro 3 m dal tentacolo subisce danni: li riduce di 1d8 (2d8 al 10°). Un alleato resta a giudizio del GM." }),
  feature({ id: "deflect-energy", label: "Corpo del Sé Astrale", featureIds: ["monaco-via-del-se-astrale-corpo-del-se-astrale"],
    triggers: ["damage"], timing: "before", filters: { damageTypes: ["acid", "cold", "fire", "force", "lightning", "thunder"] },
    lot: "R3b", flow: "modifier",
    effect: { kind: "reduce", dice: "1d10", ability: "wis" }, short: "− 1d10 + Sag (minimo 1)",
    rule: "Con il corpo astrale riduci di 1d10 + Saggezza (minimo 1) i danni da acido, freddo, fuoco, forza, fulmine o tuono." }),
  feature({ id: "spectral-defense", label: "Difesa Spettrale", featureIds: ["ranger-viandante-dell-orizzonte-difesa-spettrale"],
    triggers: ["damage"], timing: "before", filters: { attackRoll: true }, lot: "R3b", flow: "modifier",
    effect: { kind: "resistance", instance: true }, short: "Resistenza a questo danno",
    rule: "Subisce danni da un attacco: resistenza a tutto il danno di questo attacco." }),
  feature({id:"soul-trinket",label:"Pegni dei Defunti",featureIds:["ladro-fantasma-pegni-dei-defunti"],
    triggers:["damage"],targetsHitCreature:true,timing:"after",flow:"trinket",lot:"R3c",effect:{kind:"other"},
    short:"Conferma morte e visibilità",rule:"Se la creatura è morta entro 9 m, puoi creare un pegno con la reazione."}),
  feature({id:"chain-investment",label:"Investitura del Signore delle Catene",
    featureIds:["warlock-suppliche-occulte-investitura-del-signore-delle-catene"],link:"familiar",
    triggers:["damage"],timing:"before",flow:"modifier",lot:"R3b",effect:{kind:"resistance",instance:true},
    short:"Resistenza del famiglio",rule:"Il famiglio collegato ottiene resistenza a questo danno."}),
  feature({id:"talisman-rebuke",label:"Castigo del Talismano",
    featureIds:["warlock-suppliche-occulte-castigo-del-talismano"],link:"wearer",targetsAttacker:true,
    triggers:["hit"],filters:{attackRoll:true},timing:"after",flow:"pact",lot:"R3c",effect:{kind:"retaliation"},
    short:"Attaccante visibile entro 9 m",rule:"Danni psichici all’attaccante e spinta facoltativa dal portatore."}),
  feature({id:"protector-gift",label:"Dono del Protettore",
    featureIds:["warlock-suppliche-occulte-dono-del-protettore"],link:"protected",targetsHitCreature:true,
    triggers:["damage"],timing:"after",flow:"pact",lot:"R3c",effect:{kind:"other"},
    short:"Conferma che il firmatario è vivo · 1 PF",rule:"Una volta per riposo lungo. Non consuma reazione."}),
  feature({ id: "swarming-dispersal", label: "Dispersione Brulicante", featureIds: ["ranger-custode-degli-sciami-dispersione-brulicante"],
    triggers: ["damage"], timing: "before", lot: "R3b", flow: "modifier",
    effect: { kind: "resistance", instance: true, teleportMeters: 9 }, short: "Resistenza, poi 9 m",
    rule: "Subisce danni: resistenza a questo danno, poi si teletrasporta fino a 9 m." }),
  feature({ id: "dampen-elements", label: "Mitigare Elementi", featureIds: ["chierico-dominio-della-natura-mitigare-elementi"],
    triggers: ["damage"], timing: "before", protects: "self-or-ally", rangeMeters: 9, filters: { damageTypes: ELEMENTAL_DAMAGE_TYPES }, lot: "R3b", flow: "modifier",
    effect: { kind: "resistance", instance: true }, short: "Resistenza a questo danno",
    rule: "Lui o una creatura entro 9 m subisce acido, freddo, fuoco, fulmine o tuono: resistenza a questo danno." }),
  feature({ id: "tomb-of-levistus", label: "Tomba di Levistus", featureIds: ["warlock-suppliche-occulte-tomba-di-levistus"],
    triggers: ["damage"], timing: "before", lot: "R3b", flow: "activate-feature",
    effect: { kind: "other", tempHp: true }, short: "PF temporanei, poi incapacitato",
    rule: "Subisce danni: 10 PF temporanei per livello da warlock che assorbono questo danno; vulnerabile al fuoco e incapacitato fino alla fine del suo prossimo turno." }),
  feature({ id: "cutting-words", label: "Parole Taglienti", featureIds: ["bardo-collegio-della-sapienza-parole-taglienti"],
    triggers: ["damage"], timing: "before", protects: "other", attackerRangeMeters: 18, lot: "R3b", flow: "modifier",
    effect: { kind: "reduce-roll", dice: "bardic" }, short: "− dado di Ispirazione al tiro",
    rule: "Devi vedere chi tira entro 18 m. Deve sentirti e non essere immune al fascino. Sottrai il dado di Ispirazione al tiro dei danni prima di applicare i TS." }),

  // C. After the damage: notices.
  feature({ id: "unstable-backlash", label: "Reazione Instabile", featureIds: ["barbaro-cammino-della-magia-selvaggia-reazione-instabile"],
    triggers: ["damage"], timing: "after", flow: "feature-sheet", lot: "R3c",
    effect: { kind: "other" }, short: "Nuovo Impeto in Capacità",
    rule: "Se hai subito danni in Ira puoi cambiare Impeto. Conferma il nuovo esito nella scheda per spendere la reazione." }),
  spell({ id: "hellish-rebuke", label: "Intimorire infernale", spellId: "hellish-rebuke", slotLevel: 1, triggers: ["damage"],
    timing: "after", attackerRangeMeters: 18, flow: "spell-panel", targetsAttacker: true, lot: "R1",
    effect: { kind: "retaliation", dice: "2d10", type: "fire" }, short: "2d10 fuoco",
    rule: "Dopo il danno, l'attaccante entro 18 m tira un TS Destrezza: 2d10 fuoco, metà se lo supera." }),
  feature({ id: "berserker-retaliation", label: "Ritorsione", featureIds: ["barbaro-cammino-del-berserker-ritorsione"],
    triggers: ["damage"], timing: "after", attackerRangeMeters: 1.5, flow: "off-turn-attack", targetsAttacker: true, lot: "R3c",
    effect: { kind: "attack" }, short: "Attacco in mischia",
    rule: "Danneggiato da una creatura entro 1,5 m: un attacco con arma in mischia contro di lei." }),
  feature({ id: "wrath-of-the-storm", label: "Collera della Tempesta", featureIds: ["chierico-dominio-della-tempesta-collera-della-tempesta"],
    triggers: ["hit"], timing: "after", attackerRangeMeters: 1.5, targetsAttacker: true, lot: "R3c",
    effect: { kind: "retaliation", dice: "2d8", types: ["lightning", "thunder"] }, short: "2d8 fulmine o tuono",
    rule: "Colpito da una creatura entro 1,5 m: TS Destrezza, 2d8 fulmine o tuono, metà se lo supera." }),
  feature({ id: "storms-fury", label: "Furia della Tempesta", featureIds: ["stregone-stregoneria-della-tempesta-furia-della-tempesta"],
    triggers: ["hit"], timing: "after", filters: { range: "melee", attackRoll: true }, targetsAttacker: true, lot: "R3c",
    effect: { kind: "retaliation", type: "lightning", perLevel: "stregone" }, short: "Fulmine = livello",
    rule: "Colpito in mischia: l'attaccante subisce danni da fulmine pari al livello da stregone, TS Forza o spinto fino a 6 m." }),
  feature({ id: "raging-storm", label: "Tempesta Furibonda", featureIds: ["barbaro-cammino-dell-araldo-della-tempesta-tempesta-furibonda"],
    triggers: ["hit"], timing: "after", attackerRangeMeters: 3, requiresReactorCondition: "Ira", targetsAttacker: true, lot: "R3c",
    effect: { kind: "retaliation" }, short: "Danni all'attaccante",
    rule: "Deserto: colpito da una creatura nell'aura, TS Destrezza o danni da fuoco pari a metà del livello da barbaro." }),
  feature({ id: "misty-escape", label: "Fuga Velata", featureIds: ["warlock-il-signore-fatato-fuga-velata"],
    triggers: ["damage"], timing: "after", lot: "R3c",
    effect: { kind: "other" }, short: "Invisibile e 18 m",
    rule: "Subisce danni: diventa invisibile e si teletrasporta fino a 18 m." }),
  // Lot F6-1: Fade Away's part puts its Invisible pill, with the feat's use and the reaction.
  feature({ id: "fade-away", label: "Scomparire", featureIds: ["talento-scomparire-invisibile"],
    triggers: ["damage"], timing: "after", flow: "activate-feature", lot: "F6",
    effect: { kind: "other" }, short: "Invisibile fino al suo prossimo turno",
    rule: "Subito dopo un danno: invisibile fino alla fine del suo prossimo turno, o finché non attacca, infligge danni o costringe a un tiro salvezza." }),
  feature({ id: "rebuke-the-violent", label: "Intimorire i Violenti",
    featureIds: ["paladino-giuramento-di-redenzione-incanalare-divinita-intimorire-i-violenti"],
    triggers: ["damage"], timing: "after", protects: "other", filters:{attackRoll:true}, attackerRangeMeters: 9, targetsAttacker: true, lot: "R3c",
    effect: { kind: "retaliation", type: "radiant", equalToDamage: true }, short: "Radiosi pari al danno",
    rule: "Una creatura entro 9 m danneggia un altro: TS Saggezza, radiosi pari al danno inflitto, metà se lo supera." }),

  // D. Miss: notices.
  feature({ id:"brace",label:"Prepararsi",featureIds:["guerriero-maestro-di-battaglia-manovre-brace","talento-adepto-marziale-brace","tecnica-superiore-brace"],
    triggers:["move-brace"],timing:"after",flow:"off-turn-attack",targetsMover:true,lot:"R3c",
    effect:{kind:"attack"},short:"Attacco con arma in mischia",
    rule:"Se vedi chi entra in portata, seleziona Prepararsi in Attacchi. Spendi reazione e dado anche se manchi." }),
  feature({ id: "riposte", label: "Replica", featureIds: ["guerriero-maestro-di-battaglia-manovre-replica", "talento-adepto-marziale-replica","tecnica-superiore-replica"],
    triggers: ["miss"], timing: "after", filters: { range: "melee" }, flow: "off-turn-attack", targetsAttacker: true, lot: "R3c",
    effect: { kind: "attack", plusDice: "superiority" }, short: "Attacco + dado di superiorità",
    rule: "Mancato in mischia: un attacco in mischia contro l'attaccante, con il dado di superiorità ai danni." }),
  feature({ id: "stand-against-the-tide", label: "Opporsi alla Marea", featureIds: [
    "ranger-cacciatore-difesa-del-cacciatore-superiore-opporsi-alla-marea",
    "ranger-revised-conclave-del-cacciatore-difesa-superiore-del-cacciatore-opporsi-alla-marea"],
  triggers: ["miss"], timing: "before", filters: { range: "melee", attackRoll:true }, lot: "R3c",
  effect: { kind: "other" }, short: "Ripete su un altro",
  rule: "Mancato in mischia: l'attaccante ripete l'attacco contro un'altra creatura a scelta del ranger." }),
  feature({ id: "sun-shield", label: "Scudo Solare", featureIds: ["monaco-via-dell-anima-solare-scudo-solare"],
    triggers:["hit"], timing:"after", filters:{range:"melee",attackRoll:true}, targetsAttacker:true, lot:"R3c",
    effect:{kind:"retaliation",type:"radiant"}, short:"5 + Sag · radiosi",
    rule:"Quando sei colpito in mischia con la luce accesa puoi infliggere danni radiosi all’attaccante." }),
  feature({id:"illusory-self",label:"Sosia Illusorio",featureIds:["mago-scuola-di-illusione-sosia-illusorio"],
    triggers:["targeted"],timing:"before",filters:{attackRoll:true},lot:"R3a",
    effect:{kind:"other"},short:"L’attacco manca il Mago",
    rule:"Interponi il duplicato quando una creatura tira per colpirti. L’attacco manca e il sosia scompare."}),
  feature({id:"instinctive-charm",label:"Fascino Istintivo",featureIds:["mago-scuola-di-ammaliamento-fascino-istintivo"],
    triggers:["targeted"],timing:"before",filters:{attackRoll:true},attackerRangeMeters:9,lot:"R3a",
    effect:{kind:"other"},short:"TS Saggezza dell’attaccante",
    rule:"Prima dell’esito, se vedi l’attaccante e un’altra creatura è a portata. Se fallisce attacca la più vicina. A parità sceglie lui."}),
  feature({id:"misdirection",label:"Fuorviare",featureIds:["ladro-pianificatore-fuorviare"],
    triggers:["targeted"],timing:"before",filters:{attackRoll:true},lot:"R3a",
    effect:{kind:"other"},short:"Devia sulla creatura che offre copertura entro 1,5 m",
    rule:"Prima del tiro, scegli la creatura che ti offre copertura contro questo attacco."}),
  feature({ id: "redirect-attack", label: "Andatura Ondeggiante", featureIds: ["monaco-via-del-maestro-ubriaco-andatura-ondeggiante"],
    triggers: ["miss"], timing: "before", filters: { range: "melee" }, lot: "R3c",
    effect: { kind: "other" }, short: "1 ki · devia su una creatura visibile entro 1,5 m",
    rule: "Mancato in mischia: con 1 ki il Monaco devia il colpo su una creatura visibile entro 1,5 m dal Monaco, diversa dall’attaccante." }),
  feature({id:"soul-vengeance",label:"Anima di Vendetta",featureIds:["paladino-giuramento-di-vendetta-anima-di-vendetta"],
    triggers:["hit","miss"],timing:"after",filters:{attackRoll:true},flow:"off-turn-attack",targetsAttacker:true,lot:"P6h",
    effect:{kind:"attack"},short:"Attacco con arma in mischia",
    rule:"Il nemico del Giuramento di Inimicizia ha attaccato. Puoi usare la reazione per colpirlo se è a portata."}),
  feature({ id: "giant-killer", label: "Uccisore di Giganti", featureIds: ["ranger-cacciatore-preda-del-cacciatore-uccisore-di-giganti",
    "ranger-revised-conclave-del-cacciatore-preda-del-cacciatore-uccisore-di-giganti"],
  triggers: ["hit", "miss"], timing: "after", attackerRangeMeters: 1.5, flow: "off-turn-attack", targetsAttacker: true, lot: "R3c",
  effect: { kind: "attack" }, short: "Attacco (Grande o più)",
  rule: "Una creatura Grande o più grande entro 1,5 m lo attacca: subito dopo, un attacco con arma contro di lei." }),
  // Lot F6-2 (decision K2): Sentinel, a hostile creature within 1.5 m attacks another, hit or missed; not when the creature
  // attacked has the feat too.
  feature({ id: "sentinel-strike", label: "Sentinella", featureIds: ["talento-sentinella"],
    triggers: ["hit", "miss"], timing: "after", protects: "other", attackerRangeMeters: 1.5, filters: { attackRoll: true },
    unlessProtectedHasFeature: true, flow: "off-turn-attack", targetsAttacker: true, lot: "F6",
    effect: { kind: "attack" }, short: "Attacco in mischia",
    rule: "Una creatura entro 1,5 m attacca un altro, che non ha Sentinella: un attacco in mischia con arma contro di lei." }),

  // E. A spell cast nearby.
  spell({ id: "counterspell", label: "Controincantesimo", spellId: "counterspell", slotLevel: 3, triggers: ["spell-cast"],
    timing: "before", casterRangeMeters: 18, flow: "counterspell", targetsCaster: true, lot: "R2",
    effect: { kind: "counter" }, short: "Contrasta",
    rule: "Una creatura entro 18 m lancia un incantesimo: lo contrasta, automatico fino al livello dello slot, oltre prova con CD 10 + livello." }),
  feature({ id: "magic-users-nemesis", label: "Nemesi degli Incantatori", featureIds: ["ranger-uccisore-di-mostri-nemesi-degli-incantatori"],
    triggers: ["spell-cast","teleport"], timing: "before", casterRangeMeters: 18, targetsCaster: true, lot: "R2b",
    effect: { kind: "counter", save: "wis" }, short: "TS Saggezza o fallisce",
    rule: "Una creatura visibile entro 18 m lancia un incantesimo o si teletrasporta. Se fallisce il TS Saggezza contro la CD del Ranger, il tentativo va sprecato." }),
  feature({ id: "spell-thief", label: "Ladro di Incantesimi", featureIds: ["ladro-mistificatore-arcano-ladro-di-incantesimi"],
    triggers: ["spell-cast"], timing: "before", requiresSpellTarget: true, targetsCaster: true, lot: "R2b",
    effect: { kind: "counter", save: "spellcasting" }, short: "Ruba l'incantesimo",
    rule: "Bersaglio di un incantesimo: il caster tira un TS con la sua caratteristica da incantatore; se fallisce, l'effetto non ha effetto sul ladro, che ruba l'incantesimo." }),
  // Lot F6-4 (decision K4): Mage Slayer, at the spell panel's cast as Counterspell; Usa opens the attack console off turn.
  feature({ id: "mage-slayer", label: "Sterminatore di Maghi", featureIds: ["talento-sterminatore-di-maghi"],
    triggers: ["spell-cast"], timing: "before", casterRangeMeters: 1.5, targetsCaster: true, flow: "off-turn-attack", lot: "F6",
    effect: { kind: "attack" }, short: "Attacco in mischia",
    rule: "Una creatura entro 1,5 m lancia un incantesimo: un attacco in mischia con arma contro di lei, con la reazione." }),

  // F. Movement (lot R5, off by default).
  entry({ id: "opportunity-attack", label: "Attacco di opportunità", source: "universal", triggers: ["move-leave"], timing: "after",
    flow: "off-turn-attack", targetsMover: true, lot: "R5", opportunityAttack: true, effect: { kind: "attack" }, short: "Attacco in mischia",
    rule: "Una creatura ostile esce dalla sua portata, se non si è disimpegnata: un attacco in mischia contro di lei." }),
  feature({id:"hold-the-line",label:"Mantenere la Posizione",featureIds:["guerriero-cavaliere-errante-mantenere-la-posizione"],
    triggers:["move-within"],timing:"after",flow:"off-turn-attack",targetsMover:true,lot:"R5",opportunityAttack:true,
    effect:{kind:"attack"},short:"Attacco di opportunità",rule:"Un nemico si muove di almeno 1,5 m entro la portata. Se colpisci, velocità 0."}),
  // Lot F6-3: Polearm Master, a hostile creature enters the reach (3 m when chosen on the sheet); the console off turn.
  feature({ id: "polearm-master-reach", label: "Maestro delle Armi su Asta", featureIds: ["talento-maestro-delle-armi-su-asta"],
    triggers: ["move-enter-reach"], timing: "after", flow: "off-turn-attack", targetsMover: true, lot: "F6", opportunityAttack: true,
    effect: { kind: "attack" }, short: "Attacco di opportunità",
    rule: "Una creatura ostile entra nella sua portata, con falcione, alabarda, picca, bastone ferrato o lancia: un attacco di opportunità contro di lei." }),
  feature({ id: "halo-of-spores", label: "Alone di Spore", featureIds: ["druido-circolo-delle-spore-alone-di-spore"],
    triggers: ["move-enter"], timing: "after", targetsMover: true, lot: "R5",
    effect: { kind: "retaliation", dice: "1d4", type: "necrotic", save: "con" }, short: "1d4 necrotici",
    rule: "Una creatura visibile si muove in uno spazio entro 3 m o vi inizia il turno. Un TS Costituzione superato evita i danni." }),
  feature({ id: "skirmisher", label: "Schermagliatore", featureIds: ["ladro-esploratore-schermagliatore"],
    triggers: ["turn-end-near"], timing: "after", targetsMover: true, lot: "R5",
    effect: { kind: "other" }, short: "Metà velocità senza AdO",
    rule: "Un nemico finisce il turno entro 1,5 m: si muove fino a metà velocità senza provocare attacchi di opportunità." }),

  // M. A monster's reactions from its stat block (lot R4, decisions G1-G5): only the forms the plugin recognizes.
  monster({ id: "monster-parry", label: "Parata", monsterKind: "ac-bonus", triggers: ["hit"], timing: "before",
    filters: { attackRoll: true }, effect: { kind: "ac-bonus" }, short: "+N CA",
    rule: "Aggiunge N alla CA contro un attacco in mischia che lo colpirebbe (testo dello statblock)." }),
  monster({ id: "monster-halve", label: "Schivata Prodigiosa", monsterKind: "halve", triggers: ["hit"], timing: "before",
    filters: { attackRoll: true }, flow: "modifier", effect: { kind: "halve" }, short: "Danno dimezzato",
    rule: "Dimezza il danno di un attacco che lo colpisce (testo dello statblock)." }),
  monster({ id: "monster-note-hit", label: "Reazione", monsterKind: "note-hit", triggers: ["damage"], timing: "after",
    filters: { attackRoll: true }, effect: { kind: "other" }, short: "Dopo il colpo",
    rule: "Una creatura lo colpisce con un attacco (testo dello statblock)." }),
  monster({ id: "monster-note-miss", label: "Reazione", monsterKind: "note-miss", triggers: ["miss"], timing: "after",
    effect: { kind: "other" }, short: "Dopo il mancato",
    rule: "Una creatura lo manca con un attacco (testo dello statblock)." }),
  // 27/11 (Strahd Reloaded, the Wizard of Wines): seen when the GM picks Hit, as Shield; the GM then checks the roll
  // against the new AC.
  monster({ id: "monster-cast-when-attacked", label: "Reazione", monsterKind: "cast-when-attacked", triggers: ["hit"], timing: "before",
    filters: { attackRoll: true }, flow: "monster-cast", effect: { kind: "other" }, short: "Lancia l'incantesimo",
    rule: "Quando viene attaccato, lancia un incantesimo su di sé (testo dello statblock)." }),
  monster({ id: "monster-cast-when-damaged", label: "Reazione", monsterKind: "cast-when-damaged", triggers: ["damage"], timing: "after",
    flow: "monster-cast", effect: { kind: "other" }, short: "Lancia l'incantesimo",
    rule: "Quando subisce danni, lancia un incantesimo (testo dello statblock)." }),
  monster({ id: "monster-form-when-targeted", label: "Reazione", monsterKind: "form-when-targeted", triggers: ["hit"], timing: "before",
    filters: { attackRoll: true }, flow: "monster-form", effect: { kind: "other" }, short: "Cambia forma",
    rule: "Quando viene preso di mira, assume un'altra forma tenendo i suoi PF (testo dello statblock)." }),
]);

const BY_ID = new Map(REACTION_TRIGGER_CATALOG.map((value) => [value.id, value]));

export function reactionTriggerEntry(id) {
  return BY_ID.get(String(id || "").trim()) || null;
}

// The entries of one moment.
export function reactionTriggerEntriesFor(trigger) {
  const wanted = String(trigger || "").trim();
  return REACTION_TRIGGER_CATALOG.filter((value) => value.triggers.includes(wanted));
}
