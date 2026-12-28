import { rollMetamagicControl } from "./metamagicControl.js";
import { counterButton } from "./rangerCounter.js";
import { DODGE_SAVE_NOTE } from "./attackAdvantagePillsCore.js";
import {
  createButton,
  createField,
  createNode,
  createSelect,
} from "./spellUnifiedPanelDom.js";
import { transformationFormField } from "./pcAttackTransformationField.js";
import { setIconContent } from "./iconGlyph.js";

// Trasformazioni, lotto W7 (docs/PIANO_TRASFORMAZIONI.md): the «Forma» of a row, the field of the attack console (W2a)
// with the caster's quick forms and «Altra forma…». Its own state (the import panel, the search, the text) lives here,
// by target, across the panel's renders; the form chosen goes in the row's context (targetContext[id].form).
const transformationFieldStates = new Map();
function transformationContextControl(documentRef, target, field, callbacks) {
  const values = transformationFieldStates.get(target.key) || {};
  transformationFieldStates.set(target.key, values);
  values.form = target.values?.[field.id] && typeof target.values[field.id] === "object" ? target.values[field.id] : null;
  const portraitBefore = JSON.stringify(target.values?.formPortrait || null);
  const caster = callbacks.transformationCaster?.() || null;
  const card = caster?.metadata?.["com.thebigpicture.initiative/meta"]?.initiativeCard || {};
  const block = transformationFormField({
    documentRef,
    field: { ...field, context: callbacks.transformationContext?.(target.key) || null },
    values,
    card,
    item: caster,
    // «Altra forma…» from a monster's token in the room (lotto W2a, G37).
    creatures: callbacks.transformationCreatures?.() || [],
    // The form and its portrait on the token (16/11/2026), in one write of the row's context.
    rerender: () => (callbacks.onTargetContextFields
      ? callbacks.onTargetContextFields(target.key, { [field.id]: values.form || "", formPortrait: values.formPortrait || "" })
      : callbacks.onTargetContextChange?.(target.key, field.id, values.form || "")),
    setStatus: (message, tone) => callbacks.onTransformationStatus?.(message, tone),
  });
  block.setAttribute("data-context-field", field.id);
  // The portrait the field settled on in this render goes to the row's context when it changed.
  if (JSON.stringify(values.formPortrait || null) !== portraitBefore && callbacks.onTargetContextFields) {
    queueMicrotask(() => callbacks.onTargetContextFields(target.key, { formPortrait: values.formPortrait || "" }));
  }
  return block;
}

const DEFAULT_OUTCOME_OPTIONS = Object.freeze([
  { value: "passed", label: "Superato" },
  { value: "failed", label: "Fallito" },
  { value: "immune", label: "Immune" },
]);

function targetHPChangeLabel(target) {
  const preview = target.hpPreview;
  if (!preview || preview.available !== true || preview.afterHP === null) return "";
  // CAP-TEMP, lotto T3e: the temporary hit points are what changes (Negative Energy Flood on an undead).
  if (preview.change?.mode === "temp") return `${preview.change.tempHp} \u2192 ${preview.change.afterTempHp} PF temp.`;
  // Evasion: why a passed save takes nothing, or a failed one half.
  return `${preview.beforeHP} \u2192 ${preview.afterHP} PF${preview.wardAbsorbed ? ` · Interdizione −${preview.wardAbsorbed}` : ""}${preview.evasion ? " \u00b7 Elusione" : ""}`;
}

// A defense at work on this target's damage, under its row. The chip says the sum, its tooltip whose defense it is; a click
// ignores it for this cast. Two types in one number stay with the GM: the chip only says so.
function renderDefenseChips(documentRef, target, callbacks) {
  const chips = Array.isArray(target.defenseChips) ? target.defenseChips : [];
  if (!chips.length) return null;
  return createNode(documentRef, "div", {
    className: "unified-target-row__defenses",
    children: chips.map((chip) => {
      const button = createButton(documentRef, {
        label: chip.text,
        className: `unified-target-row__defense is-${chip.defense}`,
        // Not tied to the row: a confirmed area locks the targets, not what their defenses do.
        pressed: chip.ignored !== true && chip.manual !== true,
        attributes: {
          title: chip.title,
          "data-defense-type": chip.type,
          "data-defense-kind": chip.defense,
          ...(chip.ignored ? { "data-ignored": "true" } : {}),
          ...(chip.manual ? { "data-manual": "true" } : {}),
        },
      });
      if (!chip.manual) {
        button.addEventListener("click", () => callbacks.onDefenseToggle?.(target.key, chip.type));
      }
      return button;
    }),
  });
}

