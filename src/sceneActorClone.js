import {ACTOR_META_KEY as K} from "./actorIdentityCore.js";
import {maxHpBaseValues} from "./maxHpModifierCore.js";
import {transformationHpPill} from "./transformationHpCore.js";

export function prepareSceneClone(source,id,scene,attitude="ally") {
  const meta=source?.metadata?.[K];
  if (!id || id===source?.id || !scene || source.layer!=="CHARACTER" || source.attachedTo ||
      !meta?.campaignActor || !meta.initiativeCard || meta.sceneClone || meta.sharedHpSourceId ||
      transformationHpPill(meta.conditions) || !["ally","enemy"].includes(attitude)) throw Error("Clone non disponibile.");
  const actorProfileId="clone_"+id;
  const card=structuredClone(meta.initiativeCard);
  for (const key of ["boss","bossId","sharedHpSourceId","linkedMonster","assignedPlayer","campaignActor","assetMonster"]) delete card[key];
  const next={sceneClone:true,actorProfileId,attitude,inInitiative:false,
    initiativeCard:{...card,actorProfileId,followsCharacter:false}};
  if (Number.isFinite(meta.hp) && meta.hpMax>0) {
    const {hp,hpMax}=maxHpBaseValues({hp:meta.hp,hpMax:meta.hpMax},meta);
    next.hp=hp;
    next.hpMax=hpMax;
  }
  const state=meta.classFeatureState;
  if (state?.resources) next.classFeatureState={...(state.version?{version:state.version}:{}),resources:structuredClone(state.resources)};
  return {id,scene,layer:"CHARACTER",name:source.name+" · clone",metadata:{[K]:next}};
}
