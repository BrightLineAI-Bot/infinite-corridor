// Hold Pack to talk (Tim, 2026-12-12: he owned the spider but could not find its chat; holding Map and Pack just opened them).
// With the spider owned, the HUD's Pack button is a hold-or-tap (input.ts holdOrTap, hunter-watch.ts PACK_HOLD): a tap opens the
// Pack on its release, a hold of PACK_HOLD.ms latches "talk" (main.ts opens the spider's Talk panel). No spider: the Pack opens on
// the press, as before. A finger that slides off cancels; a second finger never opens twice; the stick keeps working. The joined
// line carries a one-time hint. Every test drives the real Input through a DOM double with real listener lists and a fake clock.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createInput } from "../src/input.ts";
import { PACK_HOLD, packHoldActive } from "../src/hunter-watch.ts";
import { freshSave } from "../src/types.ts";
import { Game } from "../src/game.ts";
import { RELIC_HUNTER, ensureRelicHunt } from "../src/relic-hunter.ts";
import { QUESTS } from "../src/quests.ts";

const DT = 1000 / 60;
let clock = 0;
const realNow = performance.now.bind(performance);
const withClock = (fn) => () => { clock = 1000; (performance as any).now = () => clock; try { return fn(); } finally { (performance as any).now = realNow; } };

function target(tag = "div") {
  const L: any = {}, cls = new Set<string>(), e: any = { tagName: tag, dataset: {}, hidden: false, cls, captured: new Set(),
    classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) },
    addEventListener(t, f) { (L[t] ||= []).push(f); }, removeEventListener(t, f) { L[t] = (L[t] || []).filter((x) => x !== f); },
    setPointerCapture(id) { e.captured.add(id); }, releasePointerCapture(id) { e.captured.delete(id); }, contains: () => false, querySelectorAll: () => [], dispatchEvent() {},
    count: (t) => (L[t] || []).length,
    fire(t, ev = {}) { const event = { type: t, pointerType: "touch", target: e, currentTarget: e, preventDefault() {}, stopPropagation() {}, ...ev };
      for (const f of [...(L[t] || [])]) f(event); if (typeof e[`on${t}`] === "function") e[`on${t}`](event); } };
  return e;
}
// The Pack button sits at (100..150, 500..532); the stick's finger is on the canvas.
function page(owned: () => boolean) {
  const canvas = target("canvas"), win = target("window"), doc = target("document"), buzzed = { n: 0 };
  const pack = Object.assign(target("button"), { dataset: { action: "menu" }, getBoundingClientRect: () => ({ left: 100, right: 150, top: 500, bottom: 532, width: 50, height: 32 }) });
  const map = Object.assign(target("button"), { dataset: { action: "map" } });
  doc.querySelector = (s) => (s === "#game" ? canvas : s === '[data-action="menu"]' ? pack : null);
  doc.querySelectorAll = (s) => (s === "[data-action]" ? [pack, map] : []);
  const input: any = createInput(doc, win);
  input.holdOrTap("menu", { hold: "talk", ms: PACK_HOLD.ms, slop: PACK_HOLD.slop, active: owned, buzz: () => buzzed.n++ });
  const ev = (b, id, x = 120, y = 510) => ({ type: "pointerdown", pointerType: "touch", pointerId: id, clientX: x, clientY: y, preventDefault() {}, currentTarget: b, target: b });
  const down = (b, id = 7, x = 120, y = 510) => b.onpointerdown(ev(b, id, x, y));
  const up = (b, id = 7, type = "pointerup") => { b.fire(type, { pointerId: id }); win.fire(type, { pointerId: id }); };
  const move = (b, id, x, y) => { b.fire("pointermove", { pointerId: id, clientX: x, clientY: y }); win.fire("pointermove", { pointerId: id, clientX: x, clientY: y }); };
  const key = (t, k, extra = {}) => win.fire(t, { key: k, target: doc.body || doc, ...extra });
  const frames = (ms) => { const end = clock + ms; const got = { menu: 0, talk: 0, map: 0 }; while (clock < end) { input.update(DT / 1000); for (const a of ["menu", "talk", "map"]) if (input.consume(a)) got[a]++; clock += DT; } return got; };
  return { input, pack, map, canvas, win, down, up, move, key, frames, buzzed };
}

test("the table: a hold of about 0.45 s, a little slop, a light buzz", () => {
  assert.equal(PACK_HOLD.ms, 450); assert.ok(PACK_HOLD.slop > 0 && PACK_HOLD.slop <= 16); assert.ok(PACK_HOLD.buzzMs > 0 && PACK_HOLD.buzzMs <= 20);
  const save: any = freshSave(); ensureRelicHunt(save);
  assert.equal(packHoldActive(save, false), false, "no spider: no hold");
  save.relicHunt.spider.owned = true;
  assert.equal(packHoldActive(save, false), true); assert.equal(packHoldActive(save, true), false, "paused (a panel open): the press is a plain press");
});

