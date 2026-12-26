// Visible deployment only. The table can receive even a hidden character in
// some hosts. Until confirmation the group exists only in the GM's notebook.
import OBR, { buildImage } from "@owlbear-rodeo/sdk";
import { floors } from "#platform";
import { ACTOR_META_KEY } from "../actorIdentityCore.js";
import { createSceneLifecycleAdapter } from "../sceneLifecycle.js";
import { addInitiativeItems } from "../addInitiativeItems.js";
import { assetMonsterAnswer } from "../assetMonsterCards.js";
import { tokenImage } from "../monsterModelPlacement.js";
import { MONSTER_TOKEN_SIZES, tokenCells, setTokenCells } from "../tokenSizeCore.js";
import { publicModels, placement, planStatus } from "./encounterCore.js";
import { catalog, resolveModel } from "./bestiary.js";
import { knownPieces } from "./roster.js";
import { claim } from "./arrivals.js";

const onLevel=(a,b)=>a && b && a.scene===b.scene && a.floor===b.floor;
export async function assertHere(app,at) {
  if (await OBR.player.getRole()!=="GM" || !await OBR.scene.isReady() || !onLevel(at,await app.where())) {
    throw Error("La scena o il piano è cambiato. Controlla la mappa prima di posare.");
  }
}

export async function pieces(at) {
  const tokens=await OBR.scene.items.getItems(i=>i.type==="IMAGE" && i.layer==="CHARACTER" && !i.attachedTo);
  const levels=floors();
  return tokens.filter(i=>!levels || !at?.floor || (levels.items[i.id]??levels.ground)===at.floor);
}

export function possibleMatches(models,existing) {
  return knownPieces(models,existing.map(item=>{
    const meta=item.metadata?.[ACTOR_META_KEY];
    return {id:item.id,name:item.name,visible:item.visible,attitude:meta?.attitude,ref:meta?.initiativeCard?.monster?.ref};
  }));
}

export async function selectGroup(ids) {
  if (ids.length) await OBR.player.select(ids,true);
}

// Only the live result of a successful addItems can offer this operation.
// A downloaded notebook, a receipt or a changed selection cannot supply IDs.
function initiativeAction(app,at,items) {
  const expected=new Map(items.map(item=>[item.id,item.metadata[ACTOR_META_KEY].actorProfileId]));
  const ids=[...expected.keys()];
  const changed=()=>Error("Gruppo cambiato. Controlla le pedine e usa il menu della mappa.");
  let busy=false;
  return async()=>{
    if (busy) throw changed();
    busy=true;
    const lifecycle=createSceneLifecycleAdapter({obr:OBR});
    try {
      await lifecycle.mount();
      const operation=lifecycle.capture({operationId:"add-group"});
      const isCurrent=()=>lifecycle.isCurrent(operation);
      const present=await pieces(at);
      if (!ids.every(id=>present.some(i=>i.id===id))) throw changed();
      await assertHere(app,at);
      const verify=(targets,excluded)=>{
        if (targets.length!==ids.length || new Set(targets.map(i=>i.id)).size!==ids.length) throw changed();
        for (const token of targets) {
          const meta=token.metadata?.[ACTOR_META_KEY];
          if (!expected.has(token.id) || !meta?.actorProfileId || expected.get(token.id)!==meta.actorProfileId ||
            meta.attitude!=="enemy" || meta.inInitiative || !meta.assetMonster || token.attachedTo ||
            token.type!=="IMAGE" || token.layer!=="CHARACTER" || !token.visible || excluded(token)) throw changed();
        }
      };
      if (!await addInitiativeItems(ids,"enemy",{isCurrent,verify})) throw changed();
    } finally {lifecycle.dispose();}
  };
}

// Prepare the whole group through the same validated builder as the Dock.
// Attaching the result to fresh SDK images takes one addItems and no partial
// card saves. There is deliberately no call into the initiative's mutation code.
export async function buildGroup(models,counts,at) {
  const pictures=await Promise.all(models.map(tokenImage));
  const dpi=await OBR.scene.grid.getDpi();
  const centre=await OBR.scene.grid.snapPosition({x:at.x,y:at.y},1,false,true);
  const occupied=(await pieces(at)).map(item=>({...item.position,cells:tokenCells(item)||1}));
  const indices=counts.flatMap((count,index)=>Array(count).fill(index));
  const sizes=indices.map(index=>MONSTER_TOKEN_SIZES[models[index].card.monster?.tokenSize]?.cells || 1);
  const positions=placement(centre,dpi,sizes,occupied);
  const images=indices.map((index,i)=>{
    const image=pictures[index], name=models[index].name;
    const item=buildImage({url:image.url,width:image.width,height:image.height,mime:image.mime},{
      dpi:Math.max(image.width,image.height),offset:{x:image.width/2,y:image.height/2},
    }).name(name).plainText(name).layer("CHARACTER").position(positions[i]).visible(true).build();
    if (!setTokenCells(item,sizes[i])) throw Error("Dimensioni del ritratto non valide.");
    return item;
  });
  const result=await assetMonsterAnswer({type:"prepare",models:publicModels(models),
    tokens:images.map(({id},i)=>({id,index:indices[i]}))});
  if (!result?.entries || result.entries.length!==images.length) throw Error("Controlla le schede. Nessuna pedina aggiunta.");
  for (const [i,item] of images.entries()) {
    const entry=result.entries[i];
    if (entry.id!==item.id) throw Error("Identità delle pedine non valida.");
    item.metadata[ACTOR_META_KEY]=entry.meta;
  }
  return images;
}

export async function deploy(app,base,section,plan,reserve,at,requested) {
  await assertHere(app,at);
  const state=app.ws?.state??{cards:{[base.id]:{plan}}};
  const selection=claim(state,base.id,plan,reserve,at,requested);
  const group=selection.members;
  const list=await catalog();
  const problems=planStatus({...plan,rows:group},base.digest,section,list,reserve);
  if (problems.length) throw Error(problems[0]);
  const models=await Promise.all(group.map(async r=>{
    const model=await resolveModel(list.find(m=>m.key===r.key));
    if (!r.size) return model;
    return {...model,card:{...model.card,monster:{...model.card.monster,tokenSize:r.size}}};
  }));
  const items=await buildGroup(models,group.map(r=>r.count),at);
  await assertHere(app,at);
  const ids=items.map(i=>i.id);
  // Reserve the generated IDs with a revision check *before* public placement.
  // Even a disconnected browser can check actual IDs before a deliberate retry.
  await app.edit(base.id,(c,d)=>{
    if (JSON.stringify(c.plan)!==JSON.stringify(plan)) throw Error("La bozza è cambiata. Riapri l’incontro.");
    const {signature,slots}=claim(d??{cards:{[base.id]:c}},base.id,plan,reserve,at,selection.slots);
    const receipts=c.receipts??=[];
    receipts.push({scene:at.scene,floor:at.floor,reserve,ids,signature,slots});
  },false);
  await assertHere(app,at);
  await OBR.scene.items.addItems(items);
  await assertHere(app,at);
  const selected=await selectGroup(ids).then(()=>true,()=>false);
  return {count:ids.length,selected,addEnemies:initiativeAction(app,at,items)};
}
