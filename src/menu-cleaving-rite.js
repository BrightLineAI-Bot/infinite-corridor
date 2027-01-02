// The Cleaving Manual (cleaving-rite.ts holds the rules; Tim, 2027-01-02), opened from the Refuge's Shrine of Immersion: a book,
// full screen, and the one place the Atlas's tattoo lives now (the Options toggle for it is gone; the Atlas draws the colour mosaic).
//
// THE MAP, black ink on white, filling most of the page. Four scales: sections (one tile a section: the boxy ink tiles below,
// drawCleaveMap, with the tattoo's hollow double-line rim), then pages (51 sections), quires (153) and volumes (459), drawn by the
// Atlas mural itself in its tattoo (atlas-mural.ts drawAtlasMural, tattoo: octagon cells, the threads home, sling hops with their
// dotted ways home, emblems, the rim tube and its froth), from the Atlas's own page models and cells (main.ts atlasPages, so the
// froth's growth, cached on the cells, is shared and never rebuilt per frame). Over it, in the same ink: ground reached by sling
// alone hatched (diagonal lines clipped to its tiles or octagons), every sling landing a small ring with a dot, the Refuge and where
// she stands, a chosen landing's block (one page wide) with its three bands dashed, and at section scale what the chosen bands would
// cut cross-hatched. Drag to pan; − / + change the scale; tap a landing or choose it from the list (it pans there). North and south
// toggle (the middle is always cut); the cost follows (20 a band with something to cut); Cleave asks once more.
// THE SLING FINDER: "Nearest sling" pans to the nearest Crown Sling she knows (cleaving-rite.ts nearestSling: her lit Crown Rests,
// where a sling stands, and crowns marked after a landing blown off course) and rings it. Free.
//
// BOUNDED: the section tiles are counted once per opening and scale; a draw visits only the tiles in view; the tattoo is one cached
// image a scale (atlas-view.ts pageOverviewImage), redrawn on a pan by drawImage alone; nothing runs per frame, and everything is
// dropped when the Manual closes. cleaveMapData and drawCleaveMap need no DOM or game (reusable).
import { CLEAVING_RITE, cleavingChoices, cleavingPreview, slingGround, bandRows, nearestSling } from "./cleaving-rite.js?v=r1576-4ffd8866bdf4";
import { crownSlingUnlocked } from "./crown-sling.js?v=r1576-4ffd8866bdf4";
import { ATLAS_PAGES, ATLAS_TIERS, atlasPageModel, pageCells, pageOverviewImage, renderPageOverview, octagonPath, pageLandmarks } from "./atlas-view.js?v=r1576-4ffd8866bdf4";

let uiButton, body, panel, game, pausePanel, persist, pauseForOverlay, resume, pagesHook = null;
// h.pages(tier): { model, cells } of the Atlas (main.ts); without it the Manual builds its own page models.
export function bindMenuCleavingRite(h) { ({ uiButton, body, panel, game, pausePanel, persist, pauseForOverlay, resume } = h); pagesHook = h.pages || null; }

const T = CLEAVING_RITE.text;
export const CLEAVE_MAP = Object.freeze({
  size: Object.freeze({ w: 340, h: 320, fill: .62, maxW: 960, minH: 300 }), // the canvas, CSS px: the panel's width, `fill` of its height
  // the scales: sections a tile (a section, a page, a quire, a volume), px a tile, and the Atlas tier each page scale reads
  scales: Object.freeze([1, ATLAS_PAGES.size, ATLAS_PAGES.size * ATLAS_TIERS.factor, ATLAS_PAGES.size * ATLAS_TIERS.factor ** 2]),
  px: Object.freeze([8, 64, 56, 56]), tier: Object.freeze([-1, 0, 1, 2]), open: 1, words: Object.freeze(["Sections", "Pages", "Quires", "Volumes"]),
  tap: 18,                                  // px: a tap this near a landing selects it
  ink: Object.freeze({ paper: "#ffffff", line: "#111111", faint: "rgba(17,17,17,.18)" }),
  rim: Object.freeze({ width: 1.25, gap: .22, minGap: 1.5 }),  // the hollow rim: two lines, `gap` of a tile apart (at least minGap px)
  hatch: Object.freeze({ step: 4, width: .9 }),                // sling ground: diagonal lines `step` px apart
  cross: Object.freeze({ step: 4, width: 1 }),                 // what the chosen bands cut (section scale): the other diagonal too
  mark: Object.freeze({ landing: 3.5, chosen: 6, refuge: 4.5, here: 2.5, sling: 9 }),
});
const M = CLEAVE_MAP, INK = M.ink;
// px a tile: the scale's own, or at the section scale `view.px0` when the caller fits the block's width to the map (draw()).
const tilePx = (view) => (view.scale === 0 && view.px0 > 0 ? view.px0 : M.px[view.scale]);
const el = (tag, cls = "", text = "") => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const have = () => Math.max(0, Math.floor(Number(game.save?.skylands?.viscera) || 0));
const here = () => ({ rx: game.rx, ry: game.ry });

