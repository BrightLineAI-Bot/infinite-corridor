# Infinite Corridor in Unreal: the first slice

**Goal:** find out whether Unreal gives the game the feel you want (fluid movement, real physics, high fidelity) while keeping one journey across PC and phone.

**The slice is:** one region, the Wayfarer's movement, and one fight with the Wild Stegosaurus.

## What the slice contains

1. **One region, from a real save.**
   - Load a save exported from the current game.
   - Build the section the Wayfarer is standing in, plus its neighbours, from the same seed: terrain, heights, trees, rocks and water.
   - Draw it as a real 3D landscape with lighting and shadows.
2. **The Wayfarer, moving well.**
   - Run, jump (including the landing roll), glide and climb.
   - Built on Unreal's character movement: momentum, air control, slopes and ledges.
   - Animation blends between moves, and feet plant on the ground.
   - A camera that trails slightly behind and looks ahead.
   - Controller first, then touch.
3. **The Wild Stegosaurus fight.**
   - It already exists in both of today's views, and both read the same pose table: idle, walk, tail swing, roll, plates, climbing, swimming and the jump. Unreal reads that same table, so its moves match the game.
   - Its health, damage and timing come from the game's own numbers.
   - In the slice it can be spawned straight into the region, so the test doesn't depend on finding it in a keep or Pentagon room.
   - The Wayfarer attacks with one weapon of your choice and can dodge.
4. **Saving back.** After the fight, write a save that today's game opens: position, health, and the Stegosaurus marked as slain. That proves one journey can move between versions.

## What carries over, and what gets rebuilt

| Carries over (same rules) | Rebuilt in Unreal |
|---|---|
| World generation from a seed | Drawing: landscape, materials, lighting |
| Combat numbers and the Stegosaurus's stats | Movement physics and collision |
| The Stegosaurus pose table | Animation blending and foot placement |
| The save format | The camera |
| The Close View feel table (from the game-feel pass) | Controller and touch input |

There are two ways to bring the game's rules across. We test the first one before committing:

1. **Run the existing TypeScript inside Unreal** with a plugin called Puerts. Most of the rules come along unchanged; Unreal only does the drawing and the physics.
2. **Port the rules to C++.** This is more work. To stay safe, export "answer files" from today's game (this seed gives exactly this terrain; this hit deals exactly this damage) and check the Unreal version against them.

Either way, the same seed must give the same world in both versions, or journeys won't move between them.

## Art

- Today's Stegosaurus is drawn in code, from simple shapes on a rig. For a first test, export those shapes as a stand-in model.
- The final model needs a proper 3D model and rig, with the same blue colours, two rows of plates, four tail spikes and yellow eye. That means a 3D artist, or a commissioned model.
- The Wayfarer needs the same treatment.

## What it needs

- **A Windows PC** with a modern graphics card. Unreal won't run in this cloud container.
- **Unreal Engine** (free until a game earns over the threshold set in Epic's licence).
- **Claude Code running on that PC,** so the work can be built and tested there.
- **Phones later:** Unreal builds for Android and iPhone. An iPhone build needs a Mac.

## Steps

1. **Set up:** the project on the PC, a save loaded, and the seed's terrain showing as a grey 3D landscape.
2. **Movement:** run, jump, land, glide and climb with a controller. **You play this and judge the feel.** This step decides whether to keep going.
3. **The Stegosaurus:** the stand-in model with the game's poses, a fight, and the save written back.
4. **Looks:** lighting and materials, plus a phone build at low settings.
5. **Decision:** grow the slice into the full game a region and a system at a time, or stop there.

## Risks

- **Determinism.** If any rule gives a different answer in Unreal, worlds or saves drift apart. The answer files guard against this.
- **Size.** The game has hundreds of systems, so the full port is a long job. The slice exists so we learn cheaply whether it's worth doing.
- **Phones.** High fidelity has to scale down a long way. Feel (controls, physics, camera) carries over even at low detail, which is what matters most to you.

## Meanwhile

The Close View game-feel pass is being built now. Its tuning table (acceleration, camera lag, jump timing, controller response) becomes the starting point for the Unreal movement in step 2.