test("spider owned: a tap under the threshold opens the Pack on its release, not on the press", withClock(() => {
  const P = page(() => true);
  P.down(P.pack); assert.ok(P.pack.cls.has("holding"), "the fill shows while held");
  assert.deepEqual(P.frames(100), { menu: 0, talk: 0, map: 0 }, "nothing on the press");
  P.up(P.pack); assert.ok(!P.pack.cls.has("holding"));
  assert.deepEqual(P.frames(2 * DT), { menu: 1, talk: 0, map: 0 }, "the Pack, once, on the release");
  assert.deepEqual(P.frames(PACK_HOLD.ms * 2), { menu: 0, talk: 0, map: 0 }, "and nothing later");
  assert.equal(P.buzzed.n, 0);
}));

test("spider owned: a hold over the threshold opens Talk while still held, once, and the release opens nothing", withClock(() => {
  const P = page(() => true);
  P.down(P.pack);
  const held = P.frames(PACK_HOLD.ms + 3 * DT);
  assert.deepEqual(held, { menu: 0, talk: 1, map: 0 }, "Talk at the threshold, without waiting for the release");
  assert.ok(!P.pack.cls.has("holding"), "the fill is cleared once the hold is made"); assert.equal(P.buzzed.n, 1, "one light buzz");
  P.up(P.pack); assert.deepEqual(P.frames(PACK_HOLD.ms), { menu: 0, talk: 0, map: 0 }, "no Pack on the release: no double open");
  // a busy frame: the release arrives past the threshold before update() ran: still the hold, never the Pack
  P.down(P.pack, 8); clock += PACK_HOLD.ms + 5; P.up(P.pack, 8);
  assert.deepEqual(P.frames(2 * DT), { menu: 0, talk: 1, map: 0 });
}));

test("no spider: the Pack opens on the press, as before, with no delay and no fill", withClock(() => {
  const P = page(() => false);
  P.down(P.pack); assert.ok(!P.pack.cls.has("holding"));
  assert.deepEqual(P.frames(DT), { menu: 1, talk: 0, map: 0 }, "the first frame after the press");
  P.up(P.pack); assert.deepEqual(P.frames(PACK_HOLD.ms * 2), { menu: 0, talk: 0, map: 0 });
  // held long: still only the Pack, on the press
  P.down(P.pack, 9); assert.deepEqual(P.frames(PACK_HOLD.ms * 2), { menu: 1, talk: 0, map: 0 }); P.up(P.pack, 9);
  // key I: on the keydown, as before
  P.key("keydown", "i"); assert.deepEqual(P.frames(DT), { menu: 1, talk: 0, map: 0 }); P.key("keyup", "i");
}));

test("a finger that slides off the button cancels the press: no Pack, no Talk; a drift within the slop does not", withClock(() => {
  const P = page(() => true);
  P.down(P.pack); P.frames(100); P.move(P.pack, 7, 150 + PACK_HOLD.slop + 6, 510); assert.ok(!P.pack.cls.has("holding"), "the fill goes");
  assert.deepEqual(P.frames(PACK_HOLD.ms * 2), { menu: 0, talk: 0, map: 0 }, "no hold once slid off");
  P.up(P.pack); assert.deepEqual(P.frames(2 * DT), { menu: 0, talk: 0, map: 0 }, "and no tap on the release elsewhere");
  P.down(P.pack, 3); P.move(P.pack, 3, 150 + PACK_HOLD.slop - 2, 530); P.up(P.pack, 3);
  assert.deepEqual(P.frames(2 * DT), { menu: 1, talk: 0, map: 0 }, "a thumb that drifts a little is still a tap");
  P.down(P.pack, 4); P.up(P.pack, 4, "pointercancel"); assert.deepEqual(P.frames(PACK_HOLD.ms * 2), { menu: 0, talk: 0, map: 0 }, "a pointercancel: nothing");
}));

