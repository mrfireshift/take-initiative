// DOM helpers for the ludic, compact PC attack console.
// Safe under headless Node tests (FakeNode without createElementNS or Event).
import { setIconContent } from "./iconGlyph.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(doc, tag, attrs = {}, children = []) {
  if (typeof doc?.createElementNS !== "function") {
    const fallback = doc.createElement("span");
    fallback.setAttribute?.("aria-hidden", "true");
    return fallback;
  }
  const el = doc.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  for (const child of children) el.appendChild(child);
  return el;
}

export function createAttackGlyph(kind, doc = globalThis.document) {
  const attrs = { viewBox: "0 0 24 24", class: "ti-atk-svg", "aria-hidden": "true", focusable: "false" };
  if (kind === "ranged") {
    return svgEl(doc, "svg", attrs, [
      svgEl(doc, "path", { d: "M5 5 C14 5 19 10 19 19" }),
      svgEl(doc, "path", { d: "M5 5 L19 19", "stroke-width": "1.5", opacity: "0.8" }),
      svgEl(doc, "path", { d: "M4 20 L20 4" }),
      svgEl(doc, "path", { d: "M15 4 H20 V9" }),
    ]);
  }
  if (kind === "magic") {
    return svgEl(doc, "svg", attrs, [
      svgEl(doc, "path", { d: "M12 2 l2.1 6.2 L20 10.5 l-5.9 2.1 L12 19 l-2.1-6.4 L4 10.5 l5.9-2.3 Z" }),
      svgEl(doc, "path", { d: "M19 3 v3 M17.5 4.5 h3" }),
    ]);
  }
  return svgEl(doc, "svg", attrs, [
    svgEl(doc, "path", { d: "M14.5 17.5 3 6V3h3l11.5 11.5" }),
    svgEl(doc, "path", { d: "m13 19 6-6" }),
    svgEl(doc, "path", { d: "m16 16 4 4" }),
    svgEl(doc, "path", { d: "m19 21 2-2" }),
  ]);
}

export function createAttackBadge(kind, doc = globalThis.document) {
  const badge = doc.createElement("span");
  badge.className = "atk-badge-ic";
  badge.dataset.kind = kind || "melee";
  badge.setAttribute?.("aria-hidden", "true");
  badge.append(createAttackGlyph(kind, doc));
  return badge;
}

function createShieldSvg(warn, doc) {
  return svgEl(doc, "svg", { viewBox: "0 0 36 38", "aria-hidden": "true", focusable: "false" }, [
    svgEl(doc, "path", {
      d: "M18 2 L32 6.8 V17.5 C32 26.5 25.5 32.5 18 36 C10.5 32.5 4 26.5 4 17.5 V6.8 Z",
      fill: warn ? "rgba(161,98,7,0.42)" : "rgba(255,255,255,0.12)",
      stroke: warn ? "#fbbf24" : "currentColor",
      "stroke-width": "2",
      "stroke-linejoin": "round",
    }),
  ]);
}

function createD20Svg(tone, doc) {
  const fill = tone === "adv" ? "rgba(34,197,94,0.26)" : tone === "dis" ? "rgba(239,68,68,0.26)" : "rgba(109,40,217,0.38)";
  const stroke = tone === "adv" ? "#4ade80" : tone === "dis" ? "#f87171" : tone === "nat20" ? "#fbbf24" : "#a78bfa";
  return svgEl(doc, "svg", { viewBox: "0 0 40 38", "aria-hidden": "true", focusable: "false" }, [
    svgEl(doc, "polygon", {
      points: "20,2 36,11 36,27 20,36 4,27 4,11",
      fill,
      stroke,
      "stroke-width": "1.9",
      "stroke-linejoin": "round",
    }),
    svgEl(doc, "polygon", {
      points: "20,6 31,24 9,24",
      fill: "rgba(255,255,255,0.08)",
      stroke: "rgba(255,255,255,0.32)",
      "stroke-width": "1",
      "stroke-linejoin": "round",
    }),
  ]);
}

