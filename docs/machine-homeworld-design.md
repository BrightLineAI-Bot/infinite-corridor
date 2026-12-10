# The Machine Homeworld: design (phase 1, the region)

Tim, 2026-12-10: "a machine queen city... far out, past a thousand, that's the home world of the Machine Queen... everything silver, metallic or white, and red... different plants, biomechanical... stepped and domed... shaped like the top of the bishop in chess, with that cleft in the top... windows not traditional square ones but long, oblong or organic shapes... white is the foundation, red is the connective tissue... spires, domed roofs... not every building must be enterable; some are just seen."

Phase 1 builds the region itself as overworld ground. Later phases build the quest arc, the capital city (highways, patrols, sneaking on roofs) and the Queen's citadel with her generals. The story names (the Calcine, Sinter, the White Mitre) come from `docs/machine-homeworld-story.md`; Tim may rename them, and every name lives in one table (`MACHINE_HOMEWORLD` in `src/machine-homeworld.ts`).

## 1. Where it lies

- **Landscape version 35.** Only ground first seen at version 35 or later is the homeworld. A section the atlas pinned at 34 or older keeps its old land byte for byte (the tests fingerprint sections in and round it on main b244b41e1 at versions 33 and 34, and game loads of version 34 ground there).
- **One round country**, `place.radius` 24 sections from its centre (about 1,800 sections in all). Its centre lies 1,320 to 1,460 sections out (`place.min`, `place.span`) at a bearing the seed sets, so its nearest edge is always past 1,290 sections from Ember Refuge, beyond the far realms' start.
- **Clear of the far civilisations and far domains**: up to 24 seeded bearings are tried (`place.tries`), and the first that keeps `place.avoid` (6) sections of margin from every far civilisation's country and every far domain's arena is taken (else the clearest).
- **Region**: from version 35 `regionAt` turns every point inside the radius into region type `homeworld`, id `homeworld` (one land, one name, so the region banner fires once on entering), held firm a couple of sections in from the rim (`hold`), with the base fields leaned toward bare ground (`REGIONS.lean.homeworld`: no seas, lakes, swamps, deserts, mountains or strange growth inside). Outside the radius, version 35 is version 34 point for point (tested).
- `applyHomeworld` runs before the plains colour and every older region's pass (those read their own pinned region maps, which know nothing of the homeworld, and skip ground already laid).

## 2. Zones

| Zone | Where | Phase 1 |
| --- | --- | --- |
| Capital (Sinter) | every section whose middle lies within `place.capital` (5.5) sections of the centre: about 97 sections, `capitalFootprint(seed)` | **Reserved, not entered.** `Game.capitalSealed` refuses the crossing (`text.sealed`), the Wayfarer stays on this side and the capital section is never explored. A capital section a journey saw before version 35 is old ground and stays open to it. | No waymark from version 35 ground points into it (`capitalSealed` in `machine-homeworld.ts`, read by `world.ts wayfindingTargets`).
| Outer ring (zone `reach`) | the rest of the circle | Built: the ground, forms, plants, creatures. |
| Seam Wall | outer-ring sections beside a capital section | The wall along each capital-facing edge, its lane shut by a portal, the capital's skyline behind. |

Every section of the homeworld carries `map.homeworld` (`v` 1, `zone`, `capital` {rx, ry, radius, name, citadel}, `centre`, `forms`, `plants`, `wall`), so later phases read the capital's place from any section.

