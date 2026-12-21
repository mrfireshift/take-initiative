// No catalog imports here. The catalog applies these overrides during initialization.
export const SAMURAI="guerriero-samurai";
export const LAST_STAND=SAMURAI+"-forza-di-fronte-alla-morte";
export const SPIRIT=SAMURAI+"-spirito-combattivo";
export const TIRELESS=SAMURAI+"-spirito-instancabile";
export const COURT=SAMURAI+"-cortigiano-elegante";
export const SAMURAI_SKILL=SAMURAI+"-competenza-bonus";
export const RAPID=SAMURAI+"-colpo-rapido";
export const CAVALIER="guerriero-cavaliere-errante";
export const CAVALIER_SKILL=CAVALIER+"-competenza-bonus";
export const MARK=CAVALIER+"-marchio-incrollabile";
export const MARK_ATTACK=MARK+"-attacco";
export const HOLD_LINE=CAVALIER+"-mantenere-la-posizione";
export const VIGILANT=CAVALIER+"-difensore-vigile";
export const WARD=CAVALIER+"-manovra-protettrice";
export const FEROCIOUS=CAVALIER+"-carica-feroce";
export const cavalierPools=[{id:MARK+"-usi",name:"Marchio Incrollabile · attacco bonus",
  capacity:{type:"formula",expression:"max(1, modificatore_forza)",class_id:"guerriero"},
  refresh:[{event:"riposo_lungo",amount:"massimo"}]},{id:WARD+"-usi",name:"Manovra Protettrice",
  capacity:{type:"formula",expression:"max(1, modificatore_con)",class_id:"guerriero"},
  refresh:[{event:"riposo_lungo",amount:"massimo"}]}];
export const ARCHER="guerriero-arciere-arcano";
export const LORE=ARCHER+"-conoscenze-dell-arciere-arcano";
export const ARCANE_SHOT=ARCHER+"-tiro-arcano";
export const BRAMBLES=ARCANE_SHOT+"-freccia-afferrante";
export const BANISH=ARCANE_SHOT+"-freccia-esiliante";
export const WEAKEN=ARCANE_SHOT+"-freccia-indebolente";
export const BEGUILE=ARCANE_SHOT+"-freccia-ammaliante";
export const EVER_READY=ARCHER+"-tiro-sempre-pronto";
export const MAGIC_ARROW=ARCHER+"-freccia-magica";
export const CURVE=ARCHER+"-tiro-curvo";
export const KNIGHT="guerriero-cavaliere-mistico-";
export const BOND=KNIGHT+"arma-vincolata";
export const CHARGE=KNIGHT+"carica-arcana";
export const WAR_MAGIC=KNIGHT+"magia-da-guerra";
export const IMPROVED_MAGIC=WAR_MAGIC+"-migliorata";
export const bondedWeapons=actions=>(actions || []).filter(a=>a.kind==="attack" && a.bondedWeapon===true
  && !a.source && !a.spell && !a.save && a.monkWeapon!=="unarmed").slice(0,2);
export const SECOND_WIND = "guerriero-recuperare-energie";
export const SURGE = "guerriero-azione-impetuosa";
export const INDOMITABLE = "guerriero-indomito";
export const ASI_SUFFIX = "-aumento-dei-punteggi-di-caratteristica";

