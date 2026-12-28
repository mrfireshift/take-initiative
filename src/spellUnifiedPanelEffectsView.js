import {
  createButton,
  createField,
  createNode,
} from "./spellUnifiedPanelDom.js";
import { rollMetamagicControl } from "./metamagicControl.js";
import { spellColorFor } from "./spellColorCore.js";
import { renderSharedHpControls } from "./sharedHpControls.js";

export function renderActiveSpellSection(documentRef, model, callbacks = {}) {
  const active = model.active;
  if (!active.visible) return null;
  const section = createNode(documentRef, "section", {
    className: "unified-section unified-active",
    attributes: { "aria-labelledby": "unified-active-heading" },
  });
  section.append(createNode(documentRef, "div", {
    className: "unified-section__heading",
    children: [
      createNode(documentRef, "h2", {
        id: "unified-active-heading",
        text: "Incantesimi attivi sul campo",
      }),
      createNode(documentRef, "span", {
        className: "unified-section__eyebrow",
        text: String(active.overview?.length || 0),
      }),
    ],
  }));
  const list = createNode(documentRef, "div", {
    className: "unified-action-list",
    attributes: { role: "group", "aria-label": "Azioni attive" },
  });
  const persistentKindLabels = {
    zone: "Zona",
    aura: "Aura",
    "board-token": "Pedina",
  };
  const persistentStateLabels = {
    present: "presente",
    "scene-item-missing": "elemento in mappa mancante",
    "lifecycle-missing": "dati dell'incantesimo mancanti",
    orphaned: "da controllare",
  };
  const triggerTypeLabels = {
    "turn-start": "Inizio turno",
    "turn-end": "Fine turno",
    damage: "Dopo il danno",
    enter: "Ingresso nell'area",
    leave: "Uscita dall'area",
  };
  const triggerResolutionLabels = {
    save: "TS",
    "save-area": "TS area",
    "manual-damage": "Danno manuale",
    "manual-heal": "Cura manuale",
    consume: "Chiusura",
  };
  for (const [index, overview] of (active.overview || []).entries()) {
    const persistent = overview.persistent;
    const spellColor = spellColorFor(overview.name || overview.spellId);

    const headerChildren = [
      createNode(documentRef, "strong", {
        className: "unified-active-overview__name",
        text: overview.name,
      }),
    ];
    if (overview.concentrating) {
      headerChildren.push(createNode(documentRef, "span", {
        className: "unified-catalog-concentration-badge",
        text: "C",
        attributes: { title: "Concentrazione" },
        style: {
          background: spellColor.solid,
          borderColor: spellColor.border,
        },
      }));
    }
    if (persistent?.kind && persistentKindLabels[persistent.kind]) {
      headerChildren.push(createNode(documentRef, "span", {
        className: "unified-active-pill",
        text: persistentKindLabels[persistent.kind],
      }));
    }
    if (persistent?.state && persistent.state !== "present") {
      headerChildren.push(createNode(documentRef, "span", {
        className: "unified-active-pill unified-active-pill--warn",
        text: persistentStateLabels[persistent.state] || "da controllare",
      }));
    }

    const header = createNode(documentRef, "div", {
      className: "unified-active-overview__header",
      children: [
        createNode(documentRef, "div", {
          className: "unified-active-overview__identity",
          children: headerChildren,
        }),
      ],
    });

    const blink = overview?.context?.spellId === "blink";
    if (overview.terminable && !blink) {
      const terminal = overview?.context?.terminalResolution;
      const terminate = createButton(documentRef, {
        label: terminal ? "Detona" : "Termina",
        className: "unified-terminate-button",
        disabled: overview.terminating === true,
        attributes: {
          title: terminal ? `Detona ${overview.name}` : `Termina ${overview.name}`,
          "data-terminate-instance": overview.instanceId,
        },
      });
      terminate.addEventListener("click", () => callbacks.onActiveTerminate?.(overview));
      header.append(terminate);
    }

    const targetLabel = overview.targetNames?.length
      ? overview.targetNames.join(", ")
      : "";
    const details = [
      overview.casterName ? `Caster: ${overview.casterName}` : "",
      targetLabel ? `${overview.prepared ? "Preparato su" : "Bersagli"}: ${targetLabel}` : (overview.prepared ? "Preparato" : ""),
      ...(Array.isArray(overview?.summaryParts)
        ? overview.summaryParts.map((part) => String(part?.label || "").trim()).filter(Boolean)
        : []),
      overview.semanticDetail || "",
      overview.durationLabel ? `Durata: ${overview.durationLabel}` : "",
      overview.tokenLabel || "",
    ].filter(Boolean);

    const item = createNode(documentRef, "article", {
      className: "unified-active-overview",
      attributes: { "data-active-overview-index": index },
      children: [
        header,
        createNode(documentRef, "span", {
          className: "unified-field__hint",
          text: details.join(" · "),
        }),
      ],
    });

    if (overview.actionLabels?.length && !overview.actions?.length) {
      item.append(createNode(documentRef, "span", {
        className: "unified-active-overview__actions",
        text: `Azioni: ${overview.actionLabels.join(", ")}`,
      }));
    }
    if (overview.actions?.length) {
      const actionList = createNode(documentRef, "div", {
        className: "unified-active-overview__action-list",
        attributes: { role: "group", "aria-label": `Azioni di ${overview.name}` },
      });
      for (const action of overview.actions) {
        const actionId = String(action?.id || "").trim();
        if (!actionId) continue;
        const detailId = `spell-unified-active-${index}-${actionId}`
          .replace(/[^a-zA-Z0-9_-]/g, "-");
        const button = createButton(documentRef, {
          label: action.buttonLabel || action.label || "Azione",
          className: "unified-action-button",
          value: actionId,
          pressed: action.selected === true,
          disabled: action.disabled === true || action.available === false,
          attributes: {
            "aria-describedby": detailId,
            "data-active-instance": overview.instanceId,
          },
        });
        button.addEventListener("click", () => callbacks.onActiveActionChange?.({
          instanceId: overview.instanceId,
          actionId,
        }));
        // The cost in words, the action's text, and a note only when it says something more: why the action is off, what
        // to select. An available action's note is its own text or its label, which the line and the button say already.
        const note = action.disabledReason || action.presentation?.title || "";
        // The cost once: many texts start with it ("Azione bonus: muovi l'Arma spirituale…").
        const costSaid = String(action.detail || "").toLocaleLowerCase("it")
          .startsWith(String(action.economyLabel || "").toLocaleLowerCase("it"));
        const detail = [
          costSaid ? "" : action.economyLabel,
          action.detail,
          note && note !== action.detail && note !== (action.buttonLabel || action.label) ? note : "",
        ].filter(Boolean).join(" · ");
        actionList.append(createNode(documentRef, "div", {
          className: "unified-action-item",
          children: [
            button,
            createNode(documentRef, "p", {
              id: detailId,
              className: "unified-action-item__detail",
              text: detail,
            }),
          ],
        }));
      }
      if (actionList.childElementCount) item.append(actionList);
    }
    if (persistent?.triggers?.length) {
      const triggerList = createNode(documentRef, "ul", {
        className: "unified-active-triggers",
      });
      for (const trigger of persistent.triggers) {
        const text = trigger.label || [
          triggerTypeLabels[trigger.type] || "",
          triggerResolutionLabels[trigger.resolution] || "",
        ].filter(Boolean).join(" · ");
        if (!text) continue;
        triggerList.append(createNode(documentRef, "li", {
          className: "unified-active-trigger-item",
          text,
        }));
      }
      if (triggerList.childElementCount) item.append(triggerList);
    }
    if (persistent?.kind === "board-token") {
      const token = persistent.token;
      const tokenRow = createNode(documentRef, "div", {
        className: "unified-active-overview__token",
      });
      if (token) {
        const hpMax = Math.max(0, Math.floor(Number(token.state?.hpMax) || 0));
        const hp = Math.max(0, Math.floor(Number(token.state?.hp) || 0));
        tokenRow.append(createNode(documentRef, "span", {
          className: "unified-field__hint",
          text: [
            token.armorClass ? `CA ${token.armorClass}` : "",
            token.modeLabel ? `Modalità: ${token.modeLabel}` : "",
            hpMax > 0 ? `Stato: ${hp}/${hpMax} PF` : "Stato: attiva",
          ].filter(Boolean).join(" · "),
        }));
        if (hpMax > 0) {
          const hpInput = createNode(documentRef, "input", {
            attributes: {
              type: "number",
              min: "0",
              max: String(hpMax),
              value: String(hp),
              "aria-label": `Punti ferita di ${overview.name}`,
            },
          });
          const save = createButton(documentRef, {
            label: "Aggiorna PF",
            className: "unified-secondary-button",
          });
          save.addEventListener("click", async () => {
            save.disabled = true;
            try {
              await callbacks.onBoardTokenUpdate?.({
                overview,
                hp: Number(hpInput.value),
              });
            } finally {
              save.disabled = false;
            }
          });
          tokenRow.append(hpInput, save);
        }
      } else if (persistent.state === "scene-item-missing"
        || persistent.state === "lifecycle-missing") {
        tokenRow.append(createNode(documentRef, "span", {
          className: "unified-field__hint",
          text: "La pedina non è presente sulla scena.",
        }));
        const recreate = createButton(documentRef, {
          label: "Posiziona pedina",
          className: "unified-secondary-button",
        });
        recreate.addEventListener("click", () => callbacks.onBoardTokenRecreate?.(overview));
        tokenRow.append(recreate);
      }
      if (tokenRow.childElementCount) item.append(tokenRow);
    }
    list.append(item);
  }
  const overviewActionIds = new Set((active.overview || [])
    .flatMap((overview) => (Array.isArray(overview.actions) ? overview.actions : []))
    .map((action) => String(action?.id || "").trim())
    .filter(Boolean));
  const catalogActions = [];
  for (const action of catalogActions) {
    const button = createButton(documentRef, {
      label: action.buttonLabel || action.label || "Azione",
      className: "unified-action-button",
      value: action.id,
      pressed: action.id === active.selectedActionId,
      attributes: { "aria-describedby": `spell-unified-action-detail-${action.id}` },
    });
    button.addEventListener("click", () => callbacks.onActiveActionChange?.(action.id));
    const item = createNode(documentRef, "div", {
      className: "unified-action-item",
    });
    item.append(button, createNode(documentRef, "p", {
      id: `spell-unified-action-detail-${action.id}`,
      className: "unified-action-item__detail",
      text: [action.economyLabel, action.detail].filter(Boolean).join(" · "),
    }));
    list.append(item);
  }
  if (!list.childElementCount) {
    list.append(createNode(documentRef, "div", {
      className: "unified-empty-state",
      text: "Nessun incantesimo attivo sul campo.",
    }));
  }
  section.append(list);
  return section;
}

