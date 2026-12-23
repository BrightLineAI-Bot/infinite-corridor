// The spider holds one way toward a chosen hunt (Tim, 2026-12-23: "Something wrong with the relic spider... It's just pointing in
// all directions. I told it to... do a hunt [on the one] in its south. It's not doing it, it's just pointing me to a whole bunch of
// different directions, just moving around"). His spider is level 6 (release 1386's gift: the exact route), so in the open world it
// walks her a way: a distance field toward the lanes on the sides of her section that face the hunted relic's section. Toward a
// diagonal relic both sides' lanes were goals of one field, and the way led to whichever lane was nearer from the tile she stood
// on: walking about the section (the compass's diagonal runs right along the line between the two), the spider swung a quarter
// turn to the other lane and back, over and over. Each side now has its own field and the way keeps to one side until the other is
// RELIC_HUNTER.focus.path.laneHold steps shorter (or this one cannot be walked to). The hunt itself, its focus and the compass pin
// never changed: this test holds those too.
// relic-hunter-run.ts wayField (the per-side fields), laneCommit, wayStep, pocket; relic-hunter.ts RELIC_HUNTER.focus.path.laneHold.
import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { RELIC_HUNTER, findRecord } from "../src/relic-hunter.ts";
import { regionRecord } from "../src/region-leads.ts";
import { relicRuntime, relicPickList, pickRelicHunt } from "../src/relic-hunter-run.ts";

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
// A level-`level` spider out with a Wayfarer at section (20, 0), five picks banked.
function journey(seed, level = 6) {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = {}; for (let x = 0; x <= 40; x++) save.explored[`${x},0`] = true; save.level = 30; regionRecord(save).welcome = "done";
  Object.assign(save.relicHunt.spider, { owned: true, out: true, xp: RELIC_HUNTER.levels[level - 1].xp, level }); save.relicHunt.rehome.charges = 5;
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = 20; g.ry = 0; g.loadArea("overworld");
  return { g, save };
}
const run = (g, ms, t) => { const end = t + ms; while (t < end) { t += 50; g.enemies = []; g.update(.05, idle, t); } return t; };
// The lane the spider's way leads to from her tile: down its field to a goal, and the edge that goal lies on ("S", "E", ...).
function laneOf(g) {
  const S = relicRuntime(g), D = S.wayD, W = S.wayW, H = S.wayH; if (!S.wayOk || !D || !String(S.wayKey).startsWith("s:")) return "";
  const x = Math.round(g.player.x), y = Math.round(g.player.y + .3); if (x < 0 || y < 0 || x >= W || y >= H) return ""; let i = y * W + x; if (D[i] < 0) return "";
  for (let s = 0; s < W * H && D[i] > 0; s++) { const cx = i % W, cy = (i - cx) / W; let n = -1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ax = cx + dx, ay = cy + dy; if (ax >= 0 && ay >= 0 && ax < W && ay < H && D[ay * W + ax] === D[i] - 1) { n = ay * W + ax; break; } }
    if (n < 0) break; i = n; }
  const ex = i % W, ey = (i - ex) / W; return ey === H - 1 ? "S" : ey === 0 ? "N" : ex === W - 1 ? "E" : ex === 0 ? "W" : "";
}
// She walks her section along the compass's diagonal toward the relic (from the corner away from it to the corner toward it), two
// steps on and one back, a look each, as a walker hesitates; three such lines, 8 tiles apart. For each line, the lanes the way
// leads to in order (repeats folded); and the hunt's id, focus and pin at each look.
function walkDiagonal(g, save, t, sx, sy) {
  const S = relicRuntime(g), W = S.wayW, H = S.wayH, T = g.map.tiles, lanes = [], seen = new Set(), n = Math.min(W, H) - 6;
  const at = (off, k) => { const u = 3 + k, x0 = sx < 0 ? W - 1 - u : u, y0 = sy < 0 ? H - 1 - u : u; return [Math.max(1, Math.min(W - 2, x0 + off)), Math.max(1, Math.min(H - 2, y0 - off))]; };
  for (const off of [-4, 0, 4]) { const L = []; lanes.push(L);
    for (let k = 0; k <= n; k++) for (const j of k ? [k, k - 1, k] : [k]) {
      const [x, y] = at(off, j), tile = T[y * W + x]; if (!tile || tile.blocked || tile.chasm || tile.pit || /water|deep|lava/.test(String(tile.kind))) continue;
      g.player.x = x; g.player.y = y - .3; t = run(g, 500, t);
      if (g.rx !== 20 || g.ry !== 0 || g.area !== "overworld") return null; // (a hazard sent her home: this journey is passed over)
      seen.add(`${S.target?.id}|${save.relicHunt.spider.focus?.id}|${save.guidance?.pin?.rx},${save.guidance?.pin?.ry}`);
      const l = laneOf(g); if (l && L[L.length - 1] !== l) L.push(l);
    } }
  return { lanes, seen, t };
}