function renderOutcomeButtons(documentRef, target, callbacks) {
  const options = Array.isArray(target.outcomeOptions) && target.outcomeOptions.length
    ? target.outcomeOptions
    : DEFAULT_OUTCOME_OPTIONS;
  const group = createNode(documentRef, "div", {
    className: `unified-outcome-group is-count-${Math.max(1, options.length)}`,
    attributes: {
      role: "group",
      "aria-label": `Esito per ${target.label}`,
    },
  });
  for (const option of options) {
    const button = createButton(documentRef, {
      label: option.label,
      className: `unified-outcome-button is-${option.value}`,
      value: option.value,
      pressed: target.outcome?.value === option.value,
      disabled: !!target.sculpt?.picked || (target.saveMetamagic?.picked === true && !target.saveMetamagic.physical) || target.eligible === false || (target.disabled === true && target.selected !== true),
      attributes: { "data-outcome": option.value },
    });
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      callbacks.onOutcomeChange?.(target.key, option.value);
    });
    group.append(button);
  }
  return group;
}

function renderDependentOutcomeButtons(documentRef, target, dependentOutcome, callbacks) {
  const options = Array.isArray(dependentOutcome?.options) && dependentOutcome.options.length
    ? dependentOutcome.options
    : DEFAULT_OUTCOME_OPTIONS.filter((option) => option.value !== "immune");
  const group = createNode(documentRef, "div", {
    className: `unified-outcome-group is-count-${Math.max(1, options.length)}`,
    attributes: {
      role: "group",
      "aria-label": `${dependentOutcome.label} per ${target.label}`,
    },
  });
  for (const option of options) {
    const button = createButton(documentRef, {
      label: option.label,
      className: `unified-outcome-button is-${option.value}`,
      value: option.value,
      pressed: dependentOutcome.value === option.value,
      disabled: target.eligible === false || (target.disabled === true && target.selected !== true),
      attributes: { "data-dependent-outcome": dependentOutcome.id },
    });
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      callbacks.onTargetContextChange?.(target.key, dependentOutcome.id, option.value);
    });
    group.append(button);
  }
  return createNode(documentRef, "div", {
    className: "unified-target-row__outcome-line",
    children: [
      createNode(documentRef, "span", {
        className: "unified-target-row__outcome-label",
        text: dependentOutcome.label,
      }),
      group,
    ],
  });
}

function renderAttackOutcomeButtons(documentRef, attack, callbacks) {
  const options = Array.isArray(attack?.options) && attack.options.length
    ? attack.options
    : [];
  if (!attack?.visible || !options.length) return null;
  const group = createNode(documentRef, "div", {
    className: "unified-attack-outcome",
    attributes: {
      role: "group",
      "aria-label": attack.label || "Esito dell'attacco",
    },
    children: [
      createNode(documentRef, "span", {
        className: "unified-field__label",
        text: attack.label || "Esito dell'attacco",
      }),
    ],
  });
  const actions = createNode(documentRef, "div", {
    className: `unified-outcome-group is-count-${Math.max(1, options.length)}`,
  });
  for (const option of options) {
    const button = createButton(documentRef, {
      label: option.label,
      className: `unified-outcome-button is-${option.value}`,
      value: option.value,
      pressed: attack.value === option.value,
      disabled: attack.required !== true && !attack.visible,
      attributes: { "data-attack-outcome": option.value },
    });
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      callbacks.onAttackOutcomeChange?.(option.value);
    });
    actions.append(button);
  }
  group.append(actions);
  return group;
}

