// Approved party selections, catalog 018. Frame offsets from T at 30 fps.
export const partyScores = [
  {"id": "sacred-flame", "name": "Fiamma sacra", "level": 0, "count": 1, "variant": "A", "party": true, phases: [
    {"id": "ti-sacred-flame-0", "clip": "p-sacred-A", "phase": "impact", "anchor": "t", "side": 960, "dpi": 320, "frames": 38, "accent": 12, "at": 4},
  ] },
  {"id": "phb2014-interdizione-alle-lame", "name": "Interdizione alle Lame", "level": 0, "count": 1, "variant": "A", "party": true, "selfOnly": true, phases: [
    {"id": "ti-phb2014-interdizione-alle-lame-0", "clip": "p-glyph-A", "phase": "loop", "anchor": "c", "side": 800, "dpi": 320, "frames": 66, "at": 0, "fade": 2},
  ] },
  {"id": "xanathar-parola-radiosa", "name": "Parola Radiosa", "level": 0, "count": 8, "variant": "A", "party": true, "excludeSelf": true, phases: [
    {"id": "ti-xanathar-parola-radiosa-0", "clip": "p-utter-A", "phase": "impact", "anchor": "a1", "side": 1120, "dpi": 320, "frames": 41, "accent": 12},
    {"id": "ti-xanathar-parola-radiosa-1", "clip": "p-sear-A", "phase": "impact", "anchor": "t", "side": 800, "dpi": 320, "frames": 33, "accent": 10, "at": 7, "fade": 0, "when": "failed"},
  ] },
  {"id": "xanathar-assorbire-elementi", "name": "Assorbire Elementi", "level": 1, "count": 1, "variant": "B", "party": true, "selfOnly": true, phases: [
    {"id": "ti-xanathar-assorbire-elementi-0", "clip": "p-intake-fire-B", "phase": "cast", "anchor": "c", "side": 864, "dpi": 288, "frames": 31, "accent": 5},
    {"id": "ti-xanathar-assorbire-elementi-1", "clip": "p-charge-fire-B", "phase": "loop", "anchor": "c", "side": 760, "dpi": 304, "frames": 64, "at": 5, "fade": 7},
    {"id": "ti-xanathar-assorbire-elementi-2", "clip": "p-release-fire-B", "phase": "impact", "anchor": "t", "side": 896, "dpi": 256, "frames": 32, "accent": 5, "at": 0, "fade": 0, "when": "hit"},
  ] },
  {"id": "phb2014-colpo-intrappolante", "name": "Colpo Intrappolante", "level": 1, "count": 1, "variant": "A", "party": true, "selfOnly": true, "concentration": true, phases: [
    {"id": "ti-phb2014-colpo-intrappolante-0", "clip": "p-bud-A", "phase": "loop", "anchor": "c", "side": 800, "dpi": 320, "frames": 66, "at": 0, "fade": 12},
    {"id": "ti-phb2014-colpo-intrappolante-1", "clip": "p-thorn-A", "phase": "loop", "anchor": "t", "side": 960, "dpi": 320, "frames": 85, "at": 0, "fade": 2, "when": "restrain"},
    {"id": "ti-phb2014-colpo-intrappolante-2", "clip": "p-barb-A", "phase": "impact", "anchor": "t", "side": 800, "dpi": 320, "frames": 32, "accent": 8, "at": 0, "fade": 0, "when": "turn"},
  ] },
  {"id": "command", "name": "Comando", "level": 1, "count": 1, "variant": "A", "party": true, "perSlot": 1, phases: [
    {"id": "ti-command-0", "clip": "p-edict-A", "phase": "cast", "anchor": "c", "side": 800, "dpi": 320, "frames": 31, "accent": 9},
    {"id": "ti-command-1", "clip": "p-obey-A", "phase": "loop", "anchor": "t", "side": 800, "dpi": 320, "frames": 60, "at": 14, "fade": 9, "when": "failed"},
  ] },
  {"id": "divine-favor", "name": "Favore divino", "level": 1, "count": 1, "variant": "A", "party": true, "selfOnly": true, "concentration": true, phases: [
    {"id": "ti-divine-favor-0", "clip": "p-prayer-A", "phase": "loop", "anchor": "c", "side": 640, "dpi": 320, "frames": 60, "at": 0, "fade": 14},
    {"id": "ti-divine-favor-1", "clip": "p-favor-A", "phase": "impact", "anchor": "t", "side": 640, "dpi": 320, "frames": 29, "accent": 8, "at": 0, "fade": 0, "when": "hit"},
  ] },
  {"id": "hideous-laughter", "name": "Risata Incontenibile", "level": 1, "count": 1, "variant": "A", "party": true, "concentration": true, phases: [
    {"id": "ti-hideous-laughter-0", "clip": "p-hilarity-A", "phase": "impact", "anchor": "t", "side": 1120, "dpi": 320, "frames": 60, "accent": 12, "at": 5, "fade": 0, "when": "failed"},
    {"id": "ti-hideous-laughter-1", "clip": "p-gasp-A", "phase": "loop", "anchor": "t", "side": 920, "dpi": 368, "frames": 87, "at": 45, "fade": 6, "when": "failed"},
  ] },
  {"id": "sleep", "name": "Sonno", "level": 1, "count": 10, "variant": "B", "party": true, "areaTargets": true, phases: [
    {"id": "ti-sleep-0", "clip": "p-dusk-B", "phase": "impact", "anchor": "z4", "side": 1152, "dpi": 96, "frames": 52, "accent": 21},
    {"id": "ti-sleep-1", "clip": "p-rest-B", "phase": "loop", "anchor": "t", "side": 640, "dpi": 320, "frames": 60, "at": 19, "fade": 12, "when": "affected"},
  ] },
  {"id": "phb2014-sussurri-dissonanti", "name": "Sussurri Dissonanti", "level": 1, "count": 1, "variant": "A", "party": true, "excludeSelf": true, "private": true, phases: [
    {"id": "ti-phb2014-sussurri-dissonanti-0", "clip": "p-pain-A", "phase": "impact", "anchor": "t", "side": 960, "dpi": 320, "frames": 38, "accent": 12},
  ] },
  {"id": "phb2014-allucinazione-di-forza", "name": "Allucinazione di Forza", "level": 2, "count": 1, "variant": "A", "party": true, "concentration": true, "private": true, phases: [
    {"id": "ti-phb2014-allucinazione-di-forza-0", "clip": "p-vision-A", "phase": "loop", "anchor": "t", "side": 1128, "dpi": 376, "frames": 112, "at": 1, "fade": 15, "when": "failed"},
    {"id": "ti-phb2014-allucinazione-di-forza-1", "clip": "p-sting-A", "phase": "impact", "anchor": "t", "side": 896, "dpi": 256, "frames": 34, "accent": 8, "at": 0, "fade": 0, "when": "turn"},
  ] },
  {"id": "hold-person", "name": "Blocca persone", "level": 2, "count": 1, "variant": "A", "party": true, "perSlot": 1, "concentration": true, phases: [
    {"id": "holdPersonIntro", "clip": "p-clamp-A", "phase": "impact", "anchor": "t", "side": 960, "dpi": 320, "frames": 32, "accent": 12, "at": 2, "fade": 0, "when": "failed"},
    {"id": "holdPersonLoop", "clip": "p-lock-A", "phase": "loop", "anchor": "t", "side": 800, "dpi": 320, "frames": 120, "at": 18, "fade": 7, "when": "failed"},
  ] },
  {"id": "phb2014-corona-di-follia", "name": "Corona di Follia", "level": 2, "count": 1, "variant": "A", "party": true, "concentration": true, phases: [
    {"id": "ti-phb2014-corona-di-follia-0", "clip": "p-iron-A", "phase": "loop", "anchor": "t", "side": 880, "dpi": 704, "frames": 114, "at": 2, "fade": 12, "when": "failed"},
    {"id": "ti-phb2014-corona-di-follia-1", "clip": "p-decree-A", "phase": "impact", "anchor": "t", "side": 800, "dpi": 640, "frames": 29, "accent": 6, "at": 0, "fade": 0, "when": "turn"},
  ] },
  {"id": "invisibility", "name": "Invisibilità", "level": 2, "count": 1, "variant": "A", "party": true, "perSlot": 1, "concentration": true, phases: [
    {"id": "ti-invisibility-0", "clip": "p-fade-A", "phase": "impact", "anchor": "t", "side": 800, "dpi": 320, "frames": 48, "accent": 20},
    {"id": "ti-invisibility-1", "clip": "out-fade-A", "phase": "end", "anchor": "t", "side": 800, "dpi": 320, "frames": 48, "accent": 27},
  ] },
  {"id": "silence", "name": "Silenzio", "level": 2, "count": 1, "variant": "C", "party": true, "pointOnly": true, "concentration": true, phases: [
    {"id": "ti-silence-0", "clip": "p-hush-C", "phase": "impact", "anchor": "z4", "side": 1440, "dpi": 144, "frames": 32, "accent": 5, "at": 4},
    {"id": "ti-silence-1", "clip": "p-quiet-C", "phase": "loop", "anchor": "z4", "side": 1440, "dpi": 144, "frames": 108, "at": 35},
    {"id": "ti-silence-2", "clip": "out-hush-C", "phase": "end", "anchor": "z4", "side": 1440, "dpi": 144, "frames": 32, "accent": 26},
  ] },
  {"id": "xanathar-vento-di-interdizione", "name": "Vento di Interdizione", "level": 2, "count": 1, "variant": "A", "party": true, "selfOnly": true, "concentration": true, phases: [
    {"id": "ti-xanathar-vento-di-interdizione-0", "clip": "p-ward-A", "phase": "loop", "anchor": "a2", "side": 1104, "dpi": 184, "frames": 84, "at": 1, "fade": 9},
  ] },
  {"id": "warding-bond", "name": "Vincolo di Interdizione", "level": 2, "count": 1, "variant": "B", "party": true, "excludeSelf": true, phases: [
    {"id": "ti-warding-bond-2", "clip": "p-thread-B", "phase": "loop", "anchor": "link", "side": 352, "dpi": 176, "frames": 108, "width": 1408, "distance": 1056},
    {"id": "ti-warding-bond-0", "clip": "p-circlet-B", "phase": "loop", "anchor": "c", "side": 672, "dpi": 336, "frames": 81, "at": 2, "fade": 12},
    {"id": "ti-warding-bond-1", "clip": "p-circlet-B", "phase": "loop", "anchor": "t", "side": 672, "dpi": 336, "frames": 81, "at": 2, "fade": 12},
    {"id": "ti-warding-bond-3", "clip": "p-transfer-B", "phase": "travel", "anchor": "back", "side": 352, "dpi": 176, "frames": 34, "width": 1408, "distance": 1056, "accent": 11, "at": 0, "fade": 0, "when": "damage"},
  ] },
  {"id": "dispel-magic", "name": "Dissolvi Magie", "level": 3, "count": 1, "variant": "C", "party": true, phases: [
    {"id": "ti-dispel-magic-0", "clip": "p-unweave-C", "phase": "impact", "anchor": "t", "side": 952, "dpi": 272, "frames": 47, "accent": 10, "at": 6, "fade": 0, "when": "affected"},
  ] },
  {"id": "spirit-guardians", "name": "Guardiani Spirituali", "level": 3, "count": 1, "variant": "C", "party": true, "selfOnly": true, "concentration": true, phases: [
    {"id": "ti-spirit-guardians-0", "clip": "p-procession-dawn-C", "phase": "loop", "anchor": "a3", "side": 1344, "dpi": 168, "frames": 144, "at": 1, "fade": 12, "when": "light"},
    {"id": "ti-spirit-guardians-1", "clip": "p-procession-dusk-C", "phase": "loop", "anchor": "a3", "side": 1344, "dpi": 168, "frames": 144, "at": 1, "fade": 12, "when": "dark"},
  ] },
  {"id": "xanathar-nemici-in-abbondanza", "name": "Nemici in Abbondanza", "level": 3, "count": 1, "variant": "A", "party": true, "concentration": true, "private": true, phases: [
    {"id": "ti-xanathar-nemici-in-abbondanza-0", "clip": "p-distrust-A", "phase": "impact", "anchor": "t", "side": 816, "dpi": 272, "frames": 43, "accent": 9, "at": 5, "fade": 0, "when": "failed"},
    {"id": "ti-xanathar-nemici-in-abbondanza-1", "clip": "p-stranger-A", "phase": "loop", "anchor": "others", "side": 672, "dpi": 336, "frames": 96, "at": 20, "fade": 6, "when": "failed"},
  ] },
  {"id": "mass-healing-word", "name": "Parola guaritrice di massa", "level": 3, "count": 6, "variant": "C", "party": true, phases: [
    {"id": "ti-mass-healing-word-0", "clip": "p-cadence-C", "phase": "cast", "anchor": "c", "side": 800, "dpi": 320, "frames": 35, "accent": 11},
    {"id": "ti-mass-healing-word-1", "clip": "p-reply-C", "phase": "impact", "anchor": "t", "side": 800, "dpi": 320, "frames": 39, "accent": 12, "at": 10, "fade": 0, "when": "healed"},
    {"id": "ti-mass-healing-word-2", "clip": "p-recover-H", "phase": "impact", "anchor": "t", "side": 960, "dpi": 320, "frames": 51, "accent": 13, "at": 9, "fade": 0, "when": "healed"},
  ] },
  {"id": "fear", "name": "Paura", "level": 3, "count": 10, "variant": "C", "party": true, "concentration": true, "areaTargets": true, phases: [
    {"id": "ti-fear-0", "clip": "p-terror-C", "phase": "impact", "anchor": "cone", "side": 1792, "dpi": 224, "frames": 58, "accent": 14},
    {"id": "ti-fear-1", "clip": "p-flight-C", "phase": "loop", "anchor": "t", "side": 600, "dpi": 240, "frames": 81, "at": 22, "fade": 10, "when": "failed"},
  ] },
  {"id": "protection-from-energy", "name": "Protezione dall’Energia", "level": 3, "count": 1, "variant": "A", "party": true, "concentration": true, phases: [
    {"id": "ti-protection-from-energy-0", "clip": "p-resist-A", "phase": "loop", "anchor": "t", "side": 816, "dpi": 272, "frames": 92, "at": 0, "fade": 14},
  ] },
  {"id": "tasha-sudario-spirituale", "name": "Sudario Spirituale", "level": 3, "count": 1, "variant": "B", "party": true, "selfOnly": true, "concentration": true, phases: [
    {"id": "ti-tasha-sudario-spirituale-0", "clip": "p-shroud-dawn-B", "phase": "loop", "anchor": "a2", "side": 1040, "dpi": 208, "frames": 120, "at": 1, "fade": 11, "when": "light"},
    {"id": "ti-tasha-sudario-spirituale-1", "clip": "p-shroud-dusk-B", "phase": "loop", "anchor": "a2", "side": 1040, "dpi": 208, "frames": 120, "at": 1, "fade": 11, "when": "dark"},
    {"id": "ti-tasha-sudario-spirituale-2", "clip": "p-summons-dawn-B", "phase": "impact", "anchor": "t", "side": 864, "dpi": 288, "frames": 32, "accent": 6, "at": 0, "fade": 0, "when": "hit"},
    {"id": "ti-tasha-sudario-spirituale-3", "clip": "p-summons-dusk-B", "phase": "impact", "anchor": "t", "side": 864, "dpi": 288, "frames": 32, "accent": 6, "at": 0, "fade": 0, "when": "darkHit"},
  ] },
  {"id": "xanathar-trasferimento-di-vita", "name": "Trasferimento di Vita", "level": 3, "count": 1, "variant": "A", "party": true, "excludeSelf": true, phases: [
    {"id": "ti-xanathar-trasferimento-di-vita-0", "clip": "p-gift-A", "phase": "cast", "anchor": "c", "side": 800, "dpi": 320, "frames": 37, "accent": 11},
    {"id": "ti-xanathar-trasferimento-di-vita-1", "clip": "p-pulse-A", "phase": "travel", "anchor": "ray", "side": 480, "dpi": 240, "frames": 37, "width": 1920, "distance": 1440, "accent": 19, "at": 11},
    {"id": "ti-xanathar-trasferimento-di-vita-2", "clip": "p-mend-A", "phase": "impact", "anchor": "t", "side": 800, "dpi": 320, "frames": 39, "accent": 12, "at": 30, "fade": 0, "when": "healed"},
  ] },
  {"id": "phantasmal-killer", "name": "Allucinazione Mortale", "level": 4, "count": 1, "variant": "A", "party": true, "concentration": true, "private": true, phases: [
    {"id": "ti-phantasmal-killer-0", "clip": "p-stalker-A", "phase": "loop", "anchor": "t", "side": 992, "dpi": 248, "frames": 101, "at": 1, "fade": 17, "when": "failed"},
    {"id": "ti-phantasmal-killer-1", "clip": "p-seize-A", "phase": "impact", "anchor": "t", "side": 896, "dpi": 256, "frames": 37, "accent": 8, "at": 0, "fade": 0, "when": "turn"},
  ] },
  {"id": "confusion", "name": "Confusione", "level": 4, "count": 10, "variant": "B", "party": true, "concentration": true, "areaTargets": true, phases: [
    {"id": "ti-confusion-0", "clip": "p-vertigo-B", "phase": "impact", "anchor": "z2", "side": 1120, "dpi": 224, "frames": 54, "accent": 10, "at": 5},
    {"id": "ti-confusion-1", "clip": "p-daze-B", "phase": "loop", "anchor": "t", "side": 640, "dpi": 256, "frames": 91, "at": 34, "fade": 6, "when": "failed"},
  ] },
  {"id": "banishment", "name": "Esilio", "level": 4, "count": 1, "variant": "A", "party": true, "perSlot": 1, "concentration": true, phases: [
    {"id": "ti-banishment-0", "clip": "p-gate-A", "phase": "impact", "anchor": "t", "side": 960, "dpi": 320, "frames": 47, "accent": 19, "at": 2, "fade": 0, "when": "failed"},
    {"id": "ti-banishment-1", "clip": "out-gate-A", "phase": "end", "anchor": "t", "side": 960, "dpi": 320, "frames": 47, "accent": 27},
  ] },
  {"id": "death-ward", "name": "Interdizione alla Morte", "level": 4, "count": 1, "variant": "B", "party": true, phases: [
    {"id": "ti-death-ward-0", "clip": "p-reprieve-B", "phase": "impact", "anchor": "t", "side": 1280, "dpi": 320, "frames": 62, "accent": 11, "at": 0, "fade": 0, "when": "consumed"},
  ] },
  {"id": "greater-invisibility", "name": "Invisibilità superiore", "level": 4, "count": 1, "variant": "A", "party": true, "concentration": true, phases: [
    {"id": "ti-greater-invisibility-0", "clip": "p-fade-A", "phase": "impact", "anchor": "t", "side": 800, "dpi": 320, "frames": 48, "accent": 20},
    {"id": "ti-greater-invisibility-1", "clip": "out-fade-A", "phase": "end", "anchor": "t", "side": 800, "dpi": 320, "frames": 48, "accent": 27},
  ] },
  {"id": "stoneskin", "name": "Pelle di Pietra", "level": 4, "count": 1, "variant": "A", "party": true, "concentration": true, phases: [
    {"id": "ti-stoneskin-0", "clip": "p-skin-A", "phase": "impact", "anchor": "t", "side": 768, "dpi": 384, "frames": 46, "accent": 28},
    {"id": "ti-stoneskin-1", "clip": "pose-skin-A", "phase": "loop", "anchor": "t", "side": 768, "dpi": 384, "frames": 30, "at": 45},
  ] },
  {"id": "dimension-door", "name": "Porta dimensionale", "level": 4, "count": 2, "teleport": 27, "variant": "A", "party": true, phases: [
    {"id": "ti-dimension-door-0", "clip": "p-cleft-A", "phase": "impact", "anchor": "origin", "side": 1064, "dpi": 304, "frames": 45, "accent": 19, "at": 5},
    {"id": "ti-dimension-door-1", "clip": "p-unfold-A", "phase": "impact", "anchor": "dest", "side": 1064, "dpi": 304, "frames": 48, "accent": 13, "at": 17, "fade": 0, "when": "arrived"},
    {"id": "ti-dimension-door-2", "clip": "p-reject-A", "phase": "impact", "anchor": "origin", "side": 832, "dpi": 256, "frames": 37, "accent": 8, "at": 17, "fade": 0, "when": "blocked"},
  ] },
  {"id": "hold-monster", "name": "Blocca mostri", "level": 5, "count": 1, "variant": "A", "party": true, "perSlot": 1, "concentration": true, phases: [
    {"id": "holdPersonIntro", "clip": "p-clamp-A", "phase": "impact", "anchor": "t", "side": 960, "dpi": 320, "frames": 32, "accent": 12, "at": 2, "fade": 0, "when": "failed"},
    {"id": "holdPersonLoop", "clip": "p-lock-A", "phase": "loop", "anchor": "t", "side": 800, "dpi": 320, "frames": 120, "at": 18, "fade": 7, "when": "failed"},
  ] },
  {"id": "xanathar-colpo-del-vento-dacciaio", "name": "Colpo del Vento d’Acciaio", "level": 5, "count": 5, "variant": "A", "party": true, "excludeSelf": true, phases: [
    {"id": "ti-xanathar-colpo-del-vento-dacciaio-0", "clip": "p-flourish-A", "phase": "impact", "anchor": "origin", "side": 960, "dpi": 320, "frames": 33, "accent": 16, "at": 1},
    {"id": "ti-xanathar-colpo-del-vento-dacciaio-1", "clip": "p-swing-A", "phase": "impact", "anchor": "t", "side": 1176, "dpi": 336, "frames": 24, "accent": 9, "at": 21, "stagger": 11},
    {"id": "ti-xanathar-colpo-del-vento-dacciaio-2", "clip": "p-contact-A", "phase": "impact", "anchor": "t", "side": 768, "dpi": 256, "frames": 24, "accent": 3, "at": 27, "fade": 0, "when": "struck", "stagger": 11},
    {"id": "ti-xanathar-colpo-del-vento-dacciaio-3", "clip": "p-return-A", "phase": "impact", "anchor": "dest", "side": 864, "dpi": 288, "frames": 30, "accent": 7, "at": 59},
  ] },
  {"id": "mass-cure-wounds", "name": "Cura ferite di massa", "level": 5, "count": 6, "variant": "A", "party": true, phases: [
    {"id": "ti-mass-cure-wounds-0", "clip": "p-tide-A", "phase": "impact", "anchor": "z6", "side": 1200, "dpi": 80, "frames": 53, "accent": 21},
    {"id": "ti-mass-cure-wounds-1", "clip": "p-close-A", "phase": "impact", "anchor": "t", "side": 800, "dpi": 320, "frames": 42, "accent": 16, "at": 5, "fade": 0, "when": "healed"},
    {"id": "ti-mass-cure-wounds-2", "clip": "p-recover-H", "phase": "impact", "anchor": "t", "side": 960, "dpi": 320, "frames": 51, "accent": 13, "at": 8, "fade": 0, "when": "healed"},
  ] },
  {"id": "dispel-evil-and-good", "name": "Dissolvi il Bene e il Male", "level": 5, "count": 1, "variant": "A", "party": true, "selfOnly": true, "concentration": true, phases: [
    {"id": "ti-dispel-evil-and-good-0", "clip": "p-consecrate-A", "phase": "loop", "anchor": "c", "side": 720, "dpi": 288, "frames": 94, "at": 1, "fade": 12},
    {"id": "ti-dispel-evil-and-good-1", "clip": "p-exorcise-A", "phase": "impact", "anchor": "t", "side": 864, "dpi": 288, "frames": 44, "accent": 8, "at": 0, "fade": 0, "when": "release"},
  ] },
  {"id": "mislead", "name": "Fuorviare", "level": 5, "count": 1, "variant": "A", "party": true, "selfOnly": true, "concentration": true, phases: [
    {"id": "ti-mislead-0", "clip": "p-echo-A", "phase": "impact", "anchor": "origin", "side": 960, "dpi": 320, "frames": 44, "accent": 15},
    {"id": "ti-mislead-1", "clip": "p-twin-A", "phase": "loop", "anchor": "double", "side": 640, "dpi": 320, "frames": 60, "at": 15, "fade": 8},
  ] },
  {"id": "xanathar-scossa-sinaptica", "name": "Scossa Sinaptica", "level": 5, "count": 10, "variant": "C", "party": true, "areaTargets": true, phases: [
    {"id": "ti-xanathar-scossa-sinaptica-0", "clip": "p-cascade-C", "phase": "impact", "anchor": "z4", "side": 1360, "dpi": 136, "frames": 47, "accent": 10, "at": 8},
    {"id": "ti-xanathar-scossa-sinaptica-1", "clip": "p-noise-C", "phase": "loop", "anchor": "t", "side": 544, "dpi": 272, "frames": 69, "at": 26, "fade": 6, "when": "failed"},
  ] },
  {"id": "sunbeam", "name": "Bagliore Solare", "level": 6, "count": 1, "variant": "A", "party": true, "selfOnly": true, "concentration": true, phases: [
    {"id": "ti-sunbeam-0", "clip": "p-kindle-A", "phase": "loop", "anchor": "c", "side": 640, "dpi": 320, "frames": 75, "at": 0, "fade": 4},
    {"id": "ti-sunbeam-1", "clip": "p-meridian-A", "phase": "travel", "anchor": "beam", "side": 432, "dpi": 144, "frames": 34, "width": 2016, "distance": 1728, "accent": 6, "at": 3},
  ] },
  {"id": "harm", "name": "Ferire", "level": 6, "count": 1, "variant": "A", "party": true, phases: [
    {"id": "ti-harm-0", "clip": "p-fever-A", "phase": "impact", "anchor": "t", "side": 800, "dpi": 320, "frames": 48, "accent": 17},
    {"id": "ti-harm-1", "clip": "p-scar-A", "phase": "loop", "anchor": "t", "side": 704, "dpi": 352, "frames": 72, "at": 24, "fade": 12, "when": "reduced"},
  ] },
  {"id": "forcecage", "name": "Gabbia di forza", "level": 7, "count": 1, "variant": "C", "party": true, "pointOnly": true, "gmOnly": true, phases: [
    {"id": "ti-forcecage-0", "clip": "p-cage-C", "phase": "loop", "anchor": "z2", "side": 1056, "dpi": 192, "frames": 72, "at": 0, "fade": 2, "when": "bars"},
    {"id": "ti-forcecage-1", "clip": "p-box-C", "phase": "loop", "anchor": "z1", "side": 960, "dpi": 320, "frames": 72, "at": 0, "fade": 2, "when": "box"},
  ] },
  {"id": "divine-word", "name": "Parola Divina", "level": 7, "count": 10, "variant": "A", "party": true, "areaTargets": true, phases: [
    {"id": "ti-divine-word-0", "clip": "radiant-edict-A", "phase": "cast", "anchor": "c", "side": 1056, "dpi": 264, "frames": 40, "accent": 7},
    {"id": "ti-divine-word-1", "clip": "radiant-answer-A", "phase": "impact", "anchor": "t", "side": 816, "dpi": 272, "frames": 38, "accent": 5, "at": 6},
  ] },
  {"id": "holy-aura", "name": "Aura Sacra", "level": 8, "count": 10, "variant": "A", "party": true, "concentration": true, "areaTargets": true, phases: [
    {"id": "ti-holy-aura-0", "clip": "p-sanctum-A", "phase": "loop", "anchor": "a6", "side": 1320, "dpi": 88, "frames": 120, "at": 0, "fade": 14},
    {"id": "ti-holy-aura-1", "clip": "p-mantle-A", "phase": "loop", "anchor": "t", "side": 768, "dpi": 256, "frames": 88, "at": 7, "fade": 11},
    {"id": "ti-holy-aura-2", "clip": "p-recoil-A", "phase": "impact", "anchor": "t", "side": 768, "dpi": 256, "frames": 28, "accent": 5, "at": 0, "fade": 0, "when": "hit"},
  ] },
  {"id": "antimagic-field", "name": "Campo Anti-Magia", "level": 8, "count": 1, "variant": "A", "party": true, "selfOnly": true, "concentration": true, "gmOnly": true, phases: [
    {"id": "ti-antimagic-field-0", "clip": "p-silence-A", "phase": "loop", "anchor": "a2", "side": 1040, "dpi": 208, "frames": 96, "at": 0, "fade": 11},
  ] },
  {"id": "sunburst", "name": "Esplosione Solare", "level": 8, "count": 1, "variant": "A", "party": true, "pointOnly": true, phases: [
    {"id": "ti-sunburst-0", "clip": "p-zenith-A", "phase": "impact", "anchor": "z12", "side": 1680, "dpi": 56, "frames": 51, "accent": 7, "at": 3},
  ] },
  {"id": "feeblemind", "name": "Regressione Mentale", "level": 8, "count": 1, "variant": "A", "party": true, phases: [
    {"id": "ti-feeblemind-0", "clip": "p-split-A", "phase": "impact", "anchor": "t", "side": 784, "dpi": 224, "frames": 40, "accent": 9, "at": 6},
    {"id": "ti-feeblemind-1", "clip": "p-amnesia-A", "phase": "impact", "anchor": "t", "side": 840, "dpi": 240, "frames": 57, "accent": 9, "at": 28, "fade": 0, "when": "failed"},
  ] },
  {"id": "xanathar-urlo-psichico", "name": "Urlo Psichico", "level": 9, "count": 10, "variant": "B", "party": true, "excludeSelf": true, phases: [
    {"id": "ti-xanathar-urlo-psichico-0", "clip": "p-cry-B", "phase": "impact", "anchor": "t", "side": 928, "dpi": 232, "frames": 50, "accent": 10, "at": 5},
    {"id": "ti-xanathar-urlo-psichico-1", "clip": "p-stupor-B", "phase": "loop", "anchor": "t", "side": 560, "dpi": 280, "frames": 72, "at": 28, "fade": 6, "when": "failed"},
  ] },
];
