# 分工與介面約定（真實房間 3D）

How the parts of the room fit together: folders, names, units and module interfaces.
Goal: a realistic present-day bedroom/study in the browser where things really work. No story, no puzzles.
UI text and docs: Traditional Chinese (Taiwan). No real brands. Static site, no CDN or network calls at runtime.

## Folders
| Part | Folders | Scope |
|---|---|---|
| Room | everything not listed below | room shell, window, curtains, lighting and bakes, player, collision, interaction, saving, UI, tests |
| Physics | `src/physics.js`, `src/physics/` | weight, shape, friction, bounce, collisions, impact sounds, sleeping |
| Splitting | `src/split.js` | cuts loose things out of the room model at load; their weights and names |
| Heavy things | `src/interact/movable.js` | drag, push, hang back on the wall, home positions |
| Cords | `src/interact/cords.js` | power and video cords that follow what they are plugged into |
| Models | `blender/props/`, `public/models/props/` | furniture and small objects |
| Screens | `src/modules/screens/` | computer desktop, TV channels |
| Activities | `src/modules/activities/`, `src/modules/audio/` | books, drawing paper, sounds |

- `src/boot.js` is the one classic script and the one global (`window.roomLoad`): the build inlines it into `index.html` so it runs before any module. It downloads every model, texture and the physics engine once (`get(url)` returns the bytes) and owns the loading bar (`step(name)`, `parsed()`, `ready()`). New start-up files go through `get()`, never a plain `fetch`.
- Modules do not import from each other; `src/interact/` connects them to the room. The runtime dependencies are Three.js and Rapier (`@dimforge/rapier3d-compat`, WebAssembly). Both are bundled and served from the site itself.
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
- Sound names: `drawer_open`, `drawer_close`, `door_open`, `door_close`, `switch`, `chair_sit`, `chair_roll`, `bed_sit`, `footstep`, `page_turn`, `book_open`, `book_close`, `pickup`, `putdown_wood`, `putdown_soft`, `curtain`, `pencil`, `paper`, `tissue_pop`, `pin`, `block`, `key_click`, `mouse_click`, `tv_on`, `tv_off`, `alarm`, `keys`, `sip`, `water_pour`, `water_drop`, `toss`, `band_snap`, `hit_ceramic`, `hit_glass`, `hit_metal`, `hit_wood`, `hit_plastic`, `hit_paper`, `hit_soft`, `hit_keys`; loops `room_day`, `room_night`, `computer_fan`, `tv_channel_1..n`, `drawer_slide`, `door_swing`.

## Press and hold to drag
`src/interact/hold.js` (`ctx.interact.hold`) turns a held mouse button, finger or E key into a hand. It only knows where the hand is and when it grabs and lets go; how a thing follows the hand is up to the thing. To make something draggable, give the api passed to `ctx.register(object, api)` one more method:

```js
grab(o, point) {            // o: the registered object; point: Vector3 in world space, where it was pressed
  return null;              // not now: the drag turns the view (or a finger charges a push), exactly as without grab
  return {
    move(ray, dt) {},       // every frame until release, also when the hand is still. ray: THREE.Ray in world space from the eye
                            // through the hand (reused, do not keep it); dt: room seconds. Return false to let go
    end() {},               // called exactly once: released, move() returned false, focus lost, a mode opened, or the room was reset
  };
}
hint(o) { return ''; }      // optional: short text under the crosshair while aiming at it (on touch, the prompt itself shows only on the #act button)
dragOnly(o) { return true; } // optional: tapping it does nothing useful, it can only be dragged. On touch there is then no #act button
```

- A press that hardly moves is still a tap: `use(o)`, on release. With a mouse or `E` and empty hands, holding still for any length of time is the same tap: it never charges and never pushes. After a long hold (`pickup.long`) it only counts if the same thing is still targeted. Only a finger held on something physics can move charges a push.
- The touch button `#act` never pushes and never charges with empty hands. It does what it says when the finger lifts, however long it was held, and nothing if the target or its text changed meanwhile.
- A tap uses the target, which may be a small thing near the pointer. A drag asks the target first, and if it has no `grab`, the registered object actually under the pointer, so a drawer can be pulled by the spot next to a pencil.
- `grab` is asked once per press, when the pointer has moved 9 px (12 px with the mouse locked), or when the player has walked 5 cm after holding for 0.28 s. A press or a finger's charging push is cancelled if `grab` returns something.
- While dragging, the view does not turn, the target stays on `o` and nothing else can be used. Walking is allowed and moves the ray. With the mouse locked, the crosshair becomes the hand; the view turns only when it reaches the edge of the screen.
- `move` runs before `parts`, `seats` and `physics` update in the same frame. The hold saves the room after `end()`. A frame never counts for more than 0.05 s, so after a stall the thing is behind the hand. The hold keeps track of that lost time: if more than 0.1 s is still owed on release, and the grip has a `left` (metres between the thing and the hand), `move` keeps running with the hand where it was let go, until the thing is there or 1 s has passed, before `end()`.
- Never grabbed: anything while the player holds an item or a mode is open. Check for other conditions (seated, too far) in `grab` or `move`.

