import { ID } from "./constants.js";
import { targetArmorClassEffects,targetEffectiveArmorClass } from "./pcAttackTargetFactsCore.js";
import { transformationArmorClassView } from "./transformationFormsCore.js";

export function wardingArmor(item,die,attackerId="") {
  if (!Number.isInteger(die) || die<1 || die>8) return null;
  const meta=item?.metadata?.[ID+"/meta"] || {};
  const ac=transformationArmorClassView(meta.initiativeCard || {},meta).armorClass;
  if (!Number.isFinite(ac)) return null;
  const value=targetEffectiveArmorClass(ac,targetArmorClassEffects(meta,false,attackerId));
  return value.uncounted.length?null:value.armorClass+die;
}

// A hit stays in the damage command. Averted hits no longer have a damage row,
// so the GM can spend just the reaction and its use before recording the miss.
export function wardingInputs(node,line,row,target,busy,onAvoided,attackerId="") {
  const die=node("input"),note=node("span","","damage-reaction-effect");
  const avoid=node("button","Colpo evitato · spendi reazione","mini-button");
  avoid.type="button";
  die.type="number";die.inputMode="numeric";die.min="1";die.max="8";die.placeholder="1d8";
  die.setAttribute("aria-label","Manovra Protettrice · d8 alla CA");
  die.value=row.die||"";die.disabled=busy;
  function refresh() {
    const n=Number(die.value);
    const valid=Number.isInteger(n) && n>=1 && n<=8;
    row.die=valid?n:null;
    const ac=wardingArmor(target,n,attackerId);
    note.textContent=(valid?(ac===null?"CA +"+n:"CA "+ac)+" · ":"")+"Se colpito, resistenza";
    avoid.disabled=busy || !valid;
  }
  die.addEventListener("input",refresh);
  refresh();
  avoid.addEventListener("click",async()=>{
    avoid.disabled=true;
    try {
      const {useReactionFeature}=await import("./reactionFeatureRuntime.js");
      const result=await useReactionFeature({sourceId:row.reactorId,featureId:row.featureId,visualTargetIds:[row.targetId]});
      if (result.ok) {onAvoided();return;}
      note.textContent=result.message;
    } catch (error) {note.textContent=error.message;}
    avoid.disabled=false;
  });
  line.append(die,note,avoid);
}
