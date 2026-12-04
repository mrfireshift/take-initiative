# Third-Party Notices

## D&D 5e SRD 5.1

Spell metadata in `src/spells-srd-5.1.json`, the Italian encyclopedia data
in `src/spell-reference-it.json` and the Italian rules compendium in
`src/rules-reference-it.json` (generated from the official Italian PDF by
`scripts/generate-srd-rules-reference.mjs`) derive from the D&D 5e System
Reference Document 5.1 by Wizards of the Coast LLC and are used under the
Creative Commons Attribution 4.0 International license.

- Official Italian source: https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1_IT.pdf
- License: https://creativecommons.org/licenses/by/4.0/
- Structured upstream: https://github.com/5e-bits/5e-database
- API used by the reproducible import script: https://www.dnd5eapi.co/api/2014/spells

Attribution: Dungeons & Dragons SRD 5.1 © Wizards of the Coast LLC, licensed
under CC BY 4.0. Wizards of the Coast does not endorse this project.

## Embers-matched WebM visuals

The matched spell visuals reuse WebM assets published by JB2A and consumed by
the Embers extension. The plugin references the public JB2A free asset bucket
directly and does not require Embers to be installed. The runtime contains a
small, source-aware effect mapping; it does not bundle the Embers extension or
its catalog.

- Asset source: https://jb2a-free.s3.eu-west-3.amazonaws.com/
- Asset library: https://library.jb2a.org/
- License: Creative Commons Attribution-NonCommercial-ShareAlike 4.0
  International: https://creativecommons.org/licenses/by-nc-sa/4.0/
- Embers integration reference: https://github.com/ArmindoFlores/embers

## Italian spell-name terminology

Italian display names in src/spells-it-2014.json use the community D&D 5e
Italian-English glossary by karsus and Rubens Pischedda as a terminology
reference. Only short spell-name pairs are retained; descriptions and other
glossary content are not included.

- Glossary: https://gist.github.com/rubenspischedda/23c0db6a3b22160c392ae8b0269a0b55
- Original glossary page: https://www.dragonslair.it/files/file/349-glossario-termini-dd-5e-italiano-inglese/

## three.js

3D rendering of the Online dice tray.

- Package: `three` 0.186.1, https://github.com/mrdoob/three.js
- License: MIT. Copyright © 2010-2026 three.js authors.

## cannon-es

Physics of the Online dice tray.

- Package: `cannon-es` 0.20.0, https://github.com/pmndrs/cannon-es
- License: MIT. Copyright (c) 2015 cannon.js Authors, Copyright (c) 2020 pmndrs.

## Owlbear Rodeo Dice

The 3D dice of the Online dice tray (meshes, colliders, number locators, the eight dice styles, the tray and the
light map in `public/dice/`, and the data read from them in `src/diceAssets.json`) come from Owlbear Rodeo Dice,
imported with `scripts/import-owlbear-dice-assets.mjs`. The throw ranges follow its `DiceThrower`.

- Source: https://github.com/owlbear-rodeo/dice (commit ccc32beceee0888c0a48129fbb23f4a636c710ee)
- License: GNU General Public License v3. Copyright (C) 2023 Owlbear Rodeo.

## Lucide

Generic icons in `public/` (rules in `docs/ICONE.md`), taken one file at a time from `lucide-static` 1.87.0
(https://lucide.dev), license ISC. Each file is Lucide's drawing with the attributes of `docs/ICONE.md`; the
composed ones add a stroke of their own.

| File | Lucide icon |
|---|---|
| `add.svg` | `shield-plus` |
| `remove.svg` | `shield-minus` |
| `mark.svg` | `shield-ellipsis` |
| `boss.svg` | `skull` |
| `boss-remove.svg` | `skull`, with a stroke across |
| `elevation.svg` | `move-vertical` |
| `shared-hp.svg` | `link` |
| `conditions.svg` | `scan-eye` |
| `character-sheet.svg` | `file-user` |
| `history.svg` | `history` |
| `options.svg` | `settings` |
| `group-rest.svg` | `flame-kindling` |
| `lair-actions.svg` | `mountain`, with a cave |
| `reference.svg` | `book-open-text` |
| `info.svg` | `info` |
| `log-clear.svg` | `list-x` |
| `log-delete.svg` | `trash-2` |
| `log-export.svg` | `download` |
| `log-more.svg` | `ellipsis` |
| `log-new.svg` | `file-plus` |
| `log-note.svg` | `message-square-plus` |
| `log-snapshot.svg` | `camera` |
| `dice-tool.svg` | `dices` |
| `aoe-style.svg` | `palette` |
| `aoe-confirm.svg` | `circle-check` |
| `aoe-cancel.svg` | `circle-x` |
| `aoe-reselect.svg` | `refresh-ccw-dot` |
| `close.svg` | `x` |
| `plus.svg` | `plus` |
| `minus.svg` | `minus` |
| `reset.svg` | `rotate-ccw` |
| `chevron-left.svg` | `chevron-left` |
| `chevron-right.svg` | `chevron-right` |
| `chevron-up.svg` | `chevron-up` |
| `chevron-down.svg` | `chevron-down` |
| `more.svg` | `ellipsis` |
| `hp-adjust.svg` | `diff` |
| `edit.svg` | `pencil` |
| `star.svg` | `star` |
| `delete.svg` | `trash-2` |
| `active-turn.svg` | `swords` |
| `attacks.svg` | `sword` |
| `quick-actions.svg` | `zap` |
| `map-labels.svg` | `tags` |
| `combat-log.svg` | `scroll-text` |
| `undo.svg` | `undo-2` |
| `class-feature.svg` | `award` |
| `class-feature-recharge.svg` | `battery-charging` |
| `readied-action.svg` | `hourglass` |
| `readied-trigger.svg` | `circle-play` |

```
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

Of these, according to Lucide's `LICENSE` file, `link`, `info`, `trash-2`, `download`, `x`, `plus`, `minus` and the
four `chevron-*` are derived from Feather (https://feathericons.com), license MIT:

```
The MIT License (MIT)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

```
The MIT License (MIT)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
