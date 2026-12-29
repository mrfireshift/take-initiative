// vite.config.js
import { build as viteBuild, defaultClientConditions, defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { createBuildMetadata } from "./scripts/build-metadata.mjs";
import { devManifestPlugin } from "./scripts/dev-manifest.mjs";
import { perfRunsDevPlugin } from "./scripts/perf-runs-dev-plugin.mjs";
import path from "node:path";   // 👈 usa path cross-platform (Windows ok)

const packageJson = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

// `--mode vtt` builds the version of Take Initiative for its own VTT (take-initiative-vtt, lotto L0): the "vtt"
// condition picks src/platform/vtt/ for "#platform" (package.json "imports"), the Owlbear Rodeo SDK becomes the facade
// over the VTT's host, and the output goes to dist-vtt/. Any other mode is the Owlbear version, unchanged.
const vttBuild = () => {
  let output = "dist-vtt";
  return ({
  resolve: {
    conditions: ["vtt", ...defaultClientConditions],
    alias: [{ find: /^@owlbear-rodeo\/sdk$/, replacement: path.resolve(process.cwd(), "src/platform/vtt/sdk.js") }],
  },
  build: { outDir: "dist-vtt" },
  plugins: [
    // Every page gets the VTT's theme (src/platform/vtt/theme.css, lots PU-2 and UT of the VTT's docs/STUDIO_POPUP.md):
    // a stylesheet in the head, so no page shows Owlbear's colours first.
    {
      name: "take-initiative-vtt-theme",
      transformIndexHtml: {
        order: "pre",
        // UT-5: and the module that follows the campaign's theme, live (src/platform/vtt/themeLive.js); TE-7 of the
        // VTT: before it, the window's «Riduci le animazioni» (displayLive.js), ahead of every page's own scripts.
        handler: (html) => html.replace(
          "</head>",
          '    <link rel="stylesheet" href="/src/platform/vtt/theme.css" />\n'
            + '    <script type="module" src="/src/platform/vtt/displayLive.js"></script>\n'
            + '    <script type="module" src="/src/platform/vtt/themeLive.js"></script>\n  </head>',
        ),
      },
    },
    // F4-11 of the VTT (docs/PIANO_FASE_4B.md, F4-D18 (a), contract 1.16): the filters the VTT's server applies to what
    // each player receives, bundled alone next to the pages (src/platform/vtt/recipientFilters.js), without the SDK.
    {
      name: "take-initiative-vtt-recipient-filters",
      apply: "build",
      configResolved(config) { output = config.build.outDir; },
      async closeBundle() {
        await viteBuild({
          configFile: false,
          logLevel: "warn",
          build: {
            outDir: output,
            copyPublicDir: false,
            emptyOutDir: false,
            minify: false,
            target: "node22",
            lib: { entry: path.resolve(process.cwd(), "src/platform/vtt/recipientFilters.js"), formats: ["es"], fileName: () => "recipient-filters.js" },
          },
        });
      },
    },
  ],
  });
};

export default defineConfig(({ mode }) => {
  const buildInfo = createBuildMetadata({ version: packageJson.version });
  const vtt = mode === "vtt" ? vttBuild() : null;

  return {
  base: "/", // (se userai GitHub Pages con sottocartella, poi lo cambiamo)

  ...(vtt ? { resolve: vtt.resolve } : {}),

  define: {
    __TAKE_INITIATIVE_BUILD_INFO__: JSON.stringify(buildInfo),
  },

  plugins: [
    // `npm run dev` only: «Take Initiative! (LOCALE)» with amber icons, told apart from the online build in OBR.
    devManifestPlugin({
      readManifest: () => JSON.parse(readFileSync(new URL("./public/manifest.json", import.meta.url), "utf8")),
    }),
    // `npm run dev` only: the measurement session saves the probe's exports in perf-runs/ (src/perfSessionRunner.js).
    perfRunsDevPlugin(),
    ...(vtt ? vtt.plugins : []),
    {
      name: "take-initiative-build-info",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "build-info.json",
          source: `${JSON.stringify(buildInfo, null, 2)}\n`,
        });
        this.emitFile({
          type:"asset",
          fileName:"licenses/pdfjs-dist.txt",
          source:"PDF.js · Mozilla Foundation · https://mozilla.github.io/pdf.js/\n"+
            readFileSync(new URL("./node_modules/pdfjs-dist/LICENSE",import.meta.url),"utf8"),
        });
      },
    },
  ],

  server: {
    cors: { origin: "https://www.owlbear.rodeo" },
  },

  build: {
    ...(vtt ? vtt.build : {}),
    rollupOptions: {
      // 👇 usa percorsi ASSOLUTI (Windows-friendly)
      input: {
        bossActions: path.resolve(process.cwd(), "boss-actions.html"),
        pcAttack: path.resolve(process.cwd(), "pc-attack.html"),
        main:    path.resolve(process.cwd(), "index.html"),
        actionLauncher: path.resolve(process.cwd(), "action-launcher.html"),
        background: path.resolve(process.cwd(), "background.html"),
        ctxAdd:  path.resolve(process.cwd(), "ctx-add.html"),
        ctxMark: path.resolve(process.cwd(), "ctx-mark.html"),
        ctxList: path.resolve(process.cwd(), "ctx-list.html"),
        ctxPush: path.resolve(process.cwd(), "ctx-push.html"),
        ctxElevation: path.resolve(process.cwd(), "ctx-elevation.html"),
        spellPush: path.resolve(process.cwd(), "spell-push.html"),
        ctxSpells: path.resolve(process.cwd(), "ctx-spells.html"),
        ctxConditions: path.resolve(process.cwd(), "ctx-conditions.html"),
        ctxMonster: path.resolve(process.cwd(), "ctx-monster.html"),
        effectsModal: path.resolve(process.cwd(), "effects-modal.html"),
        effectDuration: path.resolve(process.cwd(), "effect-duration.html"),
        spellPillActions: path.resolve(process.cwd(), "spell-pill-actions.html"),
        spellsModal: path.resolve(process.cwd(), "spells-modal.html"),
        spellUnifiedPanel: path.resolve(process.cwd(), "spell-unified-panel.html"),
        referenceModal: path.resolve(process.cwd(), "reference-modal.html"),
        adventure: path.resolve(process.cwd(), "adventure.html"),
        quickHpModal: path.resolve(process.cwd(), "quick-hp-modal.html"),
        groupRest: path.resolve(process.cwd(), "group-rest.html"),
        partyGlance: path.resolve(process.cwd(), "party-glance.html"),
        statblockPopout: path.resolve(process.cwd(), "statblock-popout.html"),
        historyModal: path.resolve(process.cwd(), "history-modal.html"),
        clocksModal: path.resolve(process.cwd(), "clocks-modal.html"),
        distance3dModal: path.resolve(process.cwd(), "distance-3d-modal.html"),
        aoeSettings: path.resolve(process.cwd(), "aoe-settings.html"),
        concentrationWarning: path.resolve(process.cwd(), "concentration-warning.html"),
        speedWarning: path.resolve(process.cwd(), "speed-warning.html"),
        deathSaveNotice: path.resolve(process.cwd(), "death-save-notice.html"),
        wildMagicSurge: path.resolve(process.cwd(), "wild-magic-surge.html"),
        counterspell: path.resolve(process.cwd(), "counterspell.html"),
        bossLinkNotice: path.resolve(process.cwd(), "boss-link-notice.html"),
        turnNotice: path.resolve(process.cwd(), "turn-notice.html"),
        initiativeCardModal: path.resolve(process.cwd(), "initiative-card-modal.html"),
        spellBoardTokenCard: path.resolve(process.cwd(), "spell-board-token-card.html"),
        factionConfigurator: path.resolve(process.cwd(), "faction-configurator.html"),
        compactEffects: path.resolve(process.cwd(), "compact-effects.html"),
        initiativeCardContextMenu: path.resolve(process.cwd(), "initiative-card-context-menu.html"),
        trackerQuickActions: path.resolve(process.cwd(), "tracker-quick-actions.html"),
        compactAdminMenu: path.resolve(process.cwd(), "compact-admin-menu.html"),
        playerScreen: path.resolve(process.cwd(), "player-screen.html"),
        diceTray: path.resolve(process.cwd(), "dice-tray.html"),
        diceNotice: path.resolve(process.cwd(), "dice-notice.html"),
        diceBoard: path.resolve(process.cwd(), "dice-board.html"),
        reactionNotice: path.resolve(process.cwd(), "reaction-notice.html"),
        sourceFollow: path.resolve(process.cwd(), "source-follow.html"),
        reactionMove: path.resolve(process.cwd(), "reaction-move.html"),
        compactRoundTab: path.resolve(process.cwd(), "compact-round-tab.html"),
        spellActiveResolution: path.resolve(process.cwd(), "spell-active-resolution.html"),
        delayedBlastFireballResolution: path.resolve(process.cwd(), "delayed-blast-fireball-resolution.html"),
        spellTurnActionChoice: path.resolve(process.cwd(), "spell-turn-action-choice.html"),
        customAuraModal: path.resolve(process.cwd(), "custom-aura-modal.html"),
        sharedHpModal: path.resolve(process.cwd(), "shared-hp-modal.html"),
        optionsModal: path.resolve(process.cwd(), "options-modal.html"),
        dataCenter: path.resolve(process.cwd(), "data-center.html"),
      },
    },
  },
  };
});
