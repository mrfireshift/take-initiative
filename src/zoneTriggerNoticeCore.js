import { tokenPortraitUrl } from "./tokenPortraitCore.js";
import { ID } from "./constants.js";
import { SPELL_STATIC_ZONE_META_KEY } from "./spellStaticZoneCore.js";
import {
  buildZoneTriggerReminderResolution,
  scaleReminderResolutionData,
  normalizeReminderResolution,
} from "./reminderResolutionCore.js";

import { maximum } from "./wildMagicCast.js";

const META_KEY = `${ID}/meta`;
const NOTICE_TIMINGS = new Set([
  "turn-start",
  "turn-end",
  "damage",
  "enter",
  "leave",
]);

const normalizedText = (value, fallback = "", maxLength = 160) =>
  (String(value || "").trim() || fallback).slice(0, maxLength);

function optionalDC(value) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.max(0, Math.min(99, Math.round(number)));
}

function normalizeNoticeTiming(value) {
  const timing = String(value || "").trim().toLowerCase();
  return NOTICE_TIMINGS.has(timing) ? timing : "";
}

function normalizeTarget(value) {
  const id = normalizedText(value?.id, "", 200);
  if (!id) return null;
  return {
    id,
    name: normalizedText(value?.name, "Token", 100),
    portrait: normalizedText(value?.portrait, "", 2048),
  };
}

function itemPortrait(item) {
  return normalizedText(tokenPortraitUrl(item), "", 2048);
}

function zoneCast(item, instanceId) {
  const spells = item?.metadata?.[META_KEY]?.[`${ID}/spells`];
  const wanted = String(instanceId || "").trim();
  return wanted && Array.isArray(spells)
    ? spells.find((spell) => String(spell?.instanceId || "").trim() === wanted)
    : null;
}

export function overchannelZoneMaximum(caster,spellId,activation) {
  if (!activation?.instanceId || !spellId || activation.casterId!==caster?.id || activation.spellId!==spellId) return null;
  const entry=zoneCast(caster,activation.instanceId);
  if (entry?.spellId!==spellId || entry.castContext?.overchannel!==true || entry.castContext.readied) return null;
  const slotLevel=Number(entry.castContext.slotLevel);
  if (!Number.isInteger(slotLevel) || slotLevel<1 || slotLevel>5) return null;
  const damage=activation.damage || activation.resolutionData?.damage;
  const scaled=scaleReminderResolutionData({damage,slotLevel}).damage;
  return scaled?.dice ? maximum(scaled.dice) : null;
}

function spellSlotLevel(item, instanceId) {
  const level = Number(zoneCast(item,instanceId)?.castContext?.slotLevel);
  return Number.isInteger(level) && level >= 0 ? level : null;
}

export function normalizeZoneTriggerNotice(value) {
  const activationId = normalizedText(value?.activationId, "", 300);
  const turnKey = normalizedText(value?.turnKey, "", 300);
  const spellId = normalizedText(value?.spellId, "", 200);
  const casterId = normalizedText(value?.casterId, "", 200);
  const casterName = normalizedText(value?.casterName, "", 100);
  const targets = (Array.isArray(value?.targets) ? value.targets : [])
    .map(normalizeTarget)
    .filter(Boolean);
  if (!activationId || !targets.length) return null;
  const dc = optionalDC(value?.dc);
  const timing = normalizeNoticeTiming(value?.timing || value?.event);
  const failureEffect = normalizedText(value?.failureEffect, "", 240);
  // Nothing to write on the hit points: an effect, not damage (the roots of Wrath of Nature, Hallow's save).
  const eyebrow = normalizedText(value?.eyebrow, "", 80)
    || (value?.resolution === "informational" || value?.resolution?.mode === "manual-condition" ? "Effetto di zona" : "");
  const instruction = normalizedText(value?.instruction, "", 320);
  const resolution = normalizeReminderResolution(value?.resolution);
  const kind = value?.kind === "zone-effect"
    || value?.resolution === "informational"
    || value?.resolution?.mode === "manual-damage"
    || value?.resolution?.mode === "manual-condition"
    ? "zone-effect"
    : "";
  return {
    activationId,
    ...(turnKey ? { turnKey } : {}),
    ...(timing ? { timing } : {}),
    ...(kind ? { kind } : {}),
    spellName: normalizedText(value?.spellName, "Incantesimo", 100),
    ...(spellId ? { spellId } : {}),
    ...(casterId ? { casterId } : {}),
    label: normalizedText(
      value?.label,
      "Tiro salvezza richiesto",
      160,
    ),
    ...(failureEffect ? { failureEffect } : {}),
    ...(eyebrow ? { eyebrow } : {}),
    ...(instruction ? { instruction } : {}),
    ...(resolution ? { resolution } : {}),
    ...(dc !== null ? { dc } : {}),
    ...(casterName ? { casterName } : {}),
    targets,
  };
}