export function renderZoneTriggerBanner(documentRef, model, callbacks = {}) {
  const zone = model.zone;
  if (!zone.visible) return null;
  const hasActiveOverviewWithTriggers = (model.active?.overview || []).some((entry) => (
    entry.persistent?.triggers?.length > 0
  ));
  if (hasActiveOverviewWithTriggers && !zone.runtime?.visible) {
    return null;
  }
  const section = createNode(documentRef, "section", {
    className: "unified-section unified-zone-trigger",
    attributes: {
      "aria-labelledby": "unified-zone-heading",
      "aria-live": "polite",
    },
  });
  section.append(createNode(documentRef, "div", {
    className: "unified-section__heading",
    children: [
      createNode(documentRef, "h2", {
        id: "unified-zone-heading",
        text: "Trigger della zona",
      }),
      createNode(documentRef, "span", {
        className: "unified-section__eyebrow",
        text: zone.statusLabel,
      }),
    ],
  }));
  const list = createNode(documentRef, "ul", {
    className: "unified-zone-trigger__list",
  });
  for (const trigger of zone.triggers) {
    list.append(createNode(documentRef, "li", {
      children: [
        createNode(documentRef, "strong", { text: trigger.label }),
        createNode(documentRef, "span", {
          className: "unified-field__hint",
          text: trigger.detail,
        }),
      ],
    }));
  }
  section.append(list);
  if (zone.runtime.visible) {
    const action = createButton(documentRef, {
      label: zone.runtime.actionLabel,
      className: "unified-secondary-button",
      disabled: zone.runtime.pending,
      attributes: { "data-zone-trigger-action": "1" },
    });
    action.addEventListener("click", () => callbacks.onZoneTrigger?.());
    section.append(action);
  }
  if (zone.runtime.message) {
    section.append(createNode(documentRef, "div", {
      className: "unified-inline-feedback",
      text: zone.runtime.message,
      attributes: { role: "status" },
    }));
  }
  return section;
}

