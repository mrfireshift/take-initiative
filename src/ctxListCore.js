// UR-10 of the VTT: the rows of «Boss ›» and «Aure ›» in the token menu (ctx-list.html), from the selected tokens'
// metadata. Boss: the four modes of the card's «Boss» submenu, the one all the tokens share marked. Aure: the editor
// for one token, the presets for any.
import { ID } from "./constants.js";

export const CTX_LIST_CHANNEL = `${ID}/ctx-list`;

export const BOSS_MODES = [
  { value: "none", label: "Nessuno" },
  { value: "legendary", label: "Azioni Leggendarie" },
  { value: "paragon", label: "Boss Paragon" },
  { value: "epic", label: "Boss Epico" },
];

// The same reading as the card's (deriveInitiativeCardBossMode), from a token's metadata.
export function tokenBossMode(meta) {
  if (meta?.epic) return "epic";
  if (Number(meta?.paragon?.actions) > 1) return "paragon";
  if (Number(meta?.legendary?.max) > 0) return "legendary";
  return "none";
}

export function ctxListRows(menu, metas) {
  if (menu === "boss") {
    const modes = new Set(metas.map(tokenBossMode));
    const shared = modes.size === 1 ? [...modes][0] : null;
    return BOSS_MODES.map((mode) => ({ ...mode, trailing: shared === mode.value ? "Attivo" : "" }));
  }
  if (menu === "aura") {
    return [
      { value: "manage", label: "Gestisci…", disabled: metas.length !== 1 },
      { value: "apply-preset", label: "Applica preset…" },
    ];
  }
  return [];
}

// What setting a boss mode takes: the modes to turn off on which tokens, then the tokens to turn the new one on.
export function bossModePlan(entries, target) {
  const off = { legendary: [], paragon: [], epic: [] };
  const on = [];
  for (const { id, meta } of entries) {
    const now = tokenBossMode(meta);
    if (now === target) continue;
    if (now !== "none") off[now].push(id);
    if (target !== "none") on.push(id);
  }
  return { off, on };
}