## Physics
- `createPhysics(ctx)` in `src/physics.js` owns every body. General rules only: nothing in it knows what should happen to a particular object, only what it weighs and is made of (`SPEC`, `MAT` in `src/physics/materials.js`). `physics.js` keeps the step loop, sleeping, holding and sounds; the files in `src/physics/` add their methods to the same object: `furniture.js` (what never tips over), `shapes.js` and `prop-shape.js` (from mesh to shape), `leaves.js`, `air.js`, `pressing.js` (light things under heavy ones), `spots.js` (free places) and `overlap.js` (backing out of each other, containers).
- Loose objects are dynamic bodies. Furniture and walls are fixed. The chair slides on the floor and turns but never tips. Its height is locked, so fixed parts, drawers and doors that would clear it by moving less than 1 cm up or down (the underside of the bed frame is level with the top of its base) are listed once when it is built and never touch it (`skims`): the engine would otherwise try to lift a body that cannot rise, with ever larger impulses, and fling it sideways. The player is a capsule that pushes loose objects and the chair; it changes shape with the posture (standing, crouching, sitting, lying). While someone sits in the chair, their weight and upper body are part of the chair.
- The duvet collides as a simplified sheet: `fewer.js` drops three in ten of its triangles at build time, never moving the surface more than 3 mm and never leaving an edge longer than 6 cm (on larger triangles a pile of blocks keeps rocking and takes seconds longer to rest), and `settle.js` writes the result into `dist/index.html` (`#plain`, keyed by vertex count). Without it (`npm run dev`, or a build without Chrome) the full mesh is used. The cushion that lies on it is not simplified: with about fifty points it sank into the duvet and kept the pile around it moving. What is drawn never changes. If the bed or cushion model changes, build again and check that things lying on them neither float nor sink.
- Postures (`src/posture.js`): every place to sit or lie is measured when it is aimed at, from height, size, flatness, free edge and clearance. Nothing is listed by name, so new furniture needs no setup. Seats must be below 0.66 m and look solid at the measured height. `<object>__sit` is only used by the chair.
- Each drawer and door has two bodies: a fixed one while it is still, and a kinematic one that follows the node moved by `parts.js`. Only one of them is enabled at a time.
- `parts.js` keeps how far each part is open as 0..1 and saves it that way, so older saves holding 0 or 1 still load. A tap closes a part that is open at all, even halfway, and opens it only when it is fully closed; the prompt says the same. Dragging pulls the part towards the pointer with limited force, so it lags a little, coasts briefly after release, and stops at the end stops.
- `k.jam` is how deep, in metres, a moving part presses into loose objects, or presses the objects it touches into fixed furniture. It is measured only on frames where the part moved. Above 7 mm and still growing, a dragged part backs off by that depth and stops; pushing on only retries gently, and moving the other way is always allowed. A tapped part returns to where it started.
- Sleeping is all or nothing. Never force a single body to sleep while others are awake: Rapier then drops its contacts and things fall through shelves. What has stayed put is damped more and more until everything can sleep together. Waking is shared too: before each update `rouse()` wakes whatever touches a body that is awake. If only the lower one wakes (a pushed box, a rolling chair), the engine computes an enormous force against the one still asleep on top and flings both.
- Everything is put to sleep no later than 12 s after the last real impact, push or throw, or a few seconds more when something is wedged: just before sleeping, `ease()` moves anything wedged more than 5 mm into something else back out and lets it settle again, at most six times. While flying, `update()` pushes an item back as soon as it is 8 mm into a wall or the floor.
- A big soft thing that is stuck (a pillow) looks for a free spot a little at a time (`hunt()` in `src/physics/overlap.js`): it stops once about 12 questions have been put to the engine in a frame and carries on from the next place in the next frame. One sunk deeper than 2 cm does not wait and looks through every place at once, because the engine keeps pushing it out meanwhile and it would slide up to 20 cm. Everything else finishes its search once it has begun, but waits for the next frame when that many questions have already been asked; spreading those too made piles take a quarter longer to come to rest. The search is dropped when the thing moves by itself, and the answer is checked against the room as it is now before anything is moved. Nothing falls asleep or is saved as settled while it is still looking.
- Tissues are shared. Flat sheets belong to the cloth simulation in `tissues.js` (`userData.sim`) and physics ignores them; crumpled balls are ordinary bodies. Items neither push nor rest on flat sheets, so the paper gives way instead: `tissues.wake()` runs while bodies move and once when they stop. It presses a sheet flat where something landed on it, and lets it fall again when any point that was supported loses its support, also inside drawers (a sheet that travels with its drawer keeps its support). `drape.js` lifts a sheet that has just settled so that corners, rims and pencils under it do not poke through; `surfaces.js` closes small openings such as a mug's mouth.
- An impact sound comes from the change in speed over 20 ms, not from the first contact, so one hit makes one sound.
- `adopt(object, rest, velocity, spin)` hands an object over from where it is drawn now, `remove(object)` takes it back (held or in close-up). `rest: true` leaves it asleep until something touches it.
- Containers (`src/interact/cargo.js`): any item whose shape in `SPEC` is a `cup` with a base can carry things; nothing is listed by name. On pickup, `inside()` looks at where things really are: their lowest point is within the walls and below the rim, or for a flat sheet more of it inside the walls than outside or under the base. A sheet hung over the rim, leaning on the side or lying under the container is not inside. The same goes for a torn piece with a corner under the bottom. While the container is held or in close-up, its contents are children of it and move in a small Rapier world of their own, in the container's coordinates. The hand's acceleration and rotation act there as inertial forces, so contents slide and knock but cannot tunnel through a wall that is being moved. The hand is slower with a heavier load.
- Water (`src/interact/water.js`; its look in `water-look.js`, the level and sway in a cup in `water-cup.js`, falling water in `water-drops.js`, puddles and wet paper in `water-spots.js`): every upright-opening container that `cargo.cavity()` recognises can hold water; nothing is listed by name. Only a volume is stored per container. The surface is a plane solved from volume and tilt, with a damped spring for sloshing; whatever stands above the lowest point of the rim flows out as drops, and drops land in another container or leave a spot. A cup standing on a book or box in the hand follows the same rule: `carries(o)` says whether `o`, or anything stacked on it, holds water, and drops can land on the carried book itself. Volume is conserved until it dries: when the spot limit is reached, water joins the nearest spot on the same surface. Use `ctx.interact.water` (`wet(o)`, `ml(o)`, `put(o, ml)`, `sip(o)`, `land(at, ml)`, `carries(o)`). Spots are children of the mesh they are on, marked `ghost` and drawn on layer 5, so they do not affect picking or shadows.
- Soft fringe (`soft` in `WEIGHT`, used by the plant): the engine only gets the rigid middle (`core`) of the parts named by `part`. The rest is `lax`, a ray from the root to every corner of the outline. `physics.feel(i)` says what those rays touch, `give(i, h)` turns that into equal and opposite forces on both sides, sized from the item's own weight and thickness, so there are no numbers per situation. A sleeping plant is only looked at when something awake is near it. Placement checks for the plant itself still use the full outline. Other items may be put under the leaves.
- `src/interact/bend.js` draws it: leaves and stems (`skin`) and their shadow materials bend back to the touched faces in the vertex shader (four faces at most, one per small item) and spring back in about a second. CPU-side bounds such as `Box3.setFromObject` still see the unbent leaves; `exact()` in the tests repeats the shader's formula.
- Split items (`src/split.js`): the model stays one file. Pens, litter, pillow, shelf ornaments, pictures and so on are separated from their merged meshes at load and get `userData.split = true`. Weights live in `WEIGHT` (same format as `SPEC`), Chinese names in `NAMES`. To free another fixed thing, cut it there; everything after that is the ordinary pickup and physics path.
- Heavy things (`HEAVY` in `src/interact/movable.js`): a tap keeps the original function, press-and-drag moves them with `physics.grip`. The speed limit is `2.6 / (1 + kg * .35)`, and things above the lifting limit stay on the floor. Walking into one pushes it at the feet and steadies it, so it slides instead of toppling. `movable.moved(o)` says whether something has left its home.
- Cords (`src/interact/cords.js`): while both ends are at home the modelled cord is shown; once one moves, a rope takes over between the fixed run behind the furniture and the item. Rope length is limited both in the hand (`cords.limit`) and in the engine (rope joints), so a thrown lamp stops too. `CORDS` must match the paths in `blender/props/livedin_items.py`.
- Old saves have no entry for split or heavy things: they stay at home, and pens and litter follow a pen cup or bin that had been moved.
- Contents go back to the room when they pass the rim, when the container leans far enough, or when it is thrown or put down, with the velocity they had. `rescued` counts how often something had to be pulled back inside; it should stay 0, and the tests check it. Two items that land wedged into each other are eased apart by `physics.jam()` while the rest still settles; neither that nor `ease()` may move anything across a container's wall or down through its floor. Flat sheets keep their shape, are tucked inside the wall when lifted (container walls are thinner than the cloth's height columns, so `cloth.js` also tests them as surfaces), and slide out only when the container leans. Litter and pens that are part of a model cannot fall out; they stop colliding while the container is tipped, so nothing jams behind them.
- Flat carriers (also `cargo.js`): anything without a `cup` carries what is stacked on it. `above()` reads the engine's contacts and works upwards: an item belongs to the stack when its centre of mass lies between the points where the stack holds it up. Something that only leans on the stack, or rests mainly on something else, stays behind. There are no walls, only friction, so the hand is gentler (`flat` limits in `move()`), walking eases in and out (`player.care`), and a quick turn of the head (`rush`, from about 3 rad/s) overrides that care. An item is handed back to the room once it has lost contact and is past the edge or below the carrier.
- `scan()` copies the furniture and items near the stack into the small world, so sweeping it into a shelf really knocks things off. It starts only after the stack has cleared the place it was picked up from.
- With a stack in hand, `pickup` holds it in front of the body while the point looked at is moving, and reaches for a surface only once that point has been still for 0.2 s. Otherwise the hand would chase the gaze across the room and hit chairs and table edges on the way.
- `shed()` is for a carrier that leaves without its stack (a book sent back to its shelf): the rest goes back where it was, bottom first, and drops from there. Queries in `physics` skip bodies that are disabled (`there`): while the room sleeps, Rapier still reports an item that has just been picked up.
- A container's bottom is a thin hull plus four overlapping boxes. The hull alone gives a flat item a single contact point, and the item slowly sinks through to the floor. The boxes have no weight of their own, so how a mug falls and bounces does not change.
- Nothing passes through a container's bottom. A small item squeezed between others can be pushed out by the engine; `floor()` sees that it was inside a moment ago and is now under the bottom, and puts it back in a free spot inside. Small items (under 1 kg) overlapping another by more than 8 mm are separated after 0.4 s, even if they lie still. A ring without a bottom (the tape roll) is not a container, so something stuck through its hole is separated like any other pair.
- `userData.fall` is an object while something moves and `null` once it has settled; tests wait for that.
- `update(dt)` returns early when nothing moves, so a quiet room costs nothing. Shadows are redrawn only while something moves. `src/shadows.js` then draws only the things that move: every lamp keeps a depth copy of its map without them. Moves, geometry updates, hiding and new meshes are noticed there; call `world.shadows()` as before. Only a shape that changes inside a vertex shader has to be named: `world.shadows(meshes)`, as `bend.js` does.
- An object that settles inside a drawer becomes a child of that drawer, and the save file records it that way.
- Saves: `pickup` entries are `[name, parent, x, y, z, qx, qy, qz, qw]`, plus a trailing `1` if it was still moving. `physics` holds the chair. Saves without `physics` still load. The format did not change for containers or stacks: while one is held or in close-up, it and what it carries are saved where they were before it was picked up, and what it carries is worked out again from the positions.
- The build emits the WebAssembly file as a separate asset on the same origin (`rapier-wasm` in `vite.config.js`).