export function renderManualSpellEffectPanel(documentRef, model, callbacks = {}) {
  const manual = model.manual;
  if (!manual.visible) return null;
  const section = createNode(documentRef, "section", {
    className: "unified-section unified-manual-effect",
    attributes: { "aria-labelledby": "unified-manual-heading" },
  });
  section.append(createNode(documentRef, "div", {
    className: "unified-section__heading",
    children: [
      createNode(documentRef, "h2", {
        id: "unified-manual-heading",
        text: "Valori dell'effetto",
      }),
      createNode(documentRef, "span", {
        className: "unified-section__eyebrow",
        text: manual.sourceLabel,
      }),
    ],
  }));
  if (manual.description) {
    section.append(createNode(documentRef, "p", {
      className: "unified-section__description",
      text: manual.description,
    }));
  }
  const grid = createNode(documentRef, "div", { className: "unified-context-grid" });
  for (const field of manual.fields) {
    const input = createNode(documentRef, "input", {
      id: `spell-unified-manual-${field.id}`,
      attributes: {
        type: field.type,
        inputmode: "decimal",
        min: field.min ?? "",
        value: field.value ?? "",
        "data-field": field.id,
        "aria-invalid": field.invalid,
      },
    });
    input.addEventListener("change", (event) => callbacks.onHpChange?.(
      field.id,
      event.target.value,
    ));
    grid.append(createField(documentRef, {
      id: input.id,
      label: field.label,
      control: input,
      hint: field.hint,
      invalid: field.invalid,
    }));
  }
  if (grid.childElementCount) section.append(grid);
  return section;
}

