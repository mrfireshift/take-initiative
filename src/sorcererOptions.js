export const EXTRA_SORCERER="stregone-incantesimi-aggiuntivi";
export const SORCERER_VERSATILITY="stregone-versatilita-stregonesca";
export const extraSorcererSpells=Object.freeze([
  "tasha-lama-roboante","tasha-lama-verdefiamma","tasha-lenza-elettrizzante","tasha-scheggia-della-mente","tasha-turbine-di-spade",
  "grease","tasha-miscela-caustica-di-tasha","flame-blade","flaming-sphere","magic-weapon",
  "legacy-tashas-mind-whip","tasha-fortezza-della-mente","vampiric-touch","fire-shield","arcane-hand",
  "flesh-to-stone","freezing-sphere","tasha-abito-ultraterreno-di-tasha","tasha-sogno-del-velo-celeste","demiplane",
  "tasha-lama-del-disastro",
]);

const optional={
  classId:"stregone",subclassId:"",collection:"privilegi",source:"tasha",
  sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",defaultEnabled:false,
  quickActionEligible:false,activation:{primary:"passiva"},trackingMode:"instant",targetMode:"self",
  automationLevel:"riferimento",runtimeSupport:{status:"not-automated",adapter:null,reason:"passive"},
  trackedResourcePoolIds:[],resourceCosts:[],
};
export const optionalSorcererFeatures=[
  {...optional,id:EXTRA_SORCERER,minimumLevel:1,name:"Incantesimi dello Stregone aggiuntivi",
    description:"Puoi scegliere anche gli incantesimi aggiuntivi di Tasha quando impari un incantesimo da Stregone."},
  {...optional,id:SORCERER_VERSATILITY,minimumLevel:4,name:"Versatilità Stregonesca",
    description:"Al 4°, 8°, 12°, 16° e 19° livello da Stregone puoi sostituire un’opzione di Metamagia oppure un trucchetto appreso tramite Incantesimi di questa classe con un altro della lista dello Stregone."},
];
