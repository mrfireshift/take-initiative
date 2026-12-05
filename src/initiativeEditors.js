import { TEMP_HP_COLOR } from "./quickHpCore.js";
import { setIconContent } from "./iconGlyph.js";

export function parseInlineMath(input, baseValue) {
  const value = String(input || "").trim();
  if (value === "") return baseValue;
  const relative = /^([+\-])(\d+)$/.exec(value);
  if (relative) {
    const sign = relative[1] === "-" ? -1 : 1;
    const amount = parseInt(relative[2], 10);
    return Math.max(0, (baseValue || 0) + sign * amount);
  }
  const absolute = parseInt(value, 10);
  if (!Number.isNaN(absolute)) return Math.max(0, absolute);
  return baseValue;
}

export function normalizeSignedIntegerInput(value) {
  let normalized = String(value || "").replace(/\s+/g, "");
  normalized = normalized.replace(/(?!^)[+\-]/g, "");
  normalized = normalized.replace(/(?!^[+\-])\D+/g, "");
  return normalized;
}

export function normalizeInitiativeInput(value) {
  let normalized = String(value || "").replace(/[^\d-]/g, "");
  if (normalized.indexOf("-") > 0) {
    normalized = `-${normalized.replace(/-/g, "")}`;
  }
  return normalized;
}

