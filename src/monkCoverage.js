// The same guidance is used on the sheet and in the three-source audit.
import * as monk from "./monkOptions.js";
const rows = new Map();
function add(id,notes,file,kind="Meccanica") {
  rows.set(id,{kind,notes,files:[file+".js"]});
}

add(monk.DRUNKEN_TRAINING,"Competenza in Intrattenere e negli strumenti da mescitore.","monkOptions","Ausilio");
add(monk.DRUNKEN,"La Raffica attiva Disimpegno e +3 m fino alla fine del turno.","monkTurn");
add(monk.SWAY,"Per rialzarti spendi 1,5 m. Su un mancato in mischia, devia con reazione e 1 ki.","reactionCandidatesCore");
add(monk.LUCK,"Spendi 2 ki su un tiro con svantaggio, una volta sola per quel tiro.","monkTurn");
add(monk.FRENZY,"Fino a cinque colpi di Raffica se scegli sempre bersagli diversi.","monkTurn");
add(monk.KENSEI,"Scegli armi e strumento in Modifica → Statistiche.","monkKensei","Scelta");
add(monk.WEAPONS,"Associa il tipo ai singoli attacchi. Verifica le proprietà dell’arma al tavolo.","monkKensei");
add(monk.PARRY,"Durante Attacco, sul pugno indica l’arma da mischia impugnata per +2 CA.","monkKensei");
add(monk.SHOT,"Azione bonus per il d4 sui colpi a distanza da kensei del turno.","monkKensei");
add(monk.BRUSH,"Scegli strumenti da calligrafo o da pittore in Statistiche.","monkKensei","Scelta");
add(monk.BLADE_STRIKE,"Armi magiche ai fini delle difese. Una volta nel tuo turno puoi spendere 1 ki al colpo.","pcAttackCore");
add(monk.SHARPEN,"Scegli l’arma e il bonus per un minuto. Escludi armi già dotate di bonus magico a tiro e danni.","monkKensei");
add(monk.ACCURACY,"Sul mancato con arma da monaco, registra il ritiro una volta nel tuo turno.","monkKensei");
add(monk.BOLT,"Attacco a distanza su Destrezza. Dopo un Dardo in Attacco puoi tirare due Dardi come bonus per 1 ki.","monkTurn");
add(monk.ARC,"Subito dopo Attacco, azione bonus per Mani brucianti. Costo massimo pari a metà livello da Monaco per difetto.","speciesInnateSpellCore");
add(monk.BURST,"Sfera di 6 m entro 45 m. TS Cos, escludi chi ha copertura totale opaca.","pcAttackCore");
add(monk.SHIELD,"Luce intensa 9 m e fioca per altri 9 m. A luce accesa puoi reagire a un colpo in mischia.","reactionFeatureRuntime");

add("monaco-via-della-misericordia-strumenti-di-misericordia","Competenza in Intuizione, Medicina e borsa da erborista. Scegli la tua maschera.","monkCoverage","Ausilio");
add(monk.HEALING,"A contatto. Indica il dado, la scheda aggiunge Saggezza. Con la Raffica puoi sostituire un colpo.","monkMercy");
add(monk.HARM,"In Attacchi, dopo un colpo senz’armi a segno, una volta per turno.","pcAttackCore");
add(monk.TOUCH,"Puoi aggiungere un effetto alla cura o al danno.","monkMercy");
add(monk.MERCY_FLURRY,"Puoi sostituire entrambi i colpi con cure. Mano del Dolore non costa altro ki sui colpi della Raffica.","monkMercy");
add(monk.ULTIMATE,"Tocca una creatura morta da non più di 24 ore. La scheda aggiunge Saggezza a 4d10.","classFeatureRuntime");
add(monk.ARMS,"Usa Saggezza al posto di Forza nelle prove e nei TS se lo desideri. In Attacchi trovi il pugno astrale.","monkAstral");
add(monk.VISAGE,"Da solo o con le Braccia, per dieci minuti.","classFeatureRuntime");
add(monk.VISAGE+"-vista-astrale","Con il Volto vedi normalmente nel buio anche magico entro 36 m. Il VTT riceve il senso.","tokenSensesCore");
add(monk.VISAGE+"-saggezza-dello-spirito","Con il Volto hai vantaggio alle prove di Intuizione e Intimidire.","monkAstral","Ausilio");
add(monk.VISAGE+"-parola-dello-spirito","Con il Volto puoi farti sentire da una sola creatura visibile entro 18 m o amplificare la voce fino a 180 m.","monkAstral","Ausilio");
add(monk.BODY,"Con Braccia e Volto puoi ridurre il danno di 1d10 + Saggezza, minimo 1. Puoi anche potenziare un colpo nel tuo turno.","monkAstral");
add(monk.AWAKENED,"Per dieci minuti, +2 alla CA e tre attacchi se usi esclusivamente le Braccia.","monkAstral");
add(monk.DEDICATED,"Indica una sola arma in Modifica → Attacchi.","monkTurn");
add(monk.FUELED,"In Attacchi dopo una spesa di ki nell’azione del turno.","monkTurn");
add(monk.QUICK_HEAL,"Indica il risultato del dado. La scheda aggiunge la competenza.","classFeatureRuntime");
add(monk.FOCUS,"In Attacchi inserisci il totale mancato e i ki da spendere.","monkTurn");

export function monkExpansionCoverage(feature) {
  return rows.get(feature?.id) || null;
}
