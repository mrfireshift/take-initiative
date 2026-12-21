import { ID } from "./constants.js";
import { companionFeature, companionOf } from "./rangerCompanionLink.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";

const SHARE="ranger-signore-delle-bestie-condividere-incantesimi";
const key=ID+"/meta";

export function shareOffer(caster,contract,session) {
  const meta=caster?.metadata?.[key],card=meta?.initiativeCard;
  if (!caster?.id || session?.casterId!==caster.id || session.phase!=="cast" || session.activeActionId ||
    session.triggerRuntime || session.monsterActionContext || session.readiedRelease || !contract?.spell?.id ||
    !card?.characterBuild?.some(c=>c.subclassId==="ranger-signore-delle-bestie" && c.level>=15)) return null;
  const presentation=contract.presentation;
  const targets=session.targetIds || [];
  if (!["none","discrete"].includes(presentation?.targeting?.mode) ||
    !["self","caster"].includes(presentation.subjectMode) && !targets.includes(caster.id)) return null;
  const enabled=new Set(getEnabledClassFeatures(card).map(f=>f.id));
  if (!enabled.has(SHARE)) return null;
  const bond=activeClassFeatureInstances(meta.classFeatureState).find(i=>companionFeature(i.featureId) && enabled.has(i.featureId));
  const companionId=bond?.targetIds?.[0];
  if (!companionId || companionId===caster.id || targets.includes(companionId)) return null;
  return {casterId:caster.id,companionId,instanceId:bond.instanceId,spellId:contract.spell.id};
}

// Re-read the two tokens at registration, even when the ordinary spell only
// targets its caster and does not itself need a range check.
export async function resolveShare(api,offer,contract,session) {
  const {casterId,companionId}=offer;
  const [items,dpi,scale]=await Promise.all([api.scene.items.getItems([casterId,companionId]),
    api.scene.grid.getDpi(),api.scene.grid.getScale()]);
  const caster=items.find(i=>i.id===casterId),pet=items.find(i=>i.id===companionId);
  const live=shareOffer(caster,contract,session);
  const pill=companionOf(pet?.metadata?.[key]);
  if (!live || live.instanceId!==offer.instanceId || live.companionId!==companionId || live.spellId!==offer.spellId ||
    pill?.sourceId!==casterId || pill.parentEffectId!==live.instanceId) throw new Error("Verifica il legame con il compagno e i bersagli.");
  const distance=dpi>0 && scale?.parsed?.multiplier>0 ? reactionDistanceFunction({dpi,scale})(caster,pet) : null;
  if (distance===null || distance>9) throw new Error("Condividere Incantesimi richiede il compagno entro 9 m.");
  return companionId;
}
