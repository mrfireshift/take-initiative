import OBR from "@owlbear-rodeo/sdk";
import {ACTOR_META_KEY as K} from "./actorIdentityCore.js";
import {planModelRefresh} from "./linkedMonsterSync.js";
import {modelVersion} from "./linkedMonsterModel.js";
import {onMonsterModelsChanged} from "./monsterModelStore.js";

export async function publishRefresh(plan,context,assign=false) {
  if (plan.conflicts.length || (assign && plan.excluded.length)) throw Error("Controlla i destinatari, le forme e i PF speciali.");
  if (!plan.updates.length) return;
  const {runEffectsMutation,requireAppliedEffectsMutation}=await import("./effectsMutations.js");
  const result=await runEffectsMutation([],{
    ...context,kind:"initiative-card",label:assign?"Assegna statblock":"Aggiorna statblock collegato",
    targetIds:plan.updates.map(u=>u.id),metadataPatches:plan.updates,history:false,
  });
  requireAppliedEffectsMutation(result);
  const vitals=plan.updates.filter(u=>u.fields.hp).map(({id,fields})=>({tokenId:id,hp:fields.hp.value,hpMax:fields.hpMax.value}));
  if (vitals.length) {
    const {syncHPBarNow,syncHPTextBatchNow}=await import("./hpbar-items.js");
    for (const {tokenId,hp,hpMax} of vitals) syncHPBarNow(tokenId,hp,hpMax);
    await syncHPTextBatchNow(vitals);
  }
}

// Listen before the initial read. Coalesce repeated notifications, and never
// run a refresh planned on an outgoing scene in the next scene.
export function mountLinkedMonsterRefresh(store) {
  let epoch=0,stopped=false,running=false,queued=false,timer,attempts=0,last="";
  const eligible=items=>items.filter(item=>item.metadata?.[K]?.linkedMonster);
  const signature=items=>JSON.stringify(eligible(items).map(i=>{
    const m=i.metadata[K];
    return [i.id,m.linkedMonster,...(m.sheetPending?[m.conditions,m.hpMax,m.classFeatureState,m.sharedHpSourceId]:[])];
  }));
  async function refreshSceneModels(scene) {
    if (!await OBR.scene.isReady() || await OBR.player.getRole()!=="GM") return;
    const items=await OBR.scene.items.getItems();
    const linked=eligible(items);
    last=signature(items);
    if (!linked.length) return;
    const rows=new Map((await store.listPersisted(true)).map(r=>[modelVersion(r).id,r]));
    const targets=new Map();
    for (const token of linked) {
      const {id,version}=token.metadata[K].linkedMonster;
      const model=rows.get(id);
      if (model && version===modelVersion(model).version) continue;
      if (!targets.has(id)) targets.set(id,[]);
      targets.get(id).push({id:token.id});
    }
    if (!targets.size || stopped || epoch!==scene) return;
    const {getEffectsMutationSceneContext}=await import("./effectsMutations.js");
    const context=await getEffectsMutationSceneContext();
    if (stopped || epoch!==scene || !context.sceneIdentity) throw Error("Scena non pronta.");
    const updates=[],problems=[];
    for (const [id,group] of targets) {
      const row=rows.get(id);
      if (!row) {problems.push(...group);continue;}
      const plan=planModelRefresh({...row,...modelVersion(row)},group,items);
      updates.push(...plan.updates);
      problems.push(...plan.conflicts);
    }
    for (const {id} of problems) {
      const current=items.find(i=>i.id===id)?.metadata?.[K];
      if (!current || current.sheetPending) continue;
      updates.push({id,fields:{
        linkedMonster:{mode:"assert",expected:{present:true,value:current.linkedMonster}},
        sheetPending:{mode:"set",value:true},
      }});
    }
    if (updates.length) await publishRefresh({updates,conflicts:[],excluded:[]},context);
    if (problems.length) throw Error("Controlla modelli mancanti, forme e PF speciali.");
  }
  async function run() {
    if (stopped) return;
    if (running) {queued=true;return;}
    running=true;
    const scene=epoch;
    try {
      await refreshSceneModels(scene);
      attempts=0;
    } catch (error) {
      if (!stopped && epoch===scene) {
        if (++attempts<=3) timer=setTimeout(run,500*attempts);
        else {
          console.warn("[schede]",error);
          void OBR.notification.show("Alcuni statblock non sono aggiornati. "+error.message,"WARNING");
        }
      }
    } finally {
      running=false;
      if (queued) {queued=false;schedule();}
    }
  }
  function schedule() {
    clearTimeout(timer);
    if (!stopped) timer=setTimeout(run,80);
  }
  const changed=onMonsterModelsChanged(schedule);
  const ready=OBR.scene.onReadyChange(value=>{epoch++;last="";if(value)schedule();});
  const items=OBR.scene.items.onChange(list=>{if(signature(list)!==last)schedule();});
  schedule();
  return ()=>{stopped=true;clearTimeout(timer);changed();ready();items();};
}
