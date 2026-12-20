import { quickHPStateOf } from "./quickHpCore.js";
import { spellEffectStandsAlone } from "./effectLabelCore.js";
import { trackerDeathSaves, VITAL_STATE } from "./trackerVitalStateCore.js";

function classicDocument(documentRef) {
  if (!documentRef?.createElement) {
    throw new TypeError("A document with createElement is required");
  }
  return documentRef;
}

// Presentation only: concentration stays with its own spell, including a caster-only record.
export function classicCardSpells(entry) {
  if (entry?.__groupCollapsed) return [];
  const key = String(entry?.concSpellKey || "").trim().toLocaleLowerCase();
  // A paragon's extra turns are cards of the same token.
  const casterId = entry?.__paragonBaseId || entry?.id;
  const spells = (Array.isArray(entry?.spells) ? entry.spells : []).map(spell => ({ ...spell,
    trackerConcentration: !!entry.isConcentrating && !!key
      && String(spell?.name || "").trim().toLocaleLowerCase() === key
      && (!spell?.casterId || spell.casterId === casterId),
  }));
  if (entry?.isConcentrating && !spells.some(spell => spell.trackerConcentration)) {
    // The name as cast (concSpellName), not the lowercase key the concentration is stored under.
    spells.push({ name: entry.concSpellName || entry.concSpellKey || "Concentrazione", trackerConcentration: true,
      trackerConcentrationOnly: true, conc: true, casterId,
      // The concentration's instance and spell, for the ⚡ of a spell with actions (05/12).
      ...(entry.concInstanceId ? { instanceId: entry.concInstanceId } : {}),
      ...(entry.concSpellId ? { spellId: entry.concSpellId } : {}) });
  }
  return spells;
}

function hasVisibleCardConditions(cardEffectData = {}, spellInstanceIds = []) {
  const instances = Array.isArray(cardEffectData.instances)
    ? cardEffectData.instances
    : [];
  if (instances.some((instance) =>
    (instance?.effectKind !== "buff" && instance?.effectKind !== "debuff")
    || spellEffectStandsAlone(instance, spellInstanceIds)
  )) {
    return true;
  }

  const hiddenEffectNames = new Set(instances
    .filter((instance) =>
      instance?.effectKind === "buff" || instance?.effectKind === "debuff"
    )
    .map((instance) =>
      String(instance?.condition || instance?.name || "")
        .trim()
        .toLocaleLowerCase("it")
    )
    .filter(Boolean));
  const visibleFlags = Object.entries(cardEffectData.flags || {}).some(
    ([name, active]) =>
      active !== false
      && !hiddenEffectNames.has(String(name).trim().toLocaleLowerCase("it"))
  );
  const visibleCustom = (Array.isArray(cardEffectData.custom)
    ? cardEffectData.custom
    : []
  ).some((entry) => {
    const name = typeof entry === "string"
      ? entry
      : entry?.condition || entry?.name;
    const key = String(name || "").trim().toLocaleLowerCase("it");
    return !!key && !hiddenEffectNames.has(key);
  });
  return visibleFlags || visibleCustom;
}

export function deriveClassicCardPresentation(
  entry,
  {
    isGM = false,
    isLair = false,
    isEpicAction = false,
    cardEffectData = {},
  } = {},
) {
  const hasLegendary = !!(entry?.legendary && Number(entry.legendary.max) > 0);
  const hasParagon = Number(entry?.paragonActions) > 1;
  const isEpic = !!entry?.isEpic;
  const isBoss = hasLegendary || hasParagon || isEpic || entry?.bossDisclosure === "summary";
  const disclosure = entry?.hpDisclosure && typeof entry.hpDisclosure === "object"
    ? entry.hpDisclosure
    : null;
  const hpMax = disclosure && disclosure.mode !== "exact"
    ? (disclosure.mode === "hidden" ? 0 : 1)
    : Number.isFinite(Number(entry?.hpMax)) ? Number(entry.hpMax) : 0;
  // CAP-TEMP: the HP up to the maximum and the temporary hit points apart (quickHpCore.js), shown only with the exact HP.
  const exactHP = quickHPStateOf({ hp: Number.isFinite(Number(entry?.hp)) ? Number(entry.hp) : 0, hpMax,
    tempHp: entry?.__groupCollapsed ? 0 : entry?.tempHp });
  const hpValue = disclosure && disclosure.mode !== "exact"
    ? Number(disclosure.ratio) || 0
    : exactHP.hp;
  const tempHp = disclosure && disclosure.mode !== "exact" ? 0 : exactHP.tempHp;
  const attitude = String(entry?.attitude || "").toLowerCase();
  const hpVisible = isGM || (disclosure
    ? disclosure.mode !== "hidden"
    : ["ally", "pc"].includes(attitude));
  // Lot L4 of the tracker UI study: the state the tracker built from the real HP (entry.vitalState), for every viewer
  // whatever the HP disclosure (D3a); without it (older callers, the tests) the KO of the visible HP, as before.
  const vitalState = entry?.__groupCollapsed || isLair || isEpicAction
    ? VITAL_STATE.ALIVE
    : entry?.vitalState || (hpVisible && hpMax > 0 && hpValue <= 0 ? VITAL_STATE.DOWN : VITAL_STATE.ALIVE);
  const knockedOut = vitalState !== VITAL_STATE.ALIVE;
  const dead = vitalState === VITAL_STATE.DEAD;
  const deathSaves = trackerDeathSaves({ attitude, vitalState, conditions: entry?.conditions, deathSaves: entry?.deathSaves,
    rollsDeathSaves: entry?.rollsDeathSaves === true });
  const playerCardHasHP = !isGM && !entry?.__groupCollapsed && hpVisible && hpMax > 0;
  const playerBossVerticalOffset = isBoss && !isGM && !playerCardHasHP
    ? (hasLegendary ? 16 : 7)
    : 0;
  const hasCardEffects = !entry?.__groupCollapsed && (
    hasVisibleCardConditions(cardEffectData, (Array.isArray(entry?.spells) ? entry.spells : [])
      .map((spell) => String(spell?.instanceId || "").trim())
      .filter(Boolean))
    || (Array.isArray(entry?.spells) && entry.spells.length > 0)
    || !!entry?.isConcentrating
  );
  const dragAllowed = !(isLair || isEpicAction || isEpic);

  return {
    hasLegendary,
    hasParagon,
    isEpic,
    isBoss,
    hpValue,
    hpMax,
    tempHp,
    hpVisible,
    knockedOut,
    dead,
    deathSaves,
    playerCardHasHP,
    playerBossVerticalOffset,
    hasCardEffects,
    dragAllowed,
  };
}