test("a chosen hunt on a diagonal: the spider keeps to one side's lanes as she walks her section, not swinging between two", () => {
  let checked = 0;
  for (const seed of ["STEADY-1", "STEADY-2", "STEADY-3", "STEADY-4", "STEADY-5", "STEADY-6"]) {
    const { g, save } = journey(seed); let t = run(g, 2000, 1000);
    const rows = relicPickList(g, 1e4).rows.filter((r) => !r.next && !r.hunting), here = { rx: g.rx, ry: g.ry };
    const row = rows.find((r) => r.ry > here.ry && Math.abs(r.rx - here.rx) * 2 >= r.ry - here.ry && (r.ry - here.ry) * 2 >= Math.abs(r.rx - here.rx)); // off on a diagonal, to the south
    if (!row) continue;
    const res = pickRelicHunt(g, row.id); assert.ok(res.ok, res.message); t = run(g, 1500, t);
    const S = relicRuntime(g); assert.equal(S.target?.id, row.id, `${seed}: the spider on the hunt`); if (!/^s:-?1,1/.test(S.wayKey)) continue; // a side over the sea is left out: one side's lanes
    const q = findRecord(save, row.field, row.t), pin = `${q.rx},${q.ry}`;
    const w = walkDiagonal(g, save, t, Math.sign(q.rx - g.rx), Math.sign(q.ry - g.ry)); if (!w) continue; const { lanes, seen } = w;
    assert.deepEqual([...seen], [`${row.id}|${row.id}|${pin}`], `${seed}: one hunt, one focus, one compass pin throughout`);
    assert.ok(lanes.some((L) => L.length), `${seed}: a way was walked`);
    // along one line the way may change side once (where the other side grows RELIC_HUNTER.focus.path.laneHold steps nearer),
    // never back and forth: release 1392 swung between the two lanes as she crossed the line between them (S W S W ...)
    if (process.env.SHOW) console.log(seed, JSON.stringify(lanes));
    for (const L of lanes) assert.ok(L.length <= 2, `${seed}: the way swung between lanes ${L.length - 1} times along one walk: ${L.join(" ")}`);
    checked++;
  }
  assert.ok(checked >= 2, "diagonal hunts were swept");
});

test("toward a relic straight south, one side's lanes alone (unchanged): the way and its field as before", () => {
  const { g, save } = journey("STEADY-1"); let t = run(g, 2000, 1000);
  const rows = relicPickList(g, 1e4).rows.filter((r) => !r.next);
  const row = rows.find((r) => r.ry - g.ry > 2 * Math.abs(r.rx - g.rx)) || rows.find((r) => r.ry < g.ry && g.ry - r.ry > 2 * Math.abs(r.rx - g.rx)); assert.ok(row, "a relic straight off");
  assert.ok(pickRelicHunt(g, row.id).ok); t = run(g, 1500, t); const S = relicRuntime(g);
  assert.match(S.wayKey, /^s:0,-?1/); assert.equal(S.wayD, S.wayAll, "one field"); assert.equal(S.laneFor, "", "no side to keep");
  assert.equal(save.relicHunt.spider.focus.id, row.id);
});
