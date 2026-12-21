import { ID } from "./constants.js";

async function localOptions() {
  const {createReactionPromptOption}=await import("./reactionPromptOption.js");
  const option=createReactionPromptOption();
  try {
    let settings;
    const stop=await option.subscribe(value=>{ settings=value; });
    if (typeof stop==="function") stop();
    return settings;
  } finally { option.stop(); }
}

// A teleport distinct from a spell cast. Keep the triggering action and the
// Ranger's reaction in one command, even when the move itself is lost.
export async function teleportChallenge(api,subjectId,eventId,epoch,{options,ask,spent=[]}={}) {
  const [{loadReactionSceneContext},{reactionCandidates}]=await Promise.all([
    import("./reactionSceneContext.js"),import("./reactionCandidatesCore.js")]);
  const result={blocked:false,operations:[],ids:[]};
  const context=await loadReactionSceneContext(api);
  const event={trigger:"teleport",casterId:subjectId};
  if (!reactionCandidates(event,{...context,options:{actors:{pcs:true,npcs:true}}}).candidates.length) return result;
  if (await api.player.getRole()!=="GM") return result;
  const [{askGame},{isCurrentSceneEpoch},{planReactionFeatureSpend}]=await Promise.all([
    import("./gameQuestion.js"),import("./sceneEpoch.js"),import("./reactionFeatureRuntime.js")]);
  const settings=options ?? await localOptions();
  const candidates=reactionCandidates(event,{...context,options:settings}).candidates;
  const current=()=>isCurrentSceneEpoch(epoch);
  const subject=context.items.find(i=>i.id===subjectId);
  for (const candidate of candidates) {
    const actorId=candidate.reactorId;
    if (spent.includes(actorId)) continue;
    const reactorItem=context.items.find(i=>i.id===actorId);
    const question=ask || (params=>askGame(api,{actorId,targetIds:[subjectId],current,...params}));
    const use=await question({title:"Nemesi degli Incantatori",subject:(subject.name || "La creatura")+
      " si teletrasporta. Usa la reazione solo se la vedi.",action:"Usa Nemesi",alternate:"Lascia passare"});
    if (use===null || !current()) throw new Error("Teletrasporto annullato.");
    if (!use) continue;
    const dc=reactorItem.metadata?.[ID+"/meta"]?.initiativeCard?.spellSaveDC;
    const passed=await question({title:"TS Saggezza"+(dc?" · CD "+dc:""),subject:subject.name || "Creatura",
      action:"Superato",alternate:"Fallito"});
    if (passed==null || !current()) throw new Error("Teletrasporto annullato.");
    const fresh=await loadReactionSceneContext(api);
    const latest=fresh.items.find(i=>i.id===actorId);
    if (!current() || !reactionCandidates(event,{...fresh,options:settings}).candidates.some(c=>c.key===candidate.key) ||
      latest.metadata?.[ID+"/meta"]?.initiativeCard?.spellSaveDC!==dc)
      throw new Error("Nemesi non più disponibile. Verifica turno e distanza.");
    const spend=planReactionFeatureSpend({reactorItem:latest,reaction:candidate,initiativeState:fresh.state,
      operationId:eventId+":nemesis:"+actorId});
    if (!spend.ok) throw new Error(spend.message);
    result.operations.push(...spend.operations);
    result.ids.push(actorId);
    if (!passed) { result.blocked=true; break; }
  }
  return result;
}

export function appendBossNemesis(plan,counter) {
  if (!counter.ids.length) return;
  plan.operations.push(...counter.operations);
  plan.reactorIds=[...(plan.reactorIds || []),...counter.ids];
  plan.options.targetIds=[...new Set([...plan.options.targetIds,...counter.ids])];
  if (!counter.blocked) return;
  plan.options.sideEffects=plan.options.sideEffects.filter(effect=>effect.type!=="token:teleport");
  delete plan.causality.teleport;
  delete plan.options.history.payload.causality.teleport;
  plan.options.history.label+=" · teletrasporto fallito";
  plan.teleportBlocked=true;
}
