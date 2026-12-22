import { explorerInitiativeTotal, initiativeCheck } from "./classInitiative.js";
import { psiBoost, soulDie } from "./soulknife.js";

const el=(tag,text="")=>{
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
};

export function knackControls(card,makeButton) {
  const box=el("div"),fields=el("div"),answer=el("output"),spend=el("div");
  box.className="class-feature-special-controls";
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
  box.append(fields,answer,spend);
  return box;
}

export function explorerInitiative(card,features) {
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
  return panel;
}
