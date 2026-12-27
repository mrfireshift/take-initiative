import { ID } from "./constants.js";
import { BASTION } from "./sorcererOptions.js";
import { bastionReduction, bastionWard } from "./bastionDamage.js";

export function bastionOffers(targets,rows) {
  const offers=[];
  for (const target of targets) {
    const id=target?.id || target?.key;
    if (!id || rows.some(r=>r.wardId && r.targetId===id)) continue;
    const ward=target.bastion || bastionWard(target.metadata?.[ID+"/meta"]);
    if (!ward) continue;
    const name=target.name || target.label || "Creatura";
    offers.push({...ward,key:id+"::"+ward.wardId,reactionId:bastionReduction.id,featureId:BASTION,
      label:"Bastione",reactorId:id,reactorName:name,protectedId:id,protectedName:name,dice:1});
  }
  return offers;
}

export function bastionButtons(node,offers,busy,add) {
  return offers.map(offer=>{
    const line=node("div","","damage-reaction");
    const button=node("button","Assorbi","mini-button");
    button.type="button";
    button.disabled=busy;
    button.dataset.bastion=offer.wardId;
    button.addEventListener("click",()=>add(offer));
    line.append(node("span","Bastione · "+offer.reactorName+" · "+offer.available+"d8","damage-reaction-label"),button);
    return line;
  });
}

export function bastionFields(row) {
  return row.wardId ? {wardId:row.wardId,available:row.available,dice:row.dice,
    wardSource:row.wardSource,wardParent:row.wardParent} : {};
}

export function bastionInputs(node,line,row,busy,update) {
  const roll=node("input");
  roll.type="number";
  roll.inputMode="numeric";
  roll.value=row.amount;
  roll.placeholder="Totale";
  roll.disabled=busy;
  roll.dataset.bastionRoll=row.wardId;
  roll.setAttribute("aria-label","Totale dei dadi del Bastione per "+row.reactorName);
  const bounds=()=>{roll.min=String(row.dice);roll.max=String(8*row.dice);};
  bounds();
  if (row.available>1) {
    const dice=node("select");
    dice.dataset.bastionDice=row.wardId;
    dice.setAttribute("aria-label","Dadi del Bastione per "+row.reactorName);
    dice.disabled=busy;
    for (let d=1;d<=row.available;d++) {
      const option=node("option",d+"d8");
      option.value=String(d);
      dice.append(option);
    }
    dice.value=String(row.dice);
    dice.addEventListener("change",()=>{
      row.dice=Number(dice.value);
      row.amount=roll.value="";
      bounds();
      update();
    });
    line.append(dice);
  } else line.append(node("span","1d8"));
  roll.addEventListener("input",()=>{row.amount=roll.value.trim();update();});
  line.append(node("span","−","damage-reaction-effect"),roll);
}
