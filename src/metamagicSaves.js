export const PHYSICAL_SAVE = Symbol("physical-save");

// The saving throw belongs to this cast, not to a later attack, zone or reminder.
export function castSaveAvailable(presentation) {
  const { outcomes, inputs } = presentation || {};
  return inputs?.outcomes?.visible === true && ["save","attack-and-save"].includes(outcomes?.mode)
    && !!outcomes.save?.ability && outcomes.options?.some(option => option.value === "passed") === true;
}

// The original tabletop outcomes live in the panel only. Undoing the selection restores them.
export function reconcileSavePicks(session, option, picks) {
  if (!picks.size) return session;
  const outcomes = {...session.outcomes};
  let used = 0;
  for (const [key, previous] of picks) {
    if (session.targetIds.includes(key) && used < (option?.limit || 0)) {
      if (previous !== PHYSICAL_SAVE) outcomes[key] = "passed";
      used++;
    } else {
      if (previous === undefined) delete outcomes[key];
      else if (previous !== PHYSICAL_SAVE) outcomes[key] = previous;
      picks.delete(key);
    }
  }
  return {...session, outcomes};
}
