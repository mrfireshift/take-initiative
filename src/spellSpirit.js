import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { sanitizeInitiativeCard } from "./initiativeCards.js";
import { playerAssignmentOfItem } from "./playerAssignmentCore.js";
import { placementFloor } from "./classPlacementFloor.js";
import { projectOnFloor, readAbsoluteElevation, readElevation } from "./distance3d.js";
import { endsInside } from "./ghostTerrain.js";
import { spellAreaOriginWithinRange } from "./spellAreaPlacementCore.js";
import { spiritImage } from "./spellBoardToken.js";
import { spiritProfile } from "./spellSpiritCore.js";
import { spellPresence } from "./spellPresenceCore.js";

const key = ID+"/meta";
const meta = item => item?.metadata?.[key];
function spells(item) {
  const entries = meta(item)?.[ID+"/spells"];
  return Array.isArray(entries) ? entries : [];
}
const active = pill => pill?.active!==false && pill?.castContext?.phase!=="prepare";

function owns(item, pill) {
  const marker = meta(item)?.spellSpirit;
  const presence = spellPresence("creature",pill,item?.id);
  return presence?.onEnd==="remove" && item.layer==="CHARACTER" && marker?.casterId===pill.casterId
    && marker.instanceId===pill.instanceId && marker.spellId===pill.spellId;
}

// Check both ends of a bond. An old visual hint, a duplicate, or a token
// manually linked by the GM may never end someone else's concentration.
export function fallenSpirit(item, items) {
  const marker = meta(item)?.spellSpirit;
  if (!marker) return [];
  const caster = items.find(t=>t.id===marker.casterId);
  const pill = spells(caster).find(p=>active(p) && owns(item,p));
  if (!pill) return [];
  return [
    { type:"concentration:break", casterIds:[caster.id], reference:pill.instanceId },
    { type:"spell:remove-instance", targetIds:[caster.id], instanceId:pill.instanceId },
  ];
}

function validateLink(items,pill) {
  const {id} = pill.castContext.summon;
  const target = items.find(t=>t.id===id);
  const bound = items.some(t=>spells(t).some(p=>active(p) &&
    (p.castContext?.summon ?? p.castContext?.summonVisual)?.id===id));
  if (!target || target.id===pill.casterId || target.layer!=="CHARACTER" || target.attachedTo || meta(target)?.spellSpirit || bound
      || (Number.isFinite(meta(target)?.hp) && meta(target).hp<=0))
    throw new Error("La pedina da collegare non è più disponibile.");
}

async function makeSpirit(caster,pill,placement,items) {
  const { spellId, instanceId, castContext:ctx } = pill;
  const { id, form } = ctx.summon;
  const { position, reviewKey, control, floor, bonus } = placement || {};
  const level = Number(ctx.slotLevel);
  const profile = spiritProfile(spellId,form,level,bonus,ctx.spellSaveDC);
  const owner = playerAssignmentOfItem(caster);
  if (!profile || !Number.isInteger(bonus) || Math.abs(bonus)>30 || ![position?.x,position?.y].every(Number.isFinite)
      || !/^[a-f0-9]{32}$/.test(reviewKey) || items.some(t=>t.id===id))
    throw new Error("Controlla forma, slot, bonus di attacco e posizione dello spirito.");
  if (control!=="gm" && (!owner || control!==owner.id || caster.visible===false))
    throw new Error("Controllo dello spirito non disponibile.");
  const [dpi,scale,bounds] = await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),
    OBR.scene.items.getItemBounds([caster.id])]);
  const floorId = placementFloor(caster.id,floor);
  const token = spiritImage(profile.asset,profile.cells,position,profile.label).id(id)
    .layer("CHARACTER").locked(false).disableHit(false).visible(caster.visible!==false)
    .metadata({[key]:{
      spellSpirit:{casterId:caster.id,instanceId,spellId,form,level,reviewKey:reviewKey+".0"},
      attitude:meta(caster)?.attitude==="enemy"?"enemy":"ally", creatureType:profile.creatureType,
      hp:profile.hpMax,hpMax:profile.hpMax,initiativeCard:sanitizeInitiativeCard(profile.card),
      elevation:readElevation(caster),...(control==="gm"?{}:{assignedPlayer:owner}),
    }}).build();
  if (control!=="gm") token.createdUserId=owner.id;
  const casterOrigin = bounds?.center || caster.position;
  if (!spellAreaOriginWithinRange({origin:position,casterOrigin,range:{value:27,unit:"m"},dpi,scale:scale?.parsed})
      && !placement.rangeOverride) throw new Error("Posizione fuori gittata. Riposiziona lo spirito.");
  if (endsInside(items,projectOnFloor(token,caster.id),dpi,readAbsoluteElevation))
    throw new Error("Spazio occupato. Riposiziona lo spirito.");
  return {type:"spirit:create",item:token,referenceId:caster.id,floorId};
}

export async function prepareSpirits(plan,descriptors) {
  const result = [];
  const items = await OBR.scene.items.getItems();
  for (const change of plan.changes) {
    for (const pill of change.before?.spells || []) {
      if (pill.casterId!==change.id || pill.castContext?.summon?.origin!=="created") continue;
      const id = pill.castContext.summon.id;
      if (change.after?.spells?.some(p=>p.instanceId===pill.instanceId && p.castContext?.summon?.id===id && active(p))) continue;
      const item = items.find(t=>t.id===id);
      if (owns(item,pill)) result.push({type:"spirit:remove",item});
    }
  }
  for (const desc of descriptors.filter(d=>d?.type==="spirit:cast")) {
    if (await OBR.player.getRole()!=="GM") throw new Error("Evocazione riservata al GM.");
    const caster = items.find(t=>t.id===desc.casterId);
    const change = plan.changes.find(c=>c.id===desc.casterId);
    const pill = change?.after?.spells?.find(p=>p.instanceId===desc.instanceId && p.spellId===desc.spellId && active(p));
    const presence = spellPresence("creature",pill,pill?.castContext?.summon?.id);
    if (!caster || !presence || presence.casterId!==caster.id) throw new Error("Legame dello spirito non valido.");
    if (presence.origin==="linked") validateLink(items,pill);
    else result.push(await makeSpirit(caster,pill,desc.placement,items.filter(t=>!result.some(r=>r.type==="spirit:remove" && r.item.id===t.id))));
  }
  return result;
}
