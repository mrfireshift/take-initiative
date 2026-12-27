export const STARRY="druido-circolo-delle-stelle-forma-siderale";
export const STAR_ARROW=STARRY+"-arciere";
export const BLAZING_REVIVAL="druido-circolo-della-fiamma-recupero-ardente";
export function revivalParent(item,key) {
  const data=item?.metadata?.[key],list=data?.conditions?.instances ?? data?.conditions;
  if (data?.hp!==0 || !Number.isFinite(data.hpMax) || data.hpMax<2 || !Array.isArray(list) ||
      list.some(c=>c.active!==false && c.condition==="Morto") ||
      !list.some(c=>c.active!==false && c.condition==="Privo di sensi" && ["hp-zero","zero-hp-unconscious"].includes(c.type))) return null;
  return enhancedBondParent(item,key);
}
export const CAUTERIZING_FLAMES="druido-circolo-della-fiamma-fiamme-cauterizzanti";
export const FIRE_SPIRIT="druido-circolo-della-fiamma-evocare-spirito-della-fiamma";
// The link is reciprocal so a token left over from an older summoning cannot grant the die.
export const ENHANCED_BOND="druido-circolo-della-fiamma-legame-migliorato";
export function enhancedBondParent(caster,key) {
  const data=caster?.metadata?.[key];
  if (!data?.initiativeCard?.characterBuild?.some(c=>c.classId==="druido" && c.level>=6 &&
      c.subclassId==="druido-circolo-della-fiamma")) return null;
  const conditions=data.conditions?.instances ?? data.conditions;
  const parent=Array.isArray(conditions) && conditions.find(c=>c.active!==false && c.sourceId===caster.id &&
    c.effectId===FIRE_SPIRIT && c.parentEffectId && c.mechanics?.wildfireId);
  return parent || null;
}
export function enhancedBondSpirit(caster,items,key) {
  const parent=enhancedBondParent(caster,key);
  if (!parent) return null;
  return items.find(i=>{
    const spirit=i.metadata?.[key];
    return i.id===parent.mechanics.wildfireId && i.layer==="CHARACTER" && spirit?.hp>0 &&
      spirit.wildfireSpirit?.sourceId===caster.id && spirit.wildfireSpirit.instanceId===parent.parentEffectId;
  }) || null;
}
export const WILDFIRE_DODGE=FIRE_SPIRIT+"-schivata";
export function wildfireDodging(meta) {
  const pills=meta?.conditions?.instances ?? meta?.conditions;
  return !!wildfireSource(meta) && Array.isArray(pills) && pills.some(c=>c.active!==false && c.effectId===WILDFIRE_DODGE);
}
export function wildfireSource(meta) {
  const link=meta?.wildfireSpirit;
  return link?.instanceId && link.sourceId || null;
}
export const FULL_OF_STARS="druido-circolo-delle-stelle-manto-di-stelle";
export const TWINKLING="druido-circolo-delle-stelle-costellazioni-scintillanti";
export const COSMIC_OMEN="druido-circolo-delle-stelle-profezia-cosmica";
export const STAR_MAP="druido-circolo-delle-stelle-carta-celeste";
export const starMapPool={id:STAR_MAP+"-usi",classId:"druido",name:"Carta Celeste",
  capacity:{type:"formula",expression:"bonus_competenza"},refresh:[{event:"riposo_lungo",amount:"massimo"}]};
export const EXTRA_DRUID="druido-incantesimi-aggiuntivi";
export const WILD_COMPANION="druido-compagno-selvatico";
export const WILD_SHAPE="druido-forma-selvatica";
export const THOUSAND_FORMS="druido-circolo-della-luna-mille-forme";
export const NATURAL_RECOVERY="druido-circolo-della-terra-recupero-naturale";
export const INFEST="druido-circolo-delle-spore-infestazione-fungina";
export function fungalZombie(meta) {
  const pills=meta?.conditions?.instances ?? meta?.conditions;
  return Array.isArray(pills) && pills.find(c=>c?.active!==false && c?.effectId===INFEST &&
    c.mechanics?.transformation?.form?.type==="undead");
}