export function renderTargetMatrix(documentRef, model, callbacks = {}) {
  const targets = model.targets;
  if (!targets.visible) return null;
  const negativeSelection = targets.selectionPolarity === "exclude";
  const section = createNode(documentRef, "section", {
    className: `unified-section unified-targets ${targets.outcomes.visible ? "has-outcomes" : "is-simple"}`,
    attributes: {
      "aria-labelledby": "unified-targets-heading",
      "data-target-mode": targets.mode,
      "data-target-polarity": negativeSelection ? "exclude" : "include",
    },
  });
  const heading = createNode(documentRef, "div", {
    className: "unified-section__heading",
    children: [
      createNode(documentRef, "h2", {
        id: "unified-targets-heading",
        // A teleport's own name (its ruleLabel): Misty Step and Far Step said "Porta Dimensionale" too.
        text: negativeSelection
          ? "Creature esenti"
          : targets.teleport?.available ? targets.ruleLabel || "Teletrasporto" : "Bersagli",
      }),
      createNode(documentRef, "span", {
        className: "unified-section__eyebrow unified-target-count",
        text: targets.countLabel,
      }),
    ],
  });
  if (targets.limit?.bypassable === true) {
    const toggle = createNode(documentRef, "input", {
      attributes: {
        type: "checkbox",
        title: "Ignora limite target",
        "aria-label": "Ignora limite target",
      },
    });
    toggle.checked = targets.limit.ignoreTargetLimit === true;
    toggle.addEventListener("change", (event) => callbacks.onIgnoreTargetLimitChange?.(
      event.target.checked,
    ));
    const toggleLabel = createNode(documentRef, "label", {
      className: "unified-target-limit-toggle",
      attributes: {
        title: "Ignora limite target",
      },
      children: [
        toggle,
        createNode(documentRef, "span", {
          className: "unified-target-limit-toggle__text",
          text: "Ignora numero massimo bersagli",
        }),
      ],
    });
    heading.append(toggleLabel);
  }
  section.append(heading);
  if (targets.limitWarning) {
    section.append(createNode(documentRef, "div", {
      className: "unified-target-limit-warning",
      attributes: { role: "alert" },
      text: targets.limitWarning,
    }));
  }

  if (targets.teleport?.available === true) {
    const spatialLabel = String(targets.spatialLabel || "").trim();
    if (spatialLabel) {
      section.append(createNode(documentRef, "div", {
        className: "unified-target-spatial",
        text: spatialLabel,
      }));
    }
    const passenger = targets.teleport.passenger || {};
    // Misty Step and Far Step take nobody along.
    if (passenger.visible !== true) return section;
    const passengerSelect = createSelect(documentRef, {
      id: "spell-unified-teleport-passenger",
      options: passenger.options || [{ value: "", label: "Nessun passeggero" }],
      value: passenger.value || "",
      invalid: model.workflow.validation.firstInvalidField === "passenger",
      attributes: { "data-field": "passenger" },
    });
    passengerSelect.addEventListener("change", (event) => callbacks.onPassengerChange?.(
      event.target.value,
    ));
    section.append(createField(documentRef, {
      id: passengerSelect.id,
      label: passenger.label || "Passeggero (opzionale)",
      control: passengerSelect,
      hint: passenger.hint,
      invalid: model.workflow.validation.firstInvalidField === "passenger",
    }));
    if (passenger.side) {
      const options=[["n","Sopra"],["ne","In alto a destra"],["e","A destra"],["se","In basso a destra"],
        ["s","Sotto"],["sw","In basso a sinistra"],["w","A sinistra"],["nw","In alto a sinistra"]];
      const side=createSelect(documentRef,{id:"spell-fey-side",value:passenger.side,
        options:options.map(([value,label])=>({value,label}))});
      side.addEventListener("change",()=>callbacks.onPassengerSide?.(side.value));
      section.append(createField(documentRef,{id:side.id,label:"Arrivo rispetto al Ranger",control:side}));
    }
    if (typeof targets.teleport.blocked === "boolean") {
      const blocked = documentRef.createElement("input");
      blocked.type = "checkbox";
      blocked.id = "spell-unified-teleport-blocked";
      blocked.checked = targets.teleport.blocked;
      blocked.addEventListener("change", () => callbacks.onBlockedDoor?.(blocked.checked));
      section.append(createField(documentRef, {
        id: blocked.id, label: "Destinazione occupata", control: blocked,
        hint: "Registra il lancio senza spostamenti. Il GM applica 4d6 danni da forza a ogni viaggiatore.",
      }));
    }

    return section;
  }

  const filters = targets.filters || {};
  const filterBar = createNode(documentRef, "div", {
    className: "unified-target-filters",
    attributes: {
      role: "search",
      "aria-label": negativeSelection ? "Filtri creature esenti" : "Filtri bersagli",
    },
  });
  const nameFilter = createNode(documentRef, "input", {
    id: "spell-unified-target-name-filter",
    attributes: {
      type: "search",
      value: filters.name || "",
      placeholder: "Filtra per nome",
      "aria-label": negativeSelection
        ? "Filtra creature esenti per nome"
        : "Filtra bersagli per nome",
    },
  });
  nameFilter.addEventListener("input", (event) => callbacks.onTargetNameFilter?.(
    event.target.value,
  ));
  filterBar.append(nameFilter);
  for (const faction of filters.factionOptions || []) {
    const button = createButton(documentRef, {
      label: faction.label,
      className: "unified-filter-button",
      pressed: (filters.factions || []).includes(faction.value),
      value: faction.value,
      attributes: { "aria-label": `Filtra fazione ${faction.label}` },
    });
    button.addEventListener("click", () => callbacks.onTargetFactionToggle?.(faction.value));
    filterBar.append(button);
  }
  if (!targets.fixedSelf) section.append(filterBar);

  const spatialLabel = String(targets.spatialLabel || "").trim();
  if (spatialLabel) {
    section.append(createNode(documentRef, "div", {
      className: "unified-target-spatial",
      text: spatialLabel,
    }));
  }

  const castSaveLabel = String(targets.outcomes.save?.label || "").trim();
  if (castSaveLabel) {
    section.append(createNode(documentRef, "div", {
      className: "unified-target-spatial",
      attributes: { "data-cast-save": String(targets.outcomes.save.ability || "") },
      text: [
        `Tiro salvezza: ${castSaveLabel}${targets.outcomes.save.dc ? ` (CD ${targets.outcomes.save.dc})` : ""}${targets.outcomes.save.onlyIfUnwilling ? ", se non è consenziente" : ""}.`,
        targets.outcomes.assumedFailed ? "Lancio rapido: tutti falliti, segna chi lo supera." : "",
      ].filter(Boolean).join(" "),
    }));
  }

  // Sleep, Color Spray: no save, the pool of hit points the GM rolls.
  const hpPool = String(targets.hpPool || "").trim();
  if (hpPool) {
    section.append(createNode(documentRef, "div", {
      className: "unified-target-spatial",
      attributes: { "data-cast-hp-pool": hpPool },
      text: `Riserva di PF: ${hpPool}. Si parte da chi ha meno PF attuali: togli dalla lista chi resta fuori.`,
    }));
  }

  const attackOutcomeButtons = renderAttackOutcomeButtons(
    documentRef,
    targets.outcomes.attack,
    callbacks,
  );
  if (attackOutcomeButtons) section.append(attackOutcomeButtons);

  if (targets.selection?.mode) {
    const stage = createNode(documentRef, "div", {
      className: "unified-target-selection-stage",
      children: [
        createNode(documentRef, "span", {
          className: "unified-target-selection-stage__hint",
          text: targets.selection.instruction,
        }),
      ],
    });
    if (targets.selection.resetVisible) {
      const reset = createButton(documentRef, {
        label: "Cambia primario",
        className: "unified-secondary-button",
        attributes: { "data-primary-reset": "true" },
      });
      reset.addEventListener("click", (event) => {
        event.stopPropagation();
        callbacks.onPrimaryReset?.();
      });
      stage.append(reset);
    }
    section.append(stage);
  }

  const list = createNode(documentRef, "div", {
    className: "unified-target-list",
    attributes: {
      role: "group",
      "aria-label": negativeSelection ? "Selezione creature esenti" : "Selezione bersagli",
    },
  });
  for (const target of targets.candidates) {
    const contextTarget = (targets.context?.targets || [])
      .find((entry) => entry.key === target.key);
    const dependentOutcomes = contextTarget?.dependentOutcomes || [];
    const hasDependentOutcomes = targets.outcomes.visible && dependentOutcomes.length > 0;
    const row = createNode(documentRef, "div", {
      className: `unified-target-row${hasDependentOutcomes ? " has-dependent-outcomes" : ""}`,
      attributes: {
        "data-target-key": target.key,
        ...(target.selected ? { "data-selected": "true" } : {}),
      },
    });
    const label = createNode(documentRef, "label", {
      className: "unified-target-row__select",
    });
    const checkbox = createNode(documentRef, "input", {
      attributes: {
        type: "checkbox",
        value: target.key,
        "aria-label": negativeSelection
          ? `Escludi ${target.label}`
          : `Seleziona ${target.label}`,
      },
    });
    checkbox.checked = target.selected === true;
    checkbox.disabled = target.eligible === false || target.disabled === true;
    checkbox.addEventListener("change", (event) => callbacks.onTargetToggle?.(
      target.key,
      event.target.checked,
    ));
    const dot = createNode(documentRef, "span", {
      className: `unified-target-row__faction is-${target.faction || "neutral"}`,
      attributes: {
        "aria-label": target.factionLabel || "Neutrale",
        title: target.factionLabel || "Neutrale",
      },
    });
    label.append(checkbox, dot, createNode(documentRef, "span", {
      className: "unified-target-row__copy",
      children: [
        createNode(documentRef, "strong", { text: target.label }),
        ...(target.materialNote ? [createNode(documentRef,"small",{className:"unified-target-row__note",text:target.materialNote})] : []),
        // In Dodge, a Dexterity save has advantage: under the name, while the panel asks for the outcomes.
        ...(target.saveNote && targets.outcomes.visible ? [createNode(documentRef, "small", {
          className: "unified-target-row__note",
          text: target.saveNote,
          attributes: { title: target.saveNote === DODGE_SAVE_NOTE ? "Schivata: vantaggio al TS su Destrezza." : target.saveNote },
        })] : []),
      ],
    }));
    // A defense's chip beside the name: on one line when both fit, below when they do not, so a long name is never cut.
    const defenseChips = renderDefenseChips(documentRef, target, callbacks);
    const identity = defenseChips || target.sculpt || target.saveMetamagic || target.seeking?.length
      ? createNode(documentRef, "div", {
        className: "unified-target-row__identity",
        children: [label],
      })
      : label;
    if (target.sculpt) {
      const {picked}=target.sculpt;
      const button=createButton(documentRef,{
        label:picked?"Protetto":"Proteggi",pressed:picked,className:"unified-filter-button",
        ariaLabel:"Plasmare Incantesimi · "+target.label,
        attributes:{"data-sculpt":target.key,title:"Plasmare Incantesimi · creatura visibile"},
      });
      button.addEventListener("click",()=>callbacks.onSculpt?.(target.key));
      identity.append(button);
    }
    if (target.saveMetamagic) {
      const {picked,label:caption} = target.saveMetamagic;
      const button = createButton(documentRef, {
        label:caption, pressed:picked, className:"unified-filter-button", ariaLabel:caption+" · "+target.label,
        attributes:{"data-save-metamagic":target.key},
      });
      button.addEventListener("click", () => callbacks.onSaveMetamagic?.(target.key));
      identity.append(button);
    }
    for (const offer of target.seeking || []) {
      const button = createButton(documentRef, {
        label:offer.label, pressed:offer.picked, className:"unified-filter-button",
        ariaLabel:offer.label+" · "+target.label, attributes:{"data-seeking":target.key},
      });
      button.addEventListener("click", () => callbacks.onSeeking?.(target.key,offer.value));
      identity.append(rollMetamagicControl(documentRef,button,offer));
    }
    if (defenseChips) identity.append(defenseChips);
    row.append(identity);
    const hpChange = targetHPChangeLabel(target);
    if (hpChange) {
      row.append(createNode(documentRef, "span", {
        className: "unified-target-row__hp-change",
        text: hpChange,
        attributes: {
          "aria-label": `PF: ${hpChange}`,
          title: `PF: ${hpChange}`,
        },
      }));
    }
    if (targets.outcomes.visible) {
      const primaryOutcome = renderOutcomeButtons(documentRef, target, callbacks);
      if (!target.sculpt?.picked && (!target.saveMetamagic?.picked || target.saveMetamagic.physical) && target.counterSave && target.eligible!==false && (!target.disabled || target.selected) && callbacks.counterGuard) {
        row.append(counterButton(documentRef,target.key,target.counterId,callbacks.counterGuard(),
          ()=>callbacks.onOutcomeChange(target.key,"passed")));
      }
      if (dependentOutcomes.length) {
        const outcomeStack = createNode(documentRef, "div", {
          className: "unified-target-row__outcomes",
        });
        const primaryLabel = targets.outcomes.save?.label
          ? `TS ${targets.outcomes.save.label}`
          : "TS";
        outcomeStack.append(createNode(documentRef, "div", {
          className: "unified-target-row__outcome-line",
          children: [
            createNode(documentRef, "span", {
              className: "unified-target-row__outcome-label",
              text: primaryLabel,
            }),
            primaryOutcome,
          ],
        }));
        for (const dependentOutcome of dependentOutcomes) {
          outcomeStack.append(renderDependentOutcomeButtons(
            documentRef,
            target,
            dependentOutcome,
            callbacks,
          ));
        }
        row.append(outcomeStack);
      } else {
        row.append(primaryOutcome);
      }
    }
    row.addEventListener("click", (event) => {
      if (event.target.closest("button, input, select, label")) return;
      if (target.disabled || target.eligible === false) return;
      callbacks.onTargetToggle?.(target.key, !target.selected);
    });
    list.append(row);
  }
  if (!targets.candidates.length) {
    list.append(createNode(documentRef, "div", {
      className: "unified-empty-state",
      text: targets.emptyLabel,
    }));
  }
  if (!targets.fixedSelf) section.append(list);

  if (targets.primary.visible && targets.selection?.mode !== "primary-then-secondary") {
    const options = targets.candidates
      .filter((target) => target.selected)
      .map((target) => ({ value: target.key, label: target.label }));
    const select = createSelect(documentRef, {
      id: "spell-unified-primary-target",
      options,
      value: targets.primary.value,
      invalid: model.workflow.validation.firstInvalidField === "primary-target",
      attributes: { "data-field": "primary-target" },
    });
    select.addEventListener("change", (event) => callbacks.onPrimaryTargetChange?.(event.target.value));
    section.append(createField(documentRef, {
      id: select.id,
      label: targets.primary.label,
      control: select,
      hint: targets.primary.hint,
      invalid: model.workflow.validation.firstInvalidField === "primary-target",
    }));
  }

  if (targets.outcomes.visible) {
    const selectedCount = targets.candidates.filter((target) => target.selected).length;
    const bulk = createNode(documentRef, "div", {
      className: "unified-target-bulk",
      attributes: { "aria-label": "Imposta esiti sui bersagli selezionati" },
      children: [
        createNode(documentRef, "span", {
          className: "unified-field__label",
          text: "Imposta selezionati",
        }),
      ],
    });
    // The same outcomes as the targets' own buttons (Negative Energy Flood's "Non morto").
    const options = Array.isArray(targets.outcomes?.options) && targets.outcomes.options.length
      ? targets.outcomes.options
      : DEFAULT_OUTCOME_OPTIONS;
    const actions = createNode(documentRef, "div", {
      className: `unified-target-bulk__actions is-count-${Math.max(1, options.length)}`,
    });
    for (const option of options) {
      const button = createButton(documentRef, {
        label: option.label,
        className: `unified-outcome-button is-${option.value}`,
        disabled: selectedCount === 0,
        attributes: { "data-outcome-bulk": option.value },
      });
      button.addEventListener("click", () => callbacks.onOutcomeBulkChange?.(option.value));
      actions.append(button);
    }
    bulk.append(actions);
    section.append(bulk);
  }

  if (targets.context.visible && targets.context.magicMissile) {
    section.append(renderMagicMissileDarts(documentRef, targets.context.magicMissile, callbacks));
    return section;
  }
  if (targets.context.visible && targets.context.fields.length) {
    const contextSection = createNode(documentRef, "div", {
      className: "unified-target-context",
      children: [
        createNode(documentRef, "div", {
          className: "unified-field__label",
          text: targets.context.label,
        }),
        ...(targets.context.summary ? [createNode(documentRef, "span", {
          className: `unified-field__hint unified-target-context__summary${targets.context.summaryInvalid ? " is-invalid" : ""}`,
          text: targets.context.summary,
          attributes: { "data-context-summary": "" },
        })] : []),
      ],
    });
    const contextTargets = targets.context.targets || [];
    for (const target of contextTargets) {
      const targetHeader = createNode(documentRef, "div", {
        className: "unified-target-context__target-header",
        children: [
          createNode(documentRef, "strong", {
            className: "unified-target-context__target-name",
            text: target.label,
          }),
        ],
      });
      const grid = createNode(documentRef, "div", {
        className: "unified-target-context__grid",
      });
      for (const field of target.fields || targets.context.fields) {
        if (field.type === "transformation-form") {
          grid.append(transformationContextControl(documentRef, target, field, callbacks));
          continue;
        }
        const control = field.type === "select"
          ? createSelect(documentRef, {
            id: `spell-unified-context-${target.key}-${field.id}`,
            options: field.options || [],
            value: target.values?.[field.id] ?? "",
            invalid: model.workflow.validation.firstInvalidField === "target-context",
            attributes: { "data-field": "target-context" },
          })
          : createNode(documentRef, "input", {
            id: `spell-unified-context-${target.key}-${field.id}`,
            attributes: {
              type: field.type || "text",
              value: target.values?.[field.id] ?? "",
              ...(target.placeholders?.[field.id] || field.placeholder
                ? { placeholder: target.placeholders?.[field.id] || field.placeholder }
                : {}),
              ...(field.type === "number" ? { min: "0", step: "1" } : {}),
              ...(field.required ? { required: true } : {}),
              "data-field": "target-context",
            },
          });
        control.addEventListener("change", (event) => callbacks.onTargetContextChange?.(
          target.key,
          field.id,
          event.target.value,
        ));
        const fieldWrapper = createField(documentRef, {
          id: control.id,
          label: field.label || field.id,
          control,
          invalid: model.workflow.validation.firstInvalidField === "target-context",
        });
        fieldWrapper.setAttribute("data-context-field", field.id);
        grid.append(fieldWrapper);
      }
      const targetSection = createNode(documentRef, "div", {
        className: `unified-target-context__target${target.values?.ray === "8" ? " is-special-8" : ""}`,
        attributes: { "data-target-key": target.key },
        children: [targetHeader, grid],
      });
      contextSection.append(targetSection);
    }
    if (!contextTargets.length) {
      contextSection.append(createNode(documentRef, "span", {
        className: "unified-field__hint",
        text: "Seleziona almeno un bersaglio per compilare il contesto.",
      }));
    }
    section.append(contextSection);
  }
  return section;
}

