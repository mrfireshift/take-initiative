export const DIVINE_MAGIC="stregone-anima-divina-magia-divina";
export const divineAffinitySpells=Object.freeze({
  bene:"cure-wounds", male:"inflict-wounds", legge:"bless", caos:"bane", neutralita:"protection-from-evil-and-good",
});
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
export const BOMBARDMENT="stregone-magia-selvaggia-bombardamento-magico";
export const BOMBARDMENT_NOTE="Un dado al massimo? Ritiralo e somma il risultato una volta per turno.";
export const BEND_LUCK="stregone-magia-selvaggia-piegare-la-fortuna";
export const DRAGON_PRESENCE="stregone-discendenza-draconica-presenza-draconica";
export const BASTION="stregone-anima-meccanica-bastione-della-legge";
export function bastionOptions(points) {
  return Array.from({length:Math.min(5,points)},(_,i)=>({
    value:String(i+1),label:(i+1)+"d8 · "+(i+1)+(i?" punti":" punto"),
  }));
}
export const BALANCE="stregone-anima-meccanica-ripristino-dell-equilibrio";
export const IMPLOSION="stregone-mente-aberrante-implosione-distorcente";
export const CAVALCADE="stregone-anima-meccanica-cavalleria-meccanica";
export const cavalcadePool={id:CAVALCADE+"-usi",name:"Cavalleria Meccanica",capacity:{type:"fixed",value:1,class_id:"stregone"},
  maximumByClassLevel:{"18":1},refresh:[{event:"riposo_lungo",amount:"massimo"}]};
export const cavalcadeOffer=meta=>originOffer(meta,CAVALCADE,7);
export const TRANCE="stregone-anima-meccanica-trance-dell-ordine";
export const trancePool={id:TRANCE+"-usi",name:"Trance dell’Ordine",capacity:{type:"fixed",value:1,class_id:"stregone"},
  maximumByClassLevel:{"14":1},refresh:[{event:"riposo_lungo",amount:"massimo"}]};
export const tranceOffer=meta=>originOffer(meta,TRANCE,5);
export const implosionOffer=meta=>originOffer(meta,IMPLOSION,5);
export function originReuseOffer(id,meta) {
  if (id===TRANCE) return tranceOffer(meta);
  if (id===CAVALCADE) return cavalcadeOffer(meta);
  if (id===IMPLOSION) return implosionOffer(meta);
  return null;
}
function originOffer(meta,id,price) {
  const pools=meta?.classFeatureState?.resources;
  const points=pools?.[id+"-usi"]?.current===0 ? price : 0;
  return {points,available:!points || (pools?.["stregone-punti-stregoneria"]?.current ?? 18)>=points,
    label:points?points+" punti stregoneria":"1 uso per riposo lungo"};
}
export const implosionPool={id:IMPLOSION+"-usi",name:"Implosione Distorcente",capacity:{type:"fixed",value:1,class_id:"stregone"},
  maximumByClassLevel:{"18":1},refresh:[{event:"riposo_lungo",amount:"massimo"}]};
export const REVELATION="stregone-mente-aberrante-rivelazione-della-carne";
export const revelationBenefits=[
  {id:"sight",label:"Vista",detail:"Vedi invisibili entro 18 m salvo copertura totale"},
  {id:"fly",label:"Volo",detail:"Volo pari al passo, fluttuare"},
  {id:"swim",label:"Nuoto",detail:"Nuoto doppio e respiro subacqueo"},
  {id:"slip",label:"Corpo flessibile",detail:"Passaggi di 2,5 cm e 1,5 m per liberarti da prese o vincoli non magici"}
];
export function revelationPlan(choiceId) {
  const ids=String(choiceId || "").split("+");
  const selected=revelationBenefits.filter(b=>ids.includes(b.id));
  if (selected.length!==ids.length) return null;
  const modes={};
  if (ids.includes("fly")) modes.fly={copyFrom:"walk",atLeastWalkingSpeed:true};
  if (ids.includes("swim")) modes.swim={copyFrom:"walk",twiceWalkingSpeed:true};
  return {amount:selected.length,detail:selected.map(b=>b.detail).join(". ")+".",
    mechanics:Object.keys(modes).length ? {movement:{modes}} : {}};
}
export const TELEPATHIC_SPEECH="stregone-mente-aberrante-conversazione-telepatica";
export const WIND_SOUL="stregone-stregoneria-della-tempesta-anima-del-vento";
export const windSoulPool={id:WIND_SOUL+"-usi",name:"Anima del Vento",capacity:{type:"fixed",value:1,class_id:"stregone"},
  maximumByClassLevel:{"18":1},refresh:[{event:"riposo_breve",amount:"massimo"},{event:"riposo_lungo",amount:"massimo"}]};