export function bindClassicInitiativeEditor({
  badge,
  isEditable,
  armClickIgnore,
  beginEdit,
  readValue,
  editorReady,
  cleanupEdit,
  saveValue,
  afterCommit,
  afterCancel,
  isFillMode,
  finishFillMode,
  openFillNeighbor,
  commitAndOpenNeighbor,
  documentRef = globalThis.document,
  requestAnimationFrameRef = globalThis.requestAnimationFrame,
  setTimeoutRef = globalThis.setTimeout,
}) {
  if (!badge?.addEventListener) return badge;

  badge.addEventListener("pointerdown", async (event) => {
    if (!isEditable()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (badge.dataset.editing === "1") return;

    event.stopImmediatePropagation();
    event.preventDefault();
    armClickIgnore(350);
    const onPointerUp = () => {
      armClickIgnore(150);
      documentRef.removeEventListener("pointerup", onPointerUp, true);
    };
    documentRef.addEventListener("pointerup", onPointerUp, true);

    await beginEdit();

    const input = documentRef.createElement("input");
    input.type = "text";
    input.inputMode = "numeric";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.pattern = "-?\\d*";
    input.value = String(await readValue());
    setTimeoutRef(() => editorReady(), 0);

    Object.assign(input.style, {
      width: "100%",
      height: "100%",
      boxSizing: "border-box",
      margin: "0",
      padding: "0",
      border: "none",
      outline: "none",
      background: "transparent",
      color: "#fff",
      fontSize: "var(--obrt-fixed-md, 16px)",
      fontWeight: "700",
      textAlign: "center",
      lineHeight: "1",
      appearance: "none",
    });

    const old = badge.textContent;
    badge.textContent = "";
    badge.appendChild(input);
    badge.dataset.editing = "1";
    badge.dataset.initEditing = "1";

    const swallowFirstClick = (clickEvent) => {
      if (!badge.contains(clickEvent.target)) return;
      clickEvent.stopPropagation();
      clickEvent.preventDefault();
    };
    documentRef.addEventListener("click", swallowFirstClick, {
      capture: true,
      once: true,
    });

    input.addEventListener("wheel", (wheelEvent) => {
      wheelEvent.preventDefault();
    }, { passive: false });
    input.addEventListener("keydown", (keyEvent) => {
      if (keyEvent.key === "ArrowUp" || keyEvent.key === "ArrowDown") {
        keyEvent.preventDefault();
      }
    });
    input.addEventListener("input", () => {
      input.value = normalizeInitiativeInput(input.value);
    });
    input.addEventListener("pointerdown", (pointerEvent) => {
      pointerEvent.stopPropagation();
    });

    input.focus({ preventScroll: true });
    input.select();

    let committed = false;
    let tabbing = false;

    const cleanup = () => {
      delete badge.dataset.editing;
      delete badge.dataset.initEditing;
      cleanupEdit();
      delete badge.__commitFn;
      delete badge.__cancelFn;
    };

    const commit = async () => {
      if (committed) return;
      committed = true;
      const value = input.value.trim();
      try { badge.removeChild(input); } catch {}
      const normalized = value === ""
        ? old
        : String(Math.floor(Number(value) || 0));
      badge.textContent = normalized;
      // Unchanged (an empty field, the same number): nothing is written, so the token is not marked as typed by hand
      // (lot L19). The fill mode still moves on.
      if (normalized === String(old)) {
        cleanup();
        await afterCommit(normalized);
        return;
      }
      // A refused save puts the old value back and still closes the editor: left open, it stopped every full render
      // until the scene changed.
      let saved = false;
      try {
        await saveValue(normalized);
        saved = true;
      } catch (error) {
        badge.textContent = old;
        console.warn("[initiative] editor commit:", error?.message || error);
      } finally {
        cleanup();
      }
      if (saved) await afterCommit(normalized);
    };

    const cancel = async (options = {}) => {
      if (committed) return;
      committed = true;
      try { badge.removeChild(input); } catch {}
      badge.textContent = old;
      cleanup();
      await afterCancel(options);
    };

    badge.__commitFn = commit;
    badge.__cancelFn = cancel;

    const commitAndNavigate = async (goPrev = false) => {
      tabbing = true;
      try {
        await commitAndOpenNeighbor({ goPrev, commit });
      } finally {
        tabbing = false;
      }
    };

    input.addEventListener("keydown", async (keyEvent) => {
      if (keyEvent.key === "Enter") {
        keyEvent.preventDefault();
        if (keyEvent.ctrlKey || keyEvent.metaKey) {
          await commit();
          if (isFillMode()) await finishFillMode();
        } else if (isFillMode()) {
          await commit();
          await openFillNeighbor(keyEvent.shiftKey);
        } else {
          await commitAndNavigate(keyEvent.shiftKey);
        }
        return;
      }
      if (keyEvent.key === "Escape") {
        keyEvent.preventDefault();
        await cancel();
        return;
      }
      if (keyEvent.key === "Tab") {
        keyEvent.preventDefault();
        if (isFillMode()) {
          await commit();
          await openFillNeighbor(keyEvent.shiftKey);
        } else {
          await commitAndNavigate(keyEvent.shiftKey);
        }
      }
    });

    input.addEventListener("blur", () => {
      if (tabbing) return;
      requestAnimationFrameRef(() => {
        // Closed already by Invio, Tab, Esc or the next editor: a fill goes on from there.
        if (committed) return;
        // The focus went elsewhere (the map, a card's menu, a header button): the fill ends here as with Esc. Left on
        // with no editor open, it held every render of the tracker until the room was reloaded.
        void commit()
          .then(() => (isFillMode() ? finishFillMode() : undefined))
          .catch((error) => console.warn("[initiative] editor blur:", error?.message || error));
      });
    });
  });

  return badge;
}

// The width of an inline HP field for its value: 22 px for up to three characters, as before, wider for "-120" or
// "1200" (lot L20).
export function inlineHPInputWidth(value) {
  const length = String(value ?? "").length;
  return length <= 3 ? "22px" : `max(22px, ${length + 0.5}ch)`;
}

// The colour of the temporary hit points, as the cards show them (quickHpCore.js).
const TEMP_HP_FIELD_COLOR = TEMP_HP_COLOR;

export function bindClassicHPEditor({
  pill,
  itemId,
  snapshotHP,
  snapshotHPMax,
  hpFill,
  getEditingItemId,
  isCurrentEditor,
  isCurrentOperation = () => true,
  armClickIgnore,
  handoffEditor,
  beginEdit,
  readLiveValues,
  editorReady,
  cleanupEdit,
  syncRecoveredValues = null,
  onSaveError = () => {},
  parseRelativeDelta,
  setDeltaButtonActive,
  shouldIgnoreDocumentClick,
  formatHP,
  hpColorByPct,
  saveValues,
  afterCommit,
  commitAndOpenNeighbor,
  editableHPMax = true,
  readOnlyHPMaxTitle = "Il massimo segue i PF massimi del caster",
  // CAP-TEMP: a third field for the temporary hit points, out of the Tab order (T or a click reaches it).
  editableTempHp = false,
  snapshotTempHp = 0,
  documentRef = globalThis.document,
  requestAnimationFrameRef = globalThis.requestAnimationFrame,
  setTimeoutRef = globalThis.setTimeout,
}) {
  if (!pill?.addEventListener) return pill;

  const focusHalf = (clientX) => {
    const bounds = pill.getBoundingClientRect();
    let input = !editableHPMax
      ? pill.__iHP
      : (clientX - bounds.left) > (bounds.width / 2)
      ? pill.__iMax
      : pill.__iHP;
    // The temporary hit points follow the maximum: a click on them, or past them, edits them.
    const tempBounds = pill.__iTemp?.getBoundingClientRect?.();
    if (tempBounds && tempBounds.width > 0 && clientX >= tempBounds.left - 2) input = pill.__iTemp;
    input?.focus({ preventScroll: true });
    input?.select();
  };

  pill.addEventListener("pointerdown", async (event) => {
    event.stopImmediatePropagation();
    event.preventDefault();

    if (pill.dataset.hpEditing === "1" && isCurrentEditor()) {
      armClickIgnore(200);
      focusHalf(event.clientX);
      return;
    }

    const editingItemId = getEditingItemId();
    if (editingItemId && editingItemId !== itemId) {
      await handoffEditor();
      return;
    }

    armClickIgnore(350);
    const onPointerUp = () => {
      armClickIgnore(150);
      documentRef.removeEventListener("pointerup", onPointerUp, true);
    };
    documentRef.addEventListener("pointerup", onPointerUp, true);

    const swallowFirstClick = (clickEvent) => {
      if (!pill.contains(clickEvent.target)) return;
      clickEvent.stopPropagation();
      clickEvent.preventDefault();
    };
    documentRef.addEventListener("click", swallowFirstClick, {
      capture: true,
      once: true,
    });

    await beginEdit();
    if (!isCurrentOperation()) return;
    pill.dataset.hpEditing = "1";

    const card = pill.closest("[data-item-id]");
    const previousDraggable = card?.getAttribute("draggable") ?? null;
    card?.setAttribute("draggable", "false");

    const liveValues = await readLiveValues();
    const pillText = String(pill.textContent || "").trim();
    const pillMatch = /^(\d+)\s*\/\s*(\d+)(?:\s*\+\s*\d+)?$/.exec(pillText);
    const pillHP = pillMatch ? parseInt(pillMatch[1], 10) : null;
    const pillHPMax = pillMatch ? parseInt(pillMatch[2], 10) : null;
    const hp = liveValues?.hp ?? pillHP ??
      (Number.isFinite(snapshotHP) ? snapshotHP : 0);
    const hpMax = liveValues?.hpMax ?? pillHPMax ??
      (Number.isFinite(snapshotHPMax) ? snapshotHPMax : 0);

    const wrap = documentRef.createElement("div");
    wrap.style.display = "flex";
    wrap.style.alignItems = "center";
    wrap.style.gap = "4px";

    const hpInput = documentRef.createElement("input");
    const hpMaxInput = documentRef.createElement("input");
    const tempInput = editableTempHp ? documentRef.createElement("input") : null;
    const fields = tempInput ? [hpInput, hpMaxInput, tempInput] : [hpInput, hpMaxInput];
    for (const input of fields) {
      input.type = "text";
      input.inputMode = "numeric";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.pattern = "[+\\-]?\\d*";
      Object.assign(input.style, {
        width: "22px",
        border: "none",
        outline: "none",
        background: "transparent",
        color: "#fff",
        fontFamily: "inherit",
        fontSize: pill.style.fontSize || "var(--obrt-type-body, 12px)",
        fontWeight: pill.style.fontWeight || "700",
        lineHeight: pill.style.lineHeight || "13px",
        padding: "0",
        textAlign: "center",
      });
      input.addEventListener("wheel", (wheelEvent) => {
        wheelEvent.preventDefault();
      }, { passive: false });
      input.addEventListener("keydown", (keyEvent) => {
        if (keyEvent.key === "ArrowUp" || keyEvent.key === "ArrowDown") {
          keyEvent.preventDefault();
        }
      });
      input.addEventListener("input", () => {
        input.value = normalizeSignedIntegerInput(input.value);
        input.style.width = inlineHPInputWidth(input.value);
      });
      input.addEventListener("click", (clickEvent) => {
        clickEvent.stopPropagation();
      });
    }
    hpInput.value = String(Number.isFinite(hp) ? hp : 0);
    hpMaxInput.value = String(Number.isFinite(hpMax) ? hpMax : 0);
    const tempHp = Math.max(0, Math.floor(Number(liveValues?.tempHp ?? snapshotTempHp) || 0));
    if (tempInput) {
      tempInput.value = String(tempHp);
      tempInput.tabIndex = -1;
      tempInput.title = "PF temporanei (T): 8 li imposta, +3 aggiunge, -3 toglie, 0 li toglie";
      tempInput.setAttribute("aria-label", "PF temporanei");
      tempInput.dataset.hpTempField = "1";
      tempInput.style.color = TEMP_HP_FIELD_COLOR;
    }
    for (const input of fields) input.style.width = inlineHPInputWidth(input.value);

    let linkedHPMaxDelta = false;
    const syncLinkedHPMaxDelta = () => {
      if (!linkedHPMaxDelta) return;
      const relative = parseRelativeDelta(hpInput.value);
      hpMaxInput.value = relative === null
        ? String(hpMax)
        : hpInput.value.trim();
      hpMaxInput.style.width = inlineHPInputWidth(hpMaxInput.value);
    };
    const setLinkedHPMaxDelta = (enabled) => {
      linkedHPMaxDelta = !!enabled;
      pill.__linkedHPMaxDelta = linkedHPMaxDelta;
      setDeltaButtonActive(linkedHPMaxDelta);
      hpMaxInput.readOnly = !editableHPMax || linkedHPMaxDelta;
      hpMaxInput.style.opacity = linkedHPMaxDelta || !editableHPMax ? ".72" : "1";
      if (linkedHPMaxDelta) syncLinkedHPMaxDelta();
      else hpMaxInput.value = String(hpMax);
      hpMaxInput.style.width = inlineHPInputWidth(hpMaxInput.value);
    };
    hpInput.addEventListener("input", syncLinkedHPMaxDelta);

    for (const input of fields) {
      input.addEventListener("pointerdown", (pointerEvent) => {
        if (pill.dataset.hpEditing !== "1" || !isCurrentEditor()) return;
        pointerEvent.preventDefault();
        armClickIgnore(200);
        setTimeoutRef(() => {
          try {
            input.focus({ preventScroll: true });
            input.select();
          } catch {}
        }, 0);
      }, { capture: true });
    }

    const slash = documentRef.createElement("span");
    slash.textContent = "/";
    slash.style.opacity = ".8";
    slash.addEventListener("click", (clickEvent) => {
      clickEvent.stopPropagation();
    });

    const oldHTML = pill.innerHTML;
    pill.textContent = "";
    wrap.append(hpInput, slash, hpMaxInput);
    if (tempInput) {
      const plus = documentRef.createElement("span");
      setIconContent(plus, "plus.svg");
      plus.style.color = TEMP_HP_FIELD_COLOR;
      plus.addEventListener("click", (clickEvent) => {
        clickEvent.stopPropagation();
      });
      wrap.append(plus, tempInput);
    }
    pill.appendChild(wrap);
    pill.__iHP = hpInput;
    pill.__iMax = hpMaxInput;
    pill.__iTemp = tempInput;
    pill.__setLinkedHPMaxDelta = setLinkedHPMaxDelta;
    if (pill.dataset.hpOpenLinkedDelta === "1") {
      delete pill.dataset.hpOpenLinkedDelta;
      setLinkedHPMaxDelta(true);
    }

    focusHalf(event.clientX);
    setTimeoutRef(() => editorReady(), 0);

    let committed = false;
    let commit;

    const cleanup = () => {
      try {
        documentRef.removeEventListener("click", onDocumentClick, true);
      } catch {}
      cleanupEdit();
      delete pill.dataset.hpEditing;
      delete pill.__iHP;
      delete pill.__iMax;
      delete pill.__iTemp;
      delete pill.__setLinkedHPMaxDelta;
      delete pill.__linkedHPMaxDelta;
      delete pill.__commitFn;
      delete pill.__cancelFn;
      setDeltaButtonActive(false);
      if (card) {
        if (previousDraggable === null) card.removeAttribute("draggable");
        else card.setAttribute("draggable", previousDraggable);
      }
    };

    const applyProjection = (currentHP, currentHPMax, currentTempHp = tempHp) => {
      pill.innerHTML = formatHP(currentHP, currentHPMax, currentTempHp);
      const percentage = currentHPMax > 0
        ? Math.max(0, Math.min(1, currentHP / currentHPMax))
        : 0;
      if (hpFill?.style) {
        hpFill.style.width = `${percentage * 100}%`;
        hpFill.style.background = currentHPMax > 0 && currentHP <= 0
          ? "#475569"
          : hpColorByPct(percentage);
      }
    };

    const recoverProjection = async () => {
      if (!isCurrentOperation()) return;
      let liveValues = null;
      try {
        liveValues = await readLiveValues();
      } catch (error) {
        console.warn("[hp] editor recovery read:", error?.message || error);
      }
      if (!isCurrentOperation()) return;
      const recoveredHP = Number.isFinite(liveValues?.hp) ? liveValues.hp : hp;
      const recoveredHPMax = Number.isFinite(liveValues?.hpMax)
        ? liveValues.hpMax
        : hpMax;
      const recoveredTempHp = Number.isFinite(liveValues?.tempHp) ? liveValues.tempHp : tempHp;
      applyProjection(recoveredHP, recoveredHPMax, recoveredTempHp);
      if (typeof syncRecoveredValues === "function") {
        try {
          await syncRecoveredValues({
            hp: recoveredHP,
            hpMax: recoveredHPMax,
            tempHp: recoveredTempHp,
          });
        } catch (error) {
          console.warn("[hp] editor recovery visuals:", error?.message || error);
        }
      }
    };

    commit = async () => {
      if (committed) return;
      committed = true;

      if (!isCurrentOperation()) {
        cleanup();
        return false;
      }

      const hpText = hpInput.value.trim();
      const hpMaxText = hpMaxInput.value.trim();
      let nextHP = parseInlineMath(hpText, hp);
      let nextHPMax = parseInlineMath(hpMaxText, hpMax);
      const hpDelta = parseRelativeDelta(hpText);
      const hpMaxWasInvalid = !Number.isFinite(hpMax) || hpMax <= 0;
      const singleAbsoluteHP = /^\d+$/.test(hpText);
      if (hpMaxWasInvalid &&
          singleAbsoluteHP &&
          hpMaxText === String(hpMax)) {
        nextHPMax = nextHP;
      }

      // CAP-TEMP: the temporary hit points of their field; a damage typed in the HP ("-7") takes them first, unless
      // the field was changed too (the GM says them) or the maximum follows the HP (a recalibration, no damage).
      let nextTempHp = null;
      let tempHpCause = null;
      if (tempInput) {
        nextTempHp = parseInlineMath(tempInput.value.trim(), tempHp);
        if (hpDelta !== null && hpDelta < 0 && !linkedHPMaxDelta && nextTempHp === tempHp && tempHp > 0) {
          const absorbed = Math.min(tempHp, -hpDelta);
          nextTempHp = tempHp - absorbed;
          nextHP = Math.max(0, hp + hpDelta + absorbed);
          tempHpCause = "damage";
        }
      }

      applyProjection(nextHP, nextHPMax, nextTempHp ?? tempHp);

      const recalibratesMax = linkedHPMaxDelta && hpDelta !== null;
      const concentrationDamage = hpDelta !== null && hpDelta < 0
        ? Math.abs(hpDelta)
        : Math.max(0, hp - nextHP);
      // baseHP/baseHPMax are the values the editor opened on (live when it could read them): the save checks the
      // token against them, not against the card snapshot that may predate a change made by another client.
      // A field the token does not have yet (a token just imported, shown 0/0) has no base: no check, the first
      // values are written. The 0 of the pill would expect a value the token lacks, and the save was refused.
      const result = {
        nextHP,
        nextHPMax,
        ...(tempInput ? { nextTempHp } : {}),
        ...(tempHpCause ? { tempHpCause } : {}),
        recalibratesMax,
        concentrationDamage,
        baseHP: Number.isFinite(liveValues?.hp) ? liveValues.hp : null,
        baseHPMax: Number.isFinite(liveValues?.hpMax) ? liveValues.hpMax : null,
      };
      let saved = false;
      try {
        await saveValues(result);
        saved = true;
      } catch (error) {
        console.warn("[hp] editor commit:", error?.message || error);
        await recoverProjection();
        // It went back to the old value without a word (lot L19).
        try { onSaveError(error); } catch {}
      } finally {
        cleanup();
      }
      if (!saved || !isCurrentOperation()) return false;
      await afterCommit(result);
      return true;
    };

    const cancel = () => {
      if (committed) return;
      committed = true;
      pill.innerHTML = oldHTML;
      cleanup();
    };

    const onDocumentClick = async (clickEvent) => {
      if (shouldIgnoreDocumentClick()) return;
      if (pill.contains(clickEvent.target)) return;
      await commit();
    };
    documentRef.addEventListener("click", onDocumentClick, true);

    pill.__commitFn = commit;
    pill.__cancelFn = cancel;

    wrap.addEventListener("focusout", () => {
      setTimeoutRef(async () => {
        if (!pill.contains(documentRef.activeElement)) await commit();
      }, 0);
    });

    const commitAndNavigate = (goPrev = false) =>
      commitAndOpenNeighbor({ goPrev, commit });

    const focusTempField = (keyEvent) => {
      if (!tempInput || String(keyEvent.key).toLowerCase() !== "t") return false;
      keyEvent.preventDefault();
      tempInput.focus({ preventScroll: true });
      tempInput.select();
      return true;
    };

    hpInput.addEventListener("keydown", async (keyEvent) => {
      if (focusTempField(keyEvent)) return;
      if (keyEvent.key === "Enter") {
        keyEvent.preventDefault();
        if (keyEvent.altKey) setLinkedHPMaxDelta(true);
        await commit();
        return;
      }
      if (keyEvent.key === "Escape") {
        keyEvent.preventDefault();
        cancel();
        return;
      }
      if (keyEvent.key === "Tab") {
        keyEvent.preventDefault();
        if (keyEvent.shiftKey) await commitAndNavigate(true);
        else if (!editableHPMax) await commit();
        else {
          hpMaxInput.focus({ preventScroll: true });
          hpMaxInput.select();
        }
      }
    });

    hpMaxInput.addEventListener("keydown", async (keyEvent) => {
      if (focusTempField(keyEvent)) return;
      if (keyEvent.key === "Enter") {
        keyEvent.preventDefault();
        await commit();
        return;
      }
      if (keyEvent.key === "Escape") {
        keyEvent.preventDefault();
        cancel();
        return;
      }
      if (keyEvent.key === "Tab") {
        keyEvent.preventDefault();
        if (keyEvent.shiftKey) {
          hpInput.focus({ preventScroll: true });
          hpInput.select();
        } else {
          await commitAndNavigate(false);
        }
      }
    });

    // The temporary hit points: Tab goes on to the next card as from the maximum, Shift+Tab back to the maximum.
    tempInput?.addEventListener("keydown", async (keyEvent) => {
      if (keyEvent.key === "Enter") {
        keyEvent.preventDefault();
        await commit();
        return;
      }
      if (keyEvent.key === "Escape") {
        keyEvent.preventDefault();
        cancel();
        return;
      }
      if (keyEvent.key === "Tab") {
        keyEvent.preventDefault();
        if (keyEvent.shiftKey) {
          const back = editableHPMax ? hpMaxInput : hpInput;
          back.focus({ preventScroll: true });
          back.select();
        } else {
          await commitAndNavigate(false);
        }
      }
    });

    if (!editableHPMax) {
      hpMaxInput.readOnly = true;
      hpMaxInput.tabIndex = -1;
      hpMaxInput.title = readOnlyHPMaxTitle;
      hpMaxInput.style.opacity = ".72";
    }
  });

  return pill;
}

export function bindGroupHPDeltaEditor({
  button,
  card,
  armClickIgnore,
  closeEditors,
  parseRelativeDelta,
  applyDelta,
  onError = () => {},
  documentRef = globalThis.document,
  requestAnimationFrameRef = globalThis.requestAnimationFrame,
}) {
  if (!button?.addEventListener) return button;

  button.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
    event.preventDefault();
    armClickIgnore(350);
  });

  button.addEventListener("click", async (event) => {
    event.stopPropagation();
    event.preventDefault();
    armClickIgnore(350);
    await closeEditors();

    const input = documentRef.createElement("input");
    input.type = "text";
    input.inputMode = "numeric";
    input.placeholder = "+/-";
    input.pattern = "[+\\-]?\\d*";
    input.dataset.groupHpDeltaEditor = "1";
    Object.assign(input.style, {
      width: "52px",
      height: "20px",
      boxSizing: "border-box",
      padding: "0 4px",
      borderRadius: "999px",
      border: "1px solid rgba(251,191,36,.82)",
      outline: "none",
      background: "rgba(245,158,11,.42)",
      color: "#fff",
      fontSize: "var(--obrt-type-body, 12px)",
      fontWeight: "700",
      textAlign: "center",
      boxShadow: "0 1px 3px rgba(0,0,0,.35)",
    });

    const previousDraggable = card.getAttribute("draggable");
    card.setAttribute("draggable", "false");
    button.replaceWith(input);

    let finished = false;
    const restore = () => {
      if (input.isConnected) input.replaceWith(button);
      if (previousDraggable === null) card.removeAttribute("draggable");
      else card.setAttribute("draggable", previousDraggable);
    };
    const cancel = () => {
      if (finished) return;
      finished = true;
      restore();
    };
    const commit = async () => {
      if (finished) return;
      const delta = parseRelativeDelta(input.value);
      if (delta === null || delta === 0) {
        cancel();
        return;
      }
      finished = true;
      input.disabled = true;
      try {
        await applyDelta(delta);
      } catch (error) {
        onError(error);
      } finally {
        restore();
      }
    };

    input.addEventListener("pointerdown", (inputEvent) => {
      inputEvent.stopPropagation();
    });
    input.addEventListener("click", (inputEvent) => {
      inputEvent.stopPropagation();
    });
    input.addEventListener("input", () => {
      input.value = normalizeSignedIntegerInput(input.value);
    });
    input.addEventListener("keydown", (keyEvent) => {
      if (keyEvent.key === "Enter") {
        keyEvent.preventDefault();
        void commit();
      } else if (keyEvent.key === "Escape") {
        keyEvent.preventDefault();
        cancel();
      }
    });
    input.addEventListener("blur", () => void commit());
    requestAnimationFrameRef(() => {
      input.focus({ preventScroll: true });
      input.select();
    });
  });

  return button;
}