## Throws leave from the crosshair

The hand is below and beside the eye, so a throw straight from it would appear at the edge of the screen and fly next to the crosshair. Instead `src/interact/swing.js` moves the item onto the line of sight before letting go.

- **Charging**: `pickup.js` raises the item until its top edge is just below the crosshair, so the target stays visible. Items on cords stop where the cord ends.
- **Releasing**: `pickup.hurl(k)` starts the swing, 0.06 to 0.2 s depending on power and distance. It moves relative to the camera, so turning or walking does not bend it. Each step is tested with `physics.clear`; if the next one is blocked, the item is let go at the last clear place. From the release on the item counts as thrown: `pickup.held` and `pickup.cargo.of` are empty at once. `pickup.swinging` is the item still in the swing, `pickup.hand` is whatever is physically in the hand, and with a box in the other hand `pickup.power` keeps its value until the ball leaves, so the hints do not flicker.
- **Leaving**: `pickup.toss(k)` throws at once from wherever the item is. Player input calls `hurl`; `toss` is for the end of the swing and for tests. The rubber band uses the same swing, see below.
- **Aim**: `pickup.toward(from, dir)` is the direction from the item to the point under the crosshair (5 m away when nothing is hit). `thrust` adds a small upward speed, `LOFT + .03 * speed`, which about cancels the drop over the first metre at normal power without lifting the item visibly above the crosshair. Gravity and air do the rest, so weak, heavy and distant throws fall short. Only the walking speed along the throw is added; sideways walking speed would carry the item off the crosshair.

