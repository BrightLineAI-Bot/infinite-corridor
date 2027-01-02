// The Cleaving Rite's panel (cleaving-rite.ts holds the rules; Tim, 2027-01-02), opened from the Refuge's Shrine of Immersion.
//
// THE CLEAVING MAP: its own stripped-down map, not the Atlas. Black ink on white in the Atlas tattoo's manner at every scale: one
// tile a section, a page (51), a quire (153) or a volume (459). A tile is there when any section in it is explored; its outer
// edges carry the tattoo's hollow rim (a double line) and nothing else: no waypoints, Wayglasses, landmarks, emblems, threads or
// labels. Ground reached by sling alone is hatched (diagonal lines clipped to its tiles: no colour, no froth, which means the rim);
// every sling landing is a small ink ring with a dot; the Refuge a small ink octagon and where she stands a filled dot. A selected
// landing's block (one page wide) is outlined with its three bands dashed, and at section scale the sections the chosen bands would
// cut are cross-hatched. Drag to pan; − / + change the scale; tap a landing to select it, or choose it from the list (it pans there).
// North and south toggle (the middle is always cut); the cost follows (20 a band with something to cut); Cleave asks once more.
//
// REUSABLE: cleaveMapData(save) and drawCleaveMap(ctx, w, h, data, view, marks) need no DOM and no game; a later "sling finder" can
// draw the same map. BOUNDED: a scale's tiles are counted once per opening (one pass over the explored sections; cached per scale),
// and a draw visits only the tiles in view (at most (w / px + 2) × (h / px + 2)), with one clip path for each hatch. Nothing runs per
// frame: the map is drawn on open, on a pan move and on a choice; everything is dropped when the panel closes.
import { CLEAVING_RITE, cleavingChoices, cleavingPreview, slingGround, bandRows } from "./cleaving-rite.ts";
import { ATLAS_PAGES, ATLAS_TIERS } from "./atlas-view.ts";

let uiButton, body, panel, game, pausePanel, persist, pauseForOverlay, resume;
export function bindMenuCleavingRite(h) { ({ uiButton, body, panel, game, pausePanel, persist, pauseForOverlay, resume } = h); }

const T = CLEAVING_RITE.text;
export const CLEAVE_MAP = Object.freeze({
  size: Object.freeze({ w: 340, h: 320 }),  // the canvas, CSS px (it scales down to the panel's width)
  // the scales: sections a tile (a section, a page, a quire, a volume) and px a tile; `open`, the scale it opens at
  scales: Object.freeze([1, ATLAS_PAGES.size, ATLAS_PAGES.size * ATLAS_TIERS.factor, ATLAS_PAGES.size * ATLAS_TIERS.factor ** 2]),
  px: Object.freeze([6, 22, 22, 22]), open: 0,
  tap: 16,                                  // px: a tap this near a landing selects it
  ink: Object.freeze({ paper: "#ffffff", line: "#111111", faint: "rgba(17,17,17,.18)" }),
  rim: Object.freeze({ width: 1.25, gap: .22, minGap: 1.5 }),  // the hollow rim: two lines, `gap` of a tile apart (at least minGap px)
  hatch: Object.freeze({ step: 4, width: .9 }),                // sling ground: diagonal lines `step` px apart
  cross: Object.freeze({ step: 4, width: 1 }),               // what the chosen bands cut (section scale): the other diagonal too
  mark: Object.freeze({ landing: 3.5, chosen: 6, refuge: 4.5, here: 2.5 }),
});
const M = CLEAVE_MAP, INK = M.ink;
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
  const L = M.scales[view.scale], px = M.px[view.scale], k = px / L, X = (u) => w / 2 + (u - view.cx) * k, Y = (u) => h / 2 + (u - view.cy) * k;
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
  // the block and its bands
  const B = marks.block; if (B) {
    const x0 = X(B.rx - B.half - .5), x1 = X(B.rx + B.half + .5); ctx.strokeStyle = INK.line; ctx.lineWidth = 1.5; ctx.strokeRect(x0, Y(B.ry - B.half - .5), x1 - x0, Y(B.ry + B.half + .5) - Y(B.ry - B.half - .5));
    ctx.setLineDash([4, 3]); ctx.lineWidth = 1; for (const [y0] of B.bands.slice(1)) { const y = Y(y0 - .5); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
    if (B.on) for (const [y0, y1] of B.on) { const a = Y(y0 - .5), b = Y(y1 + .5); ctx.beginPath(); ctx.moveTo(x0 - 4, a); ctx.lineTo(x0 - 4, b); ctx.stroke(); } // a dashed bracket beside each band chosen
    ctx.setLineDash([]);
  }
  // the marks: landings (a ring with a dot), the Refuge (an octagon), where she stands (a filled dot)
  const S = M.mark; ctx.strokeStyle = INK.line; ctx.fillStyle = INK.line;
  for (const q of data.landings) { const x = X(q.rx), y = Y(q.ry); if (x < -10 || y < -10 || x > w + 10 || y > h + 10) continue; const on = q.key === marks.chosen, r = on ? S.chosen : S.landing;
    ctx.fillStyle = INK.paper; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.lineWidth = on ? 1.75 : 1.25; ctx.stroke(); ctx.fillStyle = INK.line; ctx.beginPath(); ctx.arc(x, y, on ? 1.8 : 1.2, 0, 7); ctx.fill();
    if (on) { ctx.beginPath(); ctx.moveTo(x - r - 3, y); ctx.lineTo(x - r + 1, y); ctx.moveTo(x + r - 1, y); ctx.lineTo(x + r + 3, y); ctx.moveTo(x, y - r - 3); ctx.lineTo(x, y - r + 1); ctx.moveTo(x, y + r - 1); ctx.lineTo(x, y + r + 3); ctx.stroke(); } }
  { const x = X(0), y = Y(0), r = S.refuge; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * Math.PI * 2; i ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fillStyle = INK.paper; ctx.fill(); ctx.lineWidth = 1.25; ctx.stroke(); }
  if (marks.here) { ctx.fillStyle = INK.line; ctx.beginPath(); ctx.arc(X(marks.here.rx), Y(marks.here.ry), S.here, 0, 7); ctx.fill(); }
}

