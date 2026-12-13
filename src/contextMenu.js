  // src/contextMenu.js
  import {
    cleanupOwnedElevationLabels,
    mountElevationLabelWatcher,
    reconcileAllElevationLabels,
    unmountElevationLabelWatcher,
  } from "./elevationLabel.js";
  import OBR from "@owlbear-rodeo/sdk";
  import { openBossActionsPopover } from "./bossActionsLauncher.js";
  import { ID } from "./constants.js";
  import { SPELL_BOARD_TOKEN_ACTOR_SPELL_IDS, SPELL_BOARD_TOKEN_META_KEY } from "./spellBoardTokenCore.js";
  import { SPELL_STATIC_ZONE_META_KEY, SPELL_ZONE_HOVER_MAX_SQUARES } from "./spellStaticZoneCore.js";
  import { AOE_AREA_META_KEY } from "./aoeStyle.js";
  import { openTrackedPopover } from "./popoverDragHost.js";
  import {
    enqueueInitiativeStateReducer,
    nextInitiativeStateCommandId,
  } from "./initiativeStateGateway.js";
  import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
  import { createParagonToggleExecutor } from "./paragonToggleCore.js";
  import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
  import { selectElevationLabelsEnabled, selectOnlineRoomProfile } from "./options/optionsSelectors.js";
  import {
    bindOptionalRuntimeOption,
    createOptionalRuntimeLifecycle,
  } from "./options/optionalRuntimeLifecycle.js";
  export { ID }; // re-export per compatibilità con eventuali import esistenti

  /** Chiavi e util */
  const META_KEY = `${ID}/meta`;
  const elevationLabelsLifecycle = createOptionalRuntimeLifecycle({
    name: "elevation-labels",
    mount: mountElevationLabelWatcher,
    unmount: unmountElevationLabelWatcher,
    cleanupOwnedOutputs: cleanupOwnedElevationLabels,
    reconcileFull: reconcileAllElevationLabels,
  });

  const BASE_URL = (import.meta?.env?.BASE_URL ?? "/"); // es. "/" o "/initiative-tracker/"
  const ORIGIN   = window.location.origin.replace(/\/+$/, "");
  const ASSET    = (name) => `${ORIGIN}${BASE_URL}${name}`.replace(/([^:]\/)\/+/g, "$1");

  // Icone (i file stanno in 'public/', ma si servono dalla root)
  const ICON_ADD    = ASSET("add.svg");
  const ICON_MARK   = ASSET("mark.svg");
  const ICON_REMOVE = ASSET("remove.svg");
  const ICON_BOSS = ASSET("boss.svg");
  const ICON_BOSS_OFF = ASSET("boss-remove.svg");
  const ICON_ELEVATION = ASSET("elevation.svg");
  const ICON_CUSTOM_AURA = ASSET("aoe-circle.svg");
  
  // ===== DEBUG =====
const DEBUG_CTX = false;
const clog = (...a) => { if (DEBUG_CTX) console.debug("[ctx]", ...a); };