## One hand holds, the other throws

`src/interact/toss.js` (`interact.toss`) runs the two-handed flow: the held box moves to the left hand, a sheet comes into the right hand, is crumpled, aimed and thrown, and the box never has to be put down. It works standing, sitting and lying down. It only moves the hands; after release everything is physics, with no steering and no help from the bin.

To add another paper item, give the flow a source and a sheet. Nothing in `toss.js` needs to know what the paper is.

- **Source**, added to the `sources` list: `{ from, label, left, empty(), pull(done), stop() }`. `from` is the held object it belongs to, `label` the words for taking one, `left` how many remain, `empty()` says that none are left, `pull(done)` animates taking one and calls `done(mesh)`, and `stop()` abandons a pull that is still running. `tissues.source` is the first one.
- **Sheet**, on `mesh.userData.sim`: `shapes` (the words for forming it), `form()` starts forming, `forming()` is true meanwhile, `ball()` is true once it is ready to throw, `carry(point)` holds it at a world point, and `release(v, w)` lets go.
- `pickup.thrust(k, kg, dir)` turns a charge of 0 to 1 into `{ v, w }`. Every throw uses it, with the direction from `pickup.toward` (see "Throws leave from the crosshair"). `fling` is called by `pickup.toss` once the swing has brought the ball to the middle of the screen.
- `pickup.cast(from, dir, far, skip)` is the ray test the hands use so they do not go through walls. `pickup.face(yaw, dt)` keeps the box turned with the body. When the box would touch an armrest or a desk edge, `LIFT` in `pickup.js` raises it a little instead of pulling it into the face.
- **Air drag**: bodies whose material is `ball` get `i.air` from their size and mass. While nothing touches them, `physics.wind()` slows them with the square of their speed and turns the rolling damping off. On contact the old damping returns.
- **In a row**: `thrown(mesh, from)` records any crumpled paper thrown from at least `FAR` (1 m) from the bin mouth, whichever flow threw it. Once it is at rest, `cargo.inside(bin)` decides, in the order thrown. Paper picked up before it stops is skipped. The count shows from two up and is never saved.
- The older `tissues.toss` still plays a fixed arc. Only the "丟進垃圾桶" action uses it, it always goes in, and it never counts.

