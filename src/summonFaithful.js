import {FAITHFUL_SUMMONS as spellId} from "./druidOptions.js";
import {placementFloor} from "./classPlacementFloor.js";
import {loadSummonBook} from "./summonBestiary.js";
import {fitsPack,packFallback,packOptions} from "./summonPackCore.js";
import {askGame} from "./gameQuestion.js";
import {requestSpellAreaPlacement,confirmSpellAreaPlacementRequest,cancelSpellAreaPlacementRequest,
  createSpellAreaPlacementRequestId as uuid} from "./spellAreaPlacementClient.js";

// The existing class action owns the resource, trigger and duration. Keep the
// four ghosts through the very same mutation, including its confirmation.
export async function chooseFaithful(obr,casterId,instanceId,current){
  if(await obr.player.getRole()!=="GM")return null;
  let book;
  try {book=await loadSummonBook();}
  catch {return null;} // Existing manual activation without an imported MM.
  const [option]=packOptions(spellId,9);
  const rows=[...book.index.values()].filter(r=>fitsPack(r,option)).sort((a,b)=>a.name.localeCompare(b.name));
  if(!rows.length)return null;
  const options=rows.map(r=>({value:r.ref,label:r.name+" · GS "+r.rating}));
  const ask=async field=>{
    const value=await askGame(obr,{actorId:casterId,current,title:"Evocazioni Fedeli",subject:"4 bestie entro 6 m",
      action:"Continua",field});
    if(!value || !current())throw Error("Evocazione annullata.");
    return value;
  };
  const pick=await ask({label:"Gruppo",options:[{value:"manual",label:"Gestisci al tavolo"},
    {value:"mixed",label:"Quattro scelte separate"},...options],value:options[0].value});
  if(pick==="manual")return null;
  const members=[];
  for(let n=1;n<=4;n++){
    const ref=pick==="mixed"?await ask({label:"Bestia "+n,options,value:members.at(-1)?.ref || options[0].value}):pick;
    members.push({id:uuid(),ref});
  }
  const floor=placementFloor(casterId);
  const models=await book.prepare(members);
  const objects=await Promise.all(models.map(async({row,cells},i)=>({id:members[i].id,label:row.name,cells,
    art:await book.picture(row.ref) || packFallback(row.type)})));
  if(!current())throw Error("Scena cambiata.");
  const transport={broadcast:obr.broadcast},requestId=uuid();
  const release=()=>cancelSpellAreaPlacementRequest(requestId,transport).catch(()=>{});
  try{
    await obr.notification.show("Posiziona le quattro bestie sulla mappa. Esc per annullare.","INFO");
    let confirming=false;
    const result=await requestSpellAreaPlacement({requestId,ruleId:spellId+":pack",casterId,
      context:{pack:true,holdBoardPreview:true,spellId,phase:"cast",batch:{objects}}},
      {...transport,onProgress:p=>{
        if(!confirming && p.batchIndex===4){
          confirming=true;
          void confirmSpellAreaPlacementRequest(requestId,transport).catch(release);
        }
      }});
    if(!current() || result.status!=="confirmed" || result.preview?.positions?.length!==4 ||
      !await askGame(obr,{actorId:casterId,current,title:"Evocazioni Fedeli",subject:objects.map(o=>o.label).join(", "),
        action:"Evoca le quattro bestie"}))throw Error("Evocazione annullata.");
    const positions=result.preview.positions.map((p,i)=>({position:p.position,rangeOverride:p.rangeOverride===true,
      reviewKey:result.preview.reviewKey+"."+i}));
    return {release,descriptor:{type:"pack:cast",spellId,casterId,instanceId,
      record:{slotLevel:9,pack:{members,option:0,choices:{}}},placement:{positions,control:"gm",floor,initiative:""}}};
  }catch(error){await release();throw error;}
}