test("multi-touch: the stick keeps steering, its moves never cancel the hold, a second finger never opens twice", withClock(() => {
  const P = page(() => true);
  P.canvas.onpointerdown({ pointerId: 1, clientX: 40, clientY: 600 }); P.canvas.onpointermove({ pointerId: 1, clientX: 90, clientY: 600 });
  P.down(P.pack, 2);
  P.move(P.pack, 1, 300, 300); // the stick's finger, far off the button: not this press's
  P.win.fire("pointerup", { pointerId: 1 }); // and another finger's release is not this press's either
  P.down(P.pack, 5); // a second finger on Pack while the first holds: nothing
  P.up(P.pack, 5);
  const got = P.frames(PACK_HOLD.ms + 3 * DT);
  assert.deepEqual(got, { menu: 0, talk: 1, map: 0 }, "the first finger's hold, once");
  assert.ok(P.input.state.x > .3, "the stick still steers");
  P.up(P.pack, 2); assert.deepEqual(P.frames(PACK_HOLD.ms), { menu: 0, talk: 0, map: 0 });
  // Map is left alone: on the press, as ever
  P.down(P.map, 6); assert.deepEqual(P.frames(DT), { menu: 0, talk: 0, map: 1 }); P.up(P.map, 6);
}));

test("key I: a tap opens the Pack on its release, a hold opens Talk; typing in a text field is never a hold; a pause drops a press", withClock(() => {
  const P = page(() => true);
  P.key("keydown", "i"); assert.deepEqual(P.frames(100), { menu: 0, talk: 0, map: 0 }); P.key("keyup", "i");
  assert.deepEqual(P.frames(DT), { menu: 1, talk: 0, map: 0 });
  P.key("keydown", "i"); P.key("keydown", "i", { repeat: true }); assert.deepEqual(P.frames(PACK_HOLD.ms + 3 * DT), { menu: 0, talk: 1, map: 0 });
  P.key("keyup", "i"); assert.deepEqual(P.frames(PACK_HOLD.ms), { menu: 0, talk: 0, map: 0 });
  P.key("keydown", "i", { target: { tagName: "INPUT" } }); assert.equal(P.input.holding("menu"), false, "typed into a text field (the Talk box): no hold");
  assert.deepEqual(P.frames(PACK_HOLD.ms * 2), { menu: 0, talk: 0, map: 0 }, "and no Pack either: the key is the field's"); P.key("keyup", "i");
  P.key("keydown", "w", { target: { tagName: "TEXTAREA" } }); P.frames(100); assert.equal(P.input.state.y, 0, "nor a step"); P.key("keyup", "w");
  P.down(P.pack, 11); assert.equal(P.input.holding("menu"), true); P.input.reset(); assert.equal(P.input.holding("menu"), false); assert.ok(!P.pack.cls.has("holding"));
  P.up(P.pack, 11); assert.deepEqual(P.frames(PACK_HOLD.ms * 2), { menu: 0, talk: 0, map: 0 }, "a press a pause dropped makes nothing");
}));

test("the hint: the joined line and its banner say 'Hold Pack to talk', once, when the spider first joins", () => {
  assert.equal(RELIC_HUNTER.text.holdHint, "Hold Pack to talk to the spider.");
  const save: any = freshSave(); save.seed = "PACK-HOLD-HINT"; const g: any = new Game(save, 0); g.questNotices = []; g.message = "";
  const id = Object.keys(QUESTS).find((k) => QUESTS[k].wakes === "relic-hunter"); assert.ok(id);
  g.questDone([id]);
  const told = () => g.questNotices.filter((q) => q.title === RELIC_HUNTER.name.toUpperCase() && /hold Pack to talk/.test(q.detail)).length;
  assert.equal(save.relicHunt.spider.owned, true); assert.equal(told(), 1, "the joined banner carries the hint");
  assert.match(g.message, /Hold Pack to talk to the spider\./);
  g.message = ""; g.questDone([id]); assert.equal(told(), 1, "never again: the spider joins once"); assert.doesNotMatch(g.message || "", /Hold Pack/);
  const run = readFileSync(new URL("../src/relic-hunter-run.ts", import.meta.url), "utf8");
  assert.equal((run.match(/RELIC_HUNTER\.text\.holdHint/g) || []).length, 2, "both of the first-find join paths say it too");
});

test("main.ts wires Pack (not Map) as the hold, opens Talk paused, and the Proving Ground never loads it", () => {
  const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
  assert.match(main, /input\.holdOrTap\("menu",\{hold:"talk",ms:PACK_HOLD\.ms/);
  assert.doesNotMatch(main, /holdOrTap\("map"/, "Map is left alone");
  assert.match(main, /if \(input\.consume\("talk"\)\) openSpiderTalk\(\)/);
  assert.match(main, /function openSpiderTalk\(\)\{[\s\S]{0,120}pauseForOverlay\(\)/);
  const pg = readFileSync(new URL("../src/proving-ground-mobile.ts", import.meta.url), "utf8");
  assert.doesNotMatch(pg, /hunter-watch|hunter-chat/);
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /body\.reduce-motion \.utility-buttons button\.pack-hold\.holding::before \{ animation: none/);
});