// Dump rapido: nome, id, inInitiative, hp/hpMax, attitude
async function dumpItems(ids, label) {
  if (!DEBUG_CTX) return;
  try {
    const idset = new Set(ids);
    const arr = await OBR.scene.items.getItems(i => idset.has(i.id));
    clog(label, arr.map(i => ({
      id: i.id,
      name: i.name,
      inInitiative: !!i.metadata?.[META_KEY]?.inInitiative,
      hp: i.metadata?.[META_KEY]?.hp,
      hpMax: i.metadata?.[META_KEY]?.hpMax,
      att: i.metadata?.[META_KEY]?.attitude,
    })));
  } catch (e) {
    console.warn("[ctx] dumpItems error:", e?.message || e);
  }
}

  /** Evita doppie registrazioni in dev/HMR */
  if (!window.__TBP_CTX_MOUNTED) {
    window.__TBP_CTX_MOUNTED = false;
  }

  /* ----------------------------- Filtri utili ----------------------------- */
  function isCharacter() {
  return { key: "layer", value: "CHARACTER" };
  }
  function hasMeta(op /* "==" | "!=" */) {
  return { key: ["metadata", META_KEY], operator: op, value: undefined };
  }
  function isNotPC() {
  return { key: ["metadata", META_KEY, "attitude"], operator: "!=", value: "pc" };
  }

  /* ----------------------- Altezza submenu (embed) ------------------------ */
  // ctx-mark.html and ctx-add.html: four rows of the card menu (31px), 4px around (MC-D4 of the VTT).
  const ROW_H = 31;
  const PAD_Y = 4;
  const EMBED_4ROWS_H = PAD_Y * 2 + ROW_H * 4; // = 132px
  // ctx-conditions.html: 7 rows of quick conditions (28px, 2px apart), the "Tutte le condizioni…" row, 6px padding.
  const CONDITIONS_EMBED_H = 6 * 2 + 28 * 7 + 2 * 6 + 4 + 34;

  /* --------------------------- Group unificato ---------------------------- */
  const MENU_GROUP = `${ID}/initiative-manage`;
  const CUSTOM_AURA_MODAL_ID = `${ID}/custom-aura-modal`;

  async function customAuraPopoverOptions(tokenIds, { mode = "" } = {}) {
    let viewportWidth = 1200;
    let viewportHeight = 800;
    try { viewportWidth = Number(await OBR.viewport.getWidth()) || viewportWidth; } catch {}
    try { viewportHeight = Number(await OBR.viewport.getHeight()) || viewportHeight; } catch {}
    const isQuickApply = mode === "apply-preset";
    const width = Math.min(isQuickApply ? 460 : 540, Math.max(360, viewportWidth - 32));
    const height = Math.min(isQuickApply ? 480 : 680, Math.max(360, viewportHeight - 96));
    const query = new URLSearchParams();
    for (const tokenId of tokenIds) query.append("tokenId", tokenId);
    if (mode) query.append("mode", mode);

    return {
      id: CUSTOM_AURA_MODAL_ID,
      url: `/custom-aura-modal.html?${query.toString()}`,
      width,
      height,
      anchorReference: "POSITION",
      anchorPosition: {
        left: Math.max(12, viewportWidth - width - 64),
        top: Math.max(12, Math.round((viewportHeight - height) / 2)),
      },
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      marginThreshold: 12,
      hidePaper: true,
    };
  }

  /* --------------------------- Helper “chiudi” ---------------------------- */
  function closeContextMenuSoon() {
    Promise.resolve().then(() => {
      OBR.player.deselect().catch(() => {});
    });
    setTimeout(() => {
      OBR.player.deselect().catch(() => {});
    }, 20);

  }
  // FIX: usa un filtro per id, non un array
async function toggleLegendaryDefault(itemIds) {
  if (!itemIds?.length) return;

  const idset = new Set(itemIds);
  const items = await OBR.scene.items.getItems(i => idset.has(i.id));

  const allHave = items.length > 0 && items.every(it => !!it.metadata?.[META_KEY]?.legendary);

  if (!allHave) {
    const blocked = items.some(it => {
      const p = it.metadata?.[META_KEY]?.paragon;
      const e = it.metadata?.[META_KEY]?.epic;
      return (p && Number(p.actions) > 1) || !!e;
    });
    if (blocked) {
      console.warn("[legendary] impossibile attivare: token con Paragon/Epic attivo");
      return;
    }
  }

  await OBR.scene.items.updateItems(itemIds, (draft) => {
    for (const it of draft) {
      const m  = it.metadata || {};
      const me = { ...(m[META_KEY] || {}) };
      if (allHave) {
        if (me.legendary) delete me.legendary;
        if (me.legendaryResistances) delete me.legendaryResistances;
      } else {
        me.legendary = { max: 3, current: 3 };
        me.legendaryResistances = {
          max: 3,
          current: 3,
        };
      }
      m[META_KEY] = me;
      it.metadata = m;
    }
  });
}
const paragonToggleExecutor = createParagonToggleExecutor({
  readItems: (ids) => OBR.scene.items.getItems(ids),
  updateItems: (ids, updater) => OBR.scene.items.updateItems(ids, updater),
  readBackItems: (ids) => OBR.scene.items.getItems(ids),
  getRole: async () => {
    try { return await OBR.player.getRole(); } catch { return "PLAYER"; }
  },
  getSceneContext: () => {
    const epoch = currentSceneEpoch();
    return { ready: isCurrentSceneEpoch(epoch), identity: null, epoch };
  },
  isSceneCurrent: (captured) => isCurrentSceneEpoch(captured.epoch),
  patchParagonInits: ({ commandId, disabledIds, scene }) => enqueueInitiativeStateReducer({
    commandId: commandId || nextInitiativeStateCommandId("paragon-cleanup"),
    kind: "paragon-cleanup",
    ownedFields: ["paragonInits"],
    payload: { kind: "paragon-cleanup", disabledIds: [...disabledIds] },
    sceneEpoch: scene.epoch,
    reducer: (previous) => {
      const paragonInits = {
        ...(previous?.paragonInits && typeof previous.paragonInits === "object"
          ? previous.paragonInits
          : {}),
      };
      for (const id of disabledIds) {
        if (Object.hasOwn(paragonInits, id)) delete paragonInits[id];
      }
      return { paragonInits };
    },
  }),
});