export const SPREAD="druido-circolo-delle-spore-diffusione-di-spore";
export const SYMBIOSIS="druido-circolo-delle-spore-entita-simbiotica";
export const FUNGAL_BODY="druido-circolo-delle-spore-corpo-fungino";
export const NATURE_WARD="druido-circolo-della-terra-interdizione-della-natura";

export function hasNatureWard(card) {
  return Array.isArray(card?.characterBuild) && card.characterBuild.some(c=>c?.classId==="druido" &&
    c.subclassId==="druido-circolo-della-terra" && c.level>=10) &&
    (!card.classFeaturesConfigured || card.enabledClassFeatureIds?.includes(NATURE_WARD)===true);
}

export const natureWardSource=type=>type==="elemental" || type==="fey";
export function natureWardBlocks(sourceType,condition) {
  return natureWardSource(sourceType) &&
    ["affascinato","spaventato"].includes(String(condition||"").trim().toLowerCase());
}

// The secondary conditions of these spells last only while the target is charmed or frightened.
const wardDependents=new Map([
  ["hypnotic-pattern","Incapacitato"],["modify-memory","Incapacitato"],
  ["fear","Paura: deve fuggire"],["phb2014-corona-di-follia","Azione: attacco imposto"],
]);
export function natureWardResolution(resolution,sourceType,wardedIds) {
  if (!wardedIds.size || !natureWardSource(sourceType)) return resolution;
  const blocked=new Set();
  for (const app of resolution.conditionApplications || []) {
    if (!natureWardBlocks(sourceType,app.conditionName)) continue;
    for (const id of app.targetIds) if (wardedIds.has(id)) blocked.add(id);
  }
  if (!blocked.size) return resolution;
  const dependent=wardDependents.get(resolution.spellId);
  const conditionApplications=resolution.conditionApplications.flatMap(app=>{
    if (!natureWardBlocks(sourceType,app.conditionName) && (!dependent || app.conditionName!==dependent)) return [app];
    const targetIds=app.targetIds.filter(id=>!blocked.has(id));
    return targetIds.length ? [{...app,targetIds}] : [];
  });
  const retained=new Set(conditionApplications.flatMap(app=>app.targetIds));
  return {...resolution,conditionApplications,
    spellTargetIds:resolution.spellTargetIds.filter(id=>!blocked.has(id) || retained.has(id))};
}

export const NATURE_SANCTUARY="druido-circolo-della-terra-rifugio-della-natura";
export const SPIRIT_TOTEM="druido-circolo-del-pastore-totem-spirituale";
export const UNICORN_SPIRIT=SPIRIT_TOTEM+"-spirito-unicorno";
export const FAITHFUL_SUMMONS="druido-circolo-del-pastore-evocazioni-fedeli";
export const GUARDIAN_SPIRIT="druido-circolo-del-pastore-spirito-guardiano";
export const MIGHTY_SUMMONER="druido-circolo-del-pastore-evocatore-possente";
export function shepherdSummon(meta) {
  const pills=meta?.conditions?.instances ?? meta?.conditions;
  return Array.isArray(pills) && pills.find(p=>p?.effectId===MIGHTY_SUMMONER && p.sourceId && p.active!==false);
}
export const HAWK_SPIRIT=SPIRIT_TOTEM+"-spirito-falco";
export function cubeStay(conditions) {
  const pills=Array.isArray(conditions)?conditions:conditions?.instances;
  const pill=Array.isArray(pills) && pills.find(c=>c?.effectId===SPREAD && c.active!==false);
  const stay=pill?.mechanics?.cube;
  return stay?.featureId===SPREAD && stay.parentId===pill.parentEffectId && stay.instanceId &&
    [stay.point?.x,stay.point?.y].every(Number.isFinite) ? stay : null;
}
export function spiritStay(conditions) {
  const pills=Array.isArray(conditions)?conditions:conditions?.instances;
  const pill=Array.isArray(pills) && pills.find(c=>c?.effectId===SPIRIT_TOTEM && c.active!==false);
  const stay=pill?.mechanics?.spirit;
  return stay?.featureId===SPIRIT_TOTEM && stay.parentId===pill.parentEffectId && stay.instanceId &&
    [stay.point?.x,stay.point?.y].every(Number.isFinite) ? stay : null;
}
export const DREAM_WALKER="druido-circolo-dei-sogni-viandante-dei-sogni";
export function dreamScrying(feature,spellId) {
  if (feature?.id!==DREAM_WALKER || spellId!=="scrying") return null;
  return {...feature,innateSpell:{spellId,slotLevel:5,self:true,ability:"wis",note:"Al termine di un riposo breve, senza materiali."}};
}
export const HIDDEN_PATHS="druido-circolo-dei-sogni-sentieri-nascosti";
export const SUMMER_BALM="druido-circolo-dei-sogni-balsamo-della-corte-dell-estate";
export function summerDiceLimit(card) {
  return Math.floor((card.characterBuild?.find(c=>c.classId==="druido")?.level || 0)/2);
}
export function summerBalmError(card,dice,total) {
  if (!Number.isInteger(dice) || dice<1 || dice>summerDiceLimit(card)) return "Scegli un numero di dadi entro metà del livello da Druido.";
  if (!Number.isInteger(total) || total<dice || total>dice*6) return "Inserisci il totale di "+dice+"d6.";
  return "";
}

