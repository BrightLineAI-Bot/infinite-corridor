// The relic leads view (Tim, 2026-12-27: "so many of them are just an upgraded version of a weapon I already have... a toggle, a
// view thing... relics I haven't found yet, or new leads"). relic-hunter.ts LEAD_VIEW ("all", the default, or "unfound"),
// leadHidden, repeatLock, the spider's look (senseRelic); leads.ts rumourLeads; relic-hunter-run.ts liveFocus, relicPickList,
// relicCatalogue, relicHuntNow, relicPinHidden; menu-journal.ts leadViewRow; main.ts pinShown. A pure view: nothing generated,
// told or banked changes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game } from "../src/game.ts";
import { freshSave, migrateSave, setCompassChoice } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { RELIC_HUNTER, RELIC_LEADS, RELIC_HUNT, LEAD_VIEW, leadView, unfoundOnly, setLeadView, leadHidden, repeatLead, repeatLock, ensureRelicHunt } from "../src/relic-hunter.ts";
import { rumourLeads, liveRumours } from "../src/leads.ts";
import { regionRecord } from "../src/region-leads.ts";
import { liveFocus, relicPickList, relicCatalogue, relicHuntNow, relicPinHidden, relicRuntime } from "../src/relic-hunter-run.ts";

const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
// A journey whose Sky Crash is found (tier 0 opened) with tier 3's copy waiting (an upgrade), and whose Storm Winder was never found
// (tier 2 waiting: a new relic). One relic lead for each stands.
function journey(seed = "LEAD-VIEW") {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = { "0,0": true }; Object.assign(save.relicHunt.spider, { owned: true, xp: RELIC_HUNTER.levels[5].xp, level: 6 }); regionRecord(save).welcome = "done";
  save.skyHammer = { ...save.skyHammer, unlocked: true, finds: [{ t: 0, i: 0, rx: 9, ry: 9, state: "opened" }, { t: 3, i: 0, rx: 4, ry: -2, state: "waiting" }] };
  save.stormWinder = { ...save.stormWinder, unlocked: false, finds: [{ t: 2, i: 0, rx: -5, ry: 3, state: "waiting" }] };
  save.leads.rumours = [
    { id: "relic:tier:skyHammer:3", kind: "relic", cause: "tier", field: "skyHammer", t: 3, rx: 4, ry: -2, name: RELIC_LEADS.name, text: "A fallen star waits, east, about 4 sections off.", by: "relic-hunter", at: 10 },
    { id: "relic:tier:stormWinder:2", kind: "relic", cause: "tier", field: "stormWinder", t: 2, rx: -5, ry: 3, name: RELIC_LEADS.name, text: "A storm cairn waits, west, about 5 sections off.", by: "relic-hunter", at: 11 },
  ];
  return save;
}
const stub = (save) => ({ save, rx: 0, ry: 0, area: "overworld", questSection: () => ({ rx: 0, ry: 0 }), areaStateId: () => "overworld:0,0" });

test("the view defaults to All: nothing changes until it is switched", () => {
  const save = journey(); assert.equal(leadView(save), "all"); assert.equal(unfoundOnly(save), false); assert.equal(save.relicHunt.view, undefined, "not written until chosen");
  assert.equal(rumourLeads(save).length, 2); assert.equal(LEAD_VIEW.def, "all"); assert.deepEqual([...LEAD_VIEW.modes], ["all", "unfound"]);
  const fresh: any = freshSave(); assert.equal(leadView(fresh), "all"); assert.equal(fresh.relicHunt.view, undefined);
});

test("Unfound only hides the leads for a relic kind already found and keeps the new ones; All brings them back", () => {
  const save = journey(), before = JSON.stringify(save.leads);
  assert.equal(repeatLead(save, save.leads.rumours[0]), true, "Sky Crash is found: its tier 3 lead is an upgrade");
  assert.equal(repeatLead(save, save.leads.rumours[1]), false, "Storm Winder never found");
  assert.equal(repeatLead(save, { kind: "relic", cause: "reliquary", site: "x" }), false, "a reliquary names no kind");
  assert.equal(repeatLead(save, { kind: "relic", cause: "skin", field: RELIC_LEADS.skins.field }), false, "a Wardrobe cache is no relic kind");
  setLeadView(save, "unfound"); assert.equal(leadView(save), "unfound");
  assert.equal(leadHidden(save, save.leads.rumours[0]), true);
  const shown = rumourLeads(save); assert.equal(shown.length, 1); assert.match(shown[0].detail, /storm cairn/);
  assert.equal(liveRumours(save).length, 2, "both still stand (the lead floor, the one-lead rule and the picker read them)");
  assert.equal(JSON.stringify(save.leads), before, "no lead deleted, banked or altered");
  setLeadView(save, "all"); assert.equal(rumourLeads(save).length, 2, "All: both shown again");
  setLeadView(save, "junk"); assert.equal(leadView(save), "all", "an unknown mode is All");
});