export function zoneTriggerNoticeFromActivation(
  activation,
  itemsById = new Map(),
) {
  const source = itemsById instanceof Map
    ? itemsById
    : new Map(Object.entries(itemsById || {}));
  const root = source.get(String(activation?.zoneItemId || ""));
  const metadataKey = root?.metadata?.[SPELL_STATIC_ZONE_META_KEY]
    ? SPELL_STATIC_ZONE_META_KEY
    : root?.metadata && Object.keys(root.metadata).find((key) =>
      key === `${ID}/spellAura`
      || key === `${ID}/classFeatureAura`
      || key === `${ID}/customAura`
    ) || "";
  const zoneMetadata = root?.metadata?.[metadataKey]
    || root?.metadata?.[SPELL_STATIC_ZONE_META_KEY]
    || {};
  const casterId = normalizedText(
    activation?.casterId || zoneMetadata.casterId,
    "",
    200,
  );
  const spellId = normalizedText(
    activation?.spellId || zoneMetadata.spellId,
    "",
    200,
  );
  const explicitDC = optionalDC(
    activation?.dc ?? activation?.resolutionData?.dc ?? activation?.resolution?.dc,
  );
  // The caster's spell save DC belongs to a saving throw only: a manual save, an ability, or a «TS …» label. A heal
  // or temporary hit points (Twilight Sanctuary, Healing Spirit, Aura of Life) asks for none, and showed the caster's DC.
  const asksSave = activation?.resolution === "manual-save"
    || !!normalizedText(activation?.ability || activation?.resolutionData?.ability, "", 20)
    || /^TS\s/iu.test(normalizedText(activation?.label, "", 160));
  const dc = explicitDC !== null
    ? explicitDC
    : asksSave
      ? optionalDC(
        source.get(casterId)?.metadata?.[META_KEY]?.initiativeCard?.spellSaveDC,
      )
      : null;

  const casterName = normalizedText(source.get(casterId)?.name, "", 100);
  const spellName = normalizedText(
    activation?.spellName
    || String(root?.name || "").replace(/^(?:Zona|Aura mobile):\s*/i, ""),
    "Incantesimo",
    100,
  );
  const slotLevel = spellSlotLevel(source.get(casterId), activation?.instanceId);
  const targets = (Array.isArray(activation?.targetIds)
    ? activation.targetIds
    : [])
    .map((targetId) => {
      const id = normalizedText(targetId, "", 200);
      const item = source.get(id);
      if (!id || !item) return null;
      return {
        id,
        name: normalizedText(item.name, "Token", 100),
        portrait: itemPortrait(item),
      };
    })
    .filter(Boolean);
  const rawNotice = {
    activationId: activation?.id,
    turnKey: activation?.noticeTurnKey || activation?.turnKey,
    timing: activation?.event,
    resolution: activation?.resolution,
    spellName,
    ...(spellId ? { spellId } : {}),
    ...(casterId ? { casterId } : {}),
    label: activation?.label,
    failureEffect: activation?.failureEffect,
    eyebrow: activation?.eyebrow,
    instruction: activation?.instruction,
    ...(activation?.ability ? { ability: activation.ability } : {}),
    ...(dc !== null ? { dc } : {}),
    ...(casterName ? { casterName } : {}),
    targets,
  };
  if (
    activation?.resolution === "manual-condition"
    && activation?.event === "turn-start"
    && targets.length === 1
  ) {
    rawNotice.instruction = `${targets[0].name} inizia il turno entro 3 m.`;
  }
  if (
    activation?.resolution === "manual-heal"
    && activation?.resolutionData?.temporaryHp !== true
    && targets.length === 1
    && !String(
      source.get(targets[0].id)?.metadata?.[META_KEY]?.creatureType
      || source.get(targets[0].id)?.metadata?.[META_KEY]?.creatureTypeName
      || source.get(targets[0].id)?.metadata?.[META_KEY]?.creatureTypeLabel
      || "",
    ).trim()
  ) {
    rawNotice.instruction = "Verifica il tipo di creatura: Costrutti e Non Morti non possono recuperare PF.";
  }
  const resolution = targets.length === 1
    ? buildZoneTriggerReminderResolution({
      activation: {
        ...activation,
        zoneItemId: activation?.zoneItemId,
        ...(spellId ? { spellId } : {}),
        ...(spellName ? { spellName } : {}),
        ...(casterId ? { casterId } : {}),
        ...(casterName ? { casterName } : {}),
      },
      targetId: targets[0].id,
      sourceId: casterId,
      sourceName: casterName,
      dc,
      metadataKey,
      slotLevel,
    })
    : null;
  if (resolution?.damage && resolution.activation) {
    const suggestedAmount=overchannelZoneMaximum(source.get(casterId),spellId,{...activation,casterId,spellId});
    if (suggestedAmount!==null) resolution.activation.resolutionData={
      ...resolution.activation.resolutionData, overchannel:true, suggestedAmount,
    };
  }
  const scaledDamageLabel = resolution?.mode === "manual-damage"
    && normalizedText(resolution?.damage?.dice, "", 40)
      ? String(rawNotice.label || "").replace(
        /^\d+d\d+\b/iu,
        normalizedText(resolution.damage.dice, "", 40),
      )
      : rawNotice.label;
  return normalizeZoneTriggerNotice({
    ...rawNotice,
    label: scaledDamageLabel,
    ...(["manual-damage", "manual-condition"].includes(resolution?.mode)
      ? { kind: "zone-effect" }
      : {}),
    ...(resolution ? { resolution } : {}),
  });
}

