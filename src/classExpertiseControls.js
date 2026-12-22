import { explorerInitiativeTotal, initiativeCheck } from "./classInitiative.js";
import { CREATURE_TYPES } from "./transformationFormsCore.js";
import { rangerSummary } from "./rangerTrainingControls.js";
import { terrains } from "./rangerTraining.js";
import { psiBoost, soulDie } from "./soulknife.js";
import { INTRIGUE, DECEIT } from "./rogueOptions.js";
import { WHISPERS, expertiseClasses, expertiseSkills, expertiseView, proficientCheck, sanitizeExpertise } from "./classExpertise.js";

const signed=n=>n===null?"—":n>=0?"+"+n:String(n);
const el=(tag,text="")=>{
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
};

export function expertiseEditor(box,card,change) {
  const values=sanitizeExpertise(card.classExpertise);
  const selects=[];
  const help=el("p","Maestria · scegli solo competenze che possiedi già. Le passive proposte usano il modificatore e la competenza doppia. Verifica gli altri bonus.");
  help.className="class-feature-help";
  const list=el("div"),status=el("div");
  list.className="expertise-grid";
  status.setAttribute("aria-live","polite");
  box.replaceChildren(help,list,status);
  for (const [key,label] of Object.entries(expertiseClasses)) for (let i=0;i<(key==="ranger"?1:4);i++) {
    const row=el("label",label+" · "+(i+1)),menu=el("select");
    menu.setAttribute("aria-label","Maestria · "+label+" "+(i+1));
    menu.add(new Option("Scegli…",""));
    for (const skill of expertiseSkills) if (key==="ladro" || skill.id!=="arnesi") menu.add(new Option(skill.name,skill.id));
    menu.value=values[key]?.[i] || "";
    menu.addEventListener("change",change);
    row.append(menu);
    list.append(row);
    selects.push({row,menu,key,i});
  }
  const intrigue=el("div"),training={};
  intrigue.className="expertise-grid";
  for (const [key,label] of Object.entries({language1:"Lingua 1",language2:"Lingua 2",game:"Gioco"})) {
    const row=el("label","Maestro di Intrighi · "+label),field=el("input");
    field.maxLength=64;
    field.value=values.intrigue?.[key] || "";
    field.addEventListener("change",change);
    row.append(field);
    intrigue.append(row);
    training[key]=field;
  }
  const whispers=el("div"),whisper=el("select"),tool=el("input");
  whispers.className="expertise-grid";
  const choice=el("label","Sussurri dei Morti · una competenza mancante dopo un riposo breve o lungo");
  whisper.setAttribute("aria-label","Sussurri dei Morti");
  whisper.add(new Option("Nessuna",""));
  for (const skill of expertiseSkills) whisper.add(new Option(skill.name,skill.id));
  whisper.add(new Option("Altro strumento","tool"));
  whisper.value=values.whisper?.skill || "";
  const toolLabel=el("label","Strumento");
  tool.maxLength=64;
  tool.value=values.whisper?.tool || "";
  tool.addEventListener("change",change);
  whisper.addEventListener("change",change);
  choice.append(whisper);
  toolLabel.append(tool);
  whispers.append(choice,toolLabel);
  box.append(intrigue,whispers);
  function collect() {
    const picked={ladro:[],bardo:[],ranger:[],intrigue:Object.fromEntries(Object.entries(training).map(([k,f])=>[k,f.value]))};
    for (const {menu,key} of selects) picked[key].push(menu.value);
    picked.whisper={skill:whisper.value,tool:tool.value};
    return sanitizeExpertise(picked);
  }
  function sync(profile,features) {
    const info=expertiseView({...profile,classExpertise:collect()},features);
    intrigue.hidden=!features.some(f=>f.id===INTRIGUE);
    whispers.hidden=!features.some(f=>f.id===WHISPERS);
    toolLabel.hidden=whisper.value!=="tool";
    box.hidden=!info.limits.ladro && !info.limits.bardo && !info.limits.ranger && intrigue.hidden && whispers.hidden;
    if (box.hidden) return;
    for (const {row,menu,key,i} of selects) {
      row.hidden=i>=(info.limits[key] || 0);
      for (const option of menu.options) option.disabled=!!option.value && selects.some(other=>
        other.menu!==menu && other.i<info.limits[other.key] && other.menu.value===option.value);
    }
    status.replaceChildren(...info.warnings.map(text=>el("p",text)));
    for (const skill of info.choices.filter(s=>s.passive!==null)) {
      const button=el("button","Applica "+skill.name+" "+skill.passive);
      button.type="button";
      button.className="mini-button";
      button.onclick=()=>{
        const field=document.getElementById(skill.field+"Input");
        field.value=skill.passive;
        field.dispatchEvent(new Event("input",{bubbles:true}));
        button.textContent=skill.name+" "+skill.passive+" · da salvare";
      };
      status.append(button);
    }
  }
  return {collect,sync};
}

