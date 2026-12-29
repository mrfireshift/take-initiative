import OBR from "@owlbear-rodeo/sdk";
import { TRAIT_FIELD, pushTraits, hasTrait } from "./forcedMovementFeatures.js";
import { ID } from "./constants.js";
import { createSceneLifecycleAdapter } from "./sceneLifecycle.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { appendPush, meters } from "./spellPushCore.js";
import { getEffectsMutationSceneContext, requireAppliedEffectsMutation, runEffectsMutation } from "./effectsMutations.js";

// Confirmed by the GM at the table. These shortcuts never roll a save or spend a resource.
const presets=[
  ["Movimento forzato","free",1.5],
  ["Spingere","away",1.5],["Carica","away",3],
  ["Telecinetico · spingi","straight",1.5],["Telecinetico · attira","pull",1.5],
  ["Martello vivente","free",1.5],["Colpo del tuono e del fulmine","away",3],
  ["Deflagrazione respingente","straight",3],["Stretta di Hadar","pull",3],
  ["Corna martellanti","away",3],["Dono del drago di gemme","away",3],
  ["Scudo respingente","away",4.5],["Cannone mistico","away",1.5],
  ["Armatura perfetta · Guardiano","closer",7.5],["Mano possente","free",1.5],
  ["Controllare acqua · vortice","closer",3],["Tsunami","free",15],
  ["Pozzo gravitazionale","free",1.5],
];
const lifecycle=createSceneLifecycleAdapter({obr:OBR});
const get=id=>document.getElementById(id);
const form=document.querySelector("form"),button=form.querySelector("button"),status=form.querySelector("output");
const rule=get("rule"),mode=get("mode"),source=get("source"),distance=get("meters");
const creature=i=>i.layer==="CHARACTER" && !i.attachedTo && i.position;
OBR.onReady(async()=>{
  if (await OBR.player.getRole()!=="GM") return;
  await lifecycle.mount();
  const operation=lifecycle.capture({operationId:"push:"+crypto.getRandomValues(new Uint32Array(4)).join("-")});
  const [ids,items,meta]=await Promise.all([OBR.player.getSelection(),OBR.scene.items.getItems(),OBR.scene.getMetadata()]);
  if (!lifecycle.isCurrent(operation)) return;
  const targets=items.filter(i=>ids?.includes(i.id) && creature(i));
  if (new URLSearchParams(location.search).has("traits")) {
    const [item]=targets;
    if (targets.length!==1) {
      form.textContent="Seleziona un solo token.";
      return;
    }
    const heading=document.createElement("strong");
    heading.textContent=item.name || "Capacità automatiche";
    const meta=item.metadata?.[ID+"/meta"] || {};
    const expected=Object.hasOwn(meta,TRAIT_FIELD) ? {present:true,value:meta[TRAIT_FIELD]} : {present:false};
    form.replaceChildren(heading);
    for (const [id,name] of Object.entries(pushTraits)) {
      const field=document.createElement("label"), box=document.createElement("input");
      box.type="checkbox"; box.checked=hasTrait(item,id); box.name=id;
      field.className="trait";
      field.append(box,name);
      form.append(field);
    }
    form.append(button,status);
    button.textContent="Salva capacità";
    button.disabled=false;
    form.onsubmit=async e=>{
      e.preventDefault();
      if (button.disabled) return;
      button.disabled=true;
      try {
        const owner=await getEffectsMutationSceneContext({commandId:operation.operationId});
        const value={...expected.value};
        for (const id of Object.keys(pushTraits)) value[id]=form.elements.namedItem(id).checked;
        if (await OBR.player.getRole()!=="GM" || !lifecycle.isCurrent(operation)) return;
        const label="Capacità di spinta · "+heading.textContent;
        requireAppliedEffectsMutation(await runEffectsMutation([],{
          kind:"spell-push",label,targetIds:[item.id],commandId:owner.commandId,sceneIdentity:owner.sceneIdentity,
          metadataPatches:[{id:item.id,fields:{[TRAIT_FIELD]:{expected,value}}}],history:{kind:"spell-push",label},
        }));
        if (lifecycle.isCurrent(operation)) await OBR.player.deselect().catch(()=>{});
      } catch(error) {
        status.textContent=error.message;
        button.disabled=false;
      }
    };
    return;
  }
  const actor=initiativeTurnCreatureId(meta[ID+"/state"]);
  for (const [i,[name]] of presets.entries()) rule.add(new Option(name,String(i)));
  for (const i of items.filter(i=>creature(i) && !ids?.includes(i.id)).sort((a,b)=>a.name.localeCompare(b.name,"it")))
    source.add(new Option(i.name || "Token",i.id,false,i.id===actor));
  function update() {
    source.disabled=["free","cardinal"].includes(mode.value);
    button.disabled=!targets.length || (!source.disabled && !source.value);
    button.textContent="Mostra frecce"+(targets.length>1?" · "+targets.length+" bersagli":"");
    status.textContent=button.disabled?"Verifica bersaglio e origine.":"";
  }
  rule.onchange=()=>{
    const [,direction,limit]=presets[rule.selectedIndex];
    mode.value=direction;
    distance.value=String(limit);
    update();
  };
  mode.onchange=update;
  update();
  form.onsubmit=async e=>{
    e.preventDefault();
    if (button.disabled) return;
    button.disabled=true;
    const originId=source.disabled?null:source.value;
    const title=presets[rule.selectedIndex][0],kind=mode.value,value=distance.valueAsNumber;
    try {
      const owner=await getEffectsMutationSceneContext({commandId:operation.operationId});
      const live=await OBR.scene.items.getItems([...targets.map(t=>t.id),...(originId?[originId]:[])]);
      const origin=live.find(i=>i.id===originId)?.position;
      const patches=[];
      targets.forEach(({id},index)=>{
        const item=live.find(i=>i.id===id && creature(i));
        appendPush(patches,{item,origin,event:operation.operationId,spellId:"manual",title,distance:value,
          mode:kind,optional:true,index,total:targets.length});
      });
      if ((originId && !origin) || patches.length!==targets.length) throw new Error("Controlla i token selezionati.");
      if (await OBR.player.getRole()!=="GM" || !lifecycle.isCurrent(operation)) return;
      const label=title+" · "+meters(value);
      requireAppliedEffectsMutation(await runEffectsMutation([],{
        kind:"spell-push",label,targetIds:targets.map(t=>t.id),metadataPatches:patches,
        commandId:owner.commandId,sceneIdentity:owner.sceneIdentity,history:{kind:"spell-push",label},
      }));
      if (lifecycle.isCurrent(operation)) await OBR.player.deselect().catch(()=>{});
    } catch(error) {
      status.textContent=error.message;
      button.disabled=false;
    }
  };
});