export const COMBAT_SHAPE="druido-circolo-della-luna-forma-selvatica-da-combattimento";
export const ELEMENTAL_SHAPE="druido-circolo-della-luna-forma-selvatica-elementale";
// Short rules for the sheet when no private text is installed.
const druidNotes=new Map([
  ["druido-druidico","Puoi parlare il Druidico e lasciare messaggi segreti. Chi lo conosce li nota subito. Gli altri possono individuarli con Percezione CD 15, ma serve magia per decifrarli."],
  ["druido-incantesimi","Usi Saggezza. Dopo un riposo lungo puoi preparare un numero di incantesimi pari al livello da Druido più il modificatore di Saggezza, almeno uno. Puoi lanciare come rituali quelli preparati con il descrittore rituale."],
  ["druido-circolo-druidico","Scegli un circolo al 2° livello. Ottieni ulteriori privilegi al 6°, 10° e 14° livello da Druido."],
  [COMBAT_SHAPE,"Puoi assumere la Forma Selvatica come azione bonus. Mentre sei trasformato, con un’azione bonus puoi spendere uno slot e recuperare 1d8 PF per livello dello slot."],
  ["druido-circolo-della-luna-forme-del-circolo","Puoi assumere forme di bestia fino a GS 1. Dal 6° livello il GS massimo è il livello da Druido diviso per tre, arrotondato per difetto. Restano i limiti di volo e nuoto."],
  ["druido-circolo-della-luna-colpo-primordiale","In Forma Selvatica i tuoi attacchi contano come magici ai fini delle resistenze e immunità."],
  [ELEMENTAL_SHAPE,"Puoi spendere due usi di Forma Selvatica insieme per diventare un elementale dell’acqua, dell’aria, del fuoco o della terra."],
  ["druido-circolo-della-terra-incantesimi-del-circolo","Scegli un terreno. Al 3°, 5°, 7° e 9° livello ottieni due incantesimi del terreno, sempre preparati e fuori dal limite giornaliero."],
  ["druido-incantesimi-bestiali","In Forma Selvatica puoi fornire le componenti verbali e somatiche degli incantesimi da Druido. Non puoi fornire componenti materiali."],
  ["druido-arcidruido","Puoi usare Forma Selvatica a volontà. Anche trasformato puoi ignorare le componenti verbali e somatiche dei tuoi incantesimi da Druido e i materiali privi di costo che il lancio non consuma."],
  [ENHANCED_BOND,"Finché lo spirito è evocato, aggiungi 1d8 a un tiro di danno o di cura di un incantesimo che infligge danni da fuoco o ripristina PF. Se la gittata è diversa da personale, puoi lanciare dalla posizione dello spirito."],
  [CAUTERIZING_FLAMES,"Se una creatura almeno Piccola muore entro 9 m da te o dallo spirito lascia una fiamma per 1 minuto. Quando vedi una creatura entrare nello spazio, puoi spegnerla con la reazione per curare o infliggere danni da fuoco pari a 2d10 più il tuo modificatore di Saggezza."],
  [BLAZING_REVIVAL,"Quando scendi a 0 PF e perdi i sensi, puoi sacrificare lo spirito entro 36 m per recuperare metà dei PF massimi e rialzarti subito. Un uso per riposo lungo."],
]);