function knackControls(card,makeButton) {
  const box=el("div"),fields=el("div"),answer=el("output"),spend=el("div");
  fields.className="expertise-grid";
  const size=soulDie(card);
  const [total,dc,roll]=["Totale fallito","CD","d"+size].map(name=>{
    const input=el("input");
    input.type="number";input.placeholder=name;input.setAttribute("aria-label","Abilità Psicorinforzata · "+name);
    fields.append(input);
    return input;
  });
  roll.min=1;roll.max=size;
  const refresh=()=>{
    spend.replaceChildren();
    answer.textContent="";
    if (!roll.value || !dc.value || !total.value) return;
    const values={total:total.value,dc:dc.value,roll:roll.value};
    try {
      const check=psiBoost(card,values);
      answer.textContent=check.total+(check.success?" · successo":" · fallimento, conserva il dado");
      if (check.success) spend.append(makeButton(values,check.total));
    } catch (error) {answer.textContent=error.message;}
  };
  fields.addEventListener("input",refresh);
  box.append(el("small","Abilità Psicorinforzata · verifica il totale con eventuali altri bonus."),fields,answer,spend);
  return {box,update(value,proficient){
    box.hidden=!proficient;
    total.value=value??"";
    roll.value="";
    refresh();
  }};
}

export function expertiseSummary(box,card,features,labels,luckButton=null,knackButton=null) {
  const info=expertiseView(card,features);
  if (features.some(f=>f.id===INTRIGUE)) {
    const data=sanitizeExpertise(card.classExpertise).intrigue || {};
    box.append(el("small",["Maestro di Intrighi · trucchi per il camuffamento e arnesi da falsario",
      data.game || "scegli un gioco",data.language1 || "scegli la prima lingua",data.language2 || "scegli la seconda lingua",
      "Imita l’accento dopo almeno 1 minuto di ascolto in una lingua nota."].join(" · ")));
  }
  if (features.some(f=>f.id===DECEIT)) box.append(el("small","Anima Ingannevole · puoi apparire sincero alla magia e impedire la lettura del pensiero."));
  for (const text of [...info.warnings,...info.choices.map(s=>s.name+" "+(s.id==="tool"?"+"+info.proficiency+" e modificatore":signed(s.bonus))+" · "+s.source)]) {
    const badge=el("span",text);
    badge.className="class-build-badge";
    box.append(badge);
  }
  rangerSummary(box,info.training);
  if (info.training.explorerUA) {
    const check=initiativeCheck(card,features);
    const panel=el("details"),fields=el("div"),total=el("output");
    panel.className="expertise-check";
    fields.className="expertise-grid";
    const dice=[1,2].map(n=>{
      const die=el("input");
      die.type="number"; die.min=1; die.max=20; die.placeholder="d20";
      die.setAttribute("aria-label","Iniziativa con vantaggio · dado "+n);
      return die;
    });
    fields.oninput=()=>{
      const value=explorerInitiativeTotal(check,dice[0].value,dice[1].value);
      total.textContent=value===null?"Verifica i due dadi e il modificatore.":"Totale "+value;
    };
    fields.append(...dice,total);
    panel.append(el("summary","Iniziativa con vantaggio"),fields,
      el("small","Usa solo se il vantaggio non è annullato. Riporta il totale nel tracker con gli altri modificatori del tavolo."));
    box.append(panel);
  }
  const uaEnemies=info.training.revised?.enemies || [];
  if (!uaEnemies.length && !info.training.glamour && !info.training.terrains.length && !info.ear && !info.choices.length && !info.reliable && !luckButton && !knackButton && !features.some(f=>f.id==="ladro-assassino-competenze-bonus")) return;
  const panel=el("details"),fields=el("div"),ability=el("select"),skill=el("select"),die=el("input"),result=el("output");
  panel.className="expertise-check";
  panel.append(el("summary","Prova con competenza"+(info.reliable?" · Dote Affidabile":"")));
  fields.className="expertise-grid";
  skill.setAttribute("aria-label","Competenza della prova");
  skill.add(new Option("Competenza semplice",""));
  if (uaEnemies.length || luckButton || info.ear || info.training.glamour) skill.add(new Option("Senza competenza","none"));
  for (const s of info.choices) skill.add(new Option(s.name+(s.simple?" · "+(s.source==="Fascino Ultraterreno"?s.source:"Sussurri"):" ×2"),s.id));
  ability.setAttribute("aria-label","Caratteristica della prova");
  for (const [key,label] of Object.entries(labels)) ability.add(new Option(label,key));
  die.type="number";
  die.min=1;
  die.max=20;
  die.placeholder="d20";
  die.setAttribute("aria-label","d20 della prova");
  const lie=el("input"),lieLabel=el("label"," Intuizione per scoprire una menzogna · minimo 8");
  lie.type="checkbox";
  lieLabel.prepend(lie);
  const enemy=el("select"),second=el("input");
  if (uaEnemies.length) {
    enemy.setAttribute("aria-label","Prova relativa al nemico prescelto UA");
    enemy.add(new Option("Prova normale",""));
    for (const e of uaEnemies) enemy.add(new Option(CREATURE_TYPES[e.type]+" · tracce (Sag) o ricordi (Int)",e.type));
    second.type="number"; second.min=1; second.max=20; second.placeholder="2° d20";
    second.setAttribute("aria-label","Secondo d20 per il vantaggio");
    panel.append(el("small","Solo per seguire tracce con Sopravvivenza o ricordare informazioni con Intelligenza. Se il vantaggio è annullato usa Prova normale."),enemy,second);
  }
  const region=el("select");
  if (info.training.terrains.length) {
    region.setAttribute("aria-label","Terreno della prova di abilità");
    region.add(new Option("Nessun terreno",""));
    for (const id of info.training.terrains) region.add(new Option(terrains[id],id));
    const label=el("label","Prova di abilità legata al terreno · competenza doppia su Int o Sag");
    label.append(region);
    panel.append(label);
  }
  const luck=el("div");
  const knack=knackButton?knackControls(card,knackButton):null;
  const calculate=()=>{
    region.disabled=!["int","wis"].includes(ability.value) || ["none","tool","arnesi"].includes(skill.value);
    const terrain=region.disabled?"":region.value;
    if (luckButton) {
      const updated=proficientCheck(card,info,{terrain,roll:20,ability:ability.value,expert:skill.value});
      luck.replaceChildren(luckButton(updated?.total));
    }
    second.hidden=!enemy.value;
    const check=proficientCheck(card,info,{terrain,enemy:enemy.value,secondRoll:second.value,roll:die.value,ability:ability.value,expert:skill.value,lie:lie.checked});
    knack?.update(die.value?check?.total:null,skill.value!=="none");
    result.textContent=!die.value?"":check?check.used+" "+signed(check.bonus)+" = "+check.total:"Verifica d20 e modificatore.";
  };
  skill.onchange=()=>{
    const choice=info.choices.find(s=>s.id===skill.value);
    if (choice?.ability) ability.value=choice.ability;
    if (choice && choice.id!=="intuizione") lie.checked=false;
    calculate();
  };
  ability.onchange=()=>{if (ability.value!=="wis") lie.checked=false;calculate();};
  enemy.onchange=second.oninput=calculate;
  region.onchange=calculate;
  die.oninput=calculate;
  lie.onchange=()=>{
    if (lie.checked) {
      ability.value="wis";
      if (info.choices.some(s=>s.id==="intuizione")) skill.value="intuizione";
      else if (skill.value!=="none") skill.value="";
    }
    calculate();
  };
  fields.append(skill,ability,die,result);
  panel.append(fields,el("small","Inserisci il dado scelto al tavolo. Aggiungi eventuali altri bonus al totale."));
  if (info.ear) panel.append(lieLabel);
  if (luckButton) panel.append(luck);
  if (knack) panel.append(knack.box);
  calculate();
  box.append(panel);
}
