// The Bestiary's lore and research (2026-12-18). Tim: "I'm not seeing all the creatures that I fought... the crabs"; lore behind each
// creature, more of it "until we've got to the 1000"; research ranks that rise with kills, as in Monster Hunter; the major threats in
// a category of their own, each with its own story. Coverage, recording, gating, ranks, moves, the page's order and the save.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MONSTER_PACK } from "../src/monster-pack.ts";
import { SEA_CREATURES } from "../src/sea-creatures.ts";
import { CREATURE_FORMS, createCombatant } from "../src/combat.ts";
import { ROOM_BEAST_IDS } from "../src/echoes.ts";
import { FAR_REALMS } from "../src/far-realms.ts";
import { BESTIARY, bestiaryFamily, bestiaryKills, bestiaryCategories, bestiaryCounts, bestiaryKeeps } from "../src/atlas-view.ts";
import { BESTIARY_LORE, BESTIARY_NAMES, RESEARCH, codexKind, researchName, researchGreat, researchRank, researchNext, researchKills, bestiaryReach, bestiaryDeep, bestiaryLoreTiers, bestiaryPlainLine, bestiaryMoves, bestiaryNature, noteCodexSeen, noteCodexKill, noteCodexMove } from "../src/bestiary-lore.ts";
import { ensureCodexResearch, CODEX_RESEARCH } from "../src/story.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { Game } from "../src/game.ts";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const journal = read("../src/menu-journal.ts");
const fn = (src: string, name: string) => { const i = src.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return src.slice(i, src.indexOf("\n}\n", i) + 2); };
// Every creature kind the game can put in the field: the Monster Pack (its prototype-only kin too: the dinosaurs' and far realms'
// kin, the Calcine, the Gaunt, adventure ground, the crabs and crocodiles, summons), the sea and grotto creatures (a kraken's limb
// too), the corridor's first creatures and the elites (combat.ts), and the Stalker.
const KINDS = [...new Set([...Object.keys(MONSTER_PACK), ...Object.keys(SEA_CREATURES), ...Object.keys(CREATURE_FORMS), "stalker"])];
const idle = () => ({ state: { x: 0, y: 0 }, consume: () => false });