export function druidFeature(feature) {
  if (druidNotes.has(feature.id)) return {...feature,description:feature.description || druidNotes.get(feature.id)};
  if (feature.id.startsWith("druido-circolo-della-terra-incantesimi-del-circolo-"))
    return {...feature,description:feature.description || "Se scegli questo terreno, i suoi incantesimi sono sempre preparati e contano come incantesimi da Druido."};
  if (feature.id===FIRE_SPIRIT) return {...feature,description:"Con un’azione spendi un uso di Forma Selvatica per evocare lo spirito in uno spazio libero visibile entro 9 m. All’arrivo ogni creatura entro 3 m, tranne te, subisce 2d6 danni da fuoco se fallisce il TS Destrezza. Lo spirito rimane per un’ora, finché scende a 0 PF, lo evochi di nuovo o muori."};
  if (feature.id===FULL_OF_STARS) return {...feature,missingForExecution:[],
    description:"Mentre sei in Forma Siderale hai resistenza ai danni contundenti, perforanti e taglienti."};
  if (feature.id===TWINKLING) return {...feature,description:"All’inizio di ogni tuo turno puoi cambiare la costellazione della Forma Siderale senza spendere azioni. Arciere e Calice usano 2d8 e il Drago ti permette di volare a 6 m e fluttuare."};
  if (feature.id===COSMIC_OMEN) return {...feature,missingForExecution:[],
    description:"Al termine di un riposo lungo puoi consultare la Carta Celeste e tirare un dado. Fino al prossimo riposo lungo, prima che una creatura visibile entro 9 m effettui un tiro per colpire, un tiro salvezza o una prova di caratteristica, puoi usare la reazione per aggiungere 1d6 al tiro se il presagio era pari o sottrarre 1d6 se era dispari."};
  if (feature.id===STARRY+"-drago") return {...feature,description:"Per le prove di Intelligenza e Saggezza e i tiri salvezza su Costituzione per mantenere la concentrazione su un incantesimo, puoi trattare un risultato del d20 inferiore a 10 come 10. Dal 10° livello puoi volare a 6 m e fluttuare."};
  if (feature.id===STARRY+"-calice") return {...feature,description:"Quando lanci con uno slot un incantesimo che ripristina PF, puoi far recuperare a te o a una creatura entro 9 m altri 1d8 PF più il modificatore di Saggezza (2d8 dal 10° livello)."};
  if (feature.id===STAR_ARROW) return {...feature,description:"Quando assumi questa forma e con un’azione bonus nei turni successivi, puoi effettuare un attacco a distanza con incantesimo entro 18 m. Se colpisci infliggi 1d8 danni radiosi più il modificatore di Saggezza (2d8 dal 10° livello)."};
  if (feature.id===STARRY) return {...feature,description:"Con un’azione bonus spendi un uso di Forma Selvatica e scegli una costellazione. Mantieni le tue statistiche ed emani luce intensa entro 3 m e fioca per altri 3 m. Dura 10 minuti o finché la congedi senza azioni, diventi incapacitato, muori o la attivi di nuovo."};
  if (feature.id===STAR_MAP) return {...feature,
    activation:{primary:"incantesimo"},automationLevel:"assistita",quickActionEligible:true,
    runtimeSupport:{status:"implemented",adapter:"resource-only",reason:null},
    innateSpell:{spellId:"guiding-bolt",slotLevel:1,self:false,ability:"wis"},
    trackedResourcePoolIds:[starMapPool.id],resourceCosts:[{poolId:starMapPool.id,amount:1}],
    description:"La carta funge da focus druidico. Finché la tieni in mano conosci Guida e hai Dardo Tracciante sempre preparato come incantesimo da Druido. Puoi lanciarlo senza slot un numero di volte pari al bonus di competenza per riposo lungo. Se perdi la carta puoi sostituirla con una cerimonia di 1 ora, anche durante un riposo."};
  if (feature.id==="druido-circolo-delle-spore-alone-di-spore") return {...feature,
    description:"Quando una creatura visibile si sposta in uno spazio entro 3 m o vi inizia il turno, puoi usare la reazione. TS Costituzione o 1d4 necrotici (1d6 al 6°, 1d8 al 10°, 1d10 al 14°). Con Entità Simbiotica tira due dadi. Reazione sospesa durante Diffusione di Spore."};
  if (feature.id===INFEST) return {...feature,description:"Quando muore una bestia o un umanoide di taglia Piccola o Media entro 3 m, puoi usare la reazione per animarlo come zombi con 1 PF. Resta animato per un’ora e agisce subito dopo di te. Obbedisce ai tuoi comandi mentali e può compiere soltanto un attacco in mischia. Usi pari al modificatore di Saggezza (minimo uno) per riposo lungo."};
  if (feature.id===SPREAD) return {...feature,duration:{...feature.duration,untilFeatureId:SYMBIOSIS},
    description:"Durante Entità Simbiotica, con un’azione bonus crea un cubo di 3 m entro 9 m. Dura 1 minuto o finché termina Entità, lo sostituisci o lo congedi con un’azione bonus. Chi entra o vi inizia il turno effettua un TS Costituzione o subisce i danni di Alone di Spore, al massimo una volta per turno. Nel frattempo non puoi usare la reazione di Alone."};
  if (feature.id===SYMBIOSIS) return {...feature,description:"Con un’azione spendi un uso di Forma Selvatica e ottieni 4 PF temporanei per livello da Druido. Tira due volte il dado di Alone di Spore. Gli attacchi in mischia con arma infliggono 1d6 necrotici aggiuntivi. Dura 10 minuti, finché perdi questi PF temporanei o finché usi di nuovo Forma Selvatica."};
  if (feature.id===FUNGAL_BODY) return {...feature,passiveMechanics:{...feature.passiveMechanics,
    conditionImmunities:["Accecato","Assordato","Spaventato","Avvelenato"]},
    description:"Sei immune alle condizioni Accecato, Assordato, Spaventato e Avvelenato. Se non sei incapacitato, un colpo critico contro di te diventa un colpo normale."};
  if (feature.id==="druido-circolo-dei-sogni-focolare-della-luce-lunare-e-dellombra") return {...feature,
    description:"All’inizio di un riposo breve o lungo puoi toccare il centro di una sfera invisibile di 9 m di raggio. Al suo interno tu e gli alleati avete +5 a Furtività e Percezione e la luce delle fiamme libere non si vede da fuori. La copertura totale blocca la sfera. Termina a fine riposo o quando ne esci."};
  if (feature.id==="druido-circolo-del-pastore-lingua-dei-boschi") return {...feature,
    description:"Conosci il Silvano. Le bestie capiscono le tue parole e puoi interpretarne i suoni e i gesti. Restano limitate dalla loro intelligenza e non diventano automaticamente amichevoli."};
  if (feature.id===FAITHFUL_SUMMONS) return {...feature,missingForExecution:[],
    description:"Quando scendi a 0 PF o sei incapacitato contro la tua volontà, puoi evocare subito quattro bestie di GS 2 o inferiore entro 6 m. Senza ordini ti difendono e attaccano i nemici. Durano un’ora o fino al congedo gratuito, senza concentrazione. Un uso per riposo lungo.",
    runtimeSupport:{status:"implemented",adapter:"condition",reason:null},trackingMode:"active",
    duration:{rounds:600},breaksConcentration:false,
    effectPlan:{kind:"condition",conditionName:"Evocazioni Fedeli",detail:"Quattro bestie · GS ≤ 2 · senza concentrazione."}};
  if (feature.id===GUARDIAN_SPIRIT) return {...feature,quickActionEligible:false,missingForExecution:[],
    activation:{primary:"passiva_o_non_specificata"},
    description:"Quando una bestia o un folletto collegato con Evocatore Possente termina il turno nell’aura del tuo Totem, recupera PF pari a metà del tuo livello da Druido."};
  if (feature.id===MIGHTY_SUMMONER) return {...feature,quickActionEligible:false,
    description:"Seleziona le bestie e i folletti evocati o creati dai tuoi incantesimi. Ottengono 2 PF in più per Dado Vita. Le armi naturali superano le difese contro gli attacchi non magici."};
  if (feature.id===UNICORN_SPIRIT) return {...feature,
    description:"Al lancio di un incantesimo con slot che ripristina PF, le creature a tua scelta nell’aura recuperano PF pari al tuo livello da Druido. Tu e gli alleati avete vantaggio alle prove per individuare creature nell’aura."};
  if (feature.id===HAWK_SPIRIT) return {...feature,
    description:"Quando una creatura attacca un bersaglio nell’aura puoi darle vantaggio al tiro per colpire con la tua reazione. Tu e gli alleati nell’aura avete vantaggio alle prove di Saggezza (Percezione)."};
  if (feature.id===SPIRIT_TOTEM+"-spirito-orso") return {...feature,
    description:"All’apparizione le creature scelte nell’aura ottengono 5 PF temporanei più il tuo livello da Druido. Tu e gli alleati nell’aura avete vantaggio alle prove e ai TS su Forza."};
  if (feature.id===SPIRIT_TOTEM) return {...feature,
    description:"Evoca uno spirito in un punto visibile entro 18 m. L’aura di 9 m dura un minuto o finché non sei incapacitato. Puoi spostare lo spirito di 18 m con un’azione bonus. Recuperi l’uso al riposo breve o lungo."};
  if (feature.id===DREAM_WALKER) return {...feature,
    description:"A fine riposo breve puoi lanciare senza slot né materiali Scrutare, Sogno (sei il messaggero) o Cerchio di Teletrasporto verso il luogo dell’ultimo riposo lungo su questo piano. Se manca la destinazione il Cerchio fallisce senza consumare l’uso. Recuperi l’uso al riposo lungo."};
  if (feature.id===HIDDEN_PATHS) return {...feature,quickActionEligible:false,missingForExecution:[],
    description:"Scegli uno spazio libero che vedi. Puoi teletrasportarti di 18 m con un’azione bonus o spostare di 9 m una creatura consenziente che tocchi con un’azione. Recuperi gli usi al riposo lungo.",
    runtimeSupport:{status:"implemented",adapter:"hidden-paths",reason:null}};
  if (feature.id===SUMMER_BALM) return {...feature,quickActionEligible:false,missingForExecution:[],
    description:"Come azione bonus spendi fino a metà del livello da Druido in d6. Un alleato visibile entro 36 m recupera il totale tirato e ottiene 1 PF temporaneo per dado. Recuperi tutti i dadi al riposo lungo.",
    runtimeSupport:{status:"implemented",adapter:"summer-balm",reason:null},targetMode:"selection",
    targeting:{mode:"single-target",maxTargets:1,rangeMeters:36,excludeSource:true},
    resourceCosts:[{poolId:SUMMER_BALM+"-usi",variable:true}]};
  if (feature.id===NATURE_SANCTUARY) return {...feature,
    description:"Una bestia o un vegetale che ti attacca deve superare un TS Saggezza contro la tua CD degli incantesimi. Se fallisce cambia bersaglio o manca. Se riesce è immune a questo privilegio per 24 ore."};
  if (feature.id===NATURE_WARD) return {...feature,passiveMechanics:{...feature.passiveMechanics,diseaseImmunity:true},
    description:"Sei immune a veleno e malattie. Elementali e folletti non possono affascinarti né spaventarti."};
  if (feature.id==="druido-circolo-della-terra-andatura-sul-territorio") return {...feature,
    description:"Ignori il terreno difficile non magico e attraversi le piante non magiche senza rallentamenti né danni. Hai vantaggio ai TS contro le piante che ostacolano il movimento per magia."};
  if (feature.id===NATURAL_RECOVERY) return {...feature,quickActionEligible:false,missingForExecution:[],
    description:"Durante un riposo breve puoi recuperare slot fino al 5° livello, per un totale di livelli pari al massimo a metà del livello da Druido arrotondata per eccesso. Un uso per riposo lungo."};
  if (feature.id!==THOUSAND_FORMS) return feature;
  return {...feature,innateSpell:{spellId:"alter-self",slotLevel:2,self:true,ability:"wis"},
    activation:{primary:"azione"},quickActionEligible:true,trackingMode:"instant",automationLevel:"assistita",
    description:"Puoi lanciare Alterare Se Stesso su di te a volontà, senza spendere slot.",
    runtimeSupport:{status:"implemented",adapter:"resource-only"},missingForExecution:[],
    trackedResourcePoolIds:[],resourceCosts:[]};
}
export const wildForm=id=>id===WILD_SHAPE || id===ELEMENTAL_SHAPE;
export const WILD_USES="druido-forma-selvatica-usi";
export const DRUID_VERSATILITY="druido-versatilita-dei-trucchetti";
export const LAND_CANTRIP="druido-circolo-della-terra-trucchetto-bonus";
export const extraDruidSpells=Object.freeze([
  "protection-from-evil-and-good","augury","continual-flame","enlarge-reduce",
  "tasha-evocare-bestia","phb2014-aura-di-vitalita","phb2014-arma-elementale","revivify",
  "tasha-evoca-folletto","divination","fire-shield","tasha-evoca-elementale",
  "cone-of-cold","flesh-to-stone","symbol","incendiary-cloud",
]);