// Magic Missile: a column per target with a box per dart (its 1d4+1), − and + for the darts it takes. A box writes
// once the focus has moved (Tab, a click elsewhere): the panel renders again and the focus goes back where it went.
function magicMissileDartsValue(values) {
  return values.map((value) => (value === null || value === undefined || String(value).trim() === ""
    ? "-" : String(Math.max(0, Math.floor(Number(value) || 0))))).join(" ");
}

function dartOverchannelControl(documentRef,offer,callbacks) {
  const title="Saturazione Magica";
  const toggle=createNode(documentRef,"input",{attributes:{type:"checkbox","data-overchannel":"","aria-label":title}});
  toggle.checked=offer.picked;
  toggle.addEventListener("change",()=>callbacks.onOverchannel?.());
  const label=createNode(documentRef,"label",{className:"unified-target-limit-toggle",attributes:{title},
    children:[toggle,createNode(documentRef,"span",{className:"unified-target-limit-toggle__text",text:"Massimizza"})]});
  const note=[offer.uncertain?"Se da Mago":"",offer.dice ? offer.dice+"d12 necrotici su di te" : ""].filter(Boolean).join(" · ");
  if (note) label.append(createNode(documentRef,"small",{className:"unified-target-limit-toggle__text",text:note}));
  return label;
}

