import { ID } from "./constants.js";
import { planSharedHpMutation, resolveSharedHpGroup } from "./sharedHpCore.js";
import { quickHPVisualUpdates } from "./quickHpCore.js";
import { isSpellBoardTokenItem } from "./spellBoardTokenTrackerCore.js";
const KEY = `${ID}/meta`;

export function sharedHpTargetItems(items, orderedIds = []) {
  const ordered = new Set(orderedIds);
  const sources = new Set(items.map(item => item.metadata?.[KEY]?.sharedHpSourceId).filter(Boolean));
  return items.filter(item => !item.attachedTo && item.metadata?.[KEY]
    && (isSpellBoardTokenItem(item) || (item.layer === "CHARACTER"
      && (item.metadata[KEY].inInitiative === true || ordered.has(item.id)
        || !!item.metadata[KEY].sharedHpSourceId || sources.has(item.id)))));
}

export function sharedHpIntent(entry, eventId = "shared-hp-preview") {
  return { mode: entry.change.mode, amount: Number(entry.change.requested) || 0, eventId: entry.eventId || eventId,
    // CAP-HP-BRANCH: a death the spell decides (hpBranchSpellRules.js), Morto from the coordinator.
    ...(entry.change.instantDeath === true
      ? { instantDeath: true, ...(entry.change.deathDetail ? { deathDetail: String(entry.change.deathDetail) } : {}) }
      : {}) };
}

export function sharedHpIntents(entry, eventId = "shared-hp-preview") {
  if (entry.overchannel) {
    const {overchannel,...base}=entry;
    const requested=base.change.requested-overchannel;
    const spell=requested>0 ? sharedHpIntents({...base,change:{...base.change,requested}},eventId) : [];
    return [...spell,{mode:"damage",amount:overchannel,eventId:eventId+":overchannel"}];
  }
  if (entry.unicorn || entry.chalice) {
    const {unicorn,chalice,...base}=entry;
    const extra=unicorn||chalice;
    const original=extra.before ? sharedHpIntents({...base,change:extra.before},eventId) : [];
    return [...original,{mode:"heal",amount:extra.amount,eventId:eventId+(chalice?":chalice":":unicorn")}];
  }
  const intent = sharedHpIntent(entry, eventId);
  if (entry.change.blessedHealer > 0) {
    return [intent, {mode:"heal", amount:entry.change.blessedHealer, eventId:intent.eventId+":blessed-healer"}];
  }
  if (entry.change.guardianRequested>0) {
    const {guardianRequested,...own}=entry.change;
    own.requested-=guardianRequested;
    return [...sharedHpIntents({...entry,change:own},eventId),
      {...intent,amount:guardianRequested,eventId:eventId+":guardian:"+entry.item.id}];
  }
  if (entry.change.primaryRequested === undefined) return [intent];
  // A primary hit and its area are independent applications, even when the
  // primary and secondary targets use the same pool.
  return [{ ...intent, amount: entry.change.primaryRequested, eventId: `${intent.eventId}:primary`,
    // Ice Knife's critical hit: two death save failures for a PC at 0 HP.
    ...(entry.change.primaryCritical === true ? { critical: true } : {}) },
    { ...intent, amount: entry.change.areaRequested }];
}

export function buildSharedHpPreview(items, entries, sharedHp = {}) {
  const active = entries.filter(entry => entry.change);
  const choices = new Map(); let multiTarget = false;
  for (const entry of active) {
    const group = resolveSharedHpGroup(items, entry.item.id);
    if (group.status || group.memberIds.length < 2) continue;
    if (!choices.has(group.sourceId)) choices.set(group.sourceId, { sourceId: group.sourceId,
      name: group.source.name || group.sourceId, options: [] });
    choices.get(group.sourceId).options.push({ targetId: entry.item.id, name: entry.item.name || entry.item.id,
      amount: Number(entry.change.areaRequested ?? entry.change.requested) || 0 });
  }
  const choiceGroups = [...choices.values()].filter(group => {
    if (group.options.length > 1) multiTarget = true;
    return sharedHp.policy !== "per-token" && new Set(group.options.map(option => option.amount)).size > 1;
  });
  const result = planSharedHpMutation({ items, sharedHp, operations: [{ type: "hp:set", updates: active.map(entry => ({
    itemId: entry.item.id, hp: entry.change.afterHP, hpMax: entry.change.hpMax, tempHp: entry.change.afterTempHp, hpIntents: sharedHpIntents(entry),
  })) }] });
  if (result.status) return { groups: [], updates: [], choiceGroups, multiTarget, conflicts: result.conflicts };
  const updates = new Map(quickHPVisualUpdates(active).map(update => [update.tokenId, update]));
  for (const group of result.groups) for (const tokenId of group.memberIds) {
    updates.set(tokenId, { tokenId, hp: group.afterHP, hpMax: group.hpMax, tempHp: group.afterTempHp });
  }
  return { groups: result.groups, updates: [...updates.values()].sort((a, b) => a.tokenId.localeCompare(b.tokenId)),
    choiceGroups, multiTarget, conflicts: [] };
}

export function sharedHpCommittedUpdates(result, entries = []) {
  const updates = new Map(quickHPVisualUpdates(entries).map(update => [update.tokenId, update]));
  for (const group of result?.plan?.sharedHpGroups || []) for (const tokenId of group.memberIds) {
    updates.set(tokenId, { tokenId, hp: group.afterHP, hpMax: group.hpMax, tempHp: group.afterTempHp });
  }
  // Partial/final commit snapshots take precedence over the optimistic plan.
  for (const change of result?.changes || result?.commitResult?.changes || []) {
    if (change.afterMetadata?.hp?.present && change.afterMetadata?.hpMax?.present) updates.set(change.id, {
      tokenId: change.id, hp: change.afterMetadata.hp.value, hpMax: change.afterMetadata.hpMax.value,
    });
  }
  return [...updates.values()].sort((a, b) => a.tokenId.localeCompare(b.tokenId));
}

// The HP a creature was left with by the committed command (Death Ward may have written 1 instead of the planned 0):
// null when the command's changes do not say.
export function committedHpFor(result, tokenId) {
  const change = (result?.changes || result?.commitResult?.changes || [])
    .find((entry) => entry?.id === tokenId && entry.afterMetadata?.hp?.present);
  const hp = Number(change?.afterMetadata?.hp?.value);
  return Number.isFinite(hp) ? hp : null;
}

export function sharedHpDamageEntries(entries, groups = []) {
  const memberIds = new Set(groups.flatMap(group => group.memberIds));
  const effective = entries.filter(entry => !memberIds.has(entry.item.id));
  for (const group of groups) {
    const representative = entries.find(entry => group.hitIds.includes(entry.item.id));
    if (representative) effective.push({ ...representative, change: { ...representative.change,
      hp: group.beforeHP, afterHP: group.afterHP, delta: group.afterHP - group.beforeHP,
      requested: group.requestedAmount } });
  }
  return effective;
}
