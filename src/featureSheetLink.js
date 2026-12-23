import { ID } from "./constants.js";

const channel=ID+"/sheet-feature";
const local={destination:"LOCAL"};
export const sheetId=ID+"/initiative-card-modal";
export const otherSheetId=sourceId=>sheetId+"/features/"+encodeURIComponent(sourceId);

// A visible editor must never be replaced by popover.open. Ask the existing window to navigate in place.
export async function featureSheetDestination(api,sourceId,featureId,current) {
  const alternate=otherSheetId(sourceId);
  const isOpen=async id=>{
    try {return Number(await api.popover?.getWidth?.(id))>0;} catch {return false;}
  };
  const id=await isOpen(alternate)?alternate:await isOpen(sheetId)?sheetId:null;
  if(!id) return sheetId;
  if(!current()) return null;
  const requestId=crypto.randomUUID();
  const reply=await new Promise((resolve,reject)=>{
    const done=status=>{clearTimeout(timer);off();resolve(status);};
    const off=api.broadcast.onMessage(channel,({data})=>{
      if(data?.type==="result" && data.requestId===requestId) done(data.status);
    });
    const timer=setTimeout(()=>done("busy"),1200);
    api.broadcast.sendMessage(channel,{type:"focus",requestId,id,sourceId,featureId},local)
      .catch(error=>{clearTimeout(timer);off();reject(error);});
  });
  if(reply==="other" && id===sheetId) return alternate;
  if(reply==="focused") return null;
  if(reply==="editing") throw new Error("Scheda in modifica. Salva o annulla le modifiche prima di aprire la capacità.");
  if(reply==="missing") throw new Error("Capacità non più disponibile.");
  throw new Error("Scheda occupata. Riprova tra un momento.");
}

export function listenForFeature(api,id,sourceId,focus) {
  return api.broadcast.onMessage(channel,async({data,connectionId})=>{
    if(data?.type!=="focus" || data.id!==id || !data.requestId || !data.featureId) return;
    if(connectionId && connectionId!==await api.player.getConnectionId()) return;
    if(await api.player.getRole()!=="GM") return;
    const status=data.sourceId!==sourceId?"other":focus(data.featureId);
    await api.broadcast.sendMessage(channel,{type:"result",requestId:data.requestId,status},local);
  });
}