test("Relic hunts: the upgrade rows and the catalogue's upgrade line are hidden, counted, and come back", () => {
  const save = journey(), g = stub(save);
  let P = relicPickList(g, 1e4); assert.ok(P.rows.some((r) => r.field === "skyHammer")); assert.ok(P.rows.some((r) => r.field === "stormWinder")); assert.equal(P.hidden, 0);
  let C = relicCatalogue(g), sky = C.found.find((r) => r.id === "skyHammer"); assert.ok(sky.wait, "an upgrade copy waits"); assert.ok(!sky.waitHidden);
  setLeadView(save, "unfound");
  P = relicPickList(g, 1e4); assert.ok(!P.rows.some((r) => r.field === "skyHammer"), "no upgrade row"); assert.ok(P.rows.some((r) => r.field === "stormWinder" && r.isNew), "the new relic stays"); assert.equal(P.hidden, 1);
  assert.equal(LEAD_VIEW.hidden(P.hidden), "1 upgrade hunt hidden (Unfound only).");
  C = relicCatalogue(g); sky = C.found.find((r) => r.id === "skyHammer"); assert.equal(sky.wait, null); assert.equal(sky.waitHidden, true); assert.equal(sky.name, "Sky Crash", "a found relic is still named");
  setLeadView(save, "all"); P = relicPickList(g, 1e4); assert.ok(P.rows.some((r) => r.field === "skyHammer")); assert.equal(P.hidden, 0);
});

test("the compass passes over a hidden lead's pin (kept in the save); the spider's focus skips it; All restores both", () => {
  const save = journey(), g = stub(save), sky = save.leads.rumours[0];
  setCompassChoice(save, { pin: { rx: sky.rx, ry: sky.ry, name: RELIC_LEADS.name } });
  assert.equal(relicPinHidden(save, save.guidance.pin), false, "All: the pin points");
  assert.equal(liveFocus(g).id, "find:skyHammer:3", "All: the first live lead is the focus");
  setLeadView(save, "unfound");
  assert.equal(relicPinHidden(save, save.guidance.pin), true, "Unfound only: the needle passes it over");
  assert.deepEqual([save.guidance.pin.rx, save.guidance.pin.ry], [4, -2], "the pin itself is kept");
  assert.equal(relicHuntNow(g).compass, RELIC_HUNT.compassNone, "the hunt card: the compass points at nothing");
  assert.equal(liveFocus(g).id, "find:stormWinder:2", "the spider's lead focus skips the hidden lead");
  assert.equal(relicPinHidden(save, { rx: -5, ry: 3, name: RELIC_LEADS.name }), false, "a new relic's pin still points");
  assert.ok(!relicHuntNow(g).others.some((t) => /fallen star/.test(t)), "not spoken of as another lead");
  setLeadView(save, "all"); assert.equal(relicPinHidden(save, save.guidance.pin), false); assert.equal(liveFocus(g).id, "find:skyHammer:3");
  // main.ts asks through a cache at most once a second, never every frame
  const main = read("../src/main.ts"); assert.match(main, /function pinShown\(pin\)/); assert.match(main, /now-C\.at>1000/); assert.match(main, /const compassPin=pinShown\(compassPinChosen\(\)\)/);
});

test("the spider's own look: a found kind's copy is never its target, its focus is chosen again, and All lets it lead there", () => {
  const save = journey("LEAD-VIEW-SPIDER");
  save.leads.rumours = save.leads.rumours.slice(0, 1); // only the Sky Crash upgrade's lead stands
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = 0; g.ry = 0; g.loadArea("overworld");
  let t = 1000; const run = (ms) => { const end = t + ms; while (t < end) { t += 50; g.enemies = []; g.update(.05, idle, t); } };
  run(1500); assert.equal(relicRuntime(g).target?.id, "find:skyHammer:3", "All: it leads to the upgrade");
  setLeadView(save, "unfound"); run(1500);
  const S = relicRuntime(g); assert.notEqual(S.target?.id, "find:skyHammer:3", "Unfound only: never the upgrade"); assert.ok(!repeatLock(save, save.relicHunt.spider.focus), "its focus is no found kind's copy");
  assert.ok(liveRumours(save).some((r) => r.id === "relic:tier:skyHammer:3"), "the lead still stands");
  setLeadView(save, "all"); run(1500); assert.equal(relicRuntime(g).target?.id, "find:skyHammer:3", "All: back on it");
});