**Room for later phases.** The capital footprint must leave room, near the White Mitre, for the Saggars: a hidden backwater district of refugees and failed models in hiding (Tim moved it inside Sinter's bounds). Phase 3 builds it; phase 1 reserves no settlement spot in the outer ring.

## 3. Palette

All colours are in `HOMEWORLD_LOOK` (the Machine Queen's own, `machine-queen-render.ts QUEEN_LOOK`, extended):

- **Foundation, porcelain white**: plate `#f1ece6`, glaze `#fbf8f4`, shade `#d9d1c8`, deep `#b3a79b`.
- **Connective tissue, crimson**: sinew `#8e1020`, lit `#c21a2e`, dark `#4c0710`, seam `#ff3b4e`, hot `#ffd0d4`.
- **Accents**: silver `#c9ced6` / `#8d949f` / `#eef1f5`; black `#17151a`; a little blue `#3aa8ff` / `#a8e2ff` (the sensors).
- **Windows**, softly lit: `#fff1ec` into `#ffc8c8`, a red rim.
- **Atlas**: the region `#e6c8cc` (porcelain with a red cast, apart from the salt flats and the frostlands); each kind its own (`HOMEWORLD_ATLAS`).
- **Weather** `motes`: silver motes hanging and turning, one in five red, in a faint red haze low on the screen (three flat bands; nothing made per frame).

## 4. Tile kinds

No kind contains `sea`, `pit`, `hole`, `void`, `abyss`, `lava`, `magma`, `cinder`, `ember`, `water`, `pool`, `river`, `gate`, `sky` or `star`: the Close View and the renderer read those as hazards or open air (the wall is `sutureWall`, not "seam", for that reason).

| Kind | Walk | What |
| --- | --- | --- |
| `porcelainPlate` | yes | the floor: glazed plates, rounded panel seams |
| `sinewVein` | yes | a red sinew vein across the plates (a noise band, `floor.vein`) |
| `silverPlate` | yes | silver plating, brushed, riveted (`floor.silver`) |
| `sensorMoss` | yes | plates with black and blue sensor nodules (`floor.moss`) |
| `porcelainCourt` | yes | smooth courts on the lanes, the plaza and round anything protected |
| `porcelainTerrace` | yes | a dais step, one level each, a red seam at its foot |
| `porcelainDome`, `bishopDome`, `porcelainSpire`, `steppedHall` | no | a form's footprint (its plinth; the form is drawn whole at its anchor) |
| `sinewStalk`, `silverFrond`, `sensorBloom` | no | a plant (one tile) |
| `sutureWall` | no | the Seam Wall, 5 levels, 3 tiles deep |
| `suturePortal` | no | the shut portal where a lane meets the wall |
| `porcelainBlock` | no | the old ground's ruins and section borders, recast as smooth porcelain blocks (not in a hamlet's section) |

From version 35 a homeworld section takes no biome (`biomeFor`: no overland castle, range, desert or sea biome) and never dreams (`applyDream` skips a map with `map.homeworld`). A world river still runs through on its bridges, and in rare seeds the open sea's coast reaches in (about one section in 180).

## 5. Forms (mostly not enterable)

The outer ring sits on the world's own lattice of 8-tile plots (whole plots in each section, so no form crosses a section edge and neighbours never disagree). Each plot is, by hash (`roles`): a dome (.2), a bishop dome (.15), a spire (.15), a stepped hall (.12), a grove (.2) or open floor (.18). A 2x2 block of plots is a great plot (`great` .3): one great dome or great bishop dome flanked by two small spires; where a great form finds no room its four plots become ordinary ones.

| Form | Footprint r (tiles) | Height (tiles) | Dais | Shape |
| --- | --- | --- | --- | --- |
| dome | 1.25 to 1.8 | 2.1 to 3 | 1 to 2 levels, 55% | a windowed drum, a red band at its rim, a smooth onion dome with a soft point, red meridians, a silver finial |
| bishop | 1.3 to 1.85 | 2.8 to 3.8 | 1 to 2, 50% | a drum, then a tall smooth mitre with a wedge cut from its crown (`cleft` .62 rad) showing red tissue inside |
| spire | .7 to 1 | 3.8 to 5.6 | 1, 35% | a tapering needle with a bulb, a red seam spiralling up, slots in the shaft |
| stepped hall | 1.5 to 2.05 | 2.2 to 3 | 1 to 2, 70% | three drums stepping in, each with its red band and windows, a small dome on top |
| great dome / bishop | 2 to 2.5 | 3.8 to 5 | 1 to 2, 60% | as above, more windows, two small spires beside it |

- A form is a blocked round footprint raised `dais` levels on stepped porcelain terraces, one tile and one level a step, so every dais is walked up and down. Its last tile in row order (footprint or dais) is its anchor: it carries `mhForm`, `mhCx`, `mhCy`, `mhR`, `mhH`, `mhLv`, `mhSeed`, and Standard View draws the form whole there, after every tile it stands over or behind.
- **Placed only where it cuts nothing off**: each form is laid, the section's both-ways parts compared before and after (`floeParts`), and taken back if any part split. At most `repairs` (30) forms tried a section. Forms keep off the lanes, the plaza, objects, creatures and a castle corner's quarter, with `gap` (1) open tiles between two forms' daises.
- No form is enterable in phase 1. Every footprint is `mhPart` (a design tile: the coherence pass never reshapes it).

## 6. Biomechanical flora

Single blocked tiles, every neighbour open and level (`open8`), at most `flora.max` (26) a section: `grove` plots hold them at `density` .28 of open floor, elsewhere `scatter` .035. Laid as a whole, then one by one if that cut anything off.

- `sinewStalk` (.44): porcelain stalks, segmented, wound with red sinew, a glowing red bulb on each.
- `silverFrond` (.32): silver fronds fanning from a black node, white ribs.
- `sensorBloom` (.24): a black stem, a black cupped bloom, blue sensor eyes glowing.

No tree or rock stands on the porcelain (the section's ordinary decor there is removed).

## 7. The Seam Wall and the skyline

An outer-ring section beside the capital raises the Seam Wall `wall.depth` (3) tiles deep along each capital-facing edge (and round a corner that touches the capital only diagonally), `wall.levels` (5) high, blocked. Where the section's lane meets it, three tiles across its depth are the shut portal. Any object or creature spawn standing where the wall rises is removed (`map.homeworld.wall.cleared` counts them). Every `wall.every` (5) tiles along a walled side, an anchor (`mhSky`) carries one of the capital's towers (spire, bishop, spire or dome; `wall.skyline` sizes): Standard View draws it behind the wall at full height to the north, about two-thirds to the west and east, and only a low finial to the south (a tall one would stand over the playfield); the Close View stands it beyond the wall over the capital's edge. Neighbouring wall sections agree at their shared edge (tested), and the ring of walls round the capital is closed.

## 8. Drawing and cost

- **Standard View** (`src/machine-homeworld-render.ts`): the floor kinds are top textures cached like every landscape kind; forms, plants and skyline towers are drawn from ellipses and curves into the static ground cache (nothing per frame). The ground cache's headroom counts a form's height (`landscapeTileReach`). Heights are scaled by `STANDARD.height` (.62).
- **Close View**: a pale porcelain sky (`porcelain`: silver zenith, warm white horizon, a faint red haze, a pale low skyline); the plates read as paving; forms, skyline towers and plants are solids of revolution (`CLOSE.seg` 12 segments, plants 6), windows as runs of lit quads (material 9), porcelain glossy (material 2), silver metal (8), the bishop's cleft a sunk red wedge. The buffer is sized before it is filled (`homeworldSolidVerts`); the fullest tested section is about 26,000 vertices in all.
- **Generation**: about 13 to 30 ms a section on this machine; caches bounded (the centre memo keeps 64 seeds).

## 9. Creatures

The Queen's own ground: every creature eligible to be her thrall (`machine-thralls.ts thrallEligible`) stands as one, already changed (`startThrall`, then `thrallConv` 1), its class moves live, its usual wake kept (it is not set on the Wayfarer at once). The share is `creatures.thrallShare` (1). No new monster. Thralls take their class's multipliers (machine-thralls.ts `THRALL.classes`: health 1.2 to 1.6, damage 1.15 to 1.45), so the Calcine is harder than its distance alone would make it.

## 10. What else stands there, and what does not

- No far realm or far pocket (the homeworld is no far realm's), and no deep shaft, canyon crater, sapling, arcology, keep, labyrinth, compound, great building, tall tower or bizarro pocket on homeworld ground first seen at version 35 (`Game.homeworldHere`, read by the wonder cues too). A castle or Pentagon whose sections touch the homeworld stands only where some of its ground was seen before version 35 (a group begun before stays whole).
- A town the world places there keeps its own ground; a hamlet keeps the porcelain floor only, flat (no form, plant or wall); the Far Sleep never dreams here (version 35).
- Version 36: towns are rare here, refugees' towns. A section keeps the world's hamlet roll only `hamlets.keep` (.15) of the time (`homeworldHamletKept`): about 2.7% of the Calcine's sections hold a town against about 9% elsewhere. A town that stands is labelled "Refugee ..." and its folk speak `hamlets.lines`. Water stays as it is. The region's size is the one constant `place.radius` (24); shrinking it needs a new landscape version.

## 11. Proving Ground

Two scenarios under the existing **landscape** laboratory (the laboratory count stays 25): `machine-homeworld` (an outer-ring section with three forms or more and some plants) and `machine-homeworld-wall` (a section of the Seam Wall). Scratch state only.