## The rubber band

`src/interact/band.js` (`interact.band`) is one pickup item (`rubber_band`, built in code) plus whatever is loaded on it.

- While held, the band is the hand's item (`pickup.held`) and `band.ammo` is what the other hand holds against it. `pairs(held, target)` tells `act.js` when a tap means "load". `pickup.fetch()` picks the ammunition up without putting the band down; `pickup.trade()` does it the other way round.
- `fits()` accepts paper balls, rolls and any pickup item of at most 30 g whose second longest side is under 8 cm. Flat sheets and unfolded tissues are refused.
- Pulling reuses the throw press (`pickup.power`). The pull depth gives the length of the loop, the length gives the stored energy, and `speed()` turns the energy into a speed for that mass. Nothing corrects the path afterwards.
- **Aiming**: `stance()` holds the band so that the top edge of the ammunition stays just below the crosshair while pulling. A long item sticks out in front of the fingers, so near a wall the hand draws back far enough for its tip.
- **Shooting**: `raise(dir)` tells `swing.js` how to lift band and ammunition together, still stretched, to the middle of the screen. `pickup.pull` keeps the charge during the swing. `shoot(k, dir, raised)` then lets go there, toward the point under the crosshair; without `raised` it moves the band to the middle first, which is what `pickup.toss(k)` does in tests.
- `physics.release()` raises the speed cap of that one body to its launch speed (never above 16 m/s). Everything else keeps 9 m/s.
- Paper balls shot from the band count for the streak on the bin like thrown ones. The band itself does not.
- The mesh is one tube of 72 rings. `path()` gives the shape for a pull depth and the thickness of the ammunition; the tube gets thinner as it gets longer.
- Position is saved by `pickup` with the other items. Loaded ammunition is saved where it was picked up. `band.getState()` only marks that the save knows the band, so an older save puts it on the desk, next to whatever took its place.

## The chopstick gun and the darts

`src/interact/gun.js` (`interact.gun`) fires rubber bands without a limit. A press fires one, holding repeats.

- The loop and its launch speed come from `src/interact/loop.js`, which `band.js` uses too. Shots leave from the middle of the screen, toward the point under the crosshair. Nothing corrects the path afterwards.
- **At most `CAP` (40) shots exist.** 40 of them moving cost about 0.9 ms per physics step, 100 cost about 5 ms. When full, the gun takes back the oldest one that lies still out of sight, then the oldest that lies still, then the oldest. One that can be seen shrinks away first.
- Shots are in their own collision group (`SHOT` in `common.js`): they hit everything except each other. They cannot be picked up and are not saved.

`src/interact/darts.js` (`interact.darts`) decides what stays in the board.

- `POINT` lists the pointed items with the largest angle, the lowest speed and the depth for each. Only the `sisal` material holds a point. The wires and the rim do not. Everything else bounces or slides off by its own material.
- `physics` calls `i.tipped` when a pointed body touches something. The item stays exactly where and how it hit. A hard enough knock frees it again.
- `near(ray, far)` lets the crosshair pick a thin shaft from up to 1.5 cm away. It only affects picking, never the flight.
- Pointed items are thrown tip first (`sharp()` and `ahead()` in `pickup.js`). The save keeps where each one is stuck.
- `physics/furniture.js` fills the 3 cm gaps between the bed and the two walls, so that a fallen dart stays within reach.

`src/interact/tally.js` (`interact.tally`) keeps the score and `src/interact/slate.js` draws it on the chalkboard beside the board.

- `points(x, y)` takes the tip's offset from the bull in metres. The ring radii are measured from `dartboard.glb`; change both together.
- `pickup` reports a dart leaving the hand (`thrown`), `darts.js` reports where a tip went in (`stuck`). Neither changes the flight. A dart counts when it is thrown within `NEAR` of the bull, straight or along its arc. If it comes to rest, falls below the board or is picked up first, it scores 0.
- Three darts make a round. The scores stay until the next dart leaves the hand toward the board. A dart that is pulled out and thrown again is the next throw, and one that drops out later keeps its score.
- The chalkboard is one mesh and one canvas texture, redrawn only when the scores change (`sign.writes` counts it).
- The save holds the scores of the round. A save without them gives an empty chalkboard.

