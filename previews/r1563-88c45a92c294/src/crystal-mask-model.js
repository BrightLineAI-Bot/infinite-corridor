// The crystal mask's head in Close View (suit-looks.ts holds the rules; cosmetics.ts 'crystal-mask:head' is the skin): data only,
// no imports, so the hero modules can read it without a cycle. Its parts ride the Head bone (node 3) in the hero's bind space (+Y up,
// +Z forward; the head spans x ±.152, y 1.944 at the chin to 2.325 at the crown, z -.18 at the back to .232 at the nose), as the
// Skull Clamp's head does (skull-clamp-model.ts): close-view-hero.ts samples them as the head overlay (sampleSkinnedOverlay into
// frame.headPositionsNormals), re-fitted once for her smaller head (sculptOverlays), and close-view.ts writes them after the kit in
// the head's own room (close-view-player-forms.ts HEAD_OVERLAY_TRIANGLES).
//
// THE LOOK (Tim, 2026-12-24: "your head will just be replaced with a crystal... a mask structure"; then "make it more like it turns
// your head into a rough-cut crystal... angular at the bottom, so an angular chin... a regally cast crystalline structure... the back
// and top portions a rough-hewn crystal structure that extends a decent way up, not too far, kind of asymmetric... flow from the
// clean chin and jawline to the cast of the head and the facial planes, up into the rough-hewn edges at the back"): the head become
// one cut stone. In front, a polished cast with no eyes or mouth: brow, sockets, cheekbones, the bridge of a nose and a squared
// chin are only facet breaks, the whole carried a little lifted. Over the crown it breaks up into a rough cluster of shards rising up
// and back, uneven, one thrown out at an angle. Every face is wound outward from the head's core.
const f = Object.freeze;
export const CRYSTAL_MASK_LOOK = f({
  colors: f({ polish: 0xd6eef9, mid: 0x9cc8e6, deep: 0x4c78b0, shard: 0xe3daf6, shardDeep: 0x7d97d6, glint: 0xf4f9ff }),
  glow: f({ polish: 1.26, mid: 1.16, deep: 1.06, shard: 1.28, shardDeep: 1.12, glint: 1.45 }), // lifted a little, so it reads as clear crystal in the field's shade
  lift: .1, // the carriage: the whole head turned this far (radians) chin-up about `core`
  core: f([0, 2.14, .0]),
  // the cast front, one side (x >= 0; mirrored): [x, y, z]
  face: f({ chin: f([.045, 1.88, .17]), jaw: f([.128, 1.975, .03]), cheek: f([.158, 2.09, .145]), socket: f([.07, 2.168, .198]), browOut: f([.136, 2.228, .185]),
    temple: f([.185, 2.17, .0]), foreSide: f([.104, 2.33, .11]), mouth: f([0, 1.985, .218]), noseBase: f([0, 2.06, .243]), noseTip: f([0, 2.118, .286]),
    brow: f([0, 2.218, .258]), fore: f([0, 2.335, .198]) }),
  // the back, rough: [x, y, z] (x >= 0 mirrored, but each side nudged by `rough` so it is not)
  back: f({ crown: f([.01, 2.43, -.03]), topBack: f([.12, 2.37, -.14]), backSide: f([.152, 2.1, -.19]), occiput: f([0, 2.17, -.255]), nape: f([0, 1.975, -.145]), earJaw: f([.122, 1.96, -.045]),
    rough: f([.022, -.03, .02]) }),
  // the crest's shards, rising up and back: [base x, y, z, tip dx, dy, dz, radius, turn]; needle-tipped (Tim chose these over cut
  // tips, 2026-12-24), asymmetric, one thrown out to her left; their feet sit close on the shallow back
  shards: f([f([.0, 2.37, -.07, -.01, .27, -.15, .1, .3]), f([.06, 2.32, -.13, .05, .27, -.17, .095, 1.0]), f([-.04, 2.29, -.15, -.08, .2, -.15, .1, 1.9]),
    f([.02, 2.2, -.2, .02, .11, -.12, .085, .6]), f([.13, 2.28, -.1, .2, .13, -.08, .065, 2.4]), f([-.09, 2.34, -.02, -.05, .15, -.08, .07, 1.4]),
    f([.06, 2.38, .03, .02, .15, -.05, .06, .9]), f([-.01, 2.25, -.19, -.02, .14, -.12, .1, 2.2])]),
});
const L = CRYSTAL_MASK_LOOK;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const C0 = L.core, cl = Math.cos(L.lift), sl = Math.sin(L.lift);
const lift = (p) => { const y = p[1] - C0[1], z = p[2] - C0[2]; return [p[0], C0[1] + y * cl + z * sl, C0[2] - y * sl + z * cl]; }; // chin up
function tri(list, a, b, c, core = C0) { const n = cross(sub(b, a), sub(c, a)), m = [(a[0] + b[0] + c[0]) / 3 - core[0], (a[1] + b[1] + c[1]) / 3 - core[1], (a[2] + b[2] + c[2]) / 3 - core[2]]; if (dot(n, m) < 0) list.push(a, c, b); else list.push(a, b, c); }
const lists = { polish: [], mid: [], deep: [], shard: [], shardDeep: [], glint: [] };
{
  const F = L.face, B = L.back, side = (p, s) => lift([p[0] * s, p[1], p[2]]), rough = (p, s) => lift([p[0] * s + (s > 0 ? B.rough[0] : -B.rough[0] * .4), p[1] + (s > 0 ? B.rough[1] : -B.rough[1]), p[2] + (s > 0 ? B.rough[2] : -B.rough[2] * .5)]);
  const mid = (p) => lift(p), Mo = mid(F.mouth), Nb = mid(F.noseBase), Nt = mid(F.noseTip), Br = mid(F.brow), Ft = mid(F.fore), Cr = mid(B.crown), Ob = mid(B.occiput), Na = mid(B.nape);
  const P = lists;
  tri(P.polish, side(F.chin, -1), side(F.chin, 1), Mo); // the squared chin
  tri(P.deep, side(F.chin, -1), side(F.chin, 1), Na); // under it
  for (const s of [-1, 1]) {
    const Cl = side(F.chin, s), J = side(F.jaw, s), K = side(F.cheek, s), S = side(F.socket, s), Bo = side(F.browOut, s), T = side(F.temple, s), Fs = side(F.foreSide, s);
    const Ts = rough(B.topBack, s), Bs = rough(B.backSide, s), Jb = rough(B.earJaw, s);
    tri(P.polish, Cl, J, K); tri(P.mid, Cl, K, Mo); tri(P.polish, Mo, K, Nb); // the jaw, the cheek down to the mouth
    tri(P.polish, K, S, Nb); tri(P.mid, Nb, Nt, S); tri(P.polish, Nt, Br, S); // under the eye, the nose's side and bridge
    tri(P.mid, S, Bo, Br); tri(P.polish, S, K, Bo); // the socket under the brow, its outer wall
    tri(P.mid, K, T, Bo); tri(P.mid, K, J, T); // the temple, the cheek's turn
    tri(P.polish, Br, Bo, Fs); tri(P.polish, Br, Fs, Ft); tri(P.mid, Bo, T, Fs); // the brow and forehead
    tri(P.mid, Ft, Fs, Cr); tri(P.deep, Fs, Ts, Cr); // over the crown
    tri(P.mid, T, Fs, Ts); tri(P.deep, T, Ts, Bs); tri(P.mid, T, Bs, Jb); tri(P.deep, T, Jb, J); // the side of the head
    tri(P.deep, Cr, Ts, Ob); tri(P.mid, Ts, Bs, Ob); tri(P.deep, Bs, Na, Ob); tri(P.mid, Bs, Jb, Na); // the back
    tri(P.deep, Cl, Jb, J); tri(P.deep, Cl, Na, Jb); // under the jaw
  }
  // the crest: three-sided shards, their feet sunk in the crown and the back; the first one's lit face catches the light
  L.shards.forEach(([x, y, z, dx, dy, dz, r, turn], i) => { const base = [0, 1, 2].map((k) => { const a = k * Math.PI * 2 / 3 + turn; return lift([x + Math.sin(a) * r, y - .04, z + Math.cos(a) * r]); }), tip = lift([x + dx, y + dy, z + dz]), core = lift([x, y - .08, z]);
    for (let k = 0; k < 3; k++) tri(i === 0 && k === 0 ? P.glint : k === 1 ? P.shardDeep : P.shard, base[k], base[(k + 1) % 3], tip, core); });
}
const parts = [];
for (const k of ['polish', 'mid', 'deep', 'shard', 'shardDeep', 'glint']) if (lists[k].length) parts.push(f({ node: 3, color: L.colors[k], glow: L.glow[k], role: k, vertices: f(lists[k].map((v) => f(v))) }));
export const CLOSE_VIEW_CRYSTAL_MASK_HEAD = f(parts);
export const CRYSTAL_MASK_TRIANGLES = parts.reduce((n, p) => n + p.vertices.length / 3, 0);