export function createHoverTipController(tipEl, doc = globalThis.document) {
  let timer = null;
  let activeAnchor = null;

  const hide = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    activeAnchor = null;
    if (tipEl) tipEl.hidden = true;
  };

  const position = (anchor) => {
    if (!tipEl || !anchor?.getBoundingClientRect) return;
    const rect = anchor.getBoundingClientRect();
    const vw = doc?.documentElement?.clientWidth || globalThis.innerWidth || 380;
    const vh = doc?.documentElement?.clientHeight || globalThis.innerHeight || 560;
    tipEl.style.left = "0px";
    tipEl.style.top = "0px";
    const tipRect = tipEl.getBoundingClientRect?.() || { width: 230, height: 64 };
    const left = Math.max(8, Math.min(vw - tipRect.width - 8, rect.right - tipRect.width));
    const below = rect.bottom + 6;
    const top = below + tipRect.height <= vh - 8 ? below : Math.max(8, rect.top - tipRect.height - 6);
    tipEl.style.left = `${Math.round(left)}px`;
    tipEl.style.top = `${Math.round(top)}px`;
  };

  const showNow = (anchor, lines, tone = "") => {
    if (!tipEl || !Array.isArray(lines) || !lines.length) { hide(); return; }
    activeAnchor = anchor;
    tipEl.dataset.tone = tone || "";
    tipEl.replaceChildren(...lines.map((entry) => {
      const p = doc.createElement("span");
      p.className = `t4-tip-line${entry.bold ? " bold" : ""}${entry.tone ? ` tone-${entry.tone}` : ""}`;
      p.textContent = entry.text;
      return p;
    }));
    tipEl.hidden = false;
    position(anchor);
  };

  const bind = (anchor, lines, tone = "") => {
    if (!anchor || !Array.isArray(lines) || !lines.length) return;
    const plain = lines.map((l) => l.text).join("\n");
    anchor.title = plain;
    if (!tipEl) return;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => showNow(anchor, lines, tone), 110);
    };
    anchor.addEventListener?.("mouseenter", schedule);
    anchor.addEventListener?.("focus", () => showNow(anchor, lines, tone));
    anchor.addEventListener?.("mouseleave", hide);
    anchor.addEventListener?.("blur", hide);
  };

  return { bind, hide, isShowing: () => !!activeAnchor && !tipEl?.hidden };
}

export function renderT4Pill(box, model, hoverTip, doc = globalThis.document) {
  if (!box) return;
  hoverTip?.hide?.();
  if (!model) {
    box.hidden = true;
    box.replaceChildren();
    return;
  }
  box.hidden = false;
  box.dataset.mode = model.mode;

  if (model.mode === "attack") {
    const shield = doc.createElement("span");
    shield.className = "t4-shield";
    shield.tabIndex = 0;
    shield.setAttribute?.("role", "note");
    shield.setAttribute?.("aria-label", model.shieldLines.map((l) => l.text).join(". "));
    shield.append(createShieldSvg(model.hasAcWarning, doc));
    const acVal = doc.createElement("span");
    acVal.className = "t4-shield-val";
    acVal.textContent = model.acText;
    shield.append(acVal);
    if (model.extraAc > 0) {
      const sup = doc.createElement("i");
      sup.className = "t4-shield-sup";
      sup.textContent = `+${model.extraAc}`;
      shield.append(sup);
    }
    hoverTip?.bind(shield, model.shieldLines, model.hasAcWarning ? "warn" : "");

    const parts = [shield];
    if (model.needShort) {
      const sep = doc.createElement("span");
      sep.className = "t4-sep";
      sep.setAttribute?.("aria-hidden", "true");
      const die = doc.createElement("span");
      die.className = `t4-d20${model.advantageState !== "none" ? ` is-${model.advantageState}` : ""}${model.isNat20Only ? " is-nat20" : ""}`;
      die.tabIndex = 0;
      die.setAttribute?.("role", "note");
      die.setAttribute?.("aria-label", model.dieLines.map((l) => l.text).join(". "));
      const tone = model.advantageState !== "none" ? model.advantageState : model.isNat20Only ? "nat20" : "";
      die.append(createD20Svg(tone, doc));
      const dVal = doc.createElement("span");
      dVal.className = "t4-d20-val";
      dVal.textContent = model.needShort;
      die.append(dVal);
      if (model.advantageState !== "none") {
        const sup = doc.createElement("i");
        sup.className = `t4-d20-sup is-${model.advantageState}`;
        sup.setAttribute?.("aria-hidden", "true");
        die.append(sup);
      }
      hoverTip?.bind(die, model.dieLines, model.advantageState);
      parts.push(sep, die);
    }
    box.replaceChildren(...parts);
    return;
  }

  // Save mode: [ DES +2 · ⬡ 13+ ]
  const wrap = doc.createElement("span");
  wrap.className = "t4-save-wrap";
  wrap.tabIndex = 0;
  wrap.setAttribute?.("role", "note");
  wrap.setAttribute?.("aria-label", model.saveLines.map((l) => l.text).join(". "));
  const ab = doc.createElement("span");
  ab.className = "t4-save-ab";
  ab.textContent = model.abilityShort;
  const bn = doc.createElement("span");
  bn.className = "t4-save-bonus";
  bn.textContent = model.bonusText;
  wrap.append(ab, bn);
  if (model.needShort) {
    const dot = doc.createElement("span");
    dot.className = "t4-save-dot";
    dot.textContent = "·";
    const die = doc.createElement("span");
    die.className = "t4-d20 is-mini";
    die.append(createD20Svg("", doc));
    const dVal = doc.createElement("span");
    dVal.className = "t4-d20-val";
    dVal.textContent = model.needShort;
    die.append(dVal);
    wrap.append(dot, die);
  }
  hoverTip?.bind(wrap, model.saveLines, "");
  box.replaceChildren(wrap);
}