function renderMagicMissileDarts(documentRef, view, callbacks = {}) {
  const block = createNode(documentRef, "div", {
    className: `unified-darts${view.invalid ? " is-invalid" : ""}`,
    attributes: { "data-magic-missile-darts": "" },
  });
  block.append(createNode(documentRef, "div", {
    className: "unified-darts__head",
    children: [
      createNode(documentRef, "span", { className: "unified-field__label", text: "Dardi" }),
      createNode(documentRef, "span", { className: "unified-darts__count", text: view.countLabel }),
      ...(view.overchannel ? [dartOverchannelControl(documentRef,view.overchannel,callbacks)] : []),
      createNode(documentRef, "span", {
        className: "unified-darts__status",
        text: `${view.dice} ciascuno · ${view.status}`,
        attributes: { "data-darts-status": "" },
      }),
    ],
  }));
  const write = (target, values) => callbacks.onTargetContextChange?.(target.key, "darts", magicMissileDartsValue(values));
  const grid = createNode(documentRef, "div", { className: "unified-darts__grid" });
  for (const target of view.targets || []) {
    const card = createNode(documentRef, "div", {
      className: "unified-darts__target",
      attributes: { "data-target-key": target.key },
    });
    const remove = createButton(documentRef, {
      label: "",
      className: "unified-darts__step",
      ariaLabel: `Un dardo in meno a ${target.label}`,
      disabled: !target.canRemove,
      // Out of the Tab order: Tab goes from a dart's box to the next, across the targets.
      attributes: { "data-darts-step": "remove", tabindex: "-1" },
    });
    setIconContent(remove, "minus.svg");
    const draft=target.manualValues || target.values;
    remove.addEventListener("click", () => write(target, draft.slice(0, -1)));
    const add = createButton(documentRef, {
      label: "",
      className: "unified-darts__step",
      ariaLabel: `Un dardo in più a ${target.label}`,
      disabled: !target.canAdd,
      attributes: { "data-darts-step": "add", tabindex: "-1" },
    });
    setIconContent(add, "plus.svg");
    add.addEventListener("click", () => write(target, [...draft, null]));
    card.append(createNode(documentRef, "div", {
      className: "unified-darts__target-head",
      children: [
        createNode(documentRef, "strong", { className: "unified-darts__name", text: target.label, attributes: { title: target.label } }),
        createNode(documentRef, "div", {
          className: "unified-darts__stepper",
          children: [remove, createNode(documentRef, "span", { className: "unified-darts__target-count", text: String(target.count) }), add],
        }),
      ],
    }));
    const boxes = createNode(documentRef, "div", { className: "unified-darts__boxes" });
    target.values.forEach((value, index) => {
      const input = createNode(documentRef, "input", {
        id: `spell-unified-dart-${target.key}-${index}`,
        className: "unified-darts__box",
        attributes: {
          type: "number",
          min: "0",
          step: "1",
          inputmode: "numeric",
          placeholder: "–",
          "aria-label": `Dardo ${index + 1} su ${target.label}`,
          "data-dart-index": index,
        },
      });
      input.value = value === null || value === undefined ? "" : String(value);
      input.addEventListener("change", () => {
        const next = [...draft];
        next[index] = input.value === "" ? null : input.value;
        setTimeout(() => {
          const focusedId = documentRef.activeElement?.id || "";
          write(target, next);
          const focused = focusedId ? documentRef.getElementById?.(focusedId) : null;
          focused?.focus?.();
          focused?.select?.();
        }, 0);
      });
      boxes.append(input);
    });
    if (!target.values.length) {
      boxes.append(createNode(documentRef, "span", { className: "unified-darts__empty", text: "Nessun dardo" }));
    }
    card.append(boxes);
    const rolled = target.values.some((value) => value !== null && value !== undefined && String(value) !== "");
    const footer = [rolled ? `${target.total} danni` : "", rolled ? target.hpLabel : "", target.note].filter(Boolean).join(" · ");
    if (footer) card.append(createNode(documentRef, "span", { className: "unified-darts__footer", text: footer }));
    grid.append(card);
  }
  if (!(view.targets || []).length) {
    grid.append(createNode(documentRef, "span", {
      className: "unified-field__hint",
      text: "Seleziona i bersagli dei dardi.",
    }));
  }
  block.append(grid);
  return block;
}