## Staple craft

`src/interact/staples.js` (`interact.staples`) is the staple craft: a box of rows in the top desk drawer, a cutting mat on the desk and a bench view of that mat. The bench is in `staple-bench.js`, the fingers on it in `staple-hands.js`, textures and row shapes in `staple-look.js`. `src/interact/staple-geometry.js` holds the geometry only, in millimetres, and imports nothing.
- `src/interact/craft-mat.js` makes the A4 mat. The grid, ticks and slants are drawn per pixel by the shader, so they stay sharp from any distance. The one-channel texture only holds the numbers and the worn surface, which repeats nowhere. Everything the mat needs to know about its size is in `MAT`.
- The view shows only part of the mat. `pan()` and `zoom()` keep whatever is under the pointer there, `roam()` slides the mat along while a loose part is held near the edge of the screen, and a bench opens where most of the work lies. Bench coordinates are millimetres from the middle of the mat.
- Seen from above a drag moves a row along the mat, seen from the side it moves it up, down and sideways (`steep()`, `plane()`). The last word beside the selected row changes between the two (`view()`, key V); while a break is chosen it is away. The view comes level with that row on the way, and the words stay where they are if they can: `roomy()` keeps them off what the row, its arrows and its arc cover from above. With no row selected, or none in sight, the same button is there for the keyboard and screen readers only.
- `stand()` sets a row on its end, whichever way it lies, and lays it down again (key T); the word follows `upright()`. `up` on a row is the turn that stood it up, so it comes down the way it was. Undo keeps it, the save does not: a standing row from a save comes down with its crown up.
- Things from the room may stand on the mat. The bench does not show them; `guests()` measures them, new rows are placed around them, and a part left where one stands is put down beside it on closing.
- `src/interact/old-mat.js` adjusts saves from the time when the mat was 12 by 9 cm, once, before they are restored: work on the mat comes along to the new one, the headphones follow to their new place if nobody touched them, and what lies where the new mat is gets lifted onto it. `m: 2` in the staple save marks a room that needs none of this. `tests/old-mat.json` holds real saves from that time.
- The box holds two `KINDS`: No.10 and a wider 24/6-like one. A row with `k: 1` is wide; joints and limits are the same for both, and the two can be mixed.
- `src/interact/craft-box.js` makes both boxes: a hollow tray, a lid hinged at the back and one mesh per kind of content, whose draw range is what is left. What is inside is not drawn while the box is shut. A box counts only when it stands on the desk near the mat (`boxNear`): not in a drawer, not in the hand. Taking a row opens a shut box, and does not work while something lies on its lid. The last row of a kind leaves an empty compartment; the next one asked for comes from a fresh pack, so nobody runs out. A whole row that goes back is counted again, a broken piece is not. A box put into a drawer shuts itself. The collider follows the lid; tipping an open box does not spill it.
- A row of n staples is a U-shaped channel. Two rows are joined when one reaches at least `HOLD` into the channel of the other, or when their legs hold each other the other way round; `joint()` reads this from the poses, so nothing is ever joined by being near. No list of joints is saved.
- A hook (rows side by side at an angle, open side in open side) has no grip of its own. `links()` counts it only when it lies on a closed loop of hooks, so a ring becomes one part with its last row and falls into loose rows when one is pulled out. `parts()` splits a set of rows by these links.
- `pushAll()` moves rows in `STEP`s and stops at the first plate. Only when it is blocked does `guide()` look for a slot, at most `GUIDE` to the side and `SKEW` askew. Beyond that the row stays stuck in the mouth. After `SLIDES` steps along a surface the rest of the push waits for the next frame.
- `squeeze()` lets the rows around a slot give way by at most `PLAY`, and one leg of a row of up to `SHORT` staples may bend. Without it the last rows of the cube do not go in. This stands in for the spring of real staples.
- Straight arrows: a loose row has one at each end, a joined row only where `ways()` finds a way out along the whole path. While one is dragged every other part counts as held. `ahead()` makes the same push in advance, so a slot that lights up can be entered. It also lets a lifted row down from where it is held, so in the side view the light tells whether the depth is right, which the picture alone does not show; nothing is drawn towards the slot. A row pulled out above its slot is put down beside it.
- Joined rows move as one part. A part comes loose at one joint when the pull points along a direction that is free there and is longer than `PULL`. A pull within 25 degrees of the slot follows the slot.
- A part that is let go, or that loses what held it up, falls straight down onto the mat or the next part. Parts do not tip over on the bench.
- At most `MAX` rows are out of the box at once.
- In the room a part is one body with one capsule per leg and crown (`userData.paper.rods`, read by `physics/prop-shape.js`). A part that rolls gets a few solid shapes instead (`userData.paper.hulls`, made by `solids()` in `staple-car.js`): a round disc per wheel, one block for rows that fill a box, such as a cube, one for every other row, and rods for its axles. Thin things cannot reach into its hollows. Its wheels are shown and simulated true on their axles (`trued()`): the hole is wider than the axle, so on the bench a wheel hangs up to about 0.6 mm to one side, and the bench and the save keep that.
- A cotton swab (`k` 3) loses both heads at once and is then a paper stick (`k` 2), the axle of the car. A stick has no joints. `caged()` holds it when sideways movement in each of 16 directions meets metal within `CAGE`, and the rows around it must be one part without the stick. Along itself only friction holds it, `PULL`. `guide()` takes a stick that touches the rim of a hole under the same `GUIDE` and `SKEW` as a row, and `thread()` does the same for a part with a hole that is pushed onto a resting stick.
- Pulling a row takes along what it runs into, but not a row it only slides past: saved positions are rounded, so two rows that touch may overlap slightly more than `SLOP` after a reload.
- `PITCH`, `GUIDE`, `SKEW`, `HOLD`, `PULL`, `SHOVE`, `PLAY` and `SHORT` were tuned by trial in the browser. None of them was measured on real staples.
- `src/interact/staple-car.js` makes a car roll. `wheels(rows)` looks for at least three hooked rings on two parallel sticks that reach lower than everything else, so any car built that way rolls, not one fixed plan. The car stays one rigid body: while its wheels are down, `roll()` takes its friction away, holds back sideways motion (`SIDE`, `YAW`), slows it (`DRAG`, `KNOCK`) and turns the rings by the distance covered. `FIRM` adds resistance to turning over (`stiff`, written by `physics.bulk()`), because a push in the room lands on top of something 5 cm high and would throw it head over heels. These numbers were tuned by trial. The edge of the rug is about as high as the axles: the car rolls off it but not back up. The group `釘書針小車` assembles the car on the bench, pushes it along and across, and does so again after a reload. `釘書針整台車` builds the same car from an empty mat, every row out of the box (69 rows, as the last row of the cube goes in as two halves). It takes ten minutes or more, so a plain `npm test` leaves it out and says so: name the group to run it. `KEEP=path` saves the bench after every stage and `FROM=n` goes on from a saved stage.
- Save: `{ v: 1, l: [[id, row, ...]], b: [[row, ...]] }`. A row is `[count, x, y, z in 1/100 mm, quaternion in 1/10000]`, with its kind at the end if it is not a No. 10 row (1 wide, 2 stick, 3 swab); `b` holds what lies on an open bench. `c` holds the two boxes as `[open, left of each kind ...]`; a save without it has them shut and full. `staples` is restored before `pickup`, like `scraps`, so the items exist when their positions are read.

