import * as M from "./monkOptions.js";

// Monaco 007, con il palmo e la Vertigine di 010. Fotogrammi, accento, lato a 160 px/casella.
const clips = {
  "braccia-apertura": [37, 17, 480],
  "braccia-respiro": [120, null, 400],
  "raffica-diretto": [22, 9, 480],
  "raffica-incrocio": [24, 10, 480],
  "volto": [120, null, 400],
  "corpo": [120, null, 400],
  "risveglio": [120, null, 400],
  "evocazione": [42, 13, 480],
  "vento": [44, 15, 480],
  "fiume": [62, 27, 480],
  "frusta": [56, 28, 480],
  "zanne": [22, 9, 480],
  "serpente": [120, null, 400],
  "dardo": [26, 14, 480],
  "sole": [56, 19, 480],
  "scudo": [120, null, 400],
  "tremore": [49, 16, 480],
  "dolore": [34, 6, 480],
  "cura": [50, 16, 480],
  "lucida": [46, 14, 480],
  "spinta": [34, 4, 480],
  "devia": [36, 7, 480],
  "secondo-arco": [28, 5, 480],
  "scompare": [46, 26, 480],
  "riappare": [34, 7, 480],
  "parte": [46, 26, 480],
  "arriva": [40, 7, 480],
  "ritorno": [122, 60, 480],
  "riverbero": [42, 12, 480],
  "scarto": [31, 13, 480],
  "presa": [33, 13, 480],
  "rilancio": [28, 12, 480],
  "solleva": [46, 22, 480],
  "saetta": [36, 19, 480],
  "lancio": [44, 21, 480],
  "carezza": [41, 17, 480],
  "soccorso": [25, 10, 480],
  "rianima": [80, 48, 480],
  "svuota": [52, 29, 480],
  "inspira": [44, 17, 480],
  "dirotta": [27, 10, 480],
  "aria": [35, 18, 480],
  "sostegno": [32, 12, 480],
  "vertigine": [120, null, 400],
  "palmo-dolore": [37, 18, 480],
  "volto-busto": [120, null, 400],
  "capogiro": [30, 9, 480],
};
export const STUN = "monaco-colpo-stordente";
export const FLURRY = "monaco-ki-raffica-di-colpi";
export const DEFLECT = "monaco-deviare-proiettili";
function phase(name, anchor, at = 0, options = {}, use = "") {
  const [frames, accent, side] = clips[name];
  const clip = "f-monk-" + name + "-A";
  return { id: clip + use, clip, anchor, at, frames, side, dpi: 160,
    ...(accent == null ? { phase: "loop", fade: 12, fadeOut: 12 } : { phase: anchor === "c" ? "cast" : "impact", accent }), ...options };
}
const own = { selfOnly: true };
const directed = { visualOnly: true, excludeSelf: true };
const score = (id, name, level, flags, ...phases) =>
  ({ id, name, level, variant: "A", party: true, visibleOnly: true, count: 1,
    ...([STUN,FLURRY,M.BOLT,M.BURST,M.WHIP,M.AIR_FIST,M.PALM,DEFLECT].includes(id) ? {eachLands:true} : {}), ...flags, phases });
