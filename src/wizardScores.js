// Approved Wizard clips, mago/005. Frames at 30 Hz. A visual button never pays a resource.
export const wizard = {
  blade: "mago-canto-della-lama-melodia-della-lama",
  song: "mago-canto-della-lama-canzone-di-difesa",
  deflect: "mago-magia-della-guerra-deviazione-arcana",
  surge: "mago-magia-della-guerra-impulso-di-potere",
  shroud: "mago-magia-della-guerra-sudario-di-deviazione",
  mind: "mago-ordine-degli-scribi-mente-manifesta",
  text: "mago-ordine-degli-scribi-comunione-con-il-testo",
  ward: "mago-scuola-di-abiurazione-interdizione-arcana",
  project: "mago-scuola-di-abiurazione-interdizione-proiettata",
  gaze: "mago-scuola-di-ammaliamento-sguardo-ipnotico",
  charm: "mago-scuola-di-ammaliamento-fascino-istintivo",
  jump: "mago-scuola-di-evocazione-trasposizione-benevola",
  create: "mago-scuola-di-evocazione-evocazione-minore",
  double: "mago-scuola-di-illusione-sosia-illusorio",
  reap: "mago-scuola-di-negromanzia-raccolto-macabro",
  command: "mago-scuola-di-negromanzia-comandare-non-morti",
  stone: "mago-scuola-di-trasmutazione-maestro-trasmutatore",
};

const cast = (key, name, level, options, phases) => ({
  id: wizard[key], name, level, count: 1, party: true, visibleOnly: true, variant: "A", ...options,
  phases: phases.map(p => ({ ...p, id: p.clip + "-" + key + (p.use || "") })),
});
const glow = (clip, anchor, frames, accent, at = 0, more = {}) => ({
  clip: "f-wizard-" + clip + "-A", anchor, side: 480, dpi: 160, phase: "impact", frames, accent, at, ...more,
});
const loop = (clip, anchor, at, fadeOut = 6) => glow(clip, anchor, 120, null, at,
  { phase: "loop", side: 400, fade: 5, fadeOut });
const crosses = (anchor, at, more) => ({ ...glow("", anchor, 51, 13, at, more), clip: "p-recover-H", side: 960, dpi: 320 });
const sign = () => glow("innesco", "c", 27, 9);
const control = kind => [sign(), glow(kind, "t", 46, 15, 8), loop(kind + "-ciclo", "t", 47, 9)];
const point = { place: "mark", visualOnly: true, placeMeters: 9 };
const picked = { manual: true, needsTarget: true, excludeSelf: true, visualOnly: true };