async function toggleParagonBossOn(ids, desiredEnabled = null, options = {}) {
  const commandId = options.commandId || nextInitiativeStateCommandId("paragon-toggle");
  const result = await paragonToggleExecutor.enqueue({
    ids,
    desiredEnabled,
    commandId,
  });
  if (result?.status === "blocked") {
    console.warn("[paragon] impossibile attivare: token con Legendary/Epic attive");
  } else if (result?.status === "failed") {
    console.warn("[paragon] comando fallito", result.reason || result.error?.message || "errore sconosciuto");
  } else if (result?.cleanupPending) {
    console.warn("[paragon] token applicato, cleanup state pending");
  }
  return result;
}

async function toggleEpicBossOn(ids) {
  if (!ids?.length) return;

  const idset = new Set(ids);
  const items = await OBR.scene.items.getItems(i => idset.has(i.id));

  const blocked = items.some(it => {
    const me   = it.metadata?.[META_KEY];
    const leg  = me?.legendary && Number(me.legendary.max) > 0;
    const par  = me?.paragon && Number(me.paragon.actions) > 1;
    return leg || par;
  });
  if (blocked) {
    console.warn("[epic] impossibile attivare: token con Legendary/Paragon attivi");
    return;
  }

  await OBR.scene.items.updateItems(ids, (draft) => {
    for (const it of draft) {
      const me = { ...(it.metadata?.[META_KEY] || {}) };
      if (me.epic) { delete me.epic; }
      else { me.epic = { enabled: 1 }; me.initiative = 20; }
      it.metadata = { ...(it.metadata || {}), [META_KEY]: me };
    }
  });
}

  /* ============================ REGISTRAZIONE ============================= */
  export function setupContextMenu() {
    if (window.__TBP_CTX_MOUNTED) return;
    window.__TBP_CTX_MOUNTED = true;

    bindOptionalRuntimeOption({
      service: runtimeOptionsService,
      selector: selectElevationLabelsEnabled,
      lifecycle: elevationLabelsLifecycle,
    });

    OBR.contextMenu.create({
      id: `${ID}/boss-actions`,
      group: MENU_GROUP,
      // The creatures whose card shows the Boss Actions launcher (lot U2): an Epic boss (Abilita Boss Epico) or one
      // bound to a boss profile; without a profile the console opens on its binding.
      icons: [{ icon: ICON_BOSS, label: "Console Boss", filter: { roles: ["GM"], every: [
        isCharacter(), { key: "type", value: "IMAGE" },
      ], some: [
        { key: ["metadata", META_KEY, "epic"], operator: "!=", value: undefined },
        { key: ["metadata", META_KEY, "initiativeCard", "bossActionBinding"], operator: "!=", value: undefined },
      ] } }],
      onClick: async (context) => {
        if (context.items?.length === 1) await openBossActionsPopover(context.items[0].id);
      },
    });

    // SB-2 of the VTT (docs/STUDIO_STATBLOCK_CLIC_CENTRALE.md, SB-D5 (b)): a monster's stat block popout from its token,
    // in both versions (in the VTT the middle click opens it too). A monster's card with a stat block reference, not a
    // PC: the sheet's rule (pcAttackHasStatblock), checked again on the click.
    OBR.contextMenu.create({
      id: `${ID}/statblock-popout`, group: MENU_GROUP,
      icons: [{ icon: ASSET("statblock-popout.svg"), label: "Statblock", filter: { roles: ["GM"], every: [
        isCharacter(),
        { key: ["metadata", META_KEY, "initiativeCard", "monster", "ref"], operator: "!=", value: undefined },
        { key: ["metadata", META_KEY, "attitude"], operator: "!=", value: "pc" },
      ] } }],
      onClick: async ({ items }) => {
        if (await OBR.player.getRole() !== "GM") return;
        const [{ pcAttackHasStatblock }, { openStatblockPopout }] = await Promise.all([
          import("./pcAttackStatblockCore.js"), import("./statblockPopout.js"),
        ]);
        for (const item of items || []) {
          if (pcAttackHasStatblock(item)) await openStatblockPopout(item.id);
        }
      },
    });

    // DG-5 of the VTT (docs/STUDIO_DATI_DI_GIOCO.md, DG5-D4 (a)): «Mostro…», a monster of Dati → Mostri for the selected
    // creatures (ctx-monster.html): its stat block, hit points, size and Legendary. Never a PC's token.
    OBR.contextMenu.create({
      id: `${ID}/monster-model-assign`, group: MENU_GROUP,
      icons: [{ icon: ASSET("data-center.svg"), label: "Mostro…", filter: { roles: ["GM"], every: [
        isCharacter(),
        { key: ["metadata", META_KEY, "attitude"], operator: "!=", value: "pc" },
      ] } }],
      embed: { url: "/ctx-monster.html", height: 6 * 2 + 32 + 6 + 152 },
    });

    OBR.contextMenu.create({
      id: `${ID}/shared-hp`, group: MENU_GROUP,
      icons: [{ icon: ASSET("shared-hp.svg"), label: "PF condivisi", filter: { roles: ["GM"], every: [isCharacter()] } }],
      onClick: async ({ items }) => {
        if (await OBR.player.getRole() !== "GM") return;
        const query = new URLSearchParams();
        for (const item of items || []) query.append("tokenId", item.id);
        const width = Math.min(500, Math.max(340, Number(await OBR.viewport.getWidth()) - 32));
        const height = Math.min(680, Math.max(340, Number(await OBR.viewport.getHeight()) - 72));
        await openTrackedPopover({ id: `${ID}/shared-hp-modal`, url: `/shared-hp-modal.html?${query}`,
          width, height, anchorReference: "POSITION", anchorPosition: { left: 32, top: 32 },
          anchorOrigin: { horizontal: "LEFT", vertical: "TOP" }, transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
          disableClickAway: true, hidePaper: true });
      },
    });

    /* ===================== “Condizioni ›” (lotto 6.7, GM) ===================== */
    // The card menu's quick conditions in a submenu (ctx-conditions.html), the full panel at its end. No "Danno/cura…":
    // the GM edits HP from the card (inline editor), the console stays one click away from the toolbar.
    OBR.contextMenu.create({
      id: `${ID}/conditions`, group: MENU_GROUP,
      icons: [{ icon: ASSET("conditions-panel.svg"), label: "Condizioni ›", filter: { roles: ["GM"], every: [isCharacter()] } }],
      embed: { url: "/ctx-conditions.html", height: CONDITIONS_EMBED_H },
    });

    /* ===================== “Fazione ›” (EMBED, UR-2 of the VTT) ===================== */
    OBR.contextMenu.create({
      id: `${ID}/mark-as`,
      group: MENU_GROUP, // <— TOP-LEVEL
      icons: [
        {
          icon: ICON_MARK,
          label: "Fazione ›",
          filter: {
          roles: ["GM"],
          every: [
          isCharacter(),
          { key: ["metadata", META_KEY, "inInitiative"], operator: "==", value: true }, // ← SOLO se in iniziativa
          ],
          },
        },
      ],
      embed: {
        url: "/ctx-mark.html",
        height: EMBED_4ROWS_H,
      },
    });

    /* =================== “Rimuovi dall’iniziativa” (CLICK) =================== */
    OBR.contextMenu.create({
      id: `${ID}/remove-from-initiative`,
      group: MENU_GROUP, // <— TOP-LEVEL
      icons: [
        {
          icon: ICON_REMOVE,
          label: "Rimuovi dall’iniziativa",
          filter: {
  roles: ["GM"],
  every: [
    isCharacter(),
     { key: ["metadata", META_KEY, "inInitiative"], operator: "==", value: true },
        ],
        },
        },
        ],
      /** @param {import("@owlbear-rodeo/sdk").ContextMenuContext} ctx */
      async onClick(ctx) {
        try {
          const ids = Array.isArray(ctx.items)
            ? ctx.items.map(x => typeof x === "string" ? x : x.id)
            : [];
          if (!ids.length) return;

          clog("remove: ctx.items =", ctx.items);
          clog("remove: ids =", ids);

          await dumpItems(ids, "remove: BEFORE");

          await OBR.scene.items.updateItems(ids, (draft) => {
            for (const it of draft) {
              const m  = it.metadata || {};
              const me = { ...(m[META_KEY] || {}) };
              clog("remove:update", it.name, it.id, "had inInitiative=", !!me.inInitiative);
              delete me.inInitiative;                 // << togli SOLO il flag
              m[META_KEY] = me;
              it.metadata = m;
            }
          });

          await dumpItems(ids, "remove: AFTER (immediate)");
          setTimeout(() => { void dumpItems(ids, "remove: AFTER 200ms"); }, 200);
        } catch (err) {
          console.warn("[contextMenu] remove-from-initiative:", err);
        } finally {
          // chiudi menu e deseleziona
          Promise.resolve().then(() => OBR.player.deselect().catch(() => {}));
          setTimeout(() => OBR.player.deselect().catch(() => {}), 20);
        }
      },
    });

    /* ============== “Aggiungi all’iniziativa come…” (EMBED) ============== */
    OBR.contextMenu.create({
      id: `${ID}/add-to-initiative`,
      group: MENU_GROUP, // <— TOP-LEVEL
      icons: [
        {
          icon: ICON_ADD,
          label: "Aggiungi all’iniziativa…",
          filter: {
          roles: ["GM"],
          every: [
          isCharacter(),
          // Mostra la voce solo se NON è già in iniziativa
          { key: ["metadata", META_KEY, "inInitiative"], operator: "!=", value: true },
          ],
        },
        },
      ],
      embed: {
        url: "/ctx-add.html",
        height: EMBED_4ROWS_H,
      },
    });

    // The GM sets the height of any creature, a player that of a player character (attitude "pc") only. In the Online
    // profile each player has a character of their own: the entry shows on that player's characters only (assigned by
    // the GM, else created by the player), the ones the VTT's server lets them write (F4-11 of the VTT).
    const createElevationMenu = (ownerId = "") => OBR.contextMenu.create({
      id: `${ID}/token-elevation`,
      group: MENU_GROUP,
      icons: [{
        icon: ICON_ELEVATION,
        label: "Imposta quota…",
        filter: {
          roles: ["GM"],
          every: [isCharacter()],
        },
      }, {
        icon: ICON_ELEVATION,
        label: "Imposta quota…",
        filter: {
          roles: ["PLAYER"],
          every: [
            ...(ownerId ? [
              { key: ["metadata", META_KEY, "assignedPlayer", "id"], value: ownerId, coordinator: "||" },
              { key: "createdUserId", value: ownerId },
            ] : []),
            isCharacter(),
            { key: ["metadata", META_KEY, "attitude"], value: "pc" },
          ],
        },
      }],
      embed: {
        url: "/ctx-elevation.html",
        height: 72,
      },
    });
    void createElevationMenu();
    void startRuntimeOptions().then(async () => {
      if (await OBR.player.getRole().catch(() => "GM") === "GM") return;
      const playerId = String(await OBR.player.getId().catch(() => "") || "");
      if (!playerId) return;
      let shownOwner = "";
      runtimeOptionsService.subscribe(selectOnlineRoomProfile, (online) => {
        const ownerId = online === true ? playerId : "";
        if (ownerId === shownOwner) return;
        shownOwner = ownerId;
        void createElevationMenu(ownerId).catch(() => {});
      });
    }).catch(() => {});

    // The same entry for a spell's token that is a creature on the map (Mano arcana): it lives on the PROP layer.
    for (const spellId of SPELL_BOARD_TOKEN_ACTOR_SPELL_IDS) {
      OBR.contextMenu.create({
        id: `${ID}/spell-token-elevation:${spellId}`,
        group: MENU_GROUP,
        icons: [{
          icon: ICON_ELEVATION,
          label: "Imposta quota…",
          filter: {
            roles: ["GM"],
            every: [
              { key: "layer", value: "PROP" },
              { key: ["metadata", SPELL_BOARD_TOKEN_META_KEY, "spellId"], value: spellId },
            ],
          },
        }],
        embed: {
          url: "/ctx-elevation.html",
          height: 72,
        },
      });
    }

    // CAP-CARRIAGE (decision H-1 of 12/11/2026): the height of a zone that holds creatures up (the Watery Sphere), on the
    // zone itself; the creatures it holds go with it (static-zone:set-hover in effectsMutations.js).
    for (const spellId of Object.keys(SPELL_ZONE_HOVER_MAX_SQUARES)) {
      OBR.contextMenu.create({
        id: `${ID}/zone-hover:${spellId}`,
        group: MENU_GROUP,
        icons: [{
          icon: ICON_ELEVATION,
          label: "Imposta quota…",
          filter: {
            roles: ["GM"],
            every: [
              { key: "layer", value: "DRAWING" },
              { key: ["metadata", SPELL_STATIC_ZONE_META_KEY, "spellId"], value: spellId },
              { key: ["metadata", SPELL_STATIC_ZONE_META_KEY, "role"], value: "root" },
            ],
          },
        }],
        embed: {
          url: "/ctx-elevation.html?zone=1",
          height: 72,
        },
      });
    }

    // MP-7 of the VTT: the height of an area laid on the map, above the base of its floor; its targets are proposed again.
    OBR.contextMenu.create({
      id: `${ID}/area-elevation`,
      group: MENU_GROUP,
      icons: [{
        icon: ICON_ELEVATION,
        label: "Imposta quota…",
        filter: {
          roles: ["GM"],
          every: [
            { key: ["metadata", AOE_AREA_META_KEY, "type"], operator: "!=", value: undefined },
            // The zones that hold creatures up have their own entry (CAP-CARRIAGE, below).
            ...Object.keys(SPELL_ZONE_HOVER_MAX_SQUARES).map((spellId) => (
              { key: ["metadata", SPELL_STATIC_ZONE_META_KEY, "spellId"], operator: "!=", value: spellId }
            )),
          ],
        },
      }],
      embed: {
        url: "/ctx-elevation.html?area=1",
        height: 44,
      },
    });

    OBR.contextMenu.create({
      id: `${ID}/custom-aura-manage`,
      group: MENU_GROUP,
      icons: [{
        icon: ICON_CUSTOM_AURA,
        label: "Gestisci aure personalizzate…",
        filter: {
          roles: ["GM"],
          every: [isCharacter()],
        },
      }],
      onClick: async (ctx) => {
        try {
          const tokenIds = [...new Set(
            (Array.isArray(ctx?.items) ? ctx.items : [])
              .map((item) => String(typeof item === "string" ? item : item?.id || "").trim())
              .filter(Boolean),
          )];
          if (!tokenIds.length) return;
          if (tokenIds.length > 1) {
            await OBR.notification.show(
              "Gestisci aure personalizzate richiede un solo token. Per più token usa Applica preset aura…",
              "INFO",
            ).catch(() => {});
            closeContextMenuSoon();
            return;
          }
          await OBR.modal.close(CUSTOM_AURA_MODAL_ID).catch(() => {});
          await OBR.popover.close(CUSTOM_AURA_MODAL_ID).catch(() => {});
          await openTrackedPopover(await customAuraPopoverOptions(tokenIds));
        } catch (error) {
          console.warn("[custom-aura] editor:", error?.message || error);
        }
      },
    });

    OBR.contextMenu.create({
      id: `${ID}/custom-aura-apply-preset`,
      group: MENU_GROUP,
      icons: [{
        icon: ICON_CUSTOM_AURA,
        label: "Applica preset aura…",
        filter: {
          roles: ["GM"],
          every: [isCharacter()],
        },
      }],
      onClick: async (ctx) => {
        try {
          const tokenIds = [...new Set(
            (Array.isArray(ctx?.items) ? ctx.items : [])
              .map((item) => String(typeof item === "string" ? item : item?.id || "").trim())
              .filter(Boolean),
          )];
          if (!tokenIds.length) return;
          await OBR.modal.close(CUSTOM_AURA_MODAL_ID).catch(() => {});
          await OBR.popover.close(CUSTOM_AURA_MODAL_ID).catch(() => {});
          await openTrackedPopover(await customAuraPopoverOptions(tokenIds, { mode: "apply-preset" }));
        } catch (error) {
          console.warn("[custom-aura] preset picker:", error?.message || error);
        }
      },
    });

    // Pulisce le registrazioni legacy, ora gestite dal lister.
    void OBR.contextMenu.remove(`${ID}/spells-embed`).catch(() => {});
    void OBR.contextMenu.remove(`${ID}/remove-condition-embed`).catch(() => {});

  // Abilita Azioni Leggendarie (CLICK)
  OBR.contextMenu.create({
    id: `${ID}/legendary-enable`,
    group: MENU_GROUP,

    icons: [{
      icon: ICON_BOSS,
      label: "Abilita Azioni Leggendarie",
      // Mostra solo su CHARACTER tracciati, senza Paragon, e senza Legendary
      filter: {
        roles: ["GM"],
        every: [
          isCharacter(),
          hasMeta("!="),
          isNotPC(),
          { key: ["metadata", META_KEY, "paragon"],   operator: "==", value: undefined },
          { key: ["metadata", META_KEY, "legendary"], operator: "==", value: undefined },
          { key: ["metadata", META_KEY, "epic"], operator: "==", value: undefined }
        ],
      },
    }],
    onClick: async (ctx) => {
      try {
        const ids = (ctx.items || []).map(i => i.id);
        if (!ids.length) return;
        await toggleLegendaryDefault(ids); // attiva (default 3) perché nessun selezionato le ha
      } catch (err) {
        console.warn("[contextMenu] legendary-enable:", err);
      } finally {
        closeContextMenuSoon();
      }
    },
  });

  /* ===================== “Disabilita Azioni Leggendarie” (CLICK) ===================== */
  OBR.contextMenu.create({
    id: `${ID}/legendary-disable`,
    group: MENU_GROUP,
    icons: [{
      icon: ICON_BOSS_OFF,
      label: "Disabilita Azioni Leggendarie",
      // Mostra solo su CHARACTER tracciati, senza Paragon, e con Legendary presenti
      filter: {
        roles: ["GM"],
        every: [
          isCharacter(),
          hasMeta("!="),
          { key: ["metadata", META_KEY, "paragon"],   operator: "==", value: undefined },
          { key: ["metadata", META_KEY, "legendary"], operator: "!=", value: undefined },
          { key: ["metadata", META_KEY, "epic"], operator: "==", value: undefined }
        ],
      },
    }],
    onClick: async (ctx) => {
      try {
        const ids = (ctx.items || []).map(i => i.id);
        if (!ids.length) return;
        await toggleLegendaryDefault(ids); // spegne perché TUTTI le hanno (allHave === true)
      } catch (err) {
        console.warn("[contextMenu] legendary-disable:", err);
      } finally {
        closeContextMenuSoon();
      }
    },
  });

  /* ===================== “Abilita Boss Paragon” (CLICK) ===================== */
  OBR.contextMenu.create({
    id: `${ID}/paragon-enable`,
    group: MENU_GROUP,
    icons: [{
      icon: ICON_BOSS,
      label: "Abilita Boss Paragon",
      // Mostra solo su CHARACTER tracciati, senza Legendary e senza Paragon
      filter: {
        roles: ["GM"],
        every: [
          isCharacter(),
          hasMeta("!="),
          isNotPC(),
          { key: ["metadata", META_KEY, "legendary"], operator: "==", value: undefined },
          { key: ["metadata", META_KEY, "paragon"],   operator: "==", value: undefined },
          { key: ["metadata", META_KEY, "epic"], operator: "==", value: undefined }
        ],
      },
    }],
    onClick: async ({ items }) => {
      try {
        await toggleParagonBossOn(items.map(i => i.id), true); // ON esplicito
      } finally {
        try { await OBR.player.deselect(); } catch {}
      }
    },
  });

  /* ===================== “Disabilita Boss Paragon” (CLICK) ===================== */
  OBR.contextMenu.create({
    id: `${ID}/paragon-disable`,
    group: MENU_GROUP,
    icons: [{
      icon: ICON_BOSS_OFF,
      label: "Disabilita Boss Paragon",
      // Mostra solo su CHARACTER tracciati, senza Legendary e con Paragon presente
      filter: {
        roles: ["GM"],
        every: [
          isCharacter(),
          hasMeta("!="),
          { key: ["metadata", META_KEY, "legendary"], operator: "==", value: undefined },
          { key: ["metadata", META_KEY, "paragon"],   operator: "!=", value: undefined },
          { key: ["metadata", META_KEY, "epic"], operator: "==", value: undefined }
        ],
      },
    }],
    onClick: async ({ items }) => {
      try {
        await toggleParagonBossOn(items.map(i => i.id), false); // OFF esplicito
      } finally {
        try { await OBR.player.deselect(); } catch {}
      }
    },
  });
  /* ===================== “Abilita Boss Epico” (CLICK) ===================== */
OBR.contextMenu.create({
  id: `${ID}/epic-enable`,
  group: MENU_GROUP,
  icons: [{
    icon: ICON_BOSS,
    label: "Abilita Boss Epico",
    // Mostra solo su CHARACTER tracciati, senza Legendary, senza Paragon, senza Epic
    filter: {
      roles: ["GM"],
      every: [
        isCharacter(),
        hasMeta("!="),
        isNotPC(),
        { key: ["metadata", META_KEY, "legendary"], operator: "==", value: undefined },
        { key: ["metadata", META_KEY, "paragon"],   operator: "==", value: undefined },
        { key: ["metadata", META_KEY, "epic"],      operator: "==", value: undefined },
      ],
    },
  }],
  onClick: async ({ items }) => {
    try { await toggleEpicBossOn(items.map(i => i.id)); } finally {
      try { await OBR.player.deselect(); } catch {}
    }
  },
});

/* ===================== “Disabilita Boss Epico” (CLICK) ===================== */
OBR.contextMenu.create({
  id: `${ID}/epic-disable`,
  group: MENU_GROUP,
  icons: [{
    icon: ICON_BOSS_OFF,
    label: "Disabilita Boss Epico",
    // Mostra solo su CHARACTER tracciati, con Epic presente
    filter: {
      roles: ["GM"],
      every: [
        isCharacter(),
        hasMeta("!="),
        { key: ["metadata", META_KEY, "epic"], operator: "!=", value: undefined },
      ],
    },
  }],
  onClick: async ({ items }) => {
    try { await toggleEpicBossOn(items.map(i => i.id)); } finally {
      try { await OBR.player.deselect(); } catch {}
    }
  },
});
}