test("coverage: every creature kind the game can spawn has a Bestiary record, a family, a name and lore", () => {
  assert.ok(KINDS.length >= 160, `${KINDS.length} kinds`);
  const fams = new Set(BESTIARY.families.map(([id]) => id));
  for (const k of KINDS) {
    assert.ok(codexKind(k), `${k} is kept`);
    const fam = bestiaryFamily(k, MONSTER_PACK[k] || null);
    assert.ok(fams.has(fam) && fam !== "other" && fam !== "foundry", `${k}: family ${fam}`);
    assert.ok(BESTIARY_LORE[k]?.met, `${k} has lore`);
    assert.notEqual(researchName(k), k, `${k} has a name`);
  }
  for (const k of ["landCrab", "crystalCrab", "crystalStrider", "mireCroc", "ironCroc", "triceratops", "lemur", "gauntDuelist", "titheWagon", "inkGriffin", "stormling", "tentacle", "stalker"]) assert.ok(KINDS.includes(k), k);
  // the Foundry's base kinds keep their own records, with lore by kind
  for (const k of ["latticeHunter", "riftGrazer", "archiveBehemoth"]) assert.ok(BESTIARY_LORE[k]?.met, k);
  // every kind has a codex record the list can show: the literal tables, the Monster Pack loop, the Stalker and a kraken's limb
  assert.match(journal, /for\(const\[id,d\]of Object\.entries\(MONSTER_PACK\)\)if\(!CODEX\.creatures\[id\]\)CODEX\.creatures\[id\]=\[`\$\{d\.name\} — \$\{d\.epithet\}`,d\.lore\];/);
  for (const k of KINDS) if (!MONSTER_PACK[k]) assert.match(journal, new RegExp(`[{,]${k}:\\[`), `${k} in CODEX`);
  // the families and kinds the list leaves out are none: the codex's met creatures and nothing else
  assert.match(fn(journal, "bestiaryRecords"), /for\(const\[id,entry\]of Object\.entries\(CODEX\.creatures\)\)if\(met\[id\]\)rows\.push\(bestiaryRow\(/);
});

test("lore: short, the bible's voice, Tim's own where he wrote it; no stated premise", () => {
  const all = Object.entries(BESTIARY_LORE);
  let tim = 0;
  for (const [k, q] of all) {
    for (const t of ["met", "deeper", "deepest"] as const) { const s = (q as any)[t]; if (!s) continue; assert.ok(s.length <= 420, `${k}.${t} is short`); assert.ok((s.match(/[.!?](\s|$)/g) || []).length <= 3, `${k}.${t}: three sentences at most`); assert.doesNotMatch(s, /density|made of what is read|rendering|viewport resolves/i, `${k}.${t} shows, never states`); }
    if ((q as any).tim) tim++;
  }
  assert.ok(tim >= 100, `${tim} from Tim's writing`);
  assert.match(BESTIARY_LORE.spinoRex.met, /Hunter of Hunters/); assert.match(BESTIARY_LORE.spinoRex.deeper!, /wild/);
  assert.match(BESTIARY_LORE.mountainTurtle.met, /walking mausoleum/i);
  // the major threats: no shared nature imposed; the category's own line carries Tim's framing
  const intro = BESTIARY.categories.find(([id]) => id === "threats")![2];
  assert.match(intro, /ocean/); assert.match(intro, /its own/);
  for (const [k, q] of all) assert.doesNotMatch(`${q.met} ${q.deeper || ""} ${q.deepest || ""}`, /elder dragon|laws of reality/i, k);
});

test("categories: the major threats apart from every other creature, families inside each; the chips follow", () => {
  const row = (id: string, family: string, slain = false) => ({ id, name: id, epithet: "", family, slain, threat: family === "world" });
  const rows = [row("spinoRex", "world", true), row("landCrab", "beast"), row("lanceeel", "sea", true), row("listener", "world")];
  const cats = bestiaryCategories(rows as any);
  assert.deepEqual(cats.map((c) => c.id), ["threats", "creatures"]); assert.equal(cats[0].label, "Major threats");
  assert.deepEqual(cats[0].groups.map((g) => g.id), ["world"]); assert.deepEqual(cats[1].groups.map((g) => g.id), ["beast", "sea"]);
  assert.deepEqual(bestiaryCategories([row("lanceeel", "sea")] as any).map((c) => c.id), ["creatures"], "an empty category is left out");
  assert.deepEqual(bestiaryCounts(rows as any), { all: 4, threats: 2, creatures: 2, slain: 2, met: 2 });
  assert.deepEqual(rows.filter((r) => bestiaryKeeps(r as any, "threats")).map((r) => r.id), ["spinoRex", "listener"]);
  assert.deepEqual(rows.filter((r) => bestiaryKeeps(r as any, "creatures")).map((r) => r.id), ["landCrab", "lanceeel"]);
  for (const k of ["spinoRex", "crimsonTyrant", "questingBeast", "listener", "astralWorm", "lightningGiant", "stalker", "machineQueen"]) assert.equal(bestiaryFamily(k, MONSTER_PACK[k] || null), "world", k);
  const list = fn(journal, "renderBestiary");
  assert.match(list, /for\(const c of bestiaryCategories\(rows\)\)\{/); assert.match(list, /ci\.className="bestiary-category-intro"/);
  assert.match(list, /cat\.hidden=!shown;/, "a category with nothing kept by the chip or search folds away");
});

test("research ranks: kills per rank from a data table, fewer for the great; the next rank's need", () => {
  assert.deepEqual(RESEARCH.ranks.ordinary, [1, 3, 8, 15]); assert.ok(RESEARCH.ranks.great.every((n, i) => n <= RESEARCH.ranks.ordinary[i]));
  assert.deepEqual([0, 1, 2, 3, 7, 8, 15, 99].map((k) => researchRank(k)), [0, 1, 1, 2, 2, 3, 4, 4]);
  assert.deepEqual([0, 1, 2, 4, 6].map((k) => researchRank(k, true)), [0, 1, 2, 3, 4]);
  assert.ok(researchGreat("spinoRex") && researchGreat("vesperwing") && researchGreat("tyrantMosasaur") && !researchGreat("riftLynx") && !researchGreat("lanceeel"));
  assert.deepEqual(researchNext(4), { rank: 3, need: 4 }); assert.equal(researchNext(15), null);
  const s: any = freshSave(); s.echoes.owned.riftLynx = true;
  assert.equal(researchKills(s, "riftLynx", true), 1, "slain before kills were kept: one"); assert.equal(researchKills(s, "glassMite"), 0);
  s.worldBeasts.spinoRex.slain = 2; s.codex.kills = { spinoRex: 5 }; assert.equal(bestiaryKills(s, "spinoRex"), 5, "the larger of the two counts, never their sum");
  s.codex.kills = { spinoRex: 1 }; assert.equal(bestiaryKills(s, "spinoRex"), 2);
});

test("gating: met on sight; deeper at rank 2; deepest at rank 3 and beyond the thousandth crossing; a hint, never the text", () => {
  const T = (rank: number, deep: boolean) => bestiaryLoreTiers("spinoRex", rank, deep);
  assert.deepEqual(T(0, false).map((t) => [t.tier, !!t.text]), [["met", true], ["deeper", false], ["deepest", false]]);
  assert.equal(T(0, false)[1].hint, "More is learned of it at research rank 2."); assert.equal(T(0, false)[2].hint, "More is learned of it at research rank 3, and beyond the thousandth crossing.");
  assert.equal(T(2, false)[1].text, BESTIARY_LORE.spinoRex.deeper);
  assert.equal(T(3, false)[2].hint, "More is told of it beyond the thousandth crossing."); assert.equal(T(2, true)[2].hint, "More is learned of it at research rank 3.");
  assert.equal(T(3, true)[2].text, BESTIARY_LORE.spinoRex.deepest);
  for (const tiers of [T(0, false), T(1, true), T(3, false)]) for (const t of tiers) if (t.hint) assert.ok(!Object.values(BESTIARY_LORE.spinoRex).includes(t.hint));
  assert.deepEqual(bestiaryLoreTiers("ashling", 0, false, { deeper: ["The keeps' ashlings sleep in warm cracks."] }).map((t) => t.tier), ["met", "deeper"], "an in-world line kept elsewhere joins its tier");
  assert.equal(RESEARCH.deep.reach, FAR_REALMS.start, "the far realms' own threshold, not a new measure");
  const s: any = freshSave(); s.explored = { "0,0": true, "300,0": true }; assert.equal(bestiaryReach(s), 300); assert.equal(bestiaryDeep(s), false);
  s.explored["700,-800"] = true; assert.ok(bestiaryDeep(s), "straight-line sections from the Refuge, read from save.explored");
});

test("moves: only those seen, ??? for the rest; by rank where nothing was recorded; detail as research rises; nature last", () => {
  const s: any = freshSave(), all = [...new Set([...MONSTER_PACK.spinoRex.attacks, ...MONSTER_PACK.spinoRex.bossAttacks])];
  assert.ok(bestiaryMoves(s, "spinoRex", 0).every((m: any) => m.unseen), "nothing recorded, rank 0: nothing shown");
  assert.equal(bestiaryMoves(s, "spinoRex", 1).filter((m: any) => !m.unseen).length, Math.ceil(all.length / 3));
  assert.ok(bestiaryMoves(s, "spinoRex", 3).every((m: any) => !m.unseen));
  s.codex.moves = { spinoRex: ["spinoRoar", "spinoBite"] };
  const seen = bestiaryMoves(s, "spinoRex", 4); assert.deepEqual(seen.filter((m: any) => !m.unseen).map((m: any) => m.id), ["spinoBite", "spinoRoar"]);
  assert.equal(seen.length, all.length, "every move has its place, seen or not");
  const at = (rank: number) => bestiaryMoves(s, "spinoRex", rank).find((m: any) => m.id === "spinoBite") as any;
  assert.ok(at(1).name && !at(1).text && !at(1).detail); assert.ok(at(2).text && !at(2).detail); assert.match(at(3).detail, /^tell \d\.\d s · \w+ blow/);
  assert.equal(bestiaryMoves(s, "lanceeel", 4).length, 0, "no move list outside the Monster Pack");
  assert.match(bestiaryNature("spinoRex")!, /Nature: .*Movement: walker\. Temperament: hunts the hunters\./);
  assert.equal(bestiaryPlainLine("One. Two. Three.", true), "One."); assert.equal(bestiaryPlainLine("One. Two.", false), "One. Two.");
});

test("recording: met when near, a kill counted once with its rank, moves bounded; illusions and the Stalker's copies never count", () => {
  const s: any = freshSave(), p = { x: 10, y: 10 };
  const near = { kind: "landCrab", x: 14, y: 10 }, far = { kind: "lemur", x: 40, y: 10 }, fake = { kind: "pachy", x: 11, y: 10, illusion: true }, nobody = { kind: "villager", x: 10, y: 11 };
  assert.equal(noteCodexSeen(s, [near, far, fake, nobody], p), 1);
  assert.ok(s.codex.creatures.landCrab && !s.codex.creatures.lemur && !s.codex.creatures.pachy && !s.codex.creatures.villager);
  assert.equal(noteCodexSeen(s, [near], p), 0, "a kind already met writes nothing");
  assert.deepEqual(noteCodexKill(s, { kind: "riftLynx" }), { rank: 1, name: "Rift Lynx" }); assert.equal(noteCodexKill(s, { kind: "riftLynx" }), null);
  assert.deepEqual(noteCodexKill(s, { kind: "riftLynx" }), { rank: 2, name: "Rift Lynx" }); assert.equal(s.codex.kills.riftLynx, 3);
  s.worldBeasts.spinoRex.slain = 3; assert.deepEqual(noteCodexKill(s, { kind: "spinoRex" }), { rank: 3, name: "The Spinosaurus" }, "counted on from the older count");
  assert.equal(s.codex.kills.spinoRex, 4);
  for (const e of [{ kind: "stalker", stalkerOf: "x" }, { kind: "pachy", illusion: true }, { kind: "latticeHunter", foundryId: "f" }, { kind: "villager" }]) assert.equal(noteCodexKill(s, e), null);
  assert.ok(!s.codex.kills.stalker && !s.codex.kills.pachy);
  assert.ok(noteCodexMove(s, "spinoRex", "spinoBite")); assert.ok(!noteCodexMove(s, "spinoRex", "spinoBite")); assert.ok(!noteCodexMove(s, "spinoRex", "notAMove")); assert.ok(!noteCodexMove(s, "lanceeel", "bite"));
  assert.deepEqual(s.codex.moves, { spinoRex: ["spinoBite"] });
});

test("in the game: a creature made after the section loaded is met; a kill raises a research banner", () => {
  const s: any = freshSave(); s.seed = "bestiary-lore"; const g: any = new Game(s, 0);
  const c = createCombatant("riftLynx", g.player.x + 2, g.player.y, false, []); g.enemies.push(c);
  delete s.codex.creatures.riftLynx;
  for (let i = 0; i < 20; i++) g.update(1 / 30, idle(), 1000 + i * 33);
  assert.ok(s.codex.creatures.riftLynx, "met within a second");
  c.hp = 0; c.dead = true; g.questNotices = []; g.defeatEnemy(c);
  assert.equal(s.codex.kills.riftLynx, 1); assert.deepEqual(g.questNotices.find((q: any) => /^RESEARCH RANK/.test(q.title)), { title: "RESEARCH RANK 1", detail: "Rift Lynx", kind: "discovery" });
  const mp = read("../src/monster-pack.ts"); assert.match(mp, /if \(!prey\) w\.moveSeen\?\.\(e, id\);/);
  const game = read("../src/game.ts"); assert.match(game, /moveSeen\(e, id\) \{ if \(e && !e\.illusion && !e\.foundryId && Math\.hypot\(e\.x - p\.x, e\.y - p\.y\) <= RESEARCH\.seen\.reach\) noteCodexMove\(game\.save, e\.kind, id\); \}/);
  assert.match(game, /if\(\(this\._codexSeenIn=\(this\._codexSeenIn\|\|0\)-dt\)<=0\)\{this\._codexSeenIn=RESEARCH\.seen\.every;/, "on a half-second cadence, never each frame");
});

test("the save: additive at schema 14; a fresh codex unchanged; older journeys backfilled from what they kept; cleaned and idempotent", () => {
  assert.deepEqual(Object.keys(freshSave().codex).sort(), ["creatures", "features", "peoplePlaces", "places", "variants"], "nothing written until there is something to keep");
  assert.deepEqual(CODEX_RESEARCH.rooms, ROOM_BEAST_IDS);
  const old: any = freshSave(); old.version = 14;
  old.worldBeasts.spinoRex.slain = 3; old.worldBeasts.kingCobra.escaped = 1; old.questingBeast = { ...old.questingBeast, slain: 2 }; old.stalker = { kills: 1 };
  old.roomBeastSlain = { pachy: 2, caughtUp: 9 }; old.echoes.owned = { riftLynx: true, foundryBailiffs: true, nope: false };
  old.codex.creatures = { ashling: true }; old.codex.oddField = { keep: 1 }; old.codex.kills = { landCrab: "4", junk: -2, half: 2.7 }; old.codex.moves = { spinoRex: ["spinoBite", "spinoBite", 7, "spinoRoar"], bad: "x" };
  const m: any = migrateSave(JSON.parse(JSON.stringify(old)));
  for (const k of ["ashling", "spinoRex", "kingCobra", "questingBeast", "stalker", "pachy", "riftLynx", "bruiserScreen", "bruiserSkull", "bruiserCone"]) assert.ok(m.codex.creatures[k], k);
  assert.ok(!m.codex.creatures.caughtUp && !m.codex.creatures.nope && !m.codex.creatures.foundryBailiffs);
  assert.deepEqual(m.codex.kills, { landCrab: 4, half: 2, spinoRex: 3, questingBeast: 2, stalker: 1, pachy: 2 });
  assert.deepEqual(m.codex.moves, { spinoRex: ["spinoBite", "spinoRoar"] }); assert.deepEqual(m.codex.oddField, { keep: 1 }, "unknown fields kept");
  assert.equal(m.version, 14);
  const again: any = migrateSave(JSON.parse(JSON.stringify(m))); assert.deepEqual(again.codex, m.codex, "idempotent");
  const many: any = freshSave(); many.codex.moves = { spinoRex: Array.from({ length: 80 }, (_, i) => `m${i}`) }; many.codex.kills = { x: 1e12 };
  ensureCodexResearch(many); assert.equal(many.codex.moves.spinoRex.length, CODEX_RESEARCH.moves); assert.equal(many.codex.kills.x, CODEX_RESEARCH.kills);
  // the save modules still never name the Bestiary (its pages are the menu's); the research lives in story.ts
  for (const f of ["../src/types.ts", "../src/persistence.ts"]) assert.doesNotMatch(read(f), /bestiary/i, f);
});

test("the page: name and family, the painting, one plain line, the lore, the moves, its nature, research and kills, its Echo last", () => {
  const page = fn(journal, "renderCreaturePage");
  const order = ["head.append(h)", "if(fam.textContent)head.append(fam)", "plain.textContent=bestiaryPlainLine(r.lore,!!pack)", 'lh.textContent="Lore"', 'mh.textContent="Moves"', 'nh.textContent="Field notes"', 'creatureVariants(id,r.name)', "kill.textContent=bestiaryKillLine(r)", "Research rank ${rank}", "if(r.echo){"];
  let at = -1; for (const s of order) { const i = page.indexOf(s); assert.ok(i > at, `${s} after the last`); at = i; }
  assert.match(page, /n\.textContent=RESEARCH\.hints\.unseen;/, "a move not yet seen is ???");
  assert.match(page, /if\(r\.held\|\|rank>=RESEARCH\.notes\)\{/, "an Echo not held is learned at the last rank");
  assert.doesNotMatch(page, /MOVEMENT_MODES\[def\.movement\]|Abilities:/, "the long opening that repeated the moves is gone");
  // the control style: no nowrap, no motion, in the Bestiary's styles
  const css = read("../styles.css"), block = css.slice(css.indexOf("/* the Bestiary's lore (2026-12-18)"), css.indexOf(".creature-research .creature-kills"));
  assert.ok(block.length > 200); assert.doesNotMatch(block, /nowrap|animation|transition/);
  assert.doesNotMatch(read("../src/bestiary-lore.ts"), /claude|gpt|opus|sonnet|fable/i);
});

// Tim 2027-01-01: the Rendhorn's last page opens only once a hunt has been seen through its change and finished (save.codex.shiftFelled).
test('the Rendhorn\'s deepest line waits for a felled, changed beast', async () => {
  const { LORE_GATES } = await import('../src/bestiary-lore.ts');
  const tier = (save: any) => bestiaryLoreTiers('rendhorn', 3, true, { gated: save }).find((t: any) => t.tier === 'deepest');
  assert.ok(tier({ codex: {} }).hint && !tier({ codex: {} }).text, 'a mystery until then');
  assert.equal(tier({ codex: {} }).hint, LORE_GATES.rendhorn.hint);
  assert.match(tier({ codex: { shiftFelled: true } }).text, /two pages of one book/, 'then the page');
  assert.ok(bestiaryLoreTiers('rendhorn', 3, true).find((t: any) => t.tier === 'deepest').text, 'no save given (old callers): unchanged');
});