// ---------------------------------------------------------------------------------------------- the map's data and drawing
// { ground, tiles(L): Map "tx,ty" -> flags (1 explored, 2 sling), landings }. A scale's tiles are built on first use and kept.
export function cleaveMapData(save, ground = slingGround(save), landings = null) {
  const cache = new Map(), ex = save?.explored && typeof save.explored === "object" ? save.explored : {};
  const tiles = (L) => {
    let m = cache.get(L); if (m) return m; m = new Map(); const h = (L - 1) / 2;
    for (const k of Object.keys(ex)) { if (!ex[k]) continue; const i = k.indexOf(","); if (i < 0) continue; const x = Number(k.slice(0, i)), y = Number(k.slice(i + 1)); if (!Number.isInteger(x) || !Number.isInteger(y)) continue;
      const t = L === 1 ? k : `${Math.floor((x + h) / L)},${Math.floor((y + h) / L)}`; m.set(t, (m.get(t) || 0) | 1 | (ground.sling.has(k) ? 2 : 0)); }
    cache.set(L, m); return m;
  };
  return { ground, tiles, landings: landings || ground.anchors.map((a) => ({ rx: a.rx, ry: a.ry, key: `${a.rx},${a.ry}` })) };
}
// view: { cx, cy (sections, the centre), scale (an index of CLEAVE_MAP.scales) }; marks: { here, chosen (a landing key), block
// ({ rx, ry, half, bands: [[y0, y1]...] } to outline), cut (a Set of section keys, cross-hatched at section scale) }.
export function drawCleaveMap(ctx, w, h, data, view, marks = {}) {
  const L = M.scales[view.scale], px = tilePx(view), k = px / L, X = (u) => w / 2 + (u - view.cx) * k, Y = (u) => h / 2 + (u - view.cy) * k;
  const tiles = data.tiles(L), hl = (L - 1) / 2, tileOf = (s) => Math.floor((s + hl) / L);
  const t0x = tileOf(Math.floor(view.cx - w / 2 / k)) - 1, t1x = tileOf(Math.ceil(view.cx + w / 2 / k)) + 1, t0y = tileOf(Math.floor(view.cy - h / 2 / k)) - 1, t1y = tileOf(Math.ceil(view.cy + h / 2 / k)) + 1;
  const left = (t) => X(t * L - L / 2), top = (t) => Y(t * L - L / 2);
  ctx.fillStyle = INK.paper; ctx.fillRect(0, 0, w, h);
  // the tiles: a faint hairline each (only where there is room for one), the rim on each outer edge, and the hatch paths
  const hatch = new Path2D(), cross = new Path2D(); let anyH = false, anyC = false;
  const R = M.rim, g = Math.max(R.minGap, px * R.gap), rim = new Path2D(), hair = new Path2D();
  for (let ty = t0y; ty <= t1y; ty++) for (let tx = t0x; tx <= t1x; tx++) {
    const f = tiles.get(`${tx},${ty}`); if (!f) continue;
    const x = left(tx), y = top(ty);
    if (px >= 5) hair.rect(x + .5, y + .5, px - 1, px - 1);
    if (f & 2) { hatch.rect(x, y, px, px); anyH = true; }
    if (L === 1 && marks.cut?.has(`${tx},${ty}`)) { cross.rect(x, y, px, px); anyC = true; }
    const no = (dx, dy) => !tiles.get(`${tx + dx},${ty + dy}`);
    if (no(0, -1)) { rim.moveTo(x, y); rim.lineTo(x + px, y); rim.moveTo(x, y + g); rim.lineTo(x + px, y + g); }
    if (no(0, 1)) { rim.moveTo(x, y + px); rim.lineTo(x + px, y + px); rim.moveTo(x, y + px - g); rim.lineTo(x + px, y + px - g); }
    if (no(-1, 0)) { rim.moveTo(x, y); rim.lineTo(x, y + px); rim.moveTo(x + g, y); rim.lineTo(x + g, y + px); }
    if (no(1, 0)) { rim.moveTo(x + px, y); rim.lineTo(x + px, y + px); rim.moveTo(x + px - g, y); rim.lineTo(x + px - g, y + px); }
  }
  ctx.lineCap = "butt"; ctx.strokeStyle = INK.faint; ctx.lineWidth = 1; ctx.stroke(hair);
  const lines = (path, step, width, dir) => { ctx.save(); ctx.clip(path); ctx.beginPath(); for (let d = -h; d < w + h; d += step) { if (dir > 0) { ctx.moveTo(d, 0); ctx.lineTo(d + h, h); } else { ctx.moveTo(d + h, 0); ctx.lineTo(d, h); } } ctx.strokeStyle = INK.line; ctx.lineWidth = width; ctx.stroke(); ctx.restore(); };
  if (anyH) lines(hatch, M.hatch.step, M.hatch.width, 1);
  if (anyC) { lines(cross, M.cross.step, M.cross.width, -1); lines(cross, M.cross.step, M.cross.width, 1); }
  ctx.strokeStyle = INK.line; ctx.lineWidth = R.width; ctx.stroke(rim);
  inkMarks(ctx, w, h, data, X, Y, marks);
}