// Thunder Step (CAP-TELEPORT, lotto T2): the teleport after the thunder's area, the passenger and the destination.
export function renderTeleportStep(documentRef, model, callbacks = {}) {
  const step = model.teleportStep;
  if (!step?.visible) return null;
  const section = createNode(documentRef, "section", {
    className: "unified-section unified-placement unified-teleport-step",
    attributes: { "aria-label": "Teletrasporto" },
  });
  const details = createNode(documentRef, "div", { className: "unified-placement-card" });
  if (step.passenger?.visible) {
    const passengerSelect = createSelect(documentRef, {
      id: "spell-unified-step-passenger",
      options: step.passenger.options || [{ value: "", label: "Nessun passeggero" }],
      value: step.passenger.value || "",
      attributes: { "data-field": "step-passenger" },
    });
    passengerSelect.addEventListener("change", (event) => callbacks.onTeleportStepPassenger?.(event.target.value));
    details.append(createField(documentRef, {
      id: passengerSelect.id,
      label: step.passenger.label,
      control: passengerSelect,
      hint: step.passenger.hint,
    }));
  }
  // Not a placement action: the area's own button goes first in its card, this one after the passenger.
  const button = createButton(documentRef, {
    label: step.destination.buttonLabel,
    className: "unified-secondary-button",
    attributes: { "data-teleport-destination": step.destination.chosen ? "chosen" : "missing" },
  });
  button.addEventListener("click", () => callbacks.onTeleportStepDestination?.());
  details.append(button, createNode(documentRef, "div", {
    className: "unified-placement-note",
    text: `Teletrasporto · ${step.destination.label}`,
    attributes: { "aria-live": "polite" },
  }));
  section.append(details);
  return section;
}

