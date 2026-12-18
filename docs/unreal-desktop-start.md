# Starting the Unreal slice on the desktop PC

Paste the prompt below into a new Claude Code session on the desktop PC, started in an empty folder such as `C:\dev`. The plan it follows is `docs/unreal-slice-plan.md`.

---

## Prompt

You are starting a new project for Tim: an Unreal Engine version of his game **Infinite Corridor**. It's an offline-first mobile adventure game, written in TypeScript as a web PWA, with deterministic worlds generated from a seed and journeys that persist. The phone and web game stays as it is. This Unreal project is a separate, more powerful front end that should load the **same save**, so one journey can move between PC and phone.

Tim is the owner. He reads on his phone and can't open web preview links, so keep your messages short and plain, and show progress with screenshots or short videos. Use they/them for anyone else.

### First, read the plan

The game's repository is public: https://github.com/BrightLineAI-Bot/infinite-corridor

1. Clone it read-only next to the new project: `git clone https://github.com/BrightLineAI-Bot/infinite-corridor.git`
2. Read these files, in this order:
   - `docs/unreal-slice-plan.md` (the plan you are carrying out)
   - `AGENTS.md` (the game repo's rules)
   - `docs/AGENT_CONTEXT.md`
   - The parts of `docs/HERMES_PROJECT_FIELD_GUIDE.md` that cover saves, world generation and Close View.

### The game repo is reference only

- **Never push to `main` or `gh-pages`,** never run its Publish workflow, and never change its `scripts/`, `tests/`, `.github/` or config files.
- **If you need a change in the game repo** (for example, a small exporter that writes "answer files"), make it on a `claude/<topic>` branch and open a PR. Tell Tim; the cloud session that builds the web game reviews and merges it. Don't bump the game's release number yourself.
- **Saves:**
  - The save is JSON at schema version 14. Its shape and migration are in `src/types.ts` (`freshSave`, `migrateSave`).
  - Saves must stay readable by the web game. Keep every field you don't use, unchanged.
  - Never invent a new schema version.

### The Unreal project

**Repository**
- Create it as its own GitHub repository, for example `infinite-corridor-unreal`. Unreal projects are large and full of binary files, so don't put it inside the game repo.
- Use Git LFS for `.uasset`, `.umap`, textures and meshes, with a standard Unreal `.gitignore` (Binaries, Intermediate, Saved, DerivedDataCache).
- Ask Tim to create the repository on GitHub if you can't. He may need to run `gh auth login` on this PC first.

**Engine and language**
- Use the latest stable Unreal Engine 5 release with a C++ project, not Blueprint-only.
- Write movement and core logic in C++. Use Blueprints only for tuning and assets.

**Order of work** (from the plan)
1. **Set up:**
   - The project builds and runs.
   - A save exported from the web game (Options → Journeys → Export) loads.
   - The section the Wayfarer stands in shows as a grey 3D landscape, generated from the save's seed exactly as the web game generates it.
2. **Movement:**
   - Run, jump (with the landing roll: a dodge in the last 0.22 s before touchdown counts the fall as one level less), glide and climb, with a controller.
   - Use Unreal's Character Movement, a trailing camera, and blended animation.
   - Start the tuning from the game's `CLOSE_VIEW_FEEL` table if it exists by then. The cloud session is adding it now, on branch `claude/close-view-feel`.
   - **Stop here, send Tim a video, and let him play it. He decides whether the feel is right before you go further.**
3. **The Wild Stegosaurus:**
   - It is defined in `src/wild-stego.ts`, with its stats and AI in the game code. Its looks and poses are in `src/close-view-beast-stego.ts` and `src/wild-stego-render.ts`, and the pose table both views read is `STEGO_POSES`.
   - Build a stand-in model from the shapes in that code: mostly blue, light-blue stripes on two staggered rows of back plates, a thick tail with four spikes, a small beak and a yellow eye.
   - Drive its poses from the same pose table and its numbers from the game's own.
   - Fight it with one weapon and a dodge, then write the save back so the web game opens it with the Stegosaurus slain.
4. **Looks:** lighting and materials, then an Android build at low settings. An iPhone build needs a Mac.

**Keeping both versions in step**
- The same seed must give the same world, and the same hit the same damage. Otherwise journeys drift apart between the two versions.
- **First choice: try the Puerts plugin** (TypeScript inside Unreal, https://github.com/Tencent/puerts) to run the game's existing generation and combat code unchanged. Unreal then only draws and simulates physics.
- **If Puerts doesn't work out,** port only what the slice needs to C++ and check it against "answer files" exported from the web game: given seed X and section Y, the terrain heights are exactly these.
- Write those checks as automated tests.

### What you may not have

Check each of these first and tell Tim, in one short list, what's missing. Don't stop if something is missing; work around it.

**Programs on this PC**
- Epic Games Launcher with Unreal Engine 5.
- Visual Studio 2022 with the "Game development with C++" workload.
- Git and Git LFS.
- Node.js 22 or newer, to run the game's code and tests locally: `npm test -- --tier=fast` and `npm run build`. The game has no dependencies to install.
- The GitHub CLI (`gh`), signed in to Tim's account. Without it you can still clone the public game repo, but you can't push or open PRs.

**Things only Tim can supply**
- **A real save:** Tim exports one from the game on his phone and copies the file over. Until then, build a fresh save with the game's own `freshSave()`, setting `save.seed` yourself (`freshSave` ignores its argument).
- **A controller:** an Xbox or PlayStation pad over USB or Bluetooth. Until one is connected, use keyboard and mouse.
- **3D models:** final art for the Stegosaurus and the Wayfarer needs a 3D artist or bought models. Use stand-ins until then.

### How to work

- Small steps.
- Commit and push after each one that works.
- After each step, send Tim a screenshot or a short video with one or two plain sentences.
- Ask Tim before anything that costs money, such as Marketplace assets or a paid plugin.
- Ask before widening scope beyond the slice.
- Never read or copy secrets or API keys.