const parent="guerriero-maestro-di-battaglia-manovre";
export const additionalManeuvers=[
  ["brace","Prepararsi","reazione","Quando una creatura visibile entra nella portata della tua arma, usa la reazione per attaccarla. Aggiungi il dado solo se colpisci."],
  ["quick-toss","Lancio Rapido","azione_bonus","Come azione bonus estrai e lancia un’arma con la proprietà da lancio. Se colpisci aggiungi il dado ai danni."],
  ["grappling-strike","Colpo Afferrante","azione_bonus","Subito dopo un colpo in mischia nel tuo turno, usa l’azione bonus per tentare di afferrare il bersaglio. Aggiungi il dado ad Atletica."],
  ["ambush","Imboscata","innesco","Se non sei incapacitato puoi aggiungere il dado a una prova di Furtività o al tiro di iniziativa."],
  ["commanding-presence","Presenza Autoritaria","innesco","Aggiungi il dado a una prova di Intimidire, Intrattenere o Persuasione su Carisma."],
  ["tactical-assessment","Valutazione Tattica","innesco","Aggiungi il dado a una prova di Indagare o Storia su Intelligenza, oppure di Intuizione su Saggezza."],
  ["bait-and-switch","Scambio","nessuna_azione","Nel tuo turno scambia posto con una creatura consenziente e capace entro 1,5 m spendendo 1,5 m di movimento senza provocare attacchi di opportunità. Il dado aumenta la CA di uno dei due fino all’inizio del tuo prossimo turno."],
].map(([slug,name,primary,description])=>({
  id:parent+"-"+slug,name,description,minimumLevel:3,classId:"guerriero",subclassId:"guerriero-maestro-di-battaglia",
  parentFeatureId:parent,defaultEnabled:false,collection:"opzioni",source:"tasha",sourceLabel:"Calderone Omnicomprensivo di Tasha",
  activation:{primary},trackingMode:"instant",targetMode:"self",automationLevel:"assistita",
  runtimeSupport:{status:"implemented",adapter:"resource-only"},trackedResourcePoolIds:["guerriero-dadi-superiorita"],
  resourceCosts:[{poolId:"guerriero-dadi-superiorita",amount:1}],
}));

export const STYLE="guerriero-stile-di-combattimento";
export const UNARMED_STYLE=STYLE+"-unarmed-fighting";
export const VERSATILITY="guerriero-martial-versatility";
export const TECHNIQUE=STYLE+"-superior-technique";
export const TECHNIQUE_PREFIX="tecnica-superiore-";
export const techniquePool={id:TECHNIQUE_PREFIX+"dado-usi",name:"Tecnica Superiore · dado d6",
  capacity:{type:"fixed",value:1},maximumByClassLevel:null,refreshByClassLevel:[],
  refresh:["riposo_breve","riposo_lungo"].map(event=>({event,amount:"massimo"}))};

// Same maneuver, with the style's own d6 even without fighter levels (Fighting Initiate).
export function techniqueOptions(features) {
  return features.filter(f=>f.parentFeatureId===parent).map(f=>({
    ...f,id:TECHNIQUE_PREFIX+f.id.slice(parent.length+1),sourceFeatureId:f.id,defaultEnabled:false,
    // The style is from Tasha, but the selected maneuver keeps its original book and page.
    parentFeatureId:TECHNIQUE,optionGroup:TECHNIQUE,minimumLevel:1,subclassId:"",
    trackedResourcePoolIds:[techniquePool.id],resourceCosts:[{poolId:techniquePool.id,amount:1}],
  }));
}
const tashaFighter={defaultEnabled:false,classId:"guerriero",source:"tasha",sourceLabel:"Calderone Omnicomprensivo di Tasha",
  trackingMode:"instant",targetMode:"self",activation:{primary:"passiva"},automationLevel:"assistita",
  runtimeSupport:{status:"not-automated",adapter:null,reason:"adapter-not-implemented"}};
