import { ID } from "./constants.js";
import { currentSceneEpoch } from "./sceneEpoch.js";
import { createButton } from "./spellUnifiedPanelDom.js";
import { confirmedSummonAction, summonLinks } from "./catalogueSummonsEvents.js";

// The summoned spirit lasts at most an hour. Its 1/day ability is unique
// to this summoning. Reusing the same map token for another cast is safe.
export function howlPatch(spirit,link) {
  const prior=spirit?.metadata?.[ID+"/meta"]?.shadowHowl;
  if (!link?.instanceId || prior===link.instanceId || link.summon?.form!=="fury"
    || !spirit?.id || spirit.id!==link.summon.id) return;
  return {id:spirit.id,fields:{shadowHowl:{mode:"set",value:link.instanceId,
    expected:prior===undefined?{present:false}:{present:true,value:prior}}}};
}

export function appendHowl({ obr,documentRef,grid,spirit,link,fresh,emit,captureSceneOperation,isCurrent }) {
  const button=createButton(documentRef,{className:"unified-secondary-button",label:""});
  button.id="summon-visual-action";
  button.disabled=!howlPatch(spirit,link);
  const used="Urlo terrificante già usato";
  button.textContent=button.disabled ? used : "Conferma Urlo terrificante · 1/giorno";
  const hint=documentRef.createElement("small");
  hint.textContent="Entro 9 m, TS Saggezza individuali. Gestisci la paura e la sua fine sulle creature.";
  button.addEventListener("click",async()=>{
    if (!fresh() || button.disabled) return;
    button.disabled=true;
    const request=captureSceneOperation("shadow-howl");
    let committed=false;
    try {
      const latest=await obr.scene.items.getItems([spirit.id,link.casterId]);
      const actor=latest.find(i=>i.id===spirit.id);
      const caster=latest.find(i=>i.id===link.casterId);
      const live=summonLinks(caster)
        .find(l=>l.instanceId===link.instanceId && l.summon.id===spirit.id);
      const patch=howlPatch(actor,live);
      if (!patch) throw Error("Verifica lo spirito e gli usi rimasti.");
      const event=confirmedSummonAction(live,actor,null,{key:request.operationId});
      if (!event) throw Error("Lo spirito non può agire.");
      const { runEffectsMutation,requireAppliedEffectsMutation }=await import("./effectsMutations.js");
      if (await obr.player.getRole()!=="GM" || !fresh() || !isCurrent(request)) return;
      const label="Evoca Bestia d’Ombra · Urlo terrificante";
      const key=ID+"/spells";
      const guard={id:caster.id,fields:{[key]:{mode:"assert",expected:{
        present:true,value:caster.metadata[ID+"/meta"][key],
      }}}};
      const result=await runEffectsMutation([], {kind:"spell",label,targetIds:[actor.id],
        commandId:request.operationId,metadataPatches:[guard,patch],history:{kind:"spell",label}});
      requireAppliedEffectsMutation(result);
      committed=true;
      button.textContent=used;
      if (!result.duplicate && isCurrent(request)) await emit({...event,sceneEpoch:currentSceneEpoch()});
    } catch (error) {
      if (fresh()) hint.textContent=error.message;
    } finally { if (!committed && fresh()) button.disabled=false; }
  });
  grid.append(button,hint);
}