// The block, its bands and the marks, over either map: X, Y map a section coordinate to the screen.
function inkMarks(ctx, w, h, data, X, Y, marks) {
  // the block and its bands
  const B = marks.block; if (B) {
    const x0 = X(B.rx - B.half - .5), x1 = X(B.rx + B.half + .5); ctx.strokeStyle = INK.line; ctx.lineWidth = 1.5; ctx.strokeRect(x0, Y(B.ry - B.half - .5), x1 - x0, Y(B.ry + B.half + .5) - Y(B.ry - B.half - .5));
    ctx.setLineDash([4, 3]); ctx.lineWidth = 1; for (const [y0] of B.bands.slice(1)) { const y = Y(y0 - .5); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
    if (B.on) for (const [y0, y1] of B.on) { const a = Y(y0 - .5), b = Y(y1 + .5); ctx.beginPath(); ctx.moveTo(x0 - 4, a); ctx.lineTo(x0 - 4, b); ctx.stroke(); } // a dashed bracket beside each band chosen
    ctx.setLineDash([]);
  }
  // the marks: landings (a ring with a dot), the Refuge (an octagon), where she stands (a filled dot), the nearest sling (a double ring)
  const S = M.mark; ctx.strokeStyle = INK.line; ctx.fillStyle = INK.line;
  for (const q of data.landings) { const x = X(q.rx), y = Y(q.ry); if (x < -10 || y < -10 || x > w + 10 || y > h + 10) continue; const on = q.key === marks.chosen, r = on ? S.chosen : S.landing;
    ctx.fillStyle = INK.paper; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.lineWidth = on ? 1.75 : 1.25; ctx.stroke(); ctx.fillStyle = INK.line; ctx.beginPath(); ctx.arc(x, y, on ? 1.8 : 1.2, 0, 7); ctx.fill();
    if (on) { ctx.beginPath(); ctx.moveTo(x - r - 3, y); ctx.lineTo(x - r + 1, y); ctx.moveTo(x + r - 1, y); ctx.lineTo(x + r + 3, y); ctx.moveTo(x, y - r - 3); ctx.lineTo(x, y - r + 1); ctx.moveTo(x, y + r - 1); ctx.lineTo(x, y + r + 3); ctx.stroke(); } }
  { const x = X(0), y = Y(0), r = S.refuge; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * Math.PI * 2; i ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fillStyle = INK.paper; ctx.fill(); ctx.lineWidth = 1.25; ctx.stroke(); }
  if (marks.here) { ctx.fillStyle = INK.line; ctx.beginPath(); ctx.arc(X(marks.here.rx), Y(marks.here.ry), S.here, 0, 7); ctx.fill(); }
  if (marks.sling) { const x = X(marks.sling.rx), y = Y(marks.sling.ry); ctx.strokeStyle = INK.line; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, S.sling, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, S.sling - 3, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - S.sling - 5); ctx.lineTo(x, y - 2); ctx.moveTo(x - 4, y - 6); ctx.lineTo(x, y - 2); ctx.lineTo(x + 4, y - 6); ctx.stroke(); } // a bough's arrow, pointing down into the ring
}
// The page scales (1..3): the Atlas mural's tattoo for the tier's pages, the sling hatch on the octagons holding sling ground, and the
// marks. `pages`: { model, cells } for the tier; `mural`: drawAtlasMural; `cache`: { img } this scale's cached image (kept by the
// caller). Returns false when there is no mural (the caller then draws the ink tiles instead).
export function drawManualTattoo(ctx, w, h, data, view, pages, mural, cache, marks = {}, { seed = "", dpr = 1, make = null } = {}) {
  if (typeof mural !== "function" || !pages?.model) return false;
  const L = M.scales[view.scale], cell = tilePx(view), k = cell / L, ox = w / 2 - view.cx * k, oy = h / 2 - view.cy * k, X = (u) => w / 2 + (u - view.cx) * k, Y = (u) => h / 2 + (u - view.cy) * k;
  ctx.fillStyle = INK.paper; ctx.fillRect(0, 0, w, h);
  const opts = { mural, seed, cells: pages.cells, tattoo: true, quality: "balanced", marks: false };
  if (make) cache.img = pageOverviewImage(cache.img, pages.model, cell, dpr, make, opts);
  const img = make ? cache.img : null;
  if (img) ctx.drawImage(img.canvas, ox + img.minX * cell, oy + img.minY * cell, img.width, img.height);
  else { ctx.save(); renderPageOverview(ctx, pages.model, { cell, ox, oy, width: w, height: h, ...opts }); ctx.restore(); } // too large to cache: drawn once here
  // the hatch: each page of this tier holding sling ground, clipped to its octagon
  const tiles = data.tiles(L), hl = (L - 1) / 2, tileOf = (s) => Math.floor((s + hl) / L), r = cell / 2 - Math.max(.5, cell * .02), clip = new Path2D(); let any = false;
  const t0x = tileOf(view.cx - w / 2 / k) - 1, t1x = tileOf(view.cx + w / 2 / k) + 1, t0y = tileOf(view.cy - h / 2 / k) - 1, t1y = tileOf(view.cy + h / 2 / k) + 1;
  for (let ty = t0y; ty <= t1y; ty++) for (let tx = t0x; tx <= t1x; tx++) if ((tiles.get(`${tx},${ty}`) || 0) & 2) { octagonPath(clip, ox + tx * cell, oy + ty * cell, r - 2); any = true; }
  if (any) { ctx.save(); ctx.clip(clip); ctx.beginPath(); for (let d = -h; d < w + h; d += M.hatch.step) { ctx.moveTo(d, 0); ctx.lineTo(d + h, h); } ctx.strokeStyle = INK.line; ctx.lineWidth = M.hatch.width; ctx.stroke(); ctx.restore(); }
  inkMarks(ctx, w, h, data, X, Y, marks);
  return true;
}