export const optionalFighterFeatures=[
  ...[["int","Intelligenza"],["cha","Carisma"]].map(([id,name])=>({...tashaFighter,
    id:COURT+"-"+id,name:"TS "+name+" se già competente in Saggezza",minimumLevel:7,
    subclassId:SAMURAI,collection:"opzioni",source:"xanathar",sourceLabel:"Guida Omnicomprensiva di Xanathar",
    page:31,parentFeatureId:COURT,optionGroup:COURT})),
  ...[[CAVALIER,CAVALIER_SKILL,30],[SAMURAI,SAMURAI_SKILL,31]].flatMap(([subclassId,parentFeatureId,page])=>
    [["addestrare","Addestrare Animali"],["storia","Storia"],["intuizione","Intuizione"],["intrattenere","Intrattenere"],
    ["persuasione","Persuasione"],["lingua","Lingua a scelta"]]
    .filter(([id])=>subclassId===CAVALIER || id!=="addestrare").map(([id,name])=>({...tashaFighter,
      id:parentFeatureId+"-"+id,name,minimumLevel:3,subclassId,collection:"opzioni",source:"xanathar",
      sourceLabel:"Guida Omnicomprensiva di Xanathar",page,parentFeatureId,optionGroup:parentFeatureId,
      description:id==="lingua"?"Segna la lingua scelta nelle note.":"Competenza nelle prove di "+name+"."}))),
  ...[["arcana","Competenza in Arcano","skill"],["nature","Competenza in Natura","skill"],
    ["druidcraft","Artificio druidico","cantrip"],["prestidigitation","Prestidigitazione","cantrip"]]
    .map(([id,name,kind])=>({...tashaFighter,id:LORE+"-"+id,name,minimumLevel:3,subclassId:ARCHER,collection:"opzioni",
      source:"xanathar",sourceLabel:"Guida Omnicomprensiva di Xanathar",page:28,parentFeatureId:LORE,
      optionGroup:LORE+"-"+kind,description:kind==="skill"?"Competenza nelle prove della relativa abilità.":"Trucchetto aggiunto al libro.",
      ...(kind==="cantrip"?{grantedCantrip:id}:{})})),
  {...tashaFighter,id:VERSATILITY,minimumLevel:4,collection:"opzioni",name:"Versatilità Marziale",
    description:"Quando il Guerriero ottiene un aumento di caratteristica può cambiare uno stile con un altro da Guerriero oppure sostituire una manovra conosciuta. Aggiorna una sola scelta in scheda."},
  ...[
    ["blind-fighting","Combattere alla Cieca","Vista cieca entro 3 m, salvo copertura totale e creature nascoste con successo."],
    ["interception","Intercettazione","Con uno scudo o un’arma semplice o da guerra puoi ridurre di 1d10 più competenza il danno di un attacco che vedi colpire un altro bersaglio entro 1,5 m."],
    ["thrown-weapon-fighting","Combattere con Armi da Lancio","Estrai l’arma da lancio insieme all’attacco. In scheda indica lo stile sull’attacco a distanza per aggiungere 2 ai danni."],
    ["superior-technique","Tecnica Superiore","Scegli una manovra. Il dado di superiorità d6 si recupera al riposo breve o lungo. Per la CD si usa la migliore fra Forza e Destrezza."],
    ["unarmed-fighting","Combattere Senz’Armi","In Attacchi trovi i colpi senz’armi con Forza. Usa il d8 solo senza armi né scudo. A inizio turno puoi infliggere 1d4 contundenti a una creatura che tieni afferrata."],
  ].map(([slug,name,description])=>({...tashaFighter,id:STYLE+"-"+slug,name,description,
    parentFeatureId:STYLE,collection:"opzioni",minimumLevel:1,
    ...(slug==="interception"?{activation:{primary:"reazione"}}:{})})),
];