// Fired on the card (it bubbles to the tracker) when an inline rename closes, saved or not.
export const TRACKER_RENAME_FINISHED_EVENT = "tbp-tracker-rename-finished";

export function enableInlineNameEditor({
  card,
  trigger,
  getOriginalName,
  dragAllowed,
  buildInput,
  saveName,
  restoreName,
  onError = () => {},
  stopInputDblclick = false,
}) {
  trigger.addEventListener("dblclick", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (card.dataset.renaming === "1") return;

    const originalName = String(getOriginalName() || "").trim();
    const input = buildInput(originalName);
    card.dataset.renaming = "1";
    card.draggable = false;
    trigger.replaceWith(input);
    input.focus();
    input.select();

    let finished = false;
    const finish = async (save) => {
      if (finished) return;
      finished = true;
      const nextName = input.value.trim();
      let displayedName = originalName;
      if (save && nextName && nextName !== originalName) {
        try {
          await saveName(nextName);
          displayedName = nextName;
        } catch (error) {
          onError(error);
        }
      }
      restoreName(displayedName);
      if (input.isConnected) input.replaceWith(trigger);
      delete card.dataset.renaming;
      card.draggable = dragAllowed;
      if (typeof CustomEvent === "function") {
        card.dispatchEvent?.(new CustomEvent(TRACKER_RENAME_FINISHED_EVENT, { bubbles: true }));
      }
    };

    input.addEventListener("pointerdown", (inputEvent) => inputEvent.stopPropagation());
    input.addEventListener("click", (inputEvent) => inputEvent.stopPropagation());
    if (stopInputDblclick) {
      input.addEventListener("dblclick", (inputEvent) => inputEvent.stopPropagation());
    }
    input.addEventListener("keydown", (inputEvent) => {
      if (inputEvent.key === "Enter") {
        inputEvent.preventDefault();
        void finish(true);
      } else if (inputEvent.key === "Escape") {
        inputEvent.preventDefault();
        void finish(false);
      }
    });
    input.addEventListener("blur", () => void finish(true));
  });
}

