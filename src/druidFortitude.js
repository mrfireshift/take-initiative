import { ID } from "./constants.js";
import { fungalZombie } from "./druidOptions.js";
import { deathWardPill } from "./reactionHpCore.js";
import { spellDamageTypes } from "./spellDamageDefenseCore.js";

const key=ID+"/meta";

function damageEvents(write) {
  if (write?.hp!==0) return [];
  const intents=write.hpIntents?.length ? write.hpIntents : [write.hpIntent];
  if (intents.some(i=>i?.instantDeath || i?.mode==="rest")) return [];
  return intents.filter(i=>i?.mode==="damage" && i.amount>0);
}

function threat(item,write,command) {
  const meta=item?.metadata?.[key],form=fungalZombie(meta);
  if (!form?.id || !(meta.hp>0) || deathWardPill(item)) return null;
  const events=damageEvents(write);
  if (!events.length) return null;
  const cause=command.history?.payload?.causality;
  const target=cause?.targets?.find(t=>t.id===item.id);
  const components=target?.damageComponents?.filter(c=>c.amount>0) || [];
  const types=components.length ? components.map(c=>c.type) : spellDamageTypes(cause?.cause?.spellId);
  const outcome=target?.outcome || (cause?.targets?.length===1 && cause.action?.attackOutcome);
  if (outcome==="critical" || events.some(e=>e.critical || e.damageType==="radiant") ||
      (components.length || types.length===1) && types.includes("radiant")) return null;
  const points=events.reduce((sum,e)=>sum+Number(e.amount),0);
  return {itemId:item.id,instanceId:form.id,hp:meta.hp,tempHp:meta.tempHp||0,points,
    multiple:events.length>1,unknown:!outcome || (!components.length && types.length!==1)};
}

async function confirmFortitude(api,item,check,ask,targetIds=[]) {
  const askGame=ask || (await import("./gameQuestion.js")).askGame;
  const dc=check.multiple ? "TS Costituzione per ogni colpo letale" : "TS Costituzione CD "+(check.points+5);
  return askGame(api,{actorId:item.id,targetIds,title:"Tempra dei Non Morti",
    subject:dc+(check.unknown ? " · Escludi critici e danni radiosi" : ""),
    action:"Resta a 1 PF",alternate:"Muore"});
}

// Direct area casts plan their own HP before History takes a snapshot.
export async function areaFortitude(api,entries,spell,command,ask,records) {
  const targets=entries.map(e=>({id:e.item.id,outcome:command.outcomes?.byTarget?.[e.item.id] || e.outcome}));
  const causality={cause:{spellId:spell.id},targets,action:{attackOutcome:command.outcomes?.attack}};
  const options={history:{payload:{causality}}};
  for (const entry of entries) {
    const {change,item}=entry;
    if (change.mode!=="damage" || change.afterHP!==0 || !fungalZombie(item.metadata?.[key])) continue;
    const write={hp:0,hpIntent:{mode:"damage",amount:change.requested,instantDeath:change.instantDeath,
      critical:command.hp?.primaryAttackOutcome==="critical" && command.targeting?.primaryTargetId===item.id}};
    const check=threat(item,write,options);
    if (!check) continue;
    const saved=await confirmFortitude(api,item,check,ask,targets.map(t=>t.id));
    if (saved==null) return false;
    records.push(fortitudeRecord(item,saved));
    if (saved) entry.change={...change,afterHP:1,delta:change.delta+1};
  }
  return true;
}

function fortitudeRecord(item,saved) {
  return {id:item.id,kind:"undead-fortitude",text:"Tempra dei Non Morti · "+(saved?"resta a 1 PF":"muore")};
}

// Ask in the originating window, before the background queue takes the command.
// Only damage that would drop a creature to zero needs the extra scene read.
export async function askFortitude(api,operations,options,ask) {
  const writes=[];
  for (const op of operations) if (op?.type==="hp:set")
    for (const w of op.updates || []) if (damageEvents(w).length) writes.push(w);
  for (const patch of options.metadataPatches || []) {
    const field=patch.fields?.hp;
    if (field?.mode==="assert" || field?.value!==0) continue;
    const w={itemId:patch.id,hp:0,hpIntent:patch.hpIntent,hpIntents:patch.hpIntents};
    if (damageEvents(w).length) writes.push(w);
  }
  if (!writes.length) return [];
  const items=await api.scene.items.getItems([...new Set(writes.map(w=>w.itemId))]);
  const answers=[];
  for (const w of writes) {
    const item=items.find(i=>i.id===w.itemId);
    const check=threat(item,w,options);
    if (!check) continue;
    const saved=await confirmFortitude(api,item,check,ask);
    if (saved==null) return null;
    answers.push({...check,saved});
  }
  return answers;
}

export function fortitudeResult(item,write,command,records) {
  const answer=command.fortitudeSaves?.find(s=>s.itemId===item.id);
  if (!answer) return "none";
  const check=threat(item,write,command);
  if (!check || !Object.keys(check).every(k=>answer[k]===check[k])) return "stale";
  const saved=answer.saved===true;
  records.push(fortitudeRecord(item,saved));
  return saved ? "saved" : "failed";
}