## Boxes that open
- `src/interact/boxes.js` opens `shoe_box` and `storage_box_1` to `storage_box_3`. `src/interact/box-shapes.js` cuts their solid models once, at load, into walls, a floor and a lid or two flaps with real thickness.
- Open: `userData.crate` tells `physics/prop-shape.js` where each wall is (`solid`), and gives a `cup` with `box: [half width, half depth]`, so every part that knows cups also knows boxes. A distance from the middle is scaled to the shorter side (`wide`), so the same rules work for round and square walls. `cargo.js` carries and pours the contents as it does for a cup.
- Shut: the box is one brick again. What is inside becomes its child with `userData.sealed`, is not drawn and has no active body. Its weight is added through `userData.load`. Nothing can leak, and a shut box costs what it did before.
- Shutting is refused when something is higher than the rim. Opening is refused when something lies on the lid or the open lid has no room where the box stands.
- `userData.shape` on the meshes tells `surfaces.js` that a lid moved, so paper lands on what is really there.
- Save: `boxes: { open: [names], sheets: { box: [tissues] } }`. An item in a shut box is saved by `pickup` with the parent `in:<box>`. Tissues have their own records and are put back in the box on the first frame. `boxes` is restored before `pickup`. A save without it has all boxes shut.

## Torn and rolled paper

`src/interact/scraps.js` (`interact.scraps`) owns every piece of paper that has been torn or rolled, whether it came from a tissue or from the drawing sheet. `src/interact/sheet.js` holds the geometry only and knows nothing about hands or physics.

