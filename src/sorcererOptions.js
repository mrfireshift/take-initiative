export const MAGICAL_GUIDANCE="stregone-guida-magica";
export const EXTRA_SORCERER="stregone-incantesimi-aggiuntivi";
export const SORCERER_VERSATILITY="stregone-versatilita-stregonesca";
export const extraSorcererSpells=Object.freeze([
  "tasha-lama-roboante","tasha-lama-verdefiamma","tasha-lenza-elettrizzante","tasha-scheggia-della-mente","tasha-turbine-di-spade",
  "grease","tasha-miscela-caustica-di-tasha","flame-blade","flaming-sphere","magic-weapon",
  "legacy-tashas-mind-whip","tasha-fortezza-della-mente","vampiric-touch","fire-shield","arcane-hand",
  "flesh-to-stone","freezing-sphere","tasha-abito-ultraterreno-di-tasha","tasha-sogno-del-velo-celeste","demiplane",
  "tasha-lama-del-disastro",
]);

// Short rules for a table without the optional text packs. Imported entries keep precedence.
const metamagicText={
  celato:"Per 1 punto puoi lanciare l’incantesimo senza componenti verbali o somatiche. Servono ancora gli eventuali materiali.",
  distante:"Per 1 punto raddoppi una gittata di almeno 1,5 m. Se l’incantesimo è a contatto, la gittata diventa 9 m.",
  esteso:"Per 1 punto raddoppi una durata di almeno 1 minuto, fino a un massimo di 24 ore.",
  intensificato:"Per 3 punti scegli un bersaglio. Ha svantaggio al primo tiro salvezza contro l’incantesimo.",
  potenziato:"Quando tiri i danni, per 1 punto puoi ritirare fino a un numero di dadi pari al modificatore di Carisma (minimo uno). Tieni i nuovi risultati. Puoi usarlo insieme a un’altra Metamagia.",
  preciso:"Per 1 punto scegli fino a un numero di creature pari al modificatore di Carisma (minimo una). Superano automaticamente il tiro salvezza contro l’incantesimo. Si applicano gli eventuali effetti del successo.",
  raddoppiato:"Se al livello usato l’incantesimo può bersagliare una sola creatura e non ha gittata personale, puoi scegliere una seconda creatura entro gittata. Spendi tanti punti quanti i livelli dell’incantesimo, oppure 1 per un trucchetto.",
};
export function sorcererFeature(feature) {
  if (feature.id==="stregone-metamagia") return {...feature,
    description:"Scegli due opzioni al 3° livello e una in più al 10° e al 17°. Per ogni lancio puoi usare una sola opzione, salvo eccezioni indicate nel testo."};
  if (feature.parentFeatureId!=="stregone-metamagia" || feature.description) return feature;
  const description=metamagicText[feature.id.slice("stregone-metamagia-incantesimo-".length)];
  return description ? {...feature,description} : feature;
}

const optional={
  classId:"stregone",subclassId:"",collection:"privilegi",source:"tasha",
  sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",defaultEnabled:false,
  quickActionEligible:false,activation:{primary:"passiva"},trackingMode:"instant",targetMode:"self",
  automationLevel:"riferimento",runtimeSupport:{status:"not-automated",adapter:null,reason:"passive"},
  trackedResourcePoolIds:[],resourceCosts:[],
};
function metamagic(slug,name,amount,description) {
  const poolId="stregone-punti-stregoneria";
  return {...optional,id:"stregone-metamagia-incantesimo-"+slug,parentFeatureId:"stregone-metamagia",
    collection:"opzioni",minimumLevel:3,name,description,activation:{primary:"innesco"},
    sourceLabel:"Calderone Omnicomprensivo di Tasha",automationLevel:"assistita",
    runtimeSupport:{status:"implemented",adapter:"resource-only",reason:null},
    targeting:{mode:"self",rangeMeters:null,maxTargets:1,excludeSource:false},
    trackedResourcePoolIds:[poolId],resourceCosts:[{poolId,amount}]};
}
export const optionalSorcererFeatures=[
  metamagic("mirato","Incantesimo Mirato",2,
    "Se manchi con un attacco con incantesimo, puoi spendere 2 punti per ritirare il d20. Devi usare il nuovo tiro. Puoi farlo anche se hai già usato un’altra opzione di Metamagia sul lancio."),
  metamagic("trasmutato","Incantesimo Trasmutato",1,
    "Quando lanci un incantesimo puoi spendere 1 punto per sostituire un tipo di danno con un altro tra acido, freddo, fuoco, fulmine, tuono e veleno."),
  {...optional,id:MAGICAL_GUIDANCE,minimumLevel:5,name:"Guida Magica",
    description:"Quando fallisci una prova di caratteristica puoi spendere 1 punto stregoneria per ritirare il d20. Devi usare il nuovo risultato.",
    activation:{primary:"innesco"},automationLevel:"assistita",
    runtimeSupport:{status:"implemented",adapter:"resource-only",reason:null},
    targeting:{mode:"self",rangeMeters:null,maxTargets:1,excludeSource:false},
    trackedResourcePoolIds:["stregone-punti-stregoneria"],resourceCosts:[{poolId:"stregone-punti-stregoneria",amount:1}]},
  {...optional,id:EXTRA_SORCERER,minimumLevel:1,name:"Incantesimi dello Stregone aggiuntivi",
    description:"Puoi scegliere anche gli incantesimi aggiuntivi di Tasha quando impari un incantesimo da Stregone."},
  {...optional,id:SORCERER_VERSATILITY,minimumLevel:4,name:"Stregoneria Versatile",
    description:"Al 4°, 8°, 12°, 16° e 19° livello da Stregone puoi sostituire un’opzione di Metamagia oppure un trucchetto appreso tramite Incantesimi di questa classe con un altro della lista dello Stregone."},
];