export const wizardScores = [
  cast("blade", "Melodia della Lama", 2, { endsUnder: true }, [
    glow("lama-passo", "c", 45, 17), loop("lama-ciclo", "c", 38, 5),
    glow("lama-fine", "c", 36, 13, 0, { phase: "end" }),
  ]),
  // The damage command supplies the warded creature first, then the attacker.
  cast("song", "Canzone di Difesa", 10, { count: 2 }, [
    glow("parata", "t", 36, 7, 0, { fallen: true, aim: true }),
  ]),
  cast("deflect", "Deviazione Arcana", 2, {
    byReaction: true, signAlone: true, guards: "self", count: 2,
    visualButtons: { save: "Mostra la deviazione su TS" },
    hint: "L’avviso sul colpo orienta la luce verso l’attaccante. Per un tiro salvezza usa Attiva. Mostra ripete solo la luce.",
  }, [
    glow("devia", "c", 36, 7, 0, { wizard: "deflect" }),
    glow("devia-ts", "c", 32, 8, 0, { wizard: "save" }),
  ]),
  cast("surge", "Impulso di Potere", 6, { ...picked, optionalTargetMeters: Infinity,
    hint: "La spesa mostra l’impulso. Per ripetere la luce seleziona la creatura che ha subito il danno aggiuntivo." }, [
    glow("rilascio", "c", 32, 8), glow("eco", "t", 26, 5, 12, { when: "affected" }),
  ]),
  cast("shroud", "Sudario di Deviazione", 14, { ...picked, count: 3, optionalTargetMeters: 18,
    hint: "La risoluzione mostra i proiettili. Per ripetere la luce seleziona da uno a tre bersagli entro 18 m.",
    visualButtons: { full: "Mostra anche la deviazione" } }, [
    glow("devia", "c", 36, 7, 0, { wizard: "opening" }),
    glow("globo", "t", 16, 10, 8, { wizard: "shroud" }),
    glow("impatto", "t", 22, 1, 20, { stagger: 2, aim: true, when: "affected" }),
  ]),
  cast("mind", "Mente Manifesta", 6, { ...point, during: true, place: "stay", confirmedPlace: true, placeLabel: "Mostra la Mente",
    placeHint: "Scegli un punto visibile entro 18 m. Per spostare il libro scegli un punto entro 9 m dalla sua posizione.",
    uses: [{ cue: "", label: "Congeda la Mente", ends: true }] }, [
    sign(), glow("scrittura", "dest", 43, 18, 4, { fixed: true }),
    glow("libro-apre", "dest", 46, 16, 16, { fixed: true }),
    { ...loop("libro-ciclo", "dest", 55, 5), fixed: true },
    glow("libro-fine", "dest", 33, 12, 0, { fixed: true, phase: "end" }),
  ]),
  cast("text", "Comunione con il Testo", 14, { bySpend: true,
    visualButtons: { book: "Mostra il sacrificio della Mente" },
    hint: "Occorre una Mente Manifesta sulla mappa. Il comando chiude solo la sua animazione." }, [
    glow("pagina", "dest", 24, 12, 13, { wizard: "page" }), glow("comunione", "c", 49, 15, 28),
  ]),
  cast("ward", "Interdizione Arcana", 2, { visualOnly: true, count: 2, endsUnder: true,
    kept: { self: true, raise: "Alza il sigillo", hit: "Assorbe", recharge: "Ricarica", end: "Si esaurisce", dismiss: "Spegni",
      hint: "Il sigillo segue i PF registrati. Usa i comandi visivi solo per una barriera gestita al tavolo.",
      after: "Seleziona chi colpisce per orientare l’assorbimento. A zero PF usa solo «Si esaurisce»." } }, [
    glow("sigillo-apre", "c", 42, 16, 0, { wizard: "raise" }), loop("sigillo-ciclo", "c", 35, 5),
    glow("sigillo-assorbe", "t", 30, 6, 0, { when: "hit", fallen: true, wizard: "absorb" }),
    glow("sigillo-ricarica", "c", 42, 17, 0, { wizard: "recharge" }),
    glow("sigillo-cede", "c", 41, 10, 0, { phase: "end", wizard: "break" }),
  ]),
  cast("project", "Interdizione Proiettata", 6, { ...picked, optionalTargetMeters: 9,
    hint: "Le reazioni registrate mostrano già la proiezione. Per un esito esterno seleziona l’alleato protetto entro 9 m." }, [
    glow("volta", "c", 30, 13), glow("volta", "t", 30, 13, 6, { use: "-ally" }),
    glow("sigillo-apre", "t", 42, 16, 6, { fadeOut: 9 }),
    glow("sigillo-assorbe", "t", 30, 6, 24, { wizard: "outside" }),
  ]),
  cast("gaze", "Sguardo Ipnotico", 2, { excludeSelf: true }, control("ipnosi")),
  cast("charm", "Fascino Istintivo", 6, { ...picked, ordered: 2, count: 2, casterOnly: true, localChoice: true,
    hint: "Vista privata. A cambio di mira confermato seleziona prima l’attaccante, poi il nuovo bersaglio." }, [
    glow("fascino", "t", 32, 15, 0, { who: "from", aim: true }),
    glow("mira", "t", 18, 9, 15, { wizard: "gaze" }),
  ]),
  cast("jump", "Trasposizione Benevola", 6, { ...point, excludeSelf: true,
    placeLabel: "Mostra il salto", placeHint: "Scegli soltanto una destinazione visibile e confermata. Per lo scambio seleziona l’alleato. Solo animazione, spostamento al tavolo.",
    visualButtons: { swap: "Mostra lo scambio" } }, [
    glow("scambio-parte", "origin", 34, 8, 0, { wizard: "depart" }),
    glow("scambio-arriva", "dest", 42, 10, 14, { wizard: "arrive" }),
  ]),
  cast("create", "Evocazione Minore", 2, { ...point, placeMeters: 3,
    placeLabel: "Mostra l’evocazione", placeHint: "Scegli il punto visibile dell’oggetto. La creazione dell’oggetto resta al tavolo." }, [
    sign(), glow("scrittura", "dest", 43, 18, 13, { fixed: true }),
  ]),
  cast("double", "Sosia Illusorio", 10, { bySpend: true, signAlone: true,
    visualButtons: { image: "Mostra il sosia colpito" } }, [
    glow("sosia", "c", 36, 18, 0, { wizard: "double" }),
    glow("sosia-fine", "c", 32, 7, 25, { wizard: "dissolve" }),
  ]),
  cast("reap", "Raccolto Macabro", 2, { ...picked, optionalTargetMeters: Infinity,
    hint: "Seleziona la vittima a 0 PF solo dopo una morte valida e il recupero effettivo di PF del Mago." }, [
    glow("raccolto", "t", 42, 19, 0, { aim: "home" }),
    glow("soffio", "t", 24, 12, 23, { wizard: "breath" }), crosses("c", 40),
  ]),
  cast("command", "Comandare Non Morti", 14, { excludeSelf: true }, control("ordine")),
  cast("stone", "Maestro Trasmutatore", 14, { visualOnly: true,
    visualButtons: { heal: "Mostra la guarigione", youth: "Mostra il ringiovanimento" },
    hint: "Dopo il consumo della pietra seleziona il beneficiario e l’esito confermato." }, [
    glow("pietra", "c", 43, 16), crosses("t", 27, { wizard: "heal" }),
    glow("tempo", "t", 54, 24, 20, { wizard: "youth" }),
  ]),
];