- A piece is a polygon in the coordinates of the sheet it came from, in whole units of 0.1 mm. Both sides of a tear share one ragged line, so the areas add up exactly and a drawing stays where it was. The texture is the original drawing, shared by all its pieces.
- A piece is an ordinary pickup item with `userData.scrap`, not a cloth. It has one of three forms (`flat`, `roll`, `ball`) and a stock: `t` for tissue, `p` for drawing paper. Weight comes from area and stock, plus the water it has soaked up.
- A flat piece touches the floor and furniture through a light frame of rods (four sides and two diagonals), and touches loose things through its full outline. No contact is counted twice, and only the outline has weight. Code that walks `cols` for shape or weight must skip those marked `frame`.
- A tissue stays a cloth in `tissues.js` until it is torn or rolled for the first time. Then its state becomes `torn` and `scraps` takes over, so the total of 30 still holds.
- Air acts on every piece in `physics/air.js`: a flat piece has far more drag across its face than along it and flutters, a roll meets much more drag sideways than lengthwise, so it keeps the attitude it was thrown with (it has no weighted tip, so nothing turns it into the wind), a ball uses the drag described above. Nothing corrects the path.
- Paper under something heavy keeps its place. Once a piece is lying on a surface and an object at least eight times its weight comes down on it, the two stop colliding (`under` in `physics/pressing.js`) and the weight goes straight to the surface below; the engine would otherwise squeeze the paper through a rug or a thin desk top. It ends when they part. An object that carries the paper itself, such as a box around it, never counts, and paper under a bin is not part of its contents. Rolls and crumpled balls have thickness, so they keep colliding and hold the object up; while pressed they, and every other loose thing such as a pencil, scissors or a block, take on an extra quarter of its weight (`brace` in `physics.js`; not while a hand holds or pushes that object, so a pushed box shoves a paper ball aside), because the engine cannot hold a mug on something a hundred times lighter. `brace()` runs for every awake thing on every step, and each contact it reads is a call into the engine: it reads only contacts with things heavy enough to press, skips the whole search when nothing in the room is (`most()`), and looks for something underneath only once it has found a load, stopping at the first. `bulk()` is the only place that writes added mass and inertia: it adds up what presses (`brace`, loose things and the plant's leaves alike) and what the object itself asks for against turning over (`stiff`, the staple car), so neither wipes out the other. The extra weight also resists turning, or a box resting on one end of the scissors would tip them into itself. It is taken from the real weight of whatever presses, so a pile does not add up, and it is gone one step after the two part. A pencil that holds up a box pins the paper below it as the box would.
- A lying cylinder has rolling resistance (`roll` in `physics/air.js`), which the engine does not provide; without it a block that was barely touched keeps creeping.
- A hard hit bends a paper roll (`kink`). The bend is saved. Wet paper loses its stiffness; like a wet tissue, it comes back dry after a reload.
- At most `max` (60) pieces exist. Near the limit, pieces inside a bin are emptied while nobody is looking. At the limit, tearing is refused with a message. A piece below the smallest size cannot be torn.
- An untorn drawing sheet can go back to the desk with `putBack(o)` and be drawn on again.
- Save files hold the outline, form and picture of every piece. Saves without them still load.
- Tearing takes two hands. `src/interact/hands.js` owns the gesture: the paper is held in two places, and how far those move apart past a short slack sets how far the crack has run. On touch both places are fingers and neither is special: whichever moved more counts as pulling, lifting either one stops the tear, and one finger alone, or two moving the same way, only carries the sheet. A mouse has one pointer, so a click pins one side, shown as a small dot. Fingers report their moves one after the other, so the pull is worked out once per frame. The view says how to tear once on entry and never corrects the hands after that. `src/interact/stress.js` decides where the paper gives. It treats the sheet as a thin elastic plate with two equal and opposite forces, one per hand; only their positions and direction matter, since a screen cannot measure force. The crack starts where the edge is under the most tension: the load each hand sends straight to the edge plus the pull and bending carried by the whole section behind it. From there it grows in 2.4 mm steps towards the largest hoop stress at its tip, passing around the spots the fingers hold. The rest of the route is worked out again about every 5 mm from where the hands are now, and points already torn are never touched. Do not add special cases for particular gestures; change the forces instead. `src/interact/rip.js` holds the geometry of a given crack: how the paper strains and opens around it. While tearing, `inspect.js` hands every pointer event to `scraps`, so two fingers never zoom or turn the view.
- A half-torn sheet is still one piece with one body. The crack is stored with the piece as an optional eleventh field in the save (`[line, end, end, percent]`), and tearing resumes along the same line. If that field is damaged, only the crack is dropped, never the paper. A drawing sheet with a crack cannot go back to the desk.
- The crack plays `tear_bit` as it advances, and `tear` when the piece comes off.

## Notes for wiring
- Player preferences (picture quality, mute, walking sway) are stored under their own keys next to the save (`room3d-v1-q`, `-mute`, `-sway`), so resetting the room leaves them alone. `buttons.js` sets `player.sway` from the player's choice, or from `prefers-reduced-motion` while there is none; `player.js` only skips the camera bob, never the step count or the speed.
- Screens: Chinese and phone text input go through a native textarea (`acceptsText()`, `key({type:'composition'|'text', text})`), and movement keys pause while typing. See `src/modules/screens/README.md`.
- Models: axes, pivots and notes are in `blender/props/README.md`. The bed is 1.35x2.06x0.58 with bedding. `renderCover()` goes on `book_XX__cover_front` (0-1 UV).
- After changing the shape or position of large furniture, bake the lightmap again (`npm run export`).
- Shaders: after entering, `warm()` in `main.js` prepares every shader in idle time, for each set of lamps, so that nothing is compiled while somebody walks. It can only do that for meshes it knows. A module that makes meshes later, or gives one another material later, returns one sample of each from `samples()`: `{ room, close }`, for the room and for the close-up. A sample needs the same material and the same kind of geometry (attributes, instancing) as the real thing. The group `著色器` in the tests counts shader programs and fails when one was missed.
