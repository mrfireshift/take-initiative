import { ID } from "./constants.js";
import { companionOf, PRIMAL_BEAST } from "./rangerCompanionLink.js";
import { primalForms } from "./rangerPrimalBeast.js";
import { companionChoices } from "./pcAttackCompanionChoices.js";
import { choiceRequest } from "./pcAttackChoiceFields.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";

const meta=item=>item?.metadata?.[ID+"/meta"];
const movement={walk:"Passo",swim:"Nuoto",fly:"Volo",climb:"Scalata"};

// Use the same command form and runtime as the Ranger's picker. The actor of an
// order is the Ranger, while the console's attack draft belongs to the beast.
export function companionPanelModel({item,companionOwner:owner,turnState},values) {
  const pet=meta(item),link=companionOf(pet),ranger=meta(owner);
  if (!link) return null; // Revised has its own initiative and no orders.
  if (!ranger?.initiativeCard) return {error:"Verifica il legame con il Ranger."};
  const bond=activeClassFeatureInstances(ranger.classFeatureState,turnState?.round)
    .find(i=>i.instanceId===link.parentEffectId && i.featureId===link.effectId);
  const enabledIds=getEnabledClassFeatures(ranger?.initiativeCard).map(f=>f.id);
  if (!bond || !enabledIds.includes(link.effectId)) return {error:"Verifica il legame con il Ranger."};
  const form=companionChoices(link.effectId,{active:{[link.effectId]:[bond]},enabledIds},{
    item:owner,meta:ranger,companionItems:[item],turnState,values,
  });
  if (form?.kind!=="choice") return {error:"Verifica il legame con il Ranger."};
  const shape=link.effectId===PRIMAL_BEAST && primalForms[ranger.rangerCompanion.form];
  const modes=shape?Object.entries({walk:shape.speed,...shape.speeds}):[];
  const turn=pet.pcAttackState?.monkTurn;
  const order=turn?.turnKey===currentInitiativeTurnKey(turnState) && turn?.beastOrder;
  return {form,modes,mode:pet.speedCheckMovement?.activeMode || "walk",ownerId:owner.id,
    instanceId:bond.instanceId,ordered:order && form.fields[0].options.find(o=>o.value.split("-")[0]===order.kind)?.label.split(" · ")[0]};
}

export function companionPanel(box,doc,run,selection) {
  let key,values,last;
  return function update(view,busy) {
    if (!box) return;
    const link=companionOf(meta(view?.item));
    box.hidden=!link;
    if (!link) {last=null;box.replaceChildren();return;}
    const next=JSON.stringify([link.parentEffectId,currentInitiativeTurnKey(view.turnState)]);
    if (key!==next) {key=next;values={order:"attack",orderCost:"bonus"};}
    const model=companionPanelModel(view,values);
    const signature=JSON.stringify([next,model,values.order,busy]);
    if (signature===last) return;
    last=signature;
    const {form,modes,mode,ownerId,instanceId,ordered}=model;
    const focus=box.contains(doc.activeElement)?doc.activeElement.name:null;
    box.replaceChildren();
    const add=(parent,tag,text="")=>{
      const el=doc.createElement(tag);
      el.textContent=text;parent.append(el);return el;
    };
    if (model.error) {add(box,"small",model.error);return;}
    if (modes.length) {
      const row=add(box,"div");
      row.className="companion-movement";
      for (const [id,speed] of modes) {
        const button=add(row,"button",movement[id]+" · "+speed.toLocaleString("it")+" m");
        button.type="button";button.disabled=busy;
        button.setAttribute("aria-pressed",String(mode===id));
        button.onclick=()=>run(async()=>{
          const {setPrimalMovement}=await import("./rangerPrimalSummon.js");
          await setPrimalMovement(ownerId,instanceId,id);
          return "Movimento della bestia · "+movement[id];
        });
      }
    }
    if (ordered) {add(box,"small","Ordine ricevuto · "+ordered);return;}
    const row=add(box,"div");
    row.className="companion-order";
    for (const field of form.fields) {
      const label=add(row,"label",field.label);
      const numeric=field.type==="number";
      const input=add(label,numeric?"input":"select");
      input.name=field.id;input.disabled=busy;
      if (numeric) {
        input.type="number";input.min=field.min;input.max=field.max;
        input.value=values[field.id] ?? "";
      } else {
        for (const o of field.options) if(o.value) add(input,"option",o.label).value=o.value;
        input.value=values[field.id];
      }
      input.onchange=()=>{
        values[field.id]=input.value;
        if (field.id==="order") {
          values={order:input.value,orderCost:link.effectId===PRIMAL_BEAST?"bonus":"action"};
        }
        update(view,busy);
      };
      if (focus===field.id) input.focus();
    }
    const send=add(row,"button",form.label);
    send.type="button";send.disabled=busy || !!form.disabledReason;
    add(box,"small",form.disabledReason || form.note);
    send.onclick=()=>run(async()=>{
      const request=choiceRequest(form,values,ownerId,form.selectionTargets?await selection():[]);
      if (request.error) throw new Error(request.error);
      const {commandCompanion}=await import("./classFeatureRuntime.js");
      await commandCompanion(...request.args);
      return request.done;
    });
  };
}