export function renderEffectInputPanel(documentRef, model, callbacks = {}) {
  const effects = model.effects;
  if (!effects.visible) return null;
  const section = createNode(documentRef, "section", {
    className: "unified-section unified-effect-inputs",
    attributes: { "aria-labelledby": "unified-effect-inputs-heading" },
  });
  section.append(createNode(documentRef, "div", {
    className: "unified-section__heading",
    children: [
      createNode(documentRef, "h2", {
        id: "unified-effect-inputs-heading",
        text: effects.label,
      }),
      createNode(documentRef, "span", {
        className: "unified-section__eyebrow",
        text: "Valori richiesti",
      }),
    ],
  }));
  if (effects.description) {
    section.append(createNode(documentRef, "p", {
      className: "unified-section__description",
      text: effects.description,
    }));
  }
  const grid = createNode(documentRef, "div", { className: "unified-context-grid" });
  for (const field of effects.fields) {
    const input = createNode(documentRef, "input", {
      id: `spell-unified-effect-${field.id}`,
      attributes: {
        type: field.type,
        inputmode: "decimal",
        min: field.min ?? "",
        value: field.value ?? "",
        "data-field": field.id,
        "aria-invalid": field.invalid,
      },
    });
    input.addEventListener("change", (event) => callbacks.onHpChange?.(
      field.id,
      event.target.value,
    ));
    grid.append(createField(documentRef, {
      id: input.id,
      label: field.label,
      control: input,
      hint: field.hint,
      invalid: field.invalid,
    }));
  }
  section.append(grid);
  const preview = effects.preview;
  if (preview?.visible) {
    const previewSection = createNode(documentRef, "div", {
      className: "unified-hp-preview",
      attributes: {
        "aria-live": "polite",
        role: "status",
      },
      children: [
        createNode(documentRef, "strong", { text: preview.label }),
      ],
    });
    if (!preview.valid) {
      previewSection.append(createNode(documentRef, "span", {
        className: "unified-field__hint",
        text: "Inserisci un valore per calcolare il before/after.",
      }));
    } else if (!preview.targets.length) {
      previewSection.append(createNode(documentRef, "span", {
        className: "unified-field__hint",
        text: "Seleziona almeno un bersaglio.",
      }));
    } else {
      const list = createNode(documentRef, "ul", {
        className: "unified-hp-preview__list",
      });
      for (const target of preview.targets) {
        const detail = !target.available
          ? "PF autorevoli non disponibili"
          : target.pendingOutcome
            ? `${target.beforeHP} PF · registra l'esito`
            : `${target.beforeHP} → ${target.afterHP} PF (max ${target.hpMax}) · ${target.factorLabel}`;
        list.append(createNode(documentRef, "li", {
          children: [
            createNode(documentRef, "strong", { text: target.label }),
            createNode(documentRef, "span", {
              className: "unified-field__hint",
              text: detail,
            }),
          ],
        }));
      }
      previewSection.append(list);
    }
    section.append(previewSection);
  }
  if (preview?.sharedHp) {
    const controls = createNode(documentRef, "div", { className: "unified-hp-preview" });
    renderSharedHpControls(controls, preview.sharedHp, preview.sharedHpSelection,
      next => callbacks.onSharedHpChange?.(next), { documentRef, disabled: model.workflow.disabled });
    section.append(controls);
  }
  return section;
}

