import { druidCantrips } from "./rangerOptions.js";
import { CREATURE_TYPES } from "./transformationFormsCore.js";
import { revisedTypes, rangerTrainingView, sanitizeRangerTraining, enemyLevels, terrainLevels, terrains } from "./rangerTraining.js";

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
    };
  });
  const enemies=enemyLevels.map((level,i)=>{
    const data=saved.enemies?.[i];
    const suffix=" · livello "+level;
    return {
      type:field("Nemico Prescelto"+suffix,data?.type,{...CREATURE_TYPES,humanoid:"due stirpi umanoidi"}),
      first:field("Prima stirpe"+suffix,data?.first),
      second:field("Seconda stirpe"+suffix,data?.second),
    };
  });
  const regions=terrainLevels.map((level,i)=>field("Terreno prescelto · livello "+level,saved.terrains?.[i],terrains));
  const options=Object.fromEntries(druidCantrips.map(id=>[id,spellLabel(id)]).sort((a,b)=>a[1].localeCompare(b[1],"it")));
  const cantrips=[0,1].map(i=>field("Guerriero Druidico · trucchetto "+(i+1),saved.cantrips?.[i],options));
  function collect() {
    // The table handles languages and skill proficiencies. Keep existing annotations.
    const training=sanitizeRangerTraining({
      ...saved,
      revised:revised.map(({type},i)=>({...saved.revised?.[i],type:type.value})),
      cantrips:cantrips.map(s=>s.value),
      terrains:regions.map(s=>s.value),
      enemies:enemies.map(({type,first,second},i)=>({
        ...saved.enemies?.[i],type:type.value,first:first.value,second:second.value,
      })),
    });
    for (const key of ["enemies","terrains"]) {
      const slots=training[key];
      while (slots?.length>(saved[key]?.length ?? 0) && !slots.at(-1)) slots.pop();
    }
    return training;
  }
  function sync(profile,features) {
    const data=rangerTrainingView({...profile,rangerTraining:collect()},features,{tableChoices:false});
    revised.forEach(({type},i)=>{
      type.parentElement.hidden=!data.revised?.enabled[i];
    });
    box.hidden=!data.revised && !data.enemyCount && !data.terrainCount && !data.cantrips;
    cantrips.forEach((s,i)=>{
      s.parentElement.hidden=!data.cantrips;
      for (const option of s.options) option.disabled=!!option.value && option.value===cantrips[1-i].value;
    });
    if (box.hidden) return;
    enemies.forEach(({type,first,second},i)=>{
      type.parentElement.hidden=i>=data.enemyCount;
      first.parentElement.hidden=second.parentElement.hidden=i>=data.enemyCount || type.value!=="humanoid";
    });
    regions.forEach((s,i)=>s.parentElement.hidden=i>=data.terrainCount);
    warning.textContent=data.warnings.join(" ");
  }
  return {collect,sync};
}
