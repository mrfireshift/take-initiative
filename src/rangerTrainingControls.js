import { druidCantrips } from "./rangerOptions.js";
import { CREATURE_TYPES } from "./transformationFormsCore.js";
import { revisedTypes, feySkills, rangerTrainingView, sanitizeRangerTraining, enemyLevels, terrainLevels, terrains, enemyLabel } from "./rangerTraining.js";

function element(tag,text="") {
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
}

export function rangerEditor(box,card,change,spellLabel=id=>id) {
  const saved=sanitizeRangerTraining(card.rangerTraining);
  const fields=element("div"),warning=element("small");
  fields.className="expertise-grid";
  warning.setAttribute("aria-live","polite");
  box.replaceChildren(fields,warning);
  function field(name,value,options) {
    const row=element("label",name),input=element(options?"select":"input");
    input.setAttribute("aria-label",name);
    if (options) {
      input.add(new Option("Scegli…",""));
      for (const [id,label] of Object.entries(options)) input.add(new Option(label,id));
    } else input.maxLength=64;
    input.value=value || "";
    input.addEventListener(options?"change":"input",change);
    row.append(input);
    fields.append(row);
    return input;
  }
  const revised=revisedTypes.map((types,i)=>{
    const data=saved.revised?.[i],suffix=i?" migliorato · livello 6":" · livello 1";
    return {
      type:field("Nemico Prescelto UA"+suffix,data?.type,Object.fromEntries(types.map(t=>[t,CREATURE_TYPES[t]]))),
      language:field("Lingua a scelta UA"+suffix,data?.language),
    };
  });
  const enemies=enemyLevels.map((level,i)=>{
    const data=saved.enemies?.[i];
    const suffix=" · livello "+level;
    return {
      type:field("Nemico Prescelto"+suffix,data?.type,{...CREATURE_TYPES,humanoid:"due stirpi umanoidi"}),
      language:field("Lingua, se parlata"+suffix,data?.language),
      first:field("Prima stirpe"+suffix,data?.first),
      second:field("Seconda stirpe"+suffix,data?.second),
    };
  });
  const feySkill=field("Fascino Ultraterreno · competenza",saved.feySkill,feySkills);
  const regions=terrainLevels.map((level,i)=>field("Terreno prescelto · livello "+level,saved.terrains?.[i],terrains));
  const languages=[0,1].map(i=>field("Esploratore Esperto · lingua "+(i+1),saved.languages?.[i]));
  const options=Object.fromEntries(druidCantrips.map(id=>[id,spellLabel(id)]).sort((a,b)=>a[1].localeCompare(b[1],"it")));
  const cantrips=[0,1].map(i=>field("Guerriero Druidico · trucchetto "+(i+1),saved.cantrips?.[i],options));
  function collect() {
    return sanitizeRangerTraining({revised:revised.map(row=>({type:row.type.value,language:row.language.value})),feySkill:feySkill.value,cantrips:cantrips.map(s=>s.value),languages:languages.map(s=>s.value),terrains:regions.map(s=>s.value),
      enemies:enemies.map(row=>Object.fromEntries(Object.entries(row).map(([k,input])=>[k,input.value])))});
  }
  function sync(profile,features) {
    const data=rangerTrainingView({...profile,rangerTraining:collect()},features);
    feySkill.parentElement.hidden=!data.glamour;
    revised.forEach(({type,language},i)=>{
      type.parentElement.hidden=language.parentElement.hidden=!data.revised?.enabled[i];
    });
    box.hidden=!data.revised && !data.glamour && !data.enemyCount && !data.terrainCount && !data.languages && !data.cantrips;
    cantrips.forEach((s,i)=>{
      s.parentElement.hidden=!data.cantrips;
      for (const option of s.options) option.disabled=!!option.value && option.value===cantrips[1-i].value;
    });
    for (const s of languages) s.parentElement.hidden=!data.languages;
    if (box.hidden) return;
    enemies.forEach(({type,language,first,second},i)=>{
      type.parentElement.hidden=language.parentElement.hidden=i>=data.enemyCount;
      first.parentElement.hidden=second.parentElement.hidden=i>=data.enemyCount || type.value!=="humanoid";
    });
    regions.forEach((s,i)=>s.parentElement.hidden=i>=data.terrainCount);
    warning.textContent=data.warnings.join(" ");
  }
  return {collect,sync};
}

export function rangerSummary(box,training) {
  if (training.revised?.enemies.length) {
    const {enemies,bonus,greater}=training.revised;
    const names=enemies.map(e=>CREATURE_TYPES[e.type]+(e.language?" · "+e.language:""));
    box.append(element("small","Nemico Prescelto UA · "+names.join(", ")+" · +"+bonus+
      " ai danni di ogni colpo con arma. Vantaggio per seguire le tracce (Sopravvivenza) o ricordare informazioni (Intelligenza)."+
      (greater?" Vantaggio ai TS contro incantesimi e capacità del tipo "+CREATURE_TYPES[greater]+".":"")));
  }
  if (!training.explorerUA && !training.revised && !training.terrainCount && !training.enemyCount && !training.languages && !training.cantrips && !training.glamour) return;
  if (training.glamour?.bonus) box.append(element("small","Fascino Ultraterreno · +"+training.glamour.bonus+
    " alle prove di Carisma, già incluso nei totali."));
  if (training.languages?.length) box.append(element("small","Esploratore Esperto · "+training.languages.join(", ")));
  for (const note of training.warnings) box.append(element("small",note));
  if (training.enemies.length) {
    const names=training.enemies.map(e=>enemyLabel(e)+(e.language?" · "+e.language:""));
    box.append(element("small","Nemico Prescelto · "+names.join(", ")+". Vantaggio a Sopravvivenza per seguire le tracce e alle prove di Intelligenza per ricordare informazioni."));
  }
  if (training.explorerUA || training.terrains.length) {
    const travel=element("details");
    travel.className="expertise-check";
    travel.append(element("summary",training.explorerUA?"Esploratore Nato · tutti i terreni":"Esploratore Nato · "+training.terrains.map(id=>terrains[id]).join(", ")),
      element("small","Dopo almeno un’ora di viaggio il gruppo mantiene il passo sul terreno difficile e si perde solo per magia. Resti all’erta anche svolgendo altri compiti, trovi il doppio del cibo e dalle tracce ricavi numero, taglia e tempo trascorso. Da solo puoi muoverti furtivamente a passo normale."));
    if (training.explorerUA) travel.append(element("small","Ignori il terreno difficile anche in combattimento. Hai vantaggio all’iniziativa e, nel tuo primo turno, ai tiri per colpire contro chi non ha ancora agito."));
    box.append(travel);
  }
}