export function buildClassicCardShell(
  entry,
  {
    groupKey,
    selectionItemIds,
    hpVisible,
    hpMax,
    knockedOut,
    dragAllowed,
    documentRef = globalThis.document,
  },
) {
  const card = classicDocument(documentRef).createElement("div");
  card.dataset.itemId = entry.id;
  card.dataset.initiative = String(entry.initiative || 0);
  card.dataset.groupCollapsed = entry.__groupCollapsed ? "1" : "0";
  card.dataset.groupKey = groupKey;
  card.dataset.trackerCard = "1";
  card.dataset.hpCanSee = hpVisible ? "1" : "0";
  card.__hpMode = entry?.hpDisclosure?.mode || (hpVisible ? "exact" : "hidden");
  card.dataset.hpVisible = hpVisible && hpMax > 0 ? "1" : "0";
  card.dataset.knockedOut = knockedOut ? "1" : "0";
  card.dataset.isEpicAction = entry.isEpicAction ? "1" : "0";
  card.__selectionItemIds = selectionItemIds;
  card.title = "Clic: seleziona token. Ctrl/Shift+clic: selezione multipla. Clic destro: azioni";
  card.style.cursor = selectionItemIds.length ? "pointer" : "default";
  card.setAttribute("draggable", dragAllowed ? "true" : "false");
  return card;
}

export function applyClassicCardFrame(
  card,
  faction,
  {
    isBoss,
    bossConfig,
    rgba,
    instaTransform,
    outlineW = 2,
    frameW = 4,
    rOuter = 12,
    rInner = 12,
    documentRef = globalThis.document,
  },
) {
  const document = classicDocument(documentRef);
  card.style.position = "relative";
  card.style.marginLeft = "20px";
  card.style.background = `linear-gradient(105deg, ${rgba(faction.base, .38)} 0%, ${rgba(faction.base, .16)} 58%, rgba(var(--obrt-raised-rgb, 31, 39, 51), .94) 100%)`;
  card.style.border = "none";
  card.style.borderRadius = `${rInner}px`;
  card.style.overflow = "visible";

  const outline = document.createElement("div");
  Object.assign(outline.style, {
    position: "absolute",
    inset: "0",
    border: `${outlineW}px solid ${rgba(faction.border, .72)}`,
    borderRadius: `${rOuter}px`,
    pointerEvents: "none",
    zIndex: "0",
  });

  const ringFill = document.createElement("div");
  Object.assign(ringFill.style, {
    position: "absolute",
    inset: `${outlineW}px`,
    border: `1px solid ${rgba(faction.base, .22)}`,
    background: "transparent",
    borderRadius: `${Math.max(0, rOuter - outlineW)}px`,
    pointerEvents: "none",
    zIndex: "0",
  });

  const ringHole = document.createElement("div");
  Object.assign(ringHole.style, {
    position: "absolute",
    inset: `${outlineW + frameW}px`,
    borderRadius: `${rInner}px`,
    background: "transparent",
    pointerEvents: "none",
    zIndex: "0",
  });

  const sheen = document.createElement("div");
  Object.assign(sheen.style, {
    position: "absolute",
    inset: `${outlineW}px`,
    background: "linear-gradient(135deg, rgba(255,255,255,.10), transparent 42%)",
    borderRadius: `${Math.max(0, rOuter - outlineW)}px`,
    pointerEvents: "none",
    zIndex: "0",
  });

  card.append(outline, ringFill, ringHole, sheen);
  const baseScale = isBoss ? (bossConfig?.scale ?? 1) : 1;
  const baseTransform = `translateZ(0) scale(${baseScale})`;
  if (card.dataset.zoomState !== "base") {
    instaTransform(card, baseTransform);
    card.dataset.zoomState = "base";
  }
  card.style.zIndex = isBoss ? String(bossConfig.zIndex) : "";

  return {
    outline,
    ringFill,
    ringHole,
    sheen,
  };
}