const hit = { when: "hit" };
const reach = { monk: "reach" };
const astral = (use = "") => [
  phase("braccia-apertura","c",0,{ stop:36, z:1 },use),
  phase("braccia-respiro","c",36,{ fade:0, z:1 },use),
];
const sun = (use = "") => phase("riverbero","t",use ? 2 : 32,use ? hit : {},use);
export const monkScores = [
  score("monaco-ki-passo-del-vento","Passo del Vento",2,{...own,visualOnly:true}, phase("vento","c",0,{monk:"wind"})),
  score(FLURRY,"Raffica di Colpi",2,{ ...directed, element:"first" },
    phase("raffica-diretto","t",0,{ ...reach, element:"first" }),
    phase("raffica-incrocio","t",0,{ ...reach, element:"second" })),
  score(DEFLECT,"Deviare Proiettili",3,{ visualOnly:true, element:"deflect" },
    phase("scarto","c",0,{ monk:"catch", element:"deflect" }),
    phase("presa","c",0,{ monk:"catch", element:"catch" }),
    phase("rilancio","c",0,{ monk:"catch", element:"return", accent:20 })),
  score(STUN,"Colpo Stordente",5,{ variant:"B", excludeSelf:true, single:true },
    phase("palmo-dolore","t",0,{ monk:"palm", z:2 },"-stun"),
    // La prima stella tocca al fotogramma 1. Il picco di luminosità è successivo.
    phase("capogiro","t",17,{ monk:"stars", accent:1, z:1 }),
    phase("vertigine","t",34,{ monk:"dizzy", fade:10, fadeOut:5 }),
    { id:"f-freed-B",clip:"f-freed-B",phase:"end",anchor:"t",side:480,dpi:160,frames:26,accent:9 }),
  score(M.STILLNESS,"Mente Lucida",7,own, phase("lucida","c")),
  score(M.EMPTY_BODY,"Corpo Vuoto",18,own, phase("svuota","c"),phase("inspira","c",0,{phase:"end"})),
  score(M.RIVER,"Forma del Fiume Fluente",3,{ visualOnly:true, place:"mark", placeMeters:36,
    placeLabel:"Indica l’acqua",placeHint:"Scegli sulla mappa il punto in cui modellare l’acqua." },
    phase("solleva","c",0,{aim:"dest"}),phase("fiume","dest",13)),
  score(M.WHIP,"Frusta d’Acqua",3,directed,phase("frusta","t",0,{monk:"span"})),
  score(M.AIR_FIST,"Pugno dell’Aria Inviolabile",3,directed,
    phase("aria","t",0,{monk:"span"}),phase("spinta","t",14,{when:"failed",aim:true})),
  score(M.FANGS,"Zanne del Serpente di Fuoco",3,own,phase("serpente","c"),phase("zanne","t",0,{...hit,...reach})),
  score(M.SWAY,"Andatura Ondeggiante",6,{excludeSelf:true,bySpend:true,count:2},
    phase("dirotta","c",0,{aim:true,who:"to"}),phase("raffica-diretto","t",3,{...reach,attacker:true},"-sway"),phase("secondo-arco","t",7,{aim:true,who:"to"})),
  score(M.ARMS,"Braccia del Sé Astrale",3,own,...astral(),phase("raffica-diretto","t",0,{...hit,...reach},"-arms")),
  score(M.VISAGE,"Volto del Sé Astrale",6,own,phase("evocazione","c"),phase("volto","c",1,{fade:16,z:2})),
  score(M.BODY,"Corpo del Sé Astrale",11,{...own,visualOnly:true},
    phase("evocazione","c",0,{},"-body"),phase("corpo","c",6,{fade:19}),phase("volto-busto","c",1,{fade:16,z:2}),
    phase("sostegno","c",0,{when:"parry",z:3}),phase("devia","c",5,{when:"parry",monk:"guard",z:4})),
  score(M.AWAKENED,"Sé Astrale Risvegliato",17,own,...astral("-awake"),
    phase("evocazione","c",8,{},"-awake"),phase("volto-busto","c",9,{fade:16,z:2,sync:93},"-awake"),
    phase("corpo","c",14,{fade:19,sync:98},"-awake"),phase("risveglio","c",22,{fade:22,sync:106})),
  score(M.BOLT,"Dardo del Sole Radioso",3,directed,
    phase("saetta","c",0,{aim:true}),phase("dardo","t",16,{monk:"bolt",fade:6})),
  score(M.BURST,"Esplosione Solare Incandescente",11,{...directed,count:64,areaTargets:true,excludeSelf:false},
    phase("lancio","c",0,{aim:"dest"}),phase("sole","dest",15,{monk:"sun",fade:7}),sun()),
  score(M.SHIELD,"Scudo Solare",17,{...own,visualOnly:true},
    phase("scudo","c"),phase("dardo","t",0,{...hit,monk:"ray"},"-shield"),sun("-shield")),
  score(M.SHADOW_STEP,"Passo dell’Ombra",6,{visualOnly:true,confirmedPlace:true},
    phase("parte","origin"),phase("arriva","dest",34)),
  score(M.CLOAK,"Manto di Ombre",11,own,phase("scompare","c"),phase("riappare","c",0,{phase:"end"})),
  score(M.WHOLENESS,"Integrità del Corpo",6,own,phase("cura","c")),
  score(M.PALM,"Palmo Tremante",17,{...own,visualOnly:true},phase("tremore","t")),
  score(M.HARM,"Mano del Dolore",3,{...directed,eachLands:true},
    phase("palmo-dolore","t",0,{monk:"pain"}),phase("dolore","t",18,{aim:true,accent:0})),
  score(M.HEALING,"Mano Guaritrice",3,{},phase("carezza","t",0,{monk:"touch"}),phase("cura","t",17,{},"-mercy")),
  score(M.MERCY_FLURRY,"Raffica di Guarigione e Dolore",11,{},
    phase("soccorso","t",0,{monk:"touch"}),phase("cura","t",10,{},"-flurry")),
  score(M.ULTIMATE,"Mano della Misericordia Suprema",17,{excludeSelf:true},
    phase("ritorno","t"),phase("rianima","t",12,{aim:true}),phase("cura","t",65,{},"-return")),
];