export function renderFeedbackBanner(documentRef, model) {
  const feedback = model.workflow.feedback;
  if (!feedback || feedback.state === "idle") return null;
  const role = feedback.state === "error" ? "alert" : "status";
  return createNode(documentRef, "div", {
    className: `unified-feedback is-${feedback.state}`,
    text: feedback.message || model.feedbackLabels[feedback.state] || feedback.state,
    attributes: {
      role,
      "aria-live": feedback.state === "error" ? "assertive" : "polite",
    },
  });
}

export function renderReviewFooter(documentRef, model, callbacks = {}) {
  const effectFields = model.effects?.visible && Array.isArray(model.effects.fields)
    ? model.effects.fields
    : [];
  const empowered = model.effects?.empowered || [];
  const boost=model.effects?.overchannel;
  const hasEffectInputs=effectFields.length || empowered.length || boost;
  const footer = createNode(documentRef, "footer", {
    className: `unified-review-footer${hasEffectInputs ? " has-effect-inputs" : ""}`,
    attributes: { "aria-label": "Riepilogo e azioni" },
  });
  if (hasEffectInputs) {
    const effectInputs = createNode(documentRef, "div", {
      className: "unified-review-effect-inputs",
      attributes: { "aria-label": "Valori effetto" },
    });
    for (const field of effectFields) {
      const inputId = `spell-unified-sticky-${field.id}`;
      const input = createNode(documentRef, "input", {
        id: inputId,
        attributes: {
          type: field.type === "number" ? "text" : field.type,
          inputmode: "decimal",
          value: field.value ?? "",
          "data-field": field.id,
          "aria-label": field.label,
          "aria-invalid": field.invalid,
        },
      });
      input.addEventListener("change", (event) => callbacks.onHpChange?.(
        field.id,
        event.target.value,
      ));
      effectInputs.append(createField(documentRef, {
        id: inputId,
        label: field.label,
        control: input,
        hint: field.hint || "",
        invalid: field.invalid,
        className: "unified-review-effect-input",
      }));
    }
    if (boost) {
      const title="Saturazione Magica"+(boost.uncertain?" · se da Mago":"");
      const warning=boost.dice ? boost.dice+"d12 necrotici su di te" : "";
      const note=[boost.uncertain?"Se da Mago":"",warning].filter(Boolean).join(" · ");
      const label=title+(warning?" · "+warning:"");
      const button=createButton(documentRef,{label:"Massimizza",pressed:boost.picked,
        className:"unified-filter-button",ariaLabel:label,attributes:{"data-overchannel":"",title:label}});
      button.addEventListener("click",()=>callbacks.onOverchannel?.());
      const group=createNode(documentRef,"span",{className:"unified-review-effect-input"});
      group.style.marginTop="4px";
      group.style.maxWidth="220px";
      group.append(button);
      if (note) group.append(createNode(documentRef,"small",{text:note,attributes:{"aria-hidden":"true"}}));
      effectInputs.append(group);
    }
    for (const option of empowered) {
      const dice = option.limit===1 ? "1 dado" : option.limit+" dadi";
      const title = "Ripeti fino a "+dice+" di danno e usa il nuovo totale.";
      const button = createButton(documentRef, {
        label:option.label, pressed:option.picked, className:"unified-filter-button",
        ariaLabel:option.label+" · "+title, attributes:{"data-empowered":"",title},
      });
      button.addEventListener("click", () => callbacks.onEmpowered?.(option.value));
      effectInputs.append(rollMetamagicControl(documentRef,button,option));
    }
    footer.append(effectInputs);
  }

  const actions = createNode(documentRef, "div", {
    className: "unified-review-actions",
  });
  if (model.workflow.undo.capable && model.workflow.undo.available) {
    const undo = createButton(documentRef, {
      label: "Annulla",
      className: "unified-secondary-button",
      disabled: model.workflow.undo.disabled,
      attributes: {
        "data-undo-capable": "true",
        "data-undo-available": "true",
      },
    });
    undo.addEventListener("click", () => callbacks.onUndo?.());
    actions.append(undo);
  }
  const activePrimary = model.active?.primaryAction || null;
  // The Ready action (lot T6b of docs/STUDIO_AZIONI_DI_TURNO.md, decision P1): «Prepara» beside the primary button on a
  // spell it can hold, «Lancia» back from the hold.
  const readied = model.workflow.readied;
  if (!activePrimary && readied?.visible) {
    const toggle = createButton(documentRef, {
      label: readied.label,
      className: "unified-secondary-button",
      pressed: readied.active === true,
      disabled: model.workflow.commit?.state === "committing",
      attributes: { "data-readied-toggle": readied.phase, title: readied.title },
    });
    toggle.addEventListener("click", () => callbacks.onPhaseChange?.(readied.phase));
    actions.append(toggle);
  }
  const primaryModel = activePrimary || model.workflow.primaryAction;
  const placementRequired = !activePrimary && primaryModel.id === "place";
  const primary = createButton(documentRef, {
    label: placementRequired ? (model.workflow.readiedRelease ? "Rilascia" : "Applica effetti") : primaryModel.label,
    className: "unified-primary-button",
    disabled: placementRequired
      || primaryModel.disabled
      || (model.effects?.preview?.sharedHp?.conflicts?.length > 0)
      || (!activePrimary && model.workflow.disabled),
    attributes: {
      "data-primary-action": primaryModel.id,
      "aria-describedby": !activePrimary && !effectFields.length
        && model.workflow.validation.firstInvalidField
        ? `spell-unified-validation-${model.workflow.validation.firstInvalidField}`
        : "",
    },
  });
  primary.addEventListener("click", () => callbacks.onPrimaryAction?.(
    primaryModel.id,
  ));
  actions.append(primary);
  footer.append(actions);
  return footer;
}