export function renderPlacementStage(documentRef, model, callbacks = {}) {
  const placement = model.placement;
  if (!placement.visible) return null;
  const section = createNode(documentRef, "section", {
    className: "unified-section unified-placement",
    attributes: { "aria-label": "Area" },
  });
  const details = createNode(documentRef, "div", {
    className: "unified-placement-card",
  });
  if (placement.choices?.length) {
    const choice = createSelect(documentRef, {
      id: "spell-unified-placement-choice",
      options: [
        { value: "", label: "Seleziona la forma" },
        ...placement.choices,
      ],
      value: placement.choice || "",
      invalid: model.workflow.validation.firstInvalidField === "rule-choice",
      attributes: {
        "data-field": "rule-choice",
        "aria-label": "Forma della sagoma",
      },
    });
    choice.addEventListener("change", (event) => callbacks.onVariantChange?.(
      event.target.value,
    ));
    details.append(createField(documentRef, {
      id: choice.id,
      label: "Forma",
      control: choice,
      hint: "La scelta viene salvata nella zona persistente.",
      invalid: model.workflow.validation.firstInvalidField === "rule-choice",
    }));
  }
  if (placement.visibleAction) {
    const choiceMissing = placement.choiceRequired && !placement.choice;
    const button = createButton(documentRef, {
      label: placement.actionLabel,
      className: "unified-secondary-button unified-placement-action",
      disabled: placement.pending || choiceMissing,
      attributes: {
        "data-placement-action": placement.policy,
      },
    });
    button.addEventListener("click", () => callbacks.onPlacement?.());
    details.append(button);
  }
  if (placement.confirmVisible) {
    const controls = createNode(documentRef, "div", {
      className: "unified-placement-controls",
    });
    if (placement.progressLabel) {
      controls.append(createNode(documentRef, "span", {
        className: "unified-placement-progress",
        text: placement.progressLabel,
        attributes: { "aria-live": "polite" },
      }));
    }
    const confirm = createButton(documentRef, {
      label: placement.isBatch ? "Conferma oggetti" : "Conferma sagoma",
      className: "unified-primary-button unified-placement-action",
      disabled: placement.isBatch && !placement.batchComplete,
      attributes: {
        "data-placement-confirm": "true",
      },
    });
    confirm.addEventListener("click", () => callbacks.onPlacementConfirm?.());
    controls.append(confirm);
    if (placement.cancelVisible) {
      const cancel = createButton(documentRef, {
        label: "Annulla area",
        className: "unified-secondary-button",
        attributes: { "data-placement-cancel": "true" },
      });
      cancel.addEventListener("click", () => callbacks.onPlacementCancel?.());
      controls.append(cancel);
    }
    details.append(controls);
  }
  if (placement.unlockVisible) {
    const unlock = createButton(documentRef, {
      label: "Modifica bersagli",
      className: "unified-secondary-button unified-placement-action",
      disabled: placement.pending,
      attributes: { "data-placement-unlock": "true" },
    });
    unlock.addEventListener("click", () => callbacks.onPlacementUnlock?.());
    details.append(unlock);
  }
  if (placement.note) {
    details.append(createNode(documentRef, "div", {
      className: "unified-placement-note",
      text: placement.note,
    }));
  }
  section.append(details);
  if (placement.error) {
    section.append(createNode(documentRef, "div", {
      className: "unified-inline-error",
      text: placement.error,
      attributes: { role: "alert" },
    }));
  }
  return section;
}