// ---------------------------------------------------------------------------------------------- the panel
// One opening's state: the ground read once, the map data, the view and the choice. Dropped by closeCleavingRite().
let S = null;
function fresh() {
  const save = game.save, ground = slingGround(save), choices = cleavingChoices(save, here(), ground);
  return { ground, choices, data: cleaveMapData(save, ground), view: { cx: 0, cy: 0, scale: M.open }, sel: choices[0]?.key || null, north: false, south: false, confirm: false, note: "" };
}
export function openCleavingRite(note = "") {
  pauseForOverlay(); if (pausePanel.open) pausePanel.close();
  if (!S) { S = fresh(); const c = S.choices[0]; if (c) centreOn(c); }
  if (note) S.note = note;
  draw();
}
export function closeCleavingRite() { S = null; }
function centreOn(c) { S.view.cx = c.rx; S.view.cy = c.ry; }
const chosen = () => S.choices.find((c) => c.key === S.sel) || null;
// The option the toggles ask for (a side band with nothing to cut adds nothing, and costs nothing).
function option(c) { const bands = [1, ...(S.north ? [0] : []), ...(S.south ? [2] : [])].filter((b) => c.counts[b] > 0).sort().join(); return c.options.find((o) => o.bands.join() === bands) || null; }
function marksFor(c, o) {
  if (!c) return { here: here() };
  const bands = [0, 1, 2].map((b) => bandRows(c.ry, b));
  return { here: here(), chosen: c.key, block: { rx: c.rx, ry: c.ry, half: CLEAVING_RITE.half, bands, on: o ? o.bands.map((b) => bands[b]) : [] }, cut: o ? new Set(o.cells) : null };
}
function draw() {
  if (!S) return; const save = game.save;
  body.replaceChildren(el("h2", "", T.name), el("p", "panel-subtitle", "Shrine of Immersion · Ember Refuge"), el("p", "options-note", T.intro(CLEAVING_RITE.bandCost, have())));
  if (S.note) { body.append(el("p", "boss-forge-note", S.note)); S.note = ""; }
  if (!S.choices.length) { body.append(el("p", "", T.none), uiButton("Resume", done)); if (!panel.open) panel.showModal(); return; }
  const c = chosen(), o = c ? option(c) : null;
  // the list: choosing one pans there
  const pick = document.createElement("select"); pick.id = "cleaveLanding"; pick.setAttribute("aria-label", "Sling landings");
  for (const q of S.choices) { const op = document.createElement("option"); op.value = q.key; op.textContent = `${T.landing(q)} · ${q.n} to cut`; if (q.key === S.sel) op.selected = true; pick.append(op); }
  pick.onchange = () => { S.sel = pick.value; S.north = S.south = false; S.confirm = false; const q = chosen(); if (q) centreOn(q); draw(); };
  body.append(pick);
  // the map
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1), cv = document.createElement("canvas"); cv.id = "cleaveMap";
  cv.width = Math.round(M.size.w * dpr); cv.height = Math.round(M.size.h * dpr); cv.style.cssText = `display:block;width:100%;max-width:${M.size.w}px;aspect-ratio:${M.size.w}/${M.size.h};touch-action:none;border:1px solid #111;margin:6px 0;background:#fff`;
  body.append(cv); const paint = () => { const x = cv.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); drawCleaveMap(x, M.size.w, M.size.h, S.data, S.view, marksFor(chosen(), c ? option(c) : null)); };
  paint(); panMap(cv, paint);
  const zoom = el("div", "build-choice"), word = ["Sections", "Pages", "Quires", "Volumes"][S.view.scale];
  const z = (d) => () => { const n = Math.max(0, Math.min(M.scales.length - 1, S.view.scale + d)); if (n !== S.view.scale) { S.view.scale = n; draw(); } };
  zoom.append(uiButton("−", z(1)), el("span", "setting-value", word), uiButton("+", z(-1)), uiButton("To the landing", () => { const q = chosen(); if (q) { centreOn(q); draw(); } }));
  body.append(zoom);
  if (!c) { body.append(uiButton("Resume", done)); if (!panel.open) panel.showModal(); return; }
  // the bands and the toggles
  body.append(el("strong", "", T.landing(c)), el("p", "options-note", T.bands(c.counts)));
  const bands = el("div", "build-choice");
  const tog = (name, b, on, set) => { const btn = uiButton(`${name} · ${c.counts[b]}`, set || (() => {})); btn.setAttribute("aria-pressed", on ? "true" : "false"); if (!c.counts[b] || !set) btn.disabled = true; if (on) btn.setAttribute("aria-current", "true"); return btn; };
  bands.append(tog("North", 0, S.north, () => { S.north = !S.north; S.confirm = false; draw(); }), tog("Middle", 1, true, null), tog("South", 2, S.south, () => { S.south = !S.south; S.confirm = false; draw(); }));
  body.append(bands);
  if (!o) { body.append(el("p", "options-note", T.gone), uiButton("Resume", done)); if (!panel.open) panel.showModal(); return; }
  body.append(el("p", "", T.option(o)));
  if (o.here) body.append(el("p", "options-note", T.here));
  else if (!S.confirm) { const b = uiButton(`Cleave… · ${o.cost} Divine Viscera`, () => { S.confirm = true; draw(); }); b.id = "cleaveAsk"; if (have() < o.cost) { b.disabled = true; body.append(el("p", "options-note", T.poor(o.cost, have()))); } body.append(b); }
  else {
    const p = cleavingPreview(save, c.key, o.id, here(), have()); body.append(el("p", "cleave-confirm", p.message));
    const go = uiButton(T.go(o.cost), () => { const r = game.cleavingRite(c.key, o.id); persist(); const keep = r.message, v = S.view; S = fresh(); S.view = v; S.note = keep; draw(); }); go.id = "cleaveGo";
    body.append(go, uiButton(T.back, () => { S.confirm = false; draw(); }));
  }
  body.append(uiButton("Resume", done));
  if (!panel.open) panel.showModal();
}
function done() { closeCleavingRite(); resume(); }
function panMap(cv, paint) {
  let drag = null;
  const pos = (e) => { const r = cv.getBoundingClientRect(), f = M.size.w / (r.width || M.size.w); return [(e.clientX - r.left) * f, (e.clientY - r.top) * f]; };
  const k = () => M.px[S.view.scale] / M.scales[S.view.scale];
  cv.onpointerdown = (e) => { const [x, y] = pos(e); drag = { x, y, cx: S.view.cx, cy: S.view.cy, moved: false }; cv.setPointerCapture?.(e.pointerId); };
  cv.onpointermove = (e) => { if (!drag || !S) return; const [x, y] = pos(e); if (Math.hypot(x - drag.x, y - drag.y) > 4) drag.moved = true; if (!drag.moved) return; S.view.cx = drag.cx - (x - drag.x) / k(); S.view.cy = drag.cy - (y - drag.y) / k(); paint(); };
  cv.onpointerup = (e) => { if (!drag || !S) return; const d = drag; drag = null; if (d.moved) return; const [x, y] = pos(e), K = k(), W = M.size.w, H = M.size.h;
    let best = null, bd = M.tap; for (const q of S.choices) { const dd = Math.hypot(W / 2 + (q.rx - S.view.cx) * K - x, H / 2 + (q.ry - S.view.cy) * K - y); if (dd < bd) { bd = dd; best = q; } }
    if (best && best.key !== S.sel) { S.sel = best.key; S.north = S.south = false; S.confirm = false; draw(); } };
  cv.onpointercancel = () => { drag = null; };
}