export function withFighterRules(feature) {
  if (feature.id===LAST_STAND) return {...feature,description:"Reazione quando un danno ti porta a 0 PF. Gioca subito il turno extra senza avanzare l’iniziativa. A 0 PF i danni causano fallimenti. Chiudi qui il turno per verificare se perdi i sensi."};
  if (feature.id===SPIRIT) return {...feature,trackingMode:"active",duration:{rounds:null,timing:"turn-end"},
    effectPlan:{kind:"condition",conditionName:feature.name,detail:"Vantaggio agli attacchi con arma fino a fine turno."},
    completenessStatus:"implemented",runtimeSupport:{status:"implemented",adapter:"condition"},
    description:"Vantaggio agli attacchi con arma nel tuo turno. Ottieni 5 PF temporanei, 10 dal 10° e 15 dal 15° livello da Guerriero."};
  if (feature.id===RAPID) return {...feature,description:"Una volta nel tuo turno, in Attacchi rinuncia al vantaggio con l’azione Attacco per un altro attacco con arma contro lo stesso bersaglio."};
  if (feature.id===COURT) return {...feature,description:"Aggiungi Saggezza a Carisma (Persuasione). Competenza nei TS Saggezza o, se già competente, in Intelligenza o Carisma a scelta."};
  if (feature.id===TIRELESS) return {...feature,description:"Quando tiri iniziativa con Spirito Combattivo esaurito ne recuperi un uso."};
  if (feature.id===MARK) return {...feature,trackedResourcePoolIds:[MARK+"-usi"],
    description:"Colpendo in mischia marchi senza spesa. Entro 1,5 m il marchiato ha svantaggio contro altri. Se danneggia un altro, nel tuo prossimo turno scegli Marchio in Attacchi. L’attacco bonus ha vantaggio e aggiunge metà del livello da Guerriero ai danni."};
  if (feature.id===HOLD_LINE) return {...feature,activation:{primary:"reazione"},description:"Un movimento di almeno 1,5 m entro la portata provoca un attacco di opportunità. Quando lo colpisci con un attacco di opportunità la sua velocità diventa 0 fino a fine turno."};
  if (feature.id===VIGILANT) return {...feature,description:"Una reazione speciale per attacco di opportunità in ogni turno altrui in cui non usi la reazione normale."};
  if (feature.id===WARD) return {...feature,resourceCosts:[{poolId:WARD+"-usi",amount:1}],trackedResourcePoolIds:[WARD+"-usi"],
    description:"Se impugni uno scudo o un’arma da mischia, come reazione aggiungi 1d8 alla CA tua o di una creatura visibile entro 1,5 m. Se il colpo passa comunque, resiste ai danni dell’attacco."};
  if (feature.id===CAVALIER+"-nato-in-sella") return {...feature,
    description:"Montare o smontare costa 1,5 m. Vantaggio ai TS per restare in sella. Se cadi per non più di 3 m puoi atterrare in piedi se non sei incapacitato."};
  if (feature.id===FEROCIOUS) return {...feature,description:"Una volta nel tuo turno, a piedi o in sella, dopo almeno 3 m in linea retta subito prima di colpire, imponi un TS Forza. Se fallisce il bersaglio cade prono."};
  if (feature.id===BANISH) return {...feature,duration:{rounds:null,timing:"target-turn-end",anchor:"next-turn"}};
  if (feature.id!==SECOND_WIND && feature.id!==BOND) return feature;
  return {...feature,...(feature.id===BOND ? {trackingMode:"instant",duration:{rounds:null},automationLevel:"assistita",missingForExecution:[]} : {}),
    completenessStatus:"implemented",runtimeSupport:{status:"implemented",adapter:"resource-only"}};
}

export function secondWindAmount(profile,roll) {
  if (!Number.isInteger(roll) || roll<1 || roll>10) throw new Error("Indica il risultato di 1d10.");
  return roll+(profile.characterBuild?.find(c=>c.classId==="guerriero")?.level || 0);
}

export function increaseMilestones(profile,features) {
  const enabled = new Set(features.map(f=>f.id));
  return (profile.characterBuild || []).flatMap(({classId,level})=>{
    if (!enabled.has(classId+ASI_SUFFIX)) return [];
    const progression = classId==="guerriero" ? [4,6,8,12,14,16,19] : classId==="ladro" ? [4,8,10,12,16,19] : [4,8,12,16,19];
    const levels = progression.filter(n=>n<=level);
    return levels.length ? [{classId,levels}] : [];
  });
}
