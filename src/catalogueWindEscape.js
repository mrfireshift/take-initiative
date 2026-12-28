// The studio gives the motion, never an ejection direction or a die roll.
export const wind = "xanathar-turbine";
export const sphere = "xanathar-sfera-acquea";
export const waterPill = "watery-sphere-restrained";
const windPill = "xanathar-turbine-restrained";
export const pos = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
export const near = (a,b) => pos(a) && pos(b) && Math.hypot(a.x-b.x,a.y-b.y) < .5;
export const list = a => Array.isArray(a) ? a : Array.isArray(a?.instances) ? a.instances : [];
export const bearing = b => Number.isInteger(b?.degrees) && b.degrees >= 0 && b.degrees < 360
  && Number.isInteger(b?.total) && b.total >= 3 && b.total <= 18;

export function escapeReminder(row) {
  const r = row?.resolution, e = r?.effect;
  return r?.mode === "choice" && r.activation?.kind === "effect-save"
    && e?.kind === "condition" && !!e.instanceId && !!e.parentEffectId
    && (e.spellId || row.spellId) === wind;
}

// A successful check alone cannot pick a direction. The choice is transient
// and travels only as far as the visual, never in the command or its history.
export function windEscape({ input, outcome, payload, notice, targetId, mutation, items = [] }) {
  if (!bearing(input) || outcome !== "passed" || !targetId || input.targetId !== targetId
    || mutation?.status !== "applied" || mutation.duplicate || mutation.stale
    || mutation.historyRecovered || !mutation.commandId) return;
  const reminder = notice?.resolution?.effect;
  if (notice ? !escapeReminder(notice) || reminder.targetId !== targetId
    : payload?.spellId !== wind || payload?.actionId !== "xanathar-turbine-escape") return;
  const instanceId = notice ? reminder.parentEffectId : payload.instanceId;
  const row = list(mutation.changes ?? mutation.plan?.changes).find(c => c.id === targetId);
  const held = c => c.active !== false && c.effectId === windPill
    && c.parentEffectId === instanceId && c.spellId === wind;
  const before = list(row?.before?.conditions).find(held);
  if (!instanceId || !before?.id || (notice && before.id !== reminder.instanceId)
    || !row.after || !("conditions" in row.after) || list(row.after.conditions).some(held)) return;
  const casterId = before.sourceId || (notice ? notice.casterId || notice.resolution.source?.id : payload.casterId);
  if (!casterId || (!notice && casterId !== payload.casterId)) return;
  const token = items.find(t => t.id === targetId);
  const side = mutation.commitResult || {};
  if (!pos(token?.position) || mutation.sideEffectsPending?.length || side.sideEffectsPending?.length
    || mutation.postCommitErrors?.length || side.postCommitErrors?.length) return;
  for (const edit of [...list(mutation.sideEffectChanges), ...list(side.sideEffectChanges),
    ...list(mutation.plan?.preparedSideEffects)]) {
    if ((edit.id || edit.targetId) !== targetId) continue;
    if (edit.type === "token:teleport" || edit.type === "token:move" || edit.type === "token:eject-from-zone"
      || pos(edit.beforePosition) || pos(edit.afterPosition) || pos(edit.after?.position)) return;
  }
  return {
    spellId: wind, casterId, targetIds:[targetId], persistent:false,
    eventId:mutation.commandId + ":wind-release:" + targetId,
    facts:{ cue:"wind-release", zoneOf:instanceId, escape:{
      id:targetId, degrees:input.degrees, total:input.total,
      expected:{ x:token.position.x, y:token.position.y },
    } },
  };
}

// A portrait-only clock piggybacks on the existing approved loop key. It
// neither adds a second video nor owns the zone loop's lifecycle.
export function escapeLayers({ score, effects, mode, targets = [], facts, zoneId, dpi, gridScale }) {
  const water = score?.id === sphere;
  if (mode === "end" || !zoneId || facts?.restoring || !facts?.zoneOf || targets.length !== 1
    || (!water && score?.id !== wind) || facts.cue !== (water ? "water-release" : "wind-release")) return [];
  const [target] = targets, motion = facts.escape, phase = score.phases[0];
  if (!target?.id || !pos(target.center) || motion?.id !== target.id || !pos(motion.expected)
    || !effects?.[phase?.id] || !(dpi > 0) || !Number.isFinite(dpi)) return [];
  const multiplier = Number(gridScale?.multiplier);
  const cell = multiplier > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / multiplier : dpi;
  if (!(cell > 0) || !Number.isFinite(cell)) return [];
  if (water ? ![10,11].includes(motion.frames) || !pos(motion.origin) || near(motion.origin,motion.expected)
    : !bearing(motion)) return [];
  return [{
    kind:"circle", anchor:"target", attachedTo:"", center:target.center, radius:cell/2, scale:1,
    effectId:phase.id, effect:effects[phase.id], targetId:target.id,
    layer:"DRAWING", delay:0, persistent:false, oneShot:true, portraitOnly:true,
    portraitFrames:water ? motion.frames + 1 : 58, escape:motion, quiet:true,
  }];
}