export function wrapAmountStepper(input, doc = globalThis.document) {
  if (!input) return input;
  const wrap = doc.createElement("span");
  wrap.className = "amount-stepper";

  const stepBy = (delta) => {
    if (input.disabled || input.readOnly) return;
    const min = input.min !== "" && input.min !== undefined && Number.isFinite(Number(input.min)) ? Number(input.min) : 0;
    const max = input.max !== "" && input.max !== undefined && Number.isFinite(Number(input.max)) ? Number(input.max) : Infinity;
    const current = input.value === "" ? (delta > 0 ? Math.max(0, min - 1) : min) : Number(input.value);
    const next = Math.max(min, Math.min(max, (Number.isFinite(current) ? current : min) + delta));
    input.value = String(next);
    if (typeof input.emit === "function") {
      input.emit("input");
    } else if (typeof input.dispatchEvent === "function" && typeof Event === "function") {
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  };

  const dec = setIconContent(doc.createElement("button"), "minus.svg");
  dec.type = "button";
  dec.className = "stepper-btn";
  dec.tabIndex = -1;
  dec.setAttribute?.("aria-label", "Diminuisci di 1");
  dec.addEventListener?.("click", () => stepBy(-1));

  const inc = setIconContent(doc.createElement("button"), "plus.svg");
  inc.type = "button";
  inc.className = "stepper-btn";
  inc.tabIndex = -1;
  inc.setAttribute?.("aria-label", "Aumenta di 1");
  inc.addEventListener?.("click", () => stepBy(1));

  wrap.append(dec, input, inc);
  return wrap;
}

export function createTargetHpBar(hpState, doc = globalThis.document) {
  if (!hpState) return null;
  const track = doc.createElement("span");
  track.className = "target-hp-bar";
  track.setAttribute?.("aria-hidden", "true");
  const fill = doc.createElement("i");
  fill.dataset.tone = hpState.tone;
  fill.style && (fill.style.width = `${hpState.pct}%`);
  track.append(fill);
  return track;
}

export function createDeltaHpBar(deltaState, doc = globalThis.document) {
  if (!deltaState) return null;
  const track = doc.createElement("span");
  track.className = "hp-mini-track";
  track.setAttribute?.("aria-hidden", "true");
  if (deltaState.keepPct > 0) {
    const keep = doc.createElement("i");
    keep.className = "hp-mini-keep";
    keep.dataset.tone = deltaState.tone;
    keep.style && (keep.style.width = `${deltaState.keepPct}%`);
    track.append(keep);
  }
  if (deltaState.lossPct > 0) {
    const loss = doc.createElement("i");
    loss.className = "hp-mini-loss";
    loss.style && (loss.style.width = `${deltaState.lossPct}%`);
    track.append(loss);
  }
  return track;
}

export function createSlotGems(states, label, doc = globalThis.document, options = {}) {
  if (!Array.isArray(states) || !states.length) return null;
  const { pact = false, interactive = false, disabled = false, poolId = "", levelLabel = "", onPick = null, hoverTip = null } = options || {};
  const wrap = doc.createElement("span");
  wrap.className = "slot-gems";
  if (pact) wrap.dataset.pact = "true";
  if (interactive) {
    wrap.dataset.interactive = "true";
    wrap.setAttribute?.("role", "group");
    wrap.setAttribute?.("aria-label", levelLabel ? `Slot ${levelLabel}: ${label || ""}`.trim() : "Slot incantesimo");
  } else {
    wrap.setAttribute?.("aria-hidden", "true");
  }

  const current = states.filter(Boolean).length;
  const maximum = states.length;
  const buttons = [];

  const clearPreview = () => {
    for (const btn of buttons) {
      if (btn.dataset) delete btn.dataset.preview;
    }
  };
  const applyPreview = (hoveredIndex) => {
    clearPreview();
    if (disabled) return;
    const isFilled = hoveredIndex < current;
    for (let j = 0; j < buttons.length; j += 1) {
      if (isFilled && j >= hoveredIndex && j < current) {
        buttons[j].dataset.preview = "drain";
      } else if (!isFilled && j >= current && j <= hoveredIndex) {
        buttons[j].dataset.preview = "fill";
      }
    }
  };

  for (let i = 0; i < states.length; i += 1) {
    const on = states[i];
    if (interactive) {
      const btn = doc.createElement("span");
      btn.className = "slot-gem-btn";
      btn.setAttribute?.("role", "button");
      btn.setAttribute?.("tabindex", disabled ? "-1" : "0");
      btn.dataset.available = on ? "1" : "0";
      btn.dataset.slotIndex = String(i);
      if (poolId) btn.dataset.slotPool = poolId;
      if (pact) btn.dataset.pact = "true";
      if (disabled) btn.dataset.disabled = "true";
      const next = on ? i : i + 1;
      const actionLine = on ? `Spendi a ${next}/${maximum}` : `Ripristina a ${next}/${maximum}`;
      const subLine = on ? "Clicca per spendere" : "Clicca per ripristinare";
      btn.setAttribute?.("aria-label", `${levelLabel ? `${levelLabel} · ` : ""}${actionLine}`);
      const gem = doc.createElement("i");
      gem.className = on ? "slot-gem" : "slot-gem off";
      if (pact) gem.dataset.pact = "true";
      btn.append(gem);
      const trigger = (event) => {
        event?.stopPropagation?.();
        if (disabled || typeof onPick !== "function") return;
        hoverTip?.hide?.();
        onPick(i, next);
      };
      btn.addEventListener?.("click", trigger);
      btn.addEventListener?.("keydown", (event) => {
        if (event?.key === "Enter" || event?.key === " ") {
          event.preventDefault?.();
          trigger(event);
        }
      });
      btn.addEventListener?.("mouseenter", () => applyPreview(i));
      btn.addEventListener?.("mouseleave", clearPreview);
      btn.addEventListener?.("focus", () => applyPreview(i));
      btn.addEventListener?.("blur", clearPreview);
      if (hoverTip && !disabled) {
        hoverTip.bind(btn, [
          { text: levelLabel ? `${levelLabel} · ${actionLine}` : actionLine, bold: true },
          { text: subLine, tone: "muted" },
        ], on ? "warn" : "");
      } else {
        btn.title = `${actionLine} (${subLine.toLowerCase()})`;
      }
      buttons.push(btn);
      wrap.append(btn);
    } else {
      const gem = doc.createElement("i");
      gem.className = on ? "slot-gem" : "slot-gem off";
      if (pact) gem.dataset.pact = "true";
      wrap.append(gem);
    }
  }
  if (label) {
    const num = doc.createElement("span");
    num.className = "slot-gems-num";
    if (pact) num.dataset.pact = "true";
    num.textContent = label;
    wrap.append(num);
  }
  return wrap;
}

export function createResourcePips(states, doc = globalThis.document) {
  if (!Array.isArray(states) || !states.length) return null;
  const wrap = doc.createElement("span");
  wrap.className = "resource-pips";
  wrap.setAttribute?.("aria-hidden", "true");
  for (const on of states) {
    const pip = doc.createElement("i");
    pip.className = on ? "resource-pip" : "resource-pip off";
    wrap.append(pip);
  }
  return wrap;
}
