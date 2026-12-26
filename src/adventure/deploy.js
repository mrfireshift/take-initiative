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

async function resolveRow(model,size) {
  const resolved=await resolveModel(model);
  if (!size) return resolved;
  return {...resolved,card:{...resolved.card,monster:{...resolved.card.monster,tokenSize:size}}};
}

async function layout(models,counts,at,app,existing) {
  const dpi=await OBR.scene.grid.getDpi();
  const centre=await OBR.scene.grid.snapPosition({x:at.x,y:at.y},1,false,true);
  const occupied=(existing??await pieces(at)).map(item=>({...item.position,cells:tokenCells(item)||1}));
  const indices=counts.flatMap((count,index)=>Array(count).fill(index));
  const sizes=indices.map(index=>MONSTER_TOKEN_SIZES[models[index].card.monster?.tokenSize]?.cells || 1);
  const space=app?.space?.(at,dpi);
  const positions=placement(centre,dpi,sizes,occupied,space);
  const marks=positions.map((p,i)=>({...p,width:sizes[i]*dpi,group:indices[i]+1}));
  return {indices,sizes,positions,marks,walls:!!space?.walls,enclosed:!!space?.enclosed};
}

// No token images, IDs, receipts or scene calls that write. Only send the
// numeric footprints to the GM's local layer, never model or source fields.
export async function previewGroup(app,at,group,picked,existing) {
  await assertHere(app,at);
  const models=await Promise.all(group.map((m,i)=>resolveRow(picked[i],m.size)));
  const {marks,walls,enclosed}=await layout(models,group.map(m=>m.count),at,app,existing);
  await assertHere(app,at);
  return {marks,walls,enclosed};
}

// Prepare the whole group through the same validated builder as the Dock.
// Attaching the result to fresh SDK images takes one addItems and no partial
// card saves. There is deliberately no call into the initiative's mutation code.
export async function buildGroup(models,counts,at,app,preview) {
  const pictures=await Promise.all(models.map(tokenImage));
  const {indices,sizes,positions,marks}=await layout(models,counts,at,app);
  if (preview && JSON.stringify(marks)!==JSON.stringify(preview.marks)) {
    throw Error("La disposizione è cambiata. Scegli di nuovo il punto e controlla l’anteprima.");
  }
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

export async function deploy(app,base,section,plan,reserve,at,requested,preview) {
  await assertHere(app,at);
  const state=app.ws?.state??{cards:{[base.id]:{plan}}};
  const selection=claim(state,base.id,plan,reserve,at,requested);
  const group=selection.members;
  const list=await catalog();
  const problems=planStatus({...plan,rows:group},base,section,list,reserve);
  if (problems.length) throw Error(problems[0]);
  const models=await Promise.all(group.map(r=>resolveRow(list.find(m=>m.key===r.key),r.size)));
  const items=await buildGroup(models,group.map(r=>r.count),at,app,preview);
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
  return {count:ids.length,ids,selected,addEnemies:initiativeAction(app,at,items)};
}
