// The generic activation flag only describes the button on a feature card.
// Most UA rules run in the attack console, on the linked token or in the sheet.
const notes={
  "esploratore-nato":"Iniziativa con vantaggio in scheda. La console segnala chi deve ancora agire nel primo turno. Verifica al tavolo le condizioni del viaggio.",
  "nemico-prescelto":"Scegli tipo e lingua. Inserisci il danno dell’arma senza il bonus. Per le prove usa i due d20 in scheda.",
  "nemico-prescelto-migliorato":"Scegli il secondo tipo e la lingua. +4 contro entrambi. Vantaggio ai TS solo contro capacità e incantesimi del secondo.",
  "stile-di-combattimento":"Scegli un solo stile, diverso da quelli già appresi.",
  "stile-di-combattimento-tiro":"Il +2 si applica al bonus a distanza dedotto dal danno. Controlla i valori espliciti.",
  "stile-di-combattimento-difesa":"Con armatura, applica in Statistiche la CA calcolata dalla base prima dello stile.",
  "stile-di-combattimento-duellare":"Indica in Attacchi l’unica arma da mischia a una mano. Inserisci i danni senza il +2.",
  "stile-di-combattimento-combattere-con-due-armi":"Indica in Attacchi la caratteristica della seconda arma. Inserisci i danni senza il modificatore.",
  "incantesimi":"Il libro mostra il limite e gli incantesimi disponibili. Effettua la sostituzione al passaggio di livello prima di salvare.",
  "conclave-ranger":"Dal 3° scegli il conclave nel profilo.",
  "consapevolezza-primordiale":"Il GM usa il pannello nel riepilogo della scheda. Conferma le condizioni della modalità scelta. Nessuno slot.",
  "aumento-dei-punteggi-di-caratteristica":"Applica gli aumenti in Statistiche o scegli il talento. Controlla anche la crescita della bestia.",
  "passo-veloce":"Scatto come azione bonus dalla console delle azioni.",
  "nascondersi-in-piena-vista":"In Azioni scegli Nascondersi, indica la Furtività e conferma l’immobilità. Il GM confronta la Percezione ridotta in scheda.",
  "svanire":"Nascondersi come azione bonus. Puoi essere seguito senza magia solo se decidi di lasciare tracce.",
  "sensi-ferini":"La console esclude lo svantaggio dovuto alla mancata vista del bersaglio. Il GM può cercare gli invisibili non nascosti entro 9 m.",
  "sterminatore-di-nemici":"Nella console scegli Saggezza al tiro per colpire o ai danni prima di applicare l’esito. Una volta nel tuo turno.",
  "compagno-animale":"Il GM seleziona un token bestia e conferma il rituale. La bestia ha iniziativa propria.",
  "legame-del-compagno":"Apri Compagno Animale per abilità, dadi vita, aumenti e recupero. Controlla gli attacchi che usano una caratteristica diversa.",
  "attacco-coordinato":"Dopo Attacco nel tuo turno, usa la console della bestia. Se ti vede può spendere la sua reazione per un attacco in mischia.",
  "difesa-della-bestia":"Verifica se la bestia ti vede per applicare il vantaggio ai suoi TS.",
  "tempesta-di-artigli-e-zanne":"Nella console della bestia effettua un attacco in mischia separato per ciascun bersaglio entro 1,5 m.",
  "difesa-superiore-della-bestia":"Se vede chi l’ha colpita, la bestia può dimezzare i danni con la sua reazione. Per gli alleati abilita le reazioni dei PNG.",
  "attacco-extra":"La console conta due attacchi per azione Attacco.",
  "esploratore-dell-underdark":"Primo turno con 3 m in più e un attacco aggiuntivo con arma per azione Attacco. Verifica luce e scurovisione degli osservatori per nasconderti.",
  "magia-del-cacciatore-delle-profondita":"Gli incantesimi del conclave si aggiungono al libro fuori dal limite.",
  "mente-di-ferro":"Competenza nei TS Saggezza. Controlla eventuali bonus espliciti nella scheda.",
  "raffica-del-cacciatore":"Dopo un attacco mancato nel tuo turno scegli la Raffica nella console, una volta per turno.",
  "schivata-del-cacciatore":"Se l’attaccante non ha vantaggio, dichiara la reazione prima di conoscere l’esito. Impone svantaggio.",
  "preda-del-cacciatore":"Scegli una preda al 3° livello.",
  "tattiche-difensive":"Scegli una tattica al 7° livello.",
  "multiattacco":"Scegli un multiattacco all’11° livello.",
  "difesa-superiore-del-cacciatore":"Scegli una difesa al 15° livello.",
  "preda-del-cacciatore-devastatore-dell-orda":"Una volta nel tuo turno, attacca con la stessa arma una seconda creatura entro 1,5 m dalla prima e in portata.",
  "preda-del-cacciatore-sterminatore-di-colossi":"Aggiungi nella console 1d8 contro un bersaglio ferito, una volta per turno.",
  "preda-del-cacciatore-uccisore-di-giganti":"Reazione dopo l’attacco di una creatura visibile Grande o più, entro 1,5 m, anche se manca.",
  "tattiche-difensive-difesa-dal-multiattacco":"Dopo un colpo la CA aumenta di 4 contro gli attacchi successivi dello stesso aggressore per il resto del turno.",
  "tattiche-difensive-sfuggire-all-orda":"La console segnala svantaggio agli attacchi di opportunità contro di te.",
  "tattiche-difensive-volonta-di-acciaio":"Vantaggio sui TS contro Spaventato. Verifica gli effetti senza condizione registrata.",
  "multiattacco-raffica":"Indica il centro e risolvi un tiro a distanza per bersaglio entro 3 m dal centro. Verifica visuale e munizioni.",
  "multiattacco-attacco-turbinante":"Scegli un attacco in mischia separato per bersaglio entro 1,5 m.",
  "difesa-superiore-del-cacciatore-elusione":"Per i TS Des che dimezzano i danni, la console applica zero al successo e metà al fallimento.",
  "difesa-superiore-del-cacciatore-opporsi-alla-marea":"Quando un nemico manca in mischia, usa la reazione per fargli ripetere l’attacco contro un’altra creatura in portata.",
  "difesa-superiore-del-cacciatore-schivata-prodigiosa":"Se vedi chi ti ha colpito, puoi dimezzare i danni spendendo la reazione."
};

export function revisedFeatureNote(feature) {
  const id=feature?.id || "";
  if (!id.startsWith("ranger-revised-")) return "";
  const key=id.slice("ranger-revised-".length).replace(/^conclave-(?:della-bestia|del-cacciatore-delle-profondita|del-cacciatore)-/,"");
  return Object.hasOwn(notes,key)?notes[key]:"";
}