export const TEMPEST_FURY="stregone-stregoneria-della-tempesta-furia-della-tempesta";
export const STORM_HEART="stregone-stregoneria-della-tempesta-cuore-della-tempesta";
export function stormHeartDamage(card) {
  const level=card?.characterBuild?.find(c=>c.classId==="stregone")?.level;
  return Math.floor((level || 0)/2);
}
export function stormHeartNote(card) {
  const damage=stormHeartDamage(card);
  return "Quando inizi a lanciare un incantesimo di almeno 1° livello che infligge danni da fulmine o tuono, seleziona le creature che vedi entro 3 m. "+
    (damage?damage+" danni a ciascuna.":"Danni pari a metà del livello da Stregone.");
}
export const TEMPEST_FLIGHT="stregone-stregoneria-della-tempesta-magia-tempestosa";
export const UMBRAL_FORM="stregone-magia-delle-ombre-forma-d-ombra";
export function inUmbralForm(meta) {
  const pills=meta?.conditions?.instances ?? meta?.conditions;
  return Array.isArray(pills) && pills.some(pill=>pill?.effectId===UMBRAL_FORM && pill.active!==false);
}
export const SHADOW_WALK="stregone-magia-delle-ombre-camminare-nelle-ombre";
export const SHADOW_HOUND="stregone-magia-delle-ombre-segugio-dei-presagi-nefasti";
export const GRAVE_STRENGTH="stregone-magia-delle-ombre-forza-della-tomba";
export const SHADOW_EYES="stregone-magia-delle-ombre-occhi-dell-oscuro";
export const EMPOWERED_HEALING="stregone-anima-divina-guarigione-potenziata";
export const FAVORED="stregone-anima-divina-prescelto-dagli-dei";
export const UNEARTHLY_RECOVERY="stregone-anima-divina-recupero-ultraterreno";
export const DIVINE_WINGS="stregone-anima-divina-ali-ultraterrene";
export const DRAGON_WINGS="stregone-discendenza-draconica-ali-di-drago";
export const RESILIENCE="stregone-discendenza-draconica-resilienza-draconica";
export const ANCESTOR="stregone-discendenza-draconica-antenato-draconico";
export const AFFINITY="stregone-discendenza-draconica-affinita-elementale";
// Only the element affects combat. A missing or ambiguous import leaves the choice at the table.
export const ancestryTypes=Object.freeze({
  acid:"Acido (nero, rame)",cold:"Freddo (argento, bianco)",fire:"Fuoco (oro, ottone, rosso)",
  lightning:"Fulmine (blu, bronzo)",poison:"Veleno (verde)",
});
export function draconicElement(ids) {
  const enabled=new Set(ids || []);
  if (!enabled.has(ANCESTOR)) return "";
  const matching=Object.keys(ancestryTypes).filter(type=>enabled.has(ANCESTOR+"-"+type));
  return matching.length===1 ? matching[0] : "";
}
const summaries={
  "stregone-incantesimi":"Usi Carisma per la CD e i tiri per colpire con gli incantesimi. Quando sali di livello da Stregone puoi sostituire un incantesimo conosciuto con un altro della lista. Per stabilire quali puoi imparare conta il solo livello da Stregone.",
  "stregone-origine-stregonesca":"Scegli l’origine della tua magia al 1° livello. Ottieni altri privilegi della stessa origine al 6°, 14° e 18° livello da Stregone.",
  "stregone-fonte-di-magia":"Recuperi i punti stregoneria al riposo lungo. Come azione bonus puoi convertire uno slot in tanti punti quant’è il suo livello oppure spendere punti per creare uno slot fino al 5° livello. Gli slot creati svaniscono al riposo lungo.",
  "stregone-ripristino-stregonesco":"Quando completi un riposo breve recuperi fino a 4 punti stregoneria spesi.",
  [DIVINE_MAGIC]:"Puoi imparare trucchetti e incantesimi da Chierico come incantesimi da Stregone. La tua affinità concede un incantesimo aggiuntivo. Se lo sostituisci, scegli dalla lista del Chierico.",
  ...Object.fromEntries(Object.entries({bene:"Cura ferite",male:"Infliggi ferite",legge:"Benedizione",caos:"Anatema",
    neutralita:"Protezione dal bene e dal male"}).map(([key,name])=>[DIVINE_MAGIC+"-"+key,
      "Impari "+name+" come incantesimo da Stregone. Non conta per il limite di incantesimi conosciuti."])),
};
export function sorcererFeature(feature) {
  if (Object.hasOwn(summaries,feature.id)) return {...feature,description:summaries[feature.id]};
  if (feature.id===BOMBARDMENT) return {...feature,
    description:"Una volta per turno, se uno o più dadi di danno di un incantesimo mostrano il massimo, puoi ritirarne uno e aggiungere il nuovo risultato ai danni."};
  if (feature.id===BEND_LUCK) return {...feature,
    description:"Dopo il tiro di un’altra creatura visibile e prima dell’esito, spendi la reazione e 2 punti stregoneria. Aggiungi o sottrai 1d4 al tiro per colpire, alla prova o al tiro salvezza."};
  if (feature.id==="stregone-magia-selvaggia-onde-di-caos") return {...feature,effectPlan:{kind:"none"},
    description:"Ottieni vantaggio a un tiro per colpire, prova di caratteristica o tiro salvezza. Recuperi l’uso al riposo lungo o se il DM ti fa tirare direttamente sulla tabella dopo un incantesimo da Stregone di almeno 1° livello."};
  if (feature.id==="stregone-magia-selvaggia-impulso-di-magia-selvaggia") return {...feature,
    description:"Una volta per turno, subito dopo un incantesimo da Stregone di almeno 1° livello, il DM può chiederti un d20. Con 1 tira sulla tabella. Gli incantesimi dell’Impulso durano per intero senza concentrazione e non ammettono Metamagia."};
  if (feature.id==="stregone-magia-selvaggia-caos-controllato") return {...feature,
    description:"Quando tiri sulla tabella degli Impulsi puoi tirare due volte e scegliere quale risultato usare."};
  if (feature.id===DRAGON_PRESENCE) {
    // The failed save persists outside the circle. Membership alone never applies a condition.
    const presence=plan=>({...plan,membershipTargeting:plan.targetEffect.targeting,targetEffect:null});
    return {...feature,description:"Azione e 5 punti stregoneria. Per 1 minuto con concentrazione, i nemici che iniziano il turno entro 18 m fanno un TS Saggezza. Chi fallisce è affascinato o spaventato fino alla fine dell’aura. Chi supera il tiro è immune alla tua presenza per 24 ore.",
      effectPlan:presence(feature.effectPlan),
      choiceOptions:feature.choiceOptions.map(option=>({...option,effectPlan:presence(option.effectPlan)}))};
  }
  if (feature.id==="stregone-mente-aberrante-stregoneria-psionica") return {...feature,
    description:"Per lanciare uno dei tuoi Incantesimi Psionici di 1° livello o superiore puoi spendere tanti punti stregoneria quant’è il livello dell’incantesimo. In questo caso servono solo i materiali consumati."};
  if (feature.id==="stregone-mente-aberrante-incantesimi-psionici") return {...feature,
    description:"Quando sali di livello da Stregone puoi sostituire nel libro un incantesimo dell’origine con uno dello stesso livello di Ammaliamento o Divinazione dalle liste di Mago, Stregone o Warlock."};
  if (feature.id==="stregone-mente-aberrante-difese-psichiche") return {...feature,
    description:"Resisti ai danni psichici e hai vantaggio ai tiri salvezza contro Affascinato e Spaventato."};
  if (feature.id==="stregone-anima-meccanica-magia-meccanica") return {...feature,
    description:"Quando sali di livello da Stregone puoi sostituire nel libro un incantesimo dell’origine con uno dello stesso livello di Abiurazione o Trasmutazione dalle liste di Mago, Stregone o Warlock."};
  if (feature.id===CAVALCADE) return {...feature,quickActionEligible:false,missingForExecution:[],
    trackingMode:"instant",runtimeSupport:{status:"implemented",adapter:"resource-only"},
    trackedResourcePoolIds:[cavalcadePool.id,"stregone-punti-stregoneria"],resourceCosts:[],
    description:"In un cubo di 9 m che parte da te, distribuisci fino a 100 PF e termina tutti gli incantesimi fino al 6° livello su creature e oggetti a tua scelta. Gli oggetti interamente nel cubo vengono riparati."};
  if (feature.id===TRANCE) return {...feature,quickActionEligible:false,
    trackedResourcePoolIds:[trancePool.id,"stregone-punti-stregoneria"],
    description:"Per 1 minuto gli attacchi contro di te non possono beneficiare di vantaggio. Per i tuoi attacchi, prove di caratteristica e tiri salvezza puoi trattare un risultato di 9 o meno sul d20 come 10."};
  if (feature.id===BASTION) return {...feature,quickActionEligible:false,missingForExecution:[],
    targetMode:"single-target",targeting:{mode:"single-target",maxTargets:1,excludeSource:false,rangeMeters:9},
    runtimeSupport:{status:"implemented",adapter:"condition"},effectPlan:{kind:"condition",conditionName:feature.name},
    description:"Seleziona una creatura visibile entro 9 m o lascia vuota la selezione per proteggere te. Chi subisce danni può spendere uno o più dadi e sottrarre il totale tirato. La protezione termina al tuo riposo lungo o quando ne crei un’altra."};
  if (feature.id===BALANCE) return {...feature,targetMode:"single-target",
    targeting:{mode:"single-target",maxTargets:1,excludeSource:false,rangeMeters:18},
    description:"Prima che una creatura visibile entro 18 m tiri un d20 con vantaggio o svantaggio, puoi farle tirare un solo dado. Seleziona chi tira, oppure lascia la selezione vuota per te."};
  if (feature.id===IMPLOSION) return {...feature,automationLevel:"assistita",missingForExecution:[],
    runtimeSupport:{status:"implemented",adapter:"resource-only"},trackedResourcePoolIds:[implosionPool.id,"stregone-punti-stregoneria"],
    resourceCosts:[{poolId:implosionPool.id,amount:1}],
    description:"Teletrasportati in uno spazio libero visibile entro 36 m. Le creature entro 9 m dalla partenza subiscono 3d10 danni da forza e sono attirate verso lo spazio lasciato. Chi supera il TS Forza subisce metà danni e resta fermo."};
  if (feature.id===REVELATION) return {...feature,quickActionEligible:false,automationLevel:"assistita",
    trackingMode:"active",duration:{rounds:100},runtimeSupport:{status:"implemented",adapter:"condition"},missingForExecution:[],
    resourceCosts:[{poolId:"stregone-punti-stregoneria",amount:1}],
    effectPlan:{kind:"condition",conditionName:feature.name},
    description:"Scegli uno o più benefici per 10 minuti, al costo di 1 punto stregoneria ciascuno. Puoi vedere gli invisibili entro 18 m salvo copertura totale, volare e fluttuare al tuo passo o nuotare al doppio e respirare sott’acqua. Con il corpo flessibile passi in 2,5 cm e spendi 1,5 m di movimento per liberarti da prese o vincoli non magici."};
  if (feature.id===TELEPATHIC_SPEECH) return {...feature,quickActionEligible:false,automationLevel:"assistita",
    activation:{primary:"azione_bonus"},targeting:{mode:"single-target",maxTargets:1,excludeSource:true,rangeMeters:9},
    trackingMode:"active",runtimeSupport:{status:"implemented",adapter:"condition"},missingForExecution:[],
    effectPlan:{kind:"condition",conditionName:"Conversazione Telepatica",detail:"Collegamento telepatico."},
    description:"Scegli una creatura che vedi entro 9 m. Per un minuto per livello da Stregone potete parlarvi mentalmente in una lingua compresa dall’altro, entro un numero di miglia pari al tuo modificatore di Carisma (minimo 1). Il legame termina se scegli un’altra creatura, muori o sei incapacitato."};
  if (feature.id===WIND_SOUL) return {...feature,quickActionEligible:false,
    description:"Sei immune a fulmine e tuono e voli a 18 m. Scegli fino a 3 + il tuo modificatore di Carisma creature entro 9 m. Per un’ora tu e le creature scelte volate a 9 m. Recuperi l’uso con un riposo breve o lungo.",
    trackedResourcePoolIds:[windSoulPool.id],resourceCosts:[{poolId:windSoulPool.id,amount:1}],
    effectPlan:{...feature.effectPlan,detail:"Velocità di volo di 9 m per un’ora."}};
  if (feature.id===TEMPEST_FURY) return {...feature,activation:{primary:"reazione"},
    description:"Quando un attacco in mischia ti colpisce, puoi infliggere all’attaccante danni da fulmine pari al tuo livello da Stregone. Se fallisce il TS Forza, lo respingi in linea retta fino a 6 m."};
  if (feature.id===STORM_HEART) return {...feature,activation:{primary:"innesco"},automationLevel:"assistita",
    description:"Hai resistenza ai danni da fulmine e tuono."};
  if (feature.id===TEMPEST_FLIGHT) return {...feature,activation:{primary:"azione_bonus"},automationLevel:"assistita",
    description:"Subito prima o dopo un incantesimo di 1° livello o superiore, vola fino a 3 m senza provocare attacchi di opportunità."};
  if (feature.id==="stregone-stregoneria-della-tempesta-portavoce-del-vento") return {...feature,activation:{primary:"passiva"},
    description:"Parli, leggi e scrivi il Primordiale. Comprendi anche i suoi dialetti, Aquan, Auran, Ignan e Terran, e puoi farti capire da chi li parla."};
  if (feature.id==="stregone-stregoneria-della-tempesta-guida-della-tempesta") return {...feature,automationLevel:"riferimento",activation:{primary:"azione"},
    description:"Con un’azione puoi fermare la pioggia entro 6 m da te. Un’azione bonus termina l’effetto. Se c’è vento, con un’azione bonus ne scegli la direzione entro 30 m fino alla fine del tuo prossimo turno, senza cambiarne la velocità."};
  if (feature.id===UMBRAL_FORM) return {...feature,description:"Spendi 6 punti stregoneria. Per 1 minuto resisti a tutti i danni tranne forza e radiosi. Attraversi creature e oggetti come terreno difficile. Se termini il turno dentro un oggetto subisci 5 danni da forza. Puoi tornare alla forma normale con un’azione bonus."};
  if (feature.id===SHADOW_WALK) return {...feature,activation:{primary:"azione_bonus"},automationLevel:"assistita",
    description:"Se sei in luce fioca o oscurità, scegli uno spazio libero che vedi entro 36 m, anch’esso in luce fioca o oscurità."};
  if (feature.id===SHADOW_HOUND) return {...feature,description:"Seleziona una creatura visibile entro 36 m e scegli uno spazio libero entro 9 m da lei. Spendi 3 punti stregoneria. Il Segugio tira la propria iniziativa e insegue solo la preda per 5 minuti. Entro 1,5 m le dà svantaggio ai TS contro i tuoi incantesimi."};
  if (feature.id===GRAVE_STRENGTH) return {...feature,description:"Quando un danno ti riduce a 0 PF, puoi fare un TS Carisma con CD 5 + danni subiti per restare a 1 PF. Esclusi critici e danni radiosi. Dopo un successo recuperi l’uso al termine di un riposo lungo."};
  if (feature.id===SHADOW_EYES) return {...feature,description:"Hai scurovisione entro 36 m. Dal 3° livello conosci anche Oscurità. Se la lanci con 2 punti stregoneria invece dello slot, puoi vedere attraverso quell’oscurità."};
  if (feature.id===FAVORED) return {...feature,description:"Dopo un tiro salvezza fallito o un attacco mancato, aggiungi 2d4 al tiro. Recuperi l’uso al termine di un riposo breve o lungo."};
  if (feature.id===EMPOWERED_HEALING) return {...feature,description:"Una volta per turno, se tu o un alleato entro 1,5 m tirate i dadi di cura di un incantesimo, puoi spendere 1 punto stregoneria per ritirare una volta i dadi che scegli."};
  if (feature.id===UNEARTHLY_RECOVERY) return {...feature,description:"Quando hai meno di metà dei PF massimi, puoi usare un’azione bonus per recuperarne metà. Recuperi l’uso al termine di un riposo lungo."};
  if (feature.id===DIVINE_WINGS) return {...feature,description:"Con un’azione bonus puoi spiegare o congedare le ali. Voli a 9 m finché non diventi incapacitato, muori o le congedi."};
  if (feature.id===DRAGON_WINGS) return {...feature,description:"Nel tuo turno puoi usare un’azione bonus per spiegare o congedare le ali. Voli alla tua velocità attuale. Se indossi un’armatura, deve essere adattata alle ali."};
  if (feature.id===RESILIENCE) return {...feature,description:"Aggiungi 1 PF al massimo per ogni livello da Stregone. Senza armatura puoi usare CA 13 + Des al posto di un’altra formula di CA."};
  if (feature.id===ANCESTOR) return {...feature,description:"Il tuo antenato determina il tipo di danno di Affinità Elementale. Conosci il Draconico e raddoppi il bonus di competenza, quando applicabile, nelle prove di Carisma con i draghi."};
  if (feature.id===AFFINITY) return {...feature,description:"Quando lanci un incantesimo che infligge il tipo di danno del tuo antenato, puoi aggiungere il modificatore di Carisma a un tiro di danno. Puoi anche spendere 1 punto stregoneria per ottenere resistenza a quel tipo per un’ora."};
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