// ---------------------------------------------------------------------------------------------- the Manual
// One opening's state: the ground read once, the map data, each scale's cached tattoo, the view and the choice. Dropped on close.
let S = null, muralFn = null, muralTried = false;
function loadMural(then) { if (muralFn || muralTried) return then(); muralTried = true; import("./atlas-mural.js?v=r1576-4ffd8866bdf4").then((m) => { if (typeof m?.drawAtlasMural === "function") muralFn = m.drawAtlasMural; }).catch(() => {}).finally(then); }
function localPages(tier) { // without main.js?v=r1576-4ffd8866bdf4's hook (the harness, a test): a plain page model and its cells, built once a tier
  const save = game.save, home = save.hometowns?.home || "0,0", key = `manual:${save.seed}:${Object.keys(save.explored || {}).length}:${save.cleavingRite?.cleaves || 0}:t${tier}`;
  const had = S.local[tier]; if (had?.key === key) return had;
  const model = atlasPageModel(save, { home, key, tier, landmarks: pageLandmarks(save, { home }) }); return (S.local[tier] = { key, model, cells: pageCells(model) });
}
const pagesFor = (tier) => (pagesHook ? pagesHook(tier) : localPages(tier));
function fresh() {
  const save = game.save, ground = slingGround(save), choices = cleavingChoices(save, here(), ground);
  return { ground, choices, data: cleaveMapData(save, ground), view: { cx: 0, cy: 0, scale: M.open }, imgs: [{}, {}, {}, {}], local: [], sel: choices[0]?.key || null, north: false, south: false, confirm: false, note: "", sling: null, slingNote: "" };
}
export function openCleavingRite(note = "") {
  pauseForOverlay(); if (pausePanel.open) pausePanel.close();
  if (!S) { S = fresh(); const c = S.choices[0]; if (c) centreOn(c); }
  if (note) S.note = note;
  panel.classList.add("cleaving-manual"); panel.addEventListener("close", closeCleavingRite, { once: true });
  loadMural(draw);
}
export function closeCleavingRite() { S = null; panel?.classList?.remove("cleaving-manual"); }
function centreOn(c) { S.view.cx = c.rx; S.view.cy = c.ry; }
const chosen = () => S.choices.find((c) => c.key === S.sel) || null;
// The option the toggles ask for (a side band with nothing to cut adds nothing, and costs nothing).
function option(c) { const bands = [1, ...(S.north ? [0] : []), ...(S.south ? [2] : [])].filter((b) => c.counts[b] > 0).sort().join(); return c.options.find((o) => o.bands.join() === bands) || null; }
function marksFor(c, o) {
  const m = { here: here(), sling: S.sling };
  if (!c) return m;
  const bands = [0, 1, 2].map((b) => bandRows(c.ry, b));
  return { ...m, chosen: c.key, block: { rx: c.rx, ry: c.ry, half: CLEAVING_RITE.half, bands, on: o ? o.bands.map((b) => bands[b]) : [] }, cut: o ? new Set(o.cells) : null };
}
const canvasOf = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
function paintInto(cv, w, h, dpr) {
  const x = cv.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); const c = chosen(), marks = marksFor(c, c ? option(c) : null), v = S.view;
  if (v.scale > 0 && drawManualTattoo(x, w, h, S.data, v, pagesFor(M.tier[v.scale]), muralFn, S.imgs[v.scale], marks, { seed: game.save.seed, dpr, make: canvasOf })) return;
  drawCleaveMap(x, w, h, S.data, v, marks); // the section scale, or no mural: the ink tiles
}
function draw() {
  if (!S) return; const save = game.save;
  const page = el("div", "manual-page");
  page.append(el("h2", "", T.manual), el("p", "panel-subtitle", "Shrine of Immersion · Ember Refuge"));
  body.replaceChildren(page);
  if (S.note) { page.append(el("p", "boss-forge-note", S.note)); S.note = ""; }
  // the map, most of the page
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1), w = Math.round(Math.max(M.size.w, Math.min(M.size.maxW, (body.clientWidth || panel.clientWidth || M.size.w) - 24))), h = Math.round(Math.max(M.size.minH, (globalThis.innerHeight || 700) * M.size.fill));
  const cv = document.createElement("canvas"); cv.id = "cleaveMap"; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.cssText = `display:block;width:100%;max-width:${w}px;aspect-ratio:${w}/${h};touch-action:none;background:#fff`;
  S.view.px0 = Math.max(4, Math.min(M.px[0], Math.floor((w - 12) / (2 * CLEAVING_RITE.half + 1)))); // the whole block across, on a phone too
  page.append(cv); const paint = () => paintInto(cv, w, h, dpr); paint(); panMap(cv, w, h, paint);
  const tools = el("div", "manual-tools");
  const z = (d) => () => { const n = Math.max(0, Math.min(M.scales.length - 1, S.view.scale + d)); if (n !== S.view.scale) { S.view.scale = n; draw(); } };
  const near = uiButton(T.nearest, () => { const q = nearestSling(save, here(), !crownSlingUnlocked(save)); S.sling = q; S.slingNote = q ? T.nearestAt(q) : T.nearestNone; if (q) { S.view.cx = q.rx; S.view.cy = q.ry; } draw(); }); near.id = "cleaveNearest";
  tools.append(uiButton("−", z(1)), el("span", "setting-value", M.words[S.view.scale]), uiButton("+", z(-1)), near);
  if (S.choices.length) tools.append(uiButton("To the landing", () => { const q = chosen(); if (q) { centreOn(q); draw(); } }));
  page.append(tools);
  if (S.slingNote) page.append(el("p", "manual-sling", S.slingNote));
  if (!S.choices.length) { page.append(el("p", "", T.none)); tail(); return; }
  const c = chosen(), o = c ? option(c) : null;
  // the list: choosing one pans there
  const pick = document.createElement("select"); pick.id = "cleaveLanding"; pick.setAttribute("aria-label", "Sling landings");
  for (const q of S.choices) { const op = document.createElement("option"); op.value = q.key; op.textContent = `${T.landing(q)} · ${q.n} to cut`; if (q.key === S.sel) op.selected = true; pick.append(op); }
  pick.onchange = () => { S.sel = pick.value; S.north = S.south = false; S.confirm = false; const q = chosen(); if (q) centreOn(q); draw(); };
  body.append(pick);
  if (!c) { tail(); return; }
  // the bands and the toggles
  body.append(el("p", "options-note", T.bands(c.counts)));
  const bands = el("div", "build-choice");
  const tog = (name, b, on, set) => { const btn = uiButton(`${name} · ${c.counts[b]}`, set || (() => {})); btn.setAttribute("aria-pressed", on ? "true" : "false"); if (!c.counts[b] || !set) btn.disabled = true; if (on) btn.setAttribute("aria-current", "true"); return btn; };
  bands.append(tog("North", 0, S.north, () => { S.north = !S.north; S.confirm = false; draw(); }), tog("Middle", 1, true, null), tog("South", 2, S.south, () => { S.south = !S.south; S.confirm = false; draw(); }));
  body.append(bands);
  if (!o) { body.append(el("p", "options-note", T.gone)); tail(); return; }
  body.append(el("p", "", T.option(o)));
  if (o.here) body.append(el("p", "options-note", T.here));
  else if (!S.confirm) { const b = uiButton(`Cleave… · ${o.cost} Divine Viscera`, () => { S.confirm = true; draw(); }); b.id = "cleaveAsk"; if (have() < o.cost) { b.disabled = true; body.append(el("p", "options-note", T.poor(o.cost, have()))); } body.append(b); }
  else {
    const p = cleavingPreview(save, c.key, o.id, here(), have()); body.append(el("p", "cleave-confirm", p.message));
    const go = uiButton(T.go(o.cost), () => { const r = game.cleavingRite(c.key, o.id); persist(); const keep = r.message, v = S.view; S = fresh(); S.view = v; S.note = keep; draw(); }); go.id = "cleaveGo";
    body.append(go, uiButton(T.back, () => { S.confirm = false; draw(); }));
  }
  tail();
}
function tail() {
  const how = document.createElement("details"), sum = document.createElement("summary"); sum.textContent = "How the Rite works"; how.append(sum, el("p", "options-note", T.intro(CLEAVING_RITE.bandCost, have())));
  body.append(how, uiButton("Resume", done)); if (!panel.open) panel.showModal();
}
function done() { closeCleavingRite(); resume(); }
function panMap(cv, W, H, paint) {
  let drag = null;
  const pos = (e) => { const r = cv.getBoundingClientRect(), f = W / (r.width || W); return [(e.clientX - r.left) * f, (e.clientY - r.top) * f]; };
  const k = () => tilePx(S.view) / M.scales[S.view.scale];
  cv.onpointerdown = (e) => { const [x, y] = pos(e); drag = { x, y, cx: S.view.cx, cy: S.view.cy, moved: false }; cv.setPointerCapture?.(e.pointerId); };
  cv.onpointermove = (e) => { if (!drag || !S) return; const [x, y] = pos(e); if (Math.hypot(x - drag.x, y - drag.y) > 4) drag.moved = true; if (!drag.moved) return; S.view.cx = drag.cx - (x - drag.x) / k(); S.view.cy = drag.cy - (y - drag.y) / k(); paint(); };
  cv.onpointerup = (e) => { if (!drag || !S) return; const d = drag; drag = null; if (d.moved) return; const [x, y] = pos(e), K = k();
    let best = null, bd = M.tap; for (const q of S.choices) { const dd = Math.hypot(W / 2 + (q.rx - S.view.cx) * K - x, H / 2 + (q.ry - S.view.cy) * K - y); if (dd < bd) { bd = dd; best = q; } }
    if (best && best.key !== S.sel) { S.sel = best.key; S.north = S.south = false; S.confirm = false; draw(); } };
  cv.onpointercancel = () => { drag = null; };
}