const optional={
  classId:"druido",subclassId:"",collection:"privilegi",source:"tasha",
  sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",defaultEnabled:false,
  quickActionEligible:false,activation:{primary:"passiva"},trackingMode:"instant",targetMode:"self",
  automationLevel:"riferimento",runtimeSupport:{status:"not-automated",adapter:null,reason:"passive"},
  trackedResourcePoolIds:[],resourceCosts:[],
};
export const optionalDruidFeatures=[
  {...optional,id:WILD_COMPANION,minimumLevel:2,name:"Compagno Selvatico",
    description:"Con un’azione spendi un uso di Forma Selvatica per lanciare Trova Famiglio senza componenti materiali. Il famiglio è un folletto e scompare dopo un numero di ore pari a metà del tuo livello da Druido.",
    activation:{primary:"azione"},targeting:{mode:"self",rangeMeters:null,maxTargets:1,excludeSource:false},
    automationLevel:"assistita",runtimeSupport:{status:"implemented",adapter:"condition",reason:null},
    trackedResourcePoolIds:[WILD_USES],resourceCosts:[{poolId:WILD_USES,amount:1}],
    trackingMode:"active",duration:{rounds:null},breaksConcentration:false,
    effectPlan:{kind:"condition",conditionName:"Compagno Selvatico",detail:"Trova Famiglio · folletto."}},
  {...optional,id:EXTRA_DRUID,minimumLevel:1,name:"Incantesimi del Druido aggiuntivi",
    description:"La lista del Druido comprende i sedici incantesimi aggiuntivi di Tasha. Per usarli devi prepararli."},
  {...optional,id:DRUID_VERSATILITY,minimumLevel:4,name:"Versatilità dei Trucchetti",
    description:"Al 4°, 8°, 12°, 16° e 19° da Druido puoi sostituire un trucchetto appreso tramite Incantesimi di questa classe con un altro della lista del Druido."},
];
