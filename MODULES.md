# 分工與介面約定（真實房間 3D）

How the parts of the room fit together: folders, names, units and module interfaces.
Goal: a realistic present-day bedroom/study in the browser where things really work. No story, no puzzles.
UI text and docs: Traditional Chinese (Taiwan). No real brands. Static site, no CDN or network calls at runtime.

## Folders
| Part | Folders | Scope |
|---|---|---|
| Room | everything not listed below | room shell, window, curtains, lighting and bakes, player, collision, interaction, saving, UI, tests |
| Models | `blender/props/`, `public/models/props/` | furniture and small objects |
| Screens | `src/modules/screens/` | computer desktop, TV channels |
| Activities | `src/modules/activities/`, `src/modules/audio/` | books, drawing paper, sounds |

- Modules do not import from each other; `src/interact/` connects them to the room. Three.js is the only runtime dependency.
- Dev server ports used in the docs: room 4173, screens demo 4181, activities demo 4182.

## Units and names
- Metres, real dimensions. In glTF: Y up, front of an object faces +Z. Origin at floor centre for furniture, at base centre for small objects.
- Names are ASCII snake_case and stable: `<object>` for the root, `<object>__<part>` for moving parts.
- Moving parts are separate objects with the origin at the pivot: drawers at their closed position (slide along +Z), doors at the hinge axis.
- Empties: `<object>__sit` (seated eye position, -Z is the looking direction), `<object>__surface_<n>` (centre of a surface where things rest).
- Screens are separate flat meshes with full 0-1 UVs: `computer__screen` (16:9), `tv__screen` (16:9).

## Model list (approximate W x D x H, metres)
Furniture first, in this order:
1. `desk` 1.40x0.65x0.74, parts `desk__drawer_1..3`
2. `chair` office chair, seat height 0.46, `chair__sit`, `chair__seat` swivels
3. `bed` 1.20x2.00x0.50, with bedding, `bed__sit`
4. `cabinet` 1.20x0.40x0.50 under the TV, `cabinet__door_l`, `cabinet__door_r`
5. `tv` about 43 inch, `tv__screen`; `remote`
6. `computer` monitor, `computer__screen`; `keyboard`, `mouse`
7. `bookshelf` 0.80x0.30x1.80
8. `desk_lamp` with `desk_lamp__bulb`; `ceiling_light` with `ceiling_light__bulb`; `wall_switch` with `wall_switch__rocker`

Then small objects: `book_01..12` (with `__cover_front`, `__cover_back`, `__spine`, `__pages`), `mug`, `pencil`, `pen_cup`, `scissors`, `tape_roll`, `notebook`, `key_ring`, `alarm_clock`, `plant`, `headphones`, `tissue_box`, `waste_bin`, `slippers`, `cushion`, `photo_frame`, `wood_block_01..10`, `paper_sheet`, `push_pin`.

- One .glb per object in `public/models/props/<object>.glb`, plus `public/models/props/manifest.json`: name, file, size, parts, triangles.
- Editable sources in `blender/props/*.blend`, with one export command that only reads the .blend files.
- Budget: furniture up to 15k triangles each, small objects up to 3k. Textures up to 1024 px, 2048 only for bed and desk. All props together under 15 MB.

## Code modules
Plain ES modules, no globals, nothing runs on import. Each has a small standalone demo page in its own folder.

```js
// src/modules/screens/index.js
export function createComputer(options) {}   // 1280x720 canvas
export function createTV(options) {}         // 960x540 canvas
// both return:
// { canvas, update(dtSeconds) -> true if the canvas changed, power(on), isOn(),
//   pointer(type, u, v), key(event), getState(), setState(json), dispose() }
// type: 'down' | 'move' | 'up' | 'wheel'; u,v: 0-1 from the top-left corner
// TV also: nextChannel(), prevChannel(), setVolume(0-1)
// options.onSound(name) is called for sound cues; options.onChange() when state should be saved

// src/modules/activities/index.js
export function createBook(bookData) {}      // { pageCount, renderPage(n) -> canvas, renderCover() -> canvas }
export const books = []                      // 12 original books: id (book_01..), title, author, colours, pages
export function createDrawing(options) {}    // { canvas, pointer(type,u,v), setTool(), undo(), clear(), getState(), setState(), dispose() }

// src/modules/audio/index.js
export function createAudio() {}             // { unlock(), play(name, {volume, position}), loop(name) -> {stop, setVolume}, setListener(pos, dir), setMuted(b), isMuted() }
```

- States are plain JSON, under 300 KB each.
- Sound names: `drawer_open`, `drawer_close`, `door_open`, `door_close`, `switch`, `chair_sit`, `chair_roll`, `bed_sit`, `footstep`, `page_turn`, `book_open`, `book_close`, `pickup`, `putdown_wood`, `putdown_soft`, `curtain`, `pencil`, `paper`, `pin`, `block`, `key_click`, `mouse_click`, `tv_on`, `tv_off`, `alarm`, `keys`, `sip`, `eyelid`, `squeak`, `raspberry`, `flipflop`; loops `room_day`, `room_night`, `computer_fan`, `tv_channel_1..n`.

## Notes for wiring
- Screens: Chinese and phone text input go through a native textarea (`acceptsText()`, `key({type:'composition'|'text', text})`), and movement keys pause while typing. See `src/modules/screens/README.md`.
- Models: axes, pivots and notes are in `blender/props/README.md`. The bed is 1.35x2.06x0.58 with bedding. `renderCover()` goes on `book_XX__cover_front` (0-1 UV).
- After changing the shape or position of large furniture, bake the lightmap again (`npm run export`).