function targetScopedActivationId(activationId, targetId) {
  const rootId = normalizedText(activationId, "", 300);
  const target = normalizedText(targetId, "", 200);
  const suffix = `:target:${target}`;
  return `${rootId.slice(0, Math.max(0, 300 - suffix.length))}${suffix}`.slice(0, 300);
}

export function zoneTriggerNoticesFromActivation(
  activation,
  itemsById = new Map(),
) {
  const source = itemsById instanceof Map ? itemsById : new Map();
  const targetIds = Array.from(new Set(
    (Array.isArray(activation?.targetIds) ? activation.targetIds : [])
      .map((targetId) => normalizedText(targetId, "", 200))
      .filter((targetId) => targetId && source.has(targetId)),
  ));
  if (targetIds.length <= 1) {
    const targetId = targetIds[0] || "";
    const sourceActivationId = normalizedText(
      activation?.sourceActivationId,
      "",
      300,
    );
    const notice = zoneTriggerNoticeFromActivation(
      sourceActivationId && targetId
        ? {
          ...activation,
          id: targetScopedActivationId(sourceActivationId, targetId),
          sourceActivationId,
          targetIds: [targetId],
        }
        : activation,
      source,
    );
    return notice ? [notice] : [];
  }
  const rootActivationId = normalizedText(activation?.id, "", 300);
  return targetIds
    .map((targetId) => zoneTriggerNoticeFromActivation({
      ...activation,
      id: targetScopedActivationId(rootActivationId, targetId),
      sourceActivationId: rootActivationId,
      targetIds: [targetId],
    }, source))
    .filter(Boolean);
}

export function shouldClearZoneNoticeAtTurn(
  currentNoticeTurnKey,
  incomingTurnKey,
) {
  const current = normalizedText(currentNoticeTurnKey, "", 300);
  const incoming = normalizedText(incomingTurnKey, "", 300);
  return !current || !incoming || current !== incoming;
}

export function zoneTriggerNoticeDetail(value) {
  const notice = normalizeZoneTriggerNotice(value);
  if (!notice) return "";
  const saveLabel = notice.label.match(
    /^TS\s+[\p{L}\p{M}'’-]+/iu,
  )?.[0] || notice.label;
  const dcLabel = notice.dc === undefined ? "" : ` CD ${notice.dc}`;
  const casterLabel = notice.casterName ? ` (${notice.casterName})` : "";
  if (notice.kind === "zone-effect") {
    return saveLabel === notice.label
      ? notice.label
      : notice.label.replace(
        saveLabel,
        `${saveLabel}${dcLabel}${casterLabel}`,
      );
  }
  const failureLabel = notice.failureEffect
    ? ` — Fallimento: ${notice.failureEffect}`
    : "";
  return `${saveLabel}${dcLabel}${casterLabel}${failureLabel}`;
}

export function planZoneTriggerNoticeDelivery(
  values = [],
  announcedIds = [],
  { baseline = false } = {},
) {
  const announced = new Set(
    (Array.isArray(announcedIds) ? announcedIds : [])
      .map((value) => String(value || "").trim())
      .filter(Boolean),
  );
  if (baseline) {
    // La baseline serve solo a non riprodurre reminder persistenti già presenti
    // quando il popover viene montato. Non deve marcarli come annunciati:
    // il payload live che ha causato l'apertura può arrivare subito dopo.
    return {
      notices: [],
      announcedIds: [...announced],
    };
  }
  const notices = [];
  for (const value of Array.isArray(values) ? values : []) {
    const notice = normalizeZoneTriggerNotice(value);
    if (!notice || announced.has(notice.activationId)) continue;
    announced.add(notice.activationId);
    notices.push(notice);
  }
  return {
    notices,
    announcedIds: [...announced],
  };
}
