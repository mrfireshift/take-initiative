import { CREATURE_TYPES } from "./transformationFormsCore.js";
import { rangerTrainingView, sanitizeRangerTraining, enemyLevels, terrainLevels, terrains, enemyLabel } from "./rangerTraining.js";

function element(tag,text="") {
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
}

export function rangerEditor(box,card,change) {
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
  const regions=terrainLevels.map((level,i)=>field("Terreno prescelto · livello "+level,saved.terrains?.[i],terrains));
  const languages=[0,1].map(i=>field("Esploratore Esperto · lingua "+(i+1),saved.languages?.[i]));
  function collect() {
    return sanitizeRangerTraining({languages:languages.map(s=>s.value),terrains:regions.map(s=>s.value),
      enemies:enemies.map(row=>Object.fromEntries(Object.entries(row).map(([k,input])=>[k,input.value])))});
  }
  function sync(profile,features) {
    const data=rangerTrainingView({...profile,rangerTraining:collect()},features);
    box.hidden=!data.enemyCount && !data.terrainCount && !data.languages;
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
  if (!training.terrainCount && !training.enemyCount && !training.languages) return;
  if (training.languages?.length) box.append(element("small","Esploratore Esperto · "+training.languages.join(", ")));
  for (const note of training.warnings) box.append(element("small",note));
  if (training.enemies.length) {
    const names=training.enemies.map(e=>enemyLabel(e)+(e.language?" · "+e.language:""));
    box.append(element("small","Nemico Prescelto · "+names.join(", ")+". Vantaggio a Sopravvivenza per seguire le tracce e alle prove di Intelligenza per ricordare informazioni."));
  }
  if (training.terrains.length) {
    const travel=element("details");
    travel.className="expertise-check";
    travel.append(element("summary","Esploratore Nato · "+training.terrains.map(id=>terrains[id]).join(", ")),
      element("small","Dopo almeno un’ora di viaggio il gruppo mantiene il passo sul terreno difficile e si perde solo per magia. Resti all’erta anche svolgendo altri compiti, trovi il doppio del cibo e dalle tracce ricavi numero, taglia e tempo trascorso. Da solo puoi muoverti furtivamente a passo normale."));
    box.append(travel);
  }
}