export function enableClassicCardRename({
  card,
  name,
  nameLabel,
  getOriginalName,
  borderColor,
  dragAllowed,
  saveName,
  onError = () => {},
  documentRef = globalThis.document,
}) {
  // The full name first: on a truncated name the tooltip is the only place to read it.
  nameLabel.title = `${String(nameLabel.textContent || "").trim()}\nDoppio clic per rinominare il token`.trim();
  nameLabel.style.cursor = "text";
  enableInlineNameEditor({
    card,
    trigger: nameLabel,
    getOriginalName,
    dragAllowed,
    buildInput: (originalName) => {
      const input = documentRef.createElement("input");
      input.type = "text";
      input.value = originalName;
      input.maxLength = 120;
      input.autocomplete = "off";
      input.spellcheck = false;
      input.dataset.cardSelectionIgnore = "1";
      Object.assign(input.style, {
        flex: "1 1 auto",
        minWidth: "0",
        height: "28px",
        padding: "2px 7px",
        border: `1px solid ${borderColor}`,
        borderRadius: "7px",
        background: "rgba(var(--obrt-ground-rgb, 5, 9, 15), .96)",
        color: "#fff",
        font: "inherit",
        fontSize: "var(--obrt-type-card-title, 14px)",
        fontWeight: "700",
        outline: "none",
      });
      return input;
    },
    saveName,
    restoreName: (displayedName) => {
      nameLabel.textContent = displayedName;
      name.title = displayedName;
    },
    onError,
  });
}
