# AGENTS.md

## Project context

This project is an Owlbear Rodeo initiative tracker extension.

The plugin tracks initiative, HP, active turn state, conditions, spells, boss mechanics, tracker cards, map HP bars, and turn labels.

The project is already functional. Do not rewrite the architecture unless explicitly requested.

## Core rules

Preserve existing behavior.

Prefer small, reviewable patches.

Do not perform broad refactors while fixing bugs.

Do not rename existing functions, constants, metadata keys, or files unless explicitly requested.

Do not simplify active-turn logic, render queues, stale-state guards, or metadata reconciliation unless the task specifically targets those systems.

Do not replace metadata objects wholesale. Always merge existing metadata.

## Metadata

The token metadata key is:

`com.thebigpicture.initiative/meta`

The scene tracker state key is:

`com.thebigpicture.initiative/state`

These keys must not be changed.

Token metadata is the source of truth for creature-specific data such as HP, max HP, initiative, attitude, conditions, spells, and boss-specific values.

Scene metadata is the source of truth for global tracker state such as initiative order and current turn.

## Fragile areas

`src/initiativeList.js` is a large state/UI/effects hub. Treat it as fragile.

Before editing `src/initiativeList.js`, identify the exact function involved and change only the necessary block.

`renderAll()` intentionally guards against destroying active inline editors. Do not bypass those guards.

Active-turn navigation uses queues, revision checks, stale-state filtering, and virtual IDs. Do not assume every ID in `state.order` is a real scene item.

Virtual Lair, Paragon, and Epic IDs may appear in the initiative order.

Map HP bars are scene attachment items. Do not update, delete, or recreate attachment items indiscriminately.

Spell ticking and round-change logic may exist in more than one nearby path. Inspect both paths before changing spell or round behavior.

## Dice at the table and online

In the Tavolo profile, rolls are always physical. Ask for the result, without an electronic roll button or automatic roll. Only the Online profile may offer or perform electronic rolls. Check the active room profile, independently of whether the plugin runs in the VTT or Owlbear.

## HP rules

Canonical HP fields are:

`meta.hp`
`meta.hpMax`

Do not introduce alternative HP fields unless explicitly requested.

Tracker HP bars and map HP bars must derive from the same canonical HP metadata.

Do not store visual bar widths as source data.

Persistent PC fallback memory lives in `src/hpMemory.js`. Do not remove or bypass it casually.

## Working method

For every task:

1. Identify the exact files and functions involved.
2. Explain the intended patch before editing.
3. Modify the smallest possible amount of code.
4. Preserve existing function names.
5. Run the available build command after changes.
6. Report the changed files, what changed, and the build result.

If a requested change could affect HP sync, active turn, initiative order, map HP bars, or metadata loops, stop and explain the risk before editing.

## Two platform versions (mirror rule)

Take Initiative is built in two versions from this same repository: the Owlbear Rodeo extension (`npm run build`, `dist/`) and the version for its own VTT, take-initiative-vtt (`npm run build:vtt`, `dist-vtt/`). Every change must work in both. See the VTT's `docs/STUDIO_VTT.md` (decisions D1–D7) and `docs/PIANO_FASE_1.md` (lot L0).

- The core (rules, pages, tracker, consoles) is shared. Platform differences live only under `src/platform/`: `obr/` and `vtt/` are the two implementations of the same services, imported as `#platform` (`package.json` "imports", condition `vtt`).
- A change to a platform service updates both implementations in the same commit, with the same exports.
- A commit is finished only when `npm test` and `npm run test:vtt` both pass.
- `@owlbear-rodeo/sdk` stays the base API in the core. In the VTT build it resolves to `src/platform/vtt/sdk.js`, which forwards to the VTT's host: do not import Owlbear internals the VTT cannot provide.
- A feature that needs a capability Owlbear lacks (`src/platform/capabilityNames.js`) must degrade on Owlbear in a declared way, approved by the user. Never make a feature VTT-only silently.
- Never move or rename existing files to build the platform layer: wrap the Owlbear code where it is.
- Room tests (`docs/PROVE_IN_STANZA.md`) record the result in both hosts once the VTT can run them.

## Communication with the user

Whenever you ask the user to approve one or more decisions, always summarize them in the same message, even if they are already written in a study or plan. For each decision give:

- its label (for example D4);
- what it decides, in one sentence;
- the options;
- the recommended option and what it implies.

Never ask a bare question such as "Approve D4–D7?": without the summary the user cannot tell what is being asked.