test("a found kind's laid copy in the area is hidden from the spider (object kinds of the tier finds)", () => {
  const save = journey();
  assert.equal(repeatLock(save, { src: "object", kind: "fallenStar", id: "a|b" }), true);
  assert.equal(repeatLock(save, { src: "object", kind: "stormCairn", id: "a|c" }), false);
  assert.equal(repeatLock(save, { src: "object", kind: "chest", id: "a|d" }), false);
  assert.equal(repeatLock(save, { src: "find", field: "skyHammer", t: 3 }), true);
  assert.equal(repeatLock(save, { src: "find", field: RELIC_HUNTER.significant.reliquary, site: "x" }), false);
  for (const k of Object.keys(LEAD_VIEW.kinds)) assert.ok(RELIC_HUNTER.significant.relic.includes(k), `${k} is a relic site the spider senses`);
  for (const f of Object.values(LEAD_VIEW.kinds)) assert.ok(RELIC_HUNTER.series.tiers.includes(f), `${f} is a tier find`);
});

test("save: the view round-trips, is normalised additively at schema 14, keeps unknown fields", () => {
  const save = journey(); setLeadView(save, "unfound"); save.relicHunt.view.later = 7;
  const back: any = migrateSave(deserializeSave(serializeSave(save)));
  assert.equal(back.version, 14); assert.equal(leadView(back), "unfound"); assert.equal(back.relicHunt.view.later, 7);
  const raw: any = journey(); raw.relicHunt.view = { leads: "everything", keep: 1 }; ensureRelicHunt(raw, raw);
  assert.deepEqual(raw.relicHunt.view, { leads: "all", keep: 1 }, "an unknown mode reads All; unknown fields kept");
  const bad: any = journey(); bad.relicHunt.view = "unfound"; ensureRelicHunt(bad, bad); assert.equal(bad.relicHunt.view, undefined, "junk dropped");
  const old: any = journey(); delete old.relicHunt.view; const m: any = migrateSave(JSON.parse(JSON.stringify(old))); assert.equal(m.relicHunt.view, undefined); assert.equal(leadView(m), "all");
});

test("generation and the leads told are unchanged by the view", () => {
  const play = (mode) => {
    const save: any = freshSave(); save.seed = "LEAD-VIEW-GEN"; const s: any = migrateSave(save) || save; s.seed = "LEAD-VIEW-GEN";
    Object.assign(s.relicHunt.spider, { owned: true, xp: RELIC_HUNTER.levels[2].xp, level: 3 }); s.skyHammer.unlocked = true; setLeadView(s, mode);
    const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.questNotices = [];
    const maps = []; let t = 1000;
    for (const [rx, ry] of [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1]]) { g.rx = rx; g.ry = ry; g.loadArea("overworld"); maps.push(JSON.stringify(g.map.objects.map((o) => [o.id, o.kind, o.x, o.y, o.state]))); for (let i = 0; i < 20; i++) { t += 50; g.enemies = []; g.update(.05, idle, t); } }
    const { view, ...rh } = s.relicHunt; const { spider, ...rest } = rh;
    return { maps, finds: JSON.stringify([s.skyHammer, s.stormWinder, s.zipcaster, s.atlasStone]), leads: JSON.stringify(s.leads.rumours), hunt: JSON.stringify(rest), region: JSON.stringify(regionRecord(s)) };
  };
  const a = play("all"), b = play("unfound");
  assert.deepEqual(b.maps, a.maps, "the same sections, objects and places"); assert.equal(b.finds, a.finds, "the same find records");
  assert.equal(b.leads, a.leads, "the same leads told"); assert.equal(b.hunt, a.hunt, "the same drought, history, charges and re-homing"); assert.equal(b.region, a.region, "the same gauge");
});

test("the toggle sits on Relic hunts and in Options → Brass spider, as a two-button row", () => {
  const j = read("../src/menu-journal.ts"), m = read("../src/main.ts"), css = read("../styles.css");
  assert.match(j, /export function leadViewRow\(rerender\)/); assert.match(j, /function renderRelics\(out,leads\)\{\n  out\.append\(leadViewRow\(/);
  assert.match(m, /category==="Companion"\)grid\.append\(leadViewRow\(/); assert.match(css, /\.lead-view-seg button\[aria-pressed="true"\]/);
  assert.equal(LEAD_VIEW.names.all, "All"); assert.equal(LEAD_VIEW.names.unfound, "Unfound only");
});
