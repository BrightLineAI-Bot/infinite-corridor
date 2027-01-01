import { drawMoonbeamEffects } from './moonbeam-view.js?v=r1572-323090576d2c';
import { drawMoonfallEffects } from './moonfall-view.js?v=r1572-323090576d2c'; // Moonfall (2026-12-28)
import { drawGreatbowEffects } from './greatbow-view.js?v=r1572-323090576d2c';
import { drawCompassEffects, drawCompassRing } from './architects-compass-view.js?v=r1572-323090576d2c';
import { drawRampartEffects, drawRampartRing } from './rampart-staff-view.js?v=r1572-323090576d2c'; // the Rampart Staff (2026-12-18)
import { drawCorpseGolem } from './corpse-golem-view.js?v=r1572-323090576d2c'; // the Flesh Giant (2026-12-30)
import { drawCenserEffects, drawCenserArts, drawCenserRing } from './charnel-censer-view.js?v=r1572-323090576d2c'; import { drawRemainsEffects } from './remains-view.js?v=r1572-323090576d2c'; // the Charnel Censer and its remains (2026-12-30)
import { drawClampEffects, drawClampRing } from './skull-clamp-view.js?v=r1572-323090576d2c'; // the Skull Clamp (2026-12-19)
import { drawBladeEffects, drawBladeRing } from './trephining-blade-view.js?v=r1572-323090576d2c'; // the Trephining Blade and the Injector (2026-12-17) // the Architect's Compass (2026-12-12) // the Greatbow (2026-12-09)
// Body only: capture can lift the same silhouette while rings, targeting and attack geometry retain their owners.
function drawShadowBody(ctx,x,y,s){
    ctx.fillStyle = "#1b1030"; ctx.beginPath(); ctx.moveTo(x - s * .24, y + s * .34); ctx.quadraticCurveTo(x - s * .28, y - s * .1, x - s * .12, y - s * .2); ctx.lineTo(x + s * .12, y - s * .2); ctx.quadraticCurveTo(x + s * .28, y - s * .1, x + s * .24, y + s * .34); ctx.closePath(); ctx.fill(); // cloak
    ctx.beginPath(); ctx.arc(x, y - s * .32, s * .15, 0, 7); ctx.fill(); // hood
    ctx.fillStyle = "#b48cff"; ctx.fillRect(x - s * .07, y - s * .34, s * .04, s * .03); ctx.fillRect(x + s * .03, y - s * .34, s * .04, s * .03); // eyes
}
import { drawHatchVisuals } from "./hatchling-render.js?v=r1572-323090576d2c"; // the Triceratops hatchling
import { dungeonPointDiscovered } from "./dungeon-framework.js?v=r1572-323090576d2c";
import { projectileVisualPoint } from "./actor-presentation.js?v=r1572-323090576d2c";
import { SHADOW_CLONE } from "./late-spells.js?v=r1572-323090576d2c";
import { drawBrawler, drawBrawlerAuras, drawPactOffering } from "./brawler-spells.js?v=r1572-323090576d2c";
import { drawOrbit } from "./orbit-volley.js?v=r1572-323090576d2c";
import { drawToolForms, drawOrrery, drawOrreryRing, shotFade } from "./tool-forms.js?v=r1572-323090576d2c";
import { drawQuandrix } from "./quandrix-staff.js?v=r1572-323090576d2c"; // the Quandrix Staff (2026-11-13)
import { drawNimbus } from "./nimbus-view.js?v=r1572-323090576d2c"; // the Nimbus (2026-12-18)
import { drawGourd } from "./benders-gourd-view.js?v=r1572-323090576d2c"; // the Bender's Gourd (2026-12-08)
import { drawGourdStatic } from "./gourd-static-view.js?v=r1572-323090576d2c"; // Static Tide (2026-12-29): the gourd's Movement Mastery affinity
import { drawStrider } from "./strider-rig.js?v=r1572-323090576d2c"; // the Strider Rig (2026-11-30)
import { drawSentinel } from "./sentinel-rig.js?v=r1572-323090576d2c"; // the Sentinel Rig (2026-11-30): the cannon's pulses, Broil's eruptions, Edge's slashes
import { drawNunchaku } from "./tool-nunchaku.js?v=r1572-323090576d2c"; // the Nunchaku (2026-12-07): its slashes, crescents, Prismatic Bursts and the Torrent ring
import { drawZipcaster } from "./zipcaster.js?v=r1572-323090576d2c"; // the Zipcaster (2026-11-30): rockets, their bursts, Rocket Rain
import { drawMites } from "./infector-mite.js?v=r1572-323090576d2c"; // the Infector Mite (2026-11-29)
import { drawCrippleSpells } from "./cripple-spells.js?v=r1572-323090576d2c";
import { drawCrippleClones, lashPresentation } from "./drivers-whip.js?v=r1572-323090576d2c";
import { drawPlagueMines } from "./plague-mines.js?v=r1572-323090576d2c"; // Plague Mines: the mines (Close View: pods), their gas, novas and spikes // the Driver's Whip: Cripple clones, Breach's blasts, Close View's lifted lash // Cripple Vortex and Kneecapper (2026-11-29)
import { drawSkyHammerEffects } from "./sky-hammer.js?v=r1572-323090576d2c";
import { drawHerald } from "./herald.js?v=r1572-323090576d2c"; // the Herald (2026-12-28)
import { drawCloudfront } from "./cloudfront-view.js?v=r1572-323090576d2c"; // the Cloudfront (2026-12-04): clouds, bolts, rain, puddles, the wave (Close View: lifted as models)
import { drawAtlasEffects } from "./atlas-stone.js?v=r1572-323090576d2c"; // the Atlas Stone (2026-12-03): shards, flying rings, meteors, flashes, the hunger (Close View: the stone lifted as models)
import { drawAsceticEffects, drawAsceticRing } from "./ascetic-headdress.js?v=r1572-323090576d2c"; // the Ascetic's Headdress (2026-11-30): Tainted Ground, the Wave, eruptions and the gauge // the Sky Crash (2026-11-30): spears, afterimages, novas, craters, Heightened Senses
import { drawStormWinder } from "./storm-winder.js?v=r1572-323090576d2c"; // the Storm Winder (2026-11-30): portals, the teleport's streak, Mystical Armor
import { drawTwinArms } from "./twin-arms.js?v=r1572-323090576d2c"; // Two Infinities (2026-12-29): the second weapon's ghost and its moves
import { drawWeaponArts, drawArtRing } from "./weapon-arts.js?v=r1572-323090576d2c"; // weapon arts (2026-11-13)
import { drawKiCharge, drawKiRing } from "./ki-blast.js?v=r1572-323090576d2c"; // the Ki Blast item's charge tiers and ring (2026-12-21)
import { drawHodMortar, drawMortarRing } from "./hod-mortar.js?v=r1572-323090576d2c"; // the Boss Forge's Hod Mortar (2026-12-28): its marks, shells and bursts
import { CHARGE_RING, CHARGE_RING_PASS, chargeRingSpec, drawChargeRing, ladderWindow, windowOf } from "./charge-ring.js?v=r1572-323090576d2c"; // the shared charge ring, drawn last (2026-12-16)
import { MOONBEAM } from "./moonbeam.js?v=r1572-323090576d2c"; import { GREATBOW } from "./greatbow.js?v=r1572-323090576d2c";
import { drawProcFlashes } from "./hit-cast-passives.js?v=r1572-323090576d2c"; // Severed's red eruption and Encumbered's blue splash (2026-11-30)
import { drawAwakenedArts } from "./awakened-arts.js?v=r1572-323090576d2c"; // awakened arts (2026-11-13)
import { drawPyromancer } from "./pyromancer.js?v=r1572-323090576d2c"; // Pyromancer (2026-12-12): burning swathes, eruptions and the fire clones
import { drawExtinction, drawExtinctionRing } from "./extinction.js?v=r1572-323090576d2c"; // Extinction (2026-12-12): the whip's wraiths, Wraith Mode's aura and its ladder ring
import { drawNightHawk, drawHawkRing } from "./night-hawk.js?v=r1572-323090576d2c"; // Night Hawk (2026-12-12): the blackbirds, the Wind Vortex, the volley, the tornado flock and its ladder ring
import { captureSwordGhosts } from "./watcher-sword-render.js?v=r1572-323090576d2c"; // the Watcher's Swordsman's after-images in Close View (2026-12-31)
import { drawMageMaster, drawMageRing } from "./mage-master.js?v=r1572-323090576d2c"; // Mage Master (2026-12-12): the black mages, their orbs and rings, the ladder ring and the Mage meter
// Appearance only: both views share the same tapered horn dimensions in world tiles.
export const TRICERATOPS_HORN_VISUAL = Object.freeze({ color: "#fff0bd", tip: .34, base: -.18, radius: .095 });
export function triceratopsHornFrame(shot) {
  const dx = Number.isFinite(Number(shot.dx)) ? Number(shot.dx) : 0, dy = Number.isFinite(Number(shot.dy)) ? Number(shot.dy) : 0, n = Math.hypot(dx, dy),
    scale = Math.max(.55, Math.min(2, Number(shot.scale) || 1)), V = TRICERATOPS_HORN_VISUAL;
  return { dx: n > 1e-6 ? dx / n : 1, dy: n > 1e-6 ? dy / n : 0, tip: V.tip * scale, base: V.base * scale, radius: V.radius * scale };
}
// Four faces around the flight axis, so the tapered shape also reads from a low/side camera.
// Uses the existing twelve-vertex projectile budget and never writes to the projectile.
export function triceratopsHornVertices(shot, x, y, z, out = new Float32Array(36)) {
  const f = triceratopsHornFrame(shot), tx = x + f.dx * f.tip, ty = y + f.dy * f.tip,
    bx = x + f.dx * f.base, by = y + f.dy * f.base, sx = -f.dy * f.radius, sy = f.dx * f.radius;
  const ring = [[bx + sx, by + sy, z], [bx, by, z + f.radius], [bx - sx, by - sy, z], [bx, by, z - f.radius]];
  for (let i = 0; i < 4; i++) { const at = i * 9, a = ring[i], b = ring[(i + 1) % 4]; out.set([tx, ty, z, ...a, ...b], at); }
  return out;
}
// The Standard View draws a horn shot at its drawn height (TRICERATOPS_HORN_SHOT.height): the world y of a shot is the Wayfarer's centre
// line (y + .45), the feet .37 below it. Its trail and the flash it leaves the horns with: TRICERATOPS_HORN_TRAIL (appearance only).
export const TRICERATOPS_HORN_TRAIL = Object.freeze({ length: .95, width: .07, flashAge: .09, flash: .38, feet: .37 });
// A horn shot is drawn where it leaves the horns, settling onto its path (its visual launch); other shots where they are.
export const shotDrawPoint = (p) => p?.triceratopsHorn && p.visualLaunch ? projectileVisualPoint(p, 0) : p;
export const hornScreenLift = (p) => p?.triceratopsHorn ? Math.max(0, (Number(p.visualHeight) || 0) - TRICERATOPS_HORN_TRAIL.feet) : 0;
export const standardProjectile = (p) => !p.knife && !p.arcWave && !p.fireBomb && !p.shard && !p.orrery && !p.kneecap && !p.injector && !p.killShot /* the Kill Shot: drawn by tool-forms.ts drawKillShot (close-view.ts lifts it) */; // the Injector's bolts and ampoules: drawn by trephining-blade-view.ts // Kneecapper: drawn by drawCrippleSpells
export const standardProjectileColor = (p) => p.aegisReflected ? "#ffd36b" /* Power Aegis: a blow sent back (brawler-spells.ts PARRY_LOOK.spark) */ : p.hostile ? (p.morphOrb?"#ff7be6":p.morphBarb?"#9a62b0":p.path==="grenade"?"#e36b4f":p.path==="arc"?"#f0c66e":p.homingTurnRate?"#b7ce83":p.splitAfter!=null?"#ef9b70":"#d28af0") : p.triceratopsHorn ? TRICERATOPS_HORN_VISUAL.color : p.droneRocket ? "#ff8a3d" : p.carbine ? (p.shadow ? "#b48cff" : "#7fe7ff") /* the Carbine's beam (tool-forms.ts CARBINE.colors.beam; the Shadow Clone's in CLONE_CARBINE.colors.beam) */ : p.damageType === "magic" ? "#9fe8db" : "#d6b276";
// Both views' effects pass. Every charge ring is drawn last, over every effect (CHARGE_RING_PASS: the modules leave their rings to
// drawChargeRings while it is set), so a charge reads however busy the fight (2026-12-16).
export function drawRangedEffects(ctx,game,width,height,projectedShots=null) {
  CHARGE_RING_PASS.deferred = true;
  try { rangedEffects(ctx, game, width, height, projectedShots); } finally { CHARGE_RING_PASS.deferred = false; }
  drawChargeRings(ctx, game, width, height);
}
function rangedEffects(ctx,game,width,height,projectedShots=null) {
  const s = Math.round(Math.max(28, Math.min(44, width / 12))),
    toScreen = (q0) => { const q = shotDrawPoint(q0); return [
      width / 2 + (q.x - game.player.x) * s,
      height / 2 + (q.y - game.player.y) * s,
    ]; };
  // Release 169: projectiles are drawn in batches, one halo path and one body path per colour, rather than two fills and
  // two alpha changes per projectile. An awakened Lumen Spindle with Echo keeps thirty or more in the air, and on
  // Firefox each separate fill is costly.
  const groups = new Map();
  for (const p of game.projectiles) {
    if(!dungeonPointDiscovered(game.map,p))continue;
    if(!standardProjectile(p)||projectedShots?.has(p))continue; // release 533: drawn by drawToolForms; 547: Fire Burst shells; Sunburst Ricochet shards; the Aether Orrery's by drawOrrery
    const color = standardProjectileColor(p); // release 321: the drone's rockets burn orange
    let list = groups.get(color); if (!list) groups.set(color, list = []); list.push(p);
  }
  for (const [color, list] of groups) {
    ctx.fillStyle = color;
    // A translucent halo instead of shadowBlur (release 159), which Firefox renders as a separate blur per projectile.
    ctx.globalAlpha = .28; ctx.beginPath();
    for (const p of list) { const [x, y0] = toScreen(p), y = y0 - hornScreenLift(p) * s, r = (p.damageType === "magic" ? 10 : 8) * (p.scale || 1); /* release 515: Charged Air */ ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r, 0, 0, 7); }
    ctx.fill(); ctx.globalAlpha = 1; ctx.beginPath();
    for (const p of list) {
      const [x, y0] = toScreen(p), y = y0 - hornScreenLift(p) * s;
      if (p.triceratopsHorn) {
        const f = triceratopsHornFrame(p), bx = x + f.dx * f.base * s, by = y + f.dy * f.base * s, sx = -f.dy * f.radius * s, sy = f.dx * f.radius * s;
        ctx.moveTo(x + f.dx * f.tip * s, y + f.dy * f.tip * s);
        ctx.lineTo(bx + sx, by + sy); ctx.lineTo(bx - sx, by - sy); ctx.closePath();
      } else if (p.path === "boomerang") {
        const a = Math.atan2(p.dy, p.dx), k = .25 + .75 * shotFade(p); // tool-forms.ts TOOL_RANGE: a Spindle dissipating at the end of its range shrinks away
        ctx.moveTo(x + Math.cos(a) * 8 * k, y + Math.sin(a) * 8 * k);
        ctx.lineTo(x + Math.cos(a + 2.35) * 7 * k, y + Math.sin(a + 2.35) * 7 * k);
        ctx.lineTo(x + Math.cos(a - 2.35) * 7 * k, y + Math.sin(a - 2.35) * 7 * k);
        ctx.closePath();
      } else if(p.path==="grenade"){const gr=p.bomblet?4:7;/* release 537: Cluster Shell bomblets */ctx.moveTo(x+gr,y);ctx.arc(x,y,gr,0,7);ctx.moveTo(x,y-gr);ctx.lineTo(x+gr*.57,y-gr*1.57)}else if(p.path==="arc"){const a=Math.atan2(p.dy,p.dx);ctx.moveTo(x+Math.cos(a)*8,y+Math.sin(a)*8);ctx.ellipse(x,y,8,3,a,0,7)}else{const r=(p.damageType === "magic" ? 5 : 3)*(p.scale||1);ctx.moveTo(x+r,y);ctx.arc(x, y, r, 0, 7)}
    }
    ctx.fill();
  }
  // the horn shots' trails (a tapering streak back along their flight) and the flash they leave the horns with
  for (const p of game.projectiles) { if (!p.triceratopsHorn || projectedShots?.has(p) || !dungeonPointDiscovered(game.map, p)) continue;
    const T = TRICERATOPS_HORN_TRAIL, f = triceratopsHornFrame(p), [x, y0] = toScreen(p), y = y0 - hornScreenLift(p) * s, L = T.length * s * Math.min(1, (Number(p.age) || 0) / T.flashAge + .25);
    const g = ctx.createLinearGradient(x, y, x - f.dx * L, y - f.dy * L); g.addColorStop(0, "rgba(255,240,189,.75)"); g.addColorStop(1, "rgba(255,240,189,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - f.dy * T.width * s, y + f.dx * T.width * s); ctx.lineTo(x - f.dx * L, y - f.dy * L); ctx.lineTo(x + f.dy * T.width * s, y - f.dx * T.width * s); ctx.closePath(); ctx.fill();
    { const tx = x + f.dx * f.tip * s, ty = y + f.dy * f.tip * s, bx = x + f.dx * f.base * s, by = y + f.dy * f.base * s, nx = -f.dy * f.radius * s, ny = f.dx * f.radius * s, bend = .35 * f.radius * s; // a horn: a curved ivory cone, darker at its torn base
      const hg = ctx.createLinearGradient(bx, by, tx, ty); hg.addColorStop(0, "#c9a76a"); hg.addColorStop(.35, "#f2e3bd"); hg.addColorStop(1, "#fffaf0");
      ctx.fillStyle = hg; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo((tx + bx) / 2 + nx + f.dy * bend, (ty + by) / 2 + ny - f.dx * bend, bx + nx, by + ny); ctx.lineTo(bx - nx, by - ny); ctx.quadraticCurveTo((tx + bx) / 2 - nx * .6, (ty + by) / 2 - ny * .6, tx, ty); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#4a3410"; ctx.lineWidth = Math.max(1, s * .025); ctx.stroke(); }
    if ((Number(p.age) || 0) < T.flashAge) { const k = 1 - (Number(p.age) || 0) / T.flashAge, r = T.flash * s * (.6 + .4 * k), gr = ctx.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,252,232,${(.9 * k).toFixed(3)})`); gr.addColorStop(1, "rgba(255,226,150,0)"); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } }
  ctx.shadowBlur = 0;
  for (const fx of game.effects) {
    if (fx.hatch || fx.brawler || fx.kneecap /* drawn by drawCrippleSpells */ || fx.kind === "golem-punch" || fx.kind === "assault-lance" /* Continuous Assault: drawn by drawCarbine */ || fx.kind === "riteRubble" || fx.kind === "riteFlash") continue; // the rite's rubble and flash are drawn below; release 483: drawn by drawBrawler; 535: the golem by drawToolForms
    const [x, y] = toScreen(fx);
    ctx.strokeStyle = fx.hostile ? "#e35248cc" : "#b75235aa";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, fx.radius * s, 0, 7);
    ctx.stroke();
    ctx.strokeStyle = "#d99a5255";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, fx.radius * s * (0.72 + 0.08 * Math.sin(fx.life * 12)), 0, 7);
    ctx.stroke();
  }
  // Release 365: Gravity Well (a turning spiral) and Stillpoint (still clock rings) over their circles; the Shadow Clone.
  {const t = performance.now() / 1000;
  drawBrawler(ctx, game, toScreen, s, t, projectedShots); // release 483: Hammerfall, Great Sweep, Iron Fist
  drawBrawlerAuras(ctx, game, toScreen, s, t, projectedShots != null); // release 485: Aegis, Shadow Boxing (on Close View's floor: its charge streak only)
  drawOrbit(ctx, game, toScreen, s, t, projectedShots); // release 487: Orbit Volley
  drawToolForms(ctx, game, toScreen, s, t, projectedShots); // release 533: Nanoknives and the Arc Wave
  drawHatchVisuals(ctx, game, toScreen, s, !!(game.presentation?.reduceMotion || game.presentation?.safeMode), !!projectedShots); // the Triceratops hatchling's beams, bolts, whirls, chill, heals and buffs
  drawOrrery(ctx, game, toScreen, s, t, projectedShots); // the Aether Orrery
  drawQuandrix(ctx, game, toScreen, s, t, projectedShots); // the Quandrix Staff: hands, the fist, the slam, suction and the ring
  drawMoonbeamEffects(ctx, game, toScreen, s, projectedShots);
  if (!projectedShots) drawMoonfallEffects(ctx, game, toScreen, s, !!(game.presentation?.reduceMotion || game.presentation?.safeMode), Number(game.lastUpdateNow) || 0); // Moonfall (moonfall-view.ts): moonlit glows, the moon, meteorites, the crater; Close View draws its own
  drawGreatbowEffects(ctx, game, toScreen, s, projectedShots);
  drawClampEffects(ctx, game, toScreen, s, t, projectedShots); // the Skull Clamp: its moves, Codas and the Litany's motes (Close View: its overlay pass)
  drawCorpseGolem(ctx, game, toScreen, s, t, projectedShots); // the Flesh Giant: his floor (bile, his time ring, the bond's tether) in both views; his body, wisps and blasts in Standard View (Close View: corpse-golem-view.ts golemPlan)
  drawRemainsEffects(ctx, game, toScreen, s, t, projectedShots); drawCenserEffects(ctx, game, toScreen, s, t, projectedShots); drawCenserArts(ctx, game, toScreen, s, t, projectedShots); // the remains in the air (lances, kicked heaps, bones) and the Censer's smoke and Incense haze
  drawRampartEffects(ctx, game, toScreen, s, t, projectedShots); // the Rampart Staff: the Psionic Shield's bubble, Ballast's marks, the Riposte, the arts' rings
  drawBladeEffects(ctx, game, toScreen, s, t, projectedShots); // the Trephining Blade: crescents, the Ward, the Undertow's veins, Kindled Blood, Heartstring, bleeds, ampoules, its ring
  drawCompassEffects(ctx, game, toScreen, s, projectedShots); // the Architect's Compass: tiles, the upheaval, the beam, cables and roots, briars, seeds, rocks, its ring // the Greatbow: arrows, rain, fire, marks, bleeding
  drawNimbus(ctx, game, toScreen, s, t, projectedShots); // the Nimbus: Close View's lifted cloud, its shadow, wisps and puffs on the floor (Standard View: renderer.ts)
  drawGourd(ctx, game, toScreen, s, t, projectedShots); // the Bender's Gourd: ripples, fists, the ward, the vortex, the clap and Slipstream's trail
  drawGourdStatic(ctx, game, toScreen, s, t, projectedShots); // Static Tide and Conduit (gourd-static-view.ts): the Soaked sheen, the charge's sparks, the discharge's arcs, Conduit's field
  drawStrider(ctx, game, toScreen, s, t, projectedShots); // the Strider Rig: its rockets' telegraphs, rockets, bullets and the burst dodge's jet (Close View: a lifted jet)
  drawMites(ctx, game, toScreen, s, t, projectedShots); // the Infector Mite: the mites, their bites and the cracked jar
  drawCrippleSpells(ctx, game, toScreen, s, t, projectedShots); // Cripple Vortex (the aura on the ground) and Kneecapper (the lobbed ball, its burst)
  drawHodMortar(ctx, game, toScreen, s, t); drawKiCharge(ctx, game, toScreen, s, t); // the Ki Blast item's charge tiers: woven blasts, the beam and its orbiters, the shockwave (ki-blast.ts)
  drawTwinArms(ctx, game, toScreen, s, t, projectedShots); // Two Infinities: the ghost of the second weapon at her back (Close View: lifted as a card), its moves and flashes
  drawWeaponArts(ctx, game, toScreen, s, t); // weapon arts: the armed glint, the charge ring, eruptions, streams, the javelin, ki and the seal
  drawProcFlashes(ctx, game, toScreen, s); // hit-cast-passives.ts PROC_FLASH: Severed (red) and Encumbered (blue), once a proc
  drawAwakenedArts(ctx, game, toScreen, s, t); // awakened arts: fissures and lava, returning blades, the lance, runes, kicks and the seal's pulse
  drawPyromancer(ctx, game, toScreen, s, t, projectedShots); // Pyromancer: the burning swathes, eruptions and the fire clones (Close View: the clones lifted as fire-tinted Wayfarers)
  drawNightHawk(ctx, game, toScreen, s, t, projectedShots); // Night Hawk: shadows and the tornado's floor, the Wind Vortex, the birds (Close View: lifted as cards), feathers, the ladder ring
  drawMageMaster(ctx, game, toScreen, s, t, projectedShots); // Mage Master: rings on the floor, the mages and orbs (Close View: lifted as cards), the ladder ring and the meter pips
  drawPlagueMines(ctx, game, toScreen, s, t, projectedShots);
  drawStormWinder(ctx, game, toScreen, s, t, projectedShots); // the Storm Winder: portals on the ground, the teleport's bolt and Mystical Armor's mantle
  drawAsceticEffects(ctx, game, toScreen, s, t, projectedShots); // the Ascetic's Headdress: Tainted Ground under, the Wave, eruptions, the gauge ring
  drawAtlasEffects(ctx, game, toScreen, s, t, projectedShots);
  drawHerald(ctx, game, toScreen, s, t, projectedShots); // the Herald (herald.ts): her flight's light, the spears of light, planted spears and feathers (Close View: spears lifted as the Sky Crash's light spears, feathers as cards)
  drawSkyHammerEffects(ctx, game, toScreen, s, t, projectedShots); // the Sky Crash: impacts and craters, novas, afterimages falling, the spears and the Senses pips // Plague Mines: the gas under, then the novas, spikes and the mines (Close View: squat pods)
  drawSentinel(ctx, game, toScreen, s, t, projectedShots); // the Sentinel Rig: pulses and bursts, Broil's eruptions and final burst, Edge's slashes (Close View: slashes and pulses stood up)
  drawCloudfront(ctx, game, toScreen, s, t, projectedShots); // the Cloudfront: the wave, the clouds over her, the rain, bolts and arcs, the claps (Standard View over the actors; Close View lifts them)
  drawNunchaku(ctx, game, toScreen, s, t, projectedShots); // the Nunchaku: slashes, crescents, bursts and the Torrent ring (Close View: the slash and crescents stood up as cards over the foes; the rest on the floor)
  drawZipcaster(ctx, game, toScreen, s, t, projectedShots); // the Zipcaster: telegraphs, bursts, falling and homing rockets (Close View: rockets stood up)
  drawCrippleClones(ctx, game, toScreen, s, t, projectedShots); // the Driver's Whip: the Cripple clones (Close View: green-lit wraiths), their lashes and Breach the Multiverse's blasts
  if (projectedShots?.captureActor && game.map?.watcherArena) captureSwordGhosts(game.enemies, projectedShots.now ?? game.lastUpdateNow ?? 0, !!(game.presentation?.reduceMotion || game.presentation?.safeMode), projectedShots); // the Watcher's Swordsman: its after-images stood up as cards (watcher-sword-render.ts)
  drawExtinction(ctx, game, toScreen, s, t, projectedShots); // Extinction: Wraith Mode's aura, the ladder ring, the wraiths (Close View: lifted as cards) and their arcs
  if (projectedShots?.captureActor) { const lp = game.player; if (lashPresentation(game, projectedShots.now ?? game.lastUpdateNow ?? 0)) projectedShots.captureActor({ source: lp.meleeStrike, x: lp.x + .5, y: lp.y + .82, height: 1.2, draw: () => {}, sample: (now) => lashPresentation(game, now) }); } // Close View: the lash lifted off the floor while it cracks
  if (game.rite && game.area === "overworld") drawRiteFire(ctx, toScreen, s, t); // the Rite of Ascendancy: fire round the section's edges
  for (const fx of game.effects) if (fx.kind === "riteRubble" && fx.life > 0) { const [x, y] = toScreen(fx), k = 1 - fx.life / fx.maxLife, drop = (fx.h || 2) * (1 - k) * s; ctx.fillStyle = k > .85 ? "rgba(120,100,80,.5)" : "#7a6650"; ctx.fillRect(x - s * .07, y - drop - s * .07, s * .14, s * .12); if (k > .8) { ctx.fillStyle = "rgba(160,140,110,.35)"; ctx.beginPath(); ctx.ellipse(x, y, s * .3 * (k - .6) * 3, s * .1, 0, 0, 7); ctx.fill(); } } // the great tree rising: rubble falling off it
  for (const fx of game.effects) if (fx.kind === "riteFlash" && fx.life > 0) { const a = Math.min(1, fx.life / fx.maxLife * 1.4); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(255,250,235,${a * .9})`; ctx.fillRect(0, 0, ctx.canvas?.width || 4000, ctx.canvas?.height || 4000); ctx.restore(); } // ... the flash as it begins
  for (const fx of game.effects) {
    if (fx.kind !== "gravity-well" && fx.kind !== "stillpoint") continue;
    const [x, y] = toScreen(fx), R = fx.radius * s;
    if (fx.kind === "gravity-well") { ctx.strokeStyle = "#c06faecc"; ctx.lineWidth = 2; for (let k = 0; k < 3; k++) { ctx.beginPath(); for (let a = 0; a < 5.5; a += .25) { const r = R * (1 - a / 6), q = a + t * 3 + k * 2.1; a ? ctx.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r) : ctx.moveTo(x + Math.cos(q) * r, y + Math.sin(q) * r); } ctx.stroke(); } ctx.fillStyle = "#1a0d2acc"; ctx.beginPath(); ctx.arc(x, y, s * .3, 0, 7); ctx.fill(); }
    else { ctx.fillStyle = "#7c9fcf22"; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.strokeStyle = "#cfe3ffaa"; ctx.lineWidth = 1.5; for (const k of [.4, .7]) { ctx.beginPath(); ctx.arc(x, y, R * k, 0, 7); ctx.stroke(); } ctx.beginPath(); for (let h = 0; h < 12; h++) { const a = h * Math.PI / 6; ctx.moveTo(x + Math.cos(a) * R * .88, y + Math.sin(a) * R * .88); ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } ctx.stroke(); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - R * .55); ctx.stroke(); }
  }
  for (const e of game.enemies) { const f = !e.dead && e.mirror?.frozen; if (!f?.length) continue; // release 369: shots held around the Listener
    f.forEach((q, i) => { const [x, y] = toScreen(q), r = 5 + Math.sin(t * 9 + i) * 1.5; ctx.fillStyle = "#c9a6ff55"; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 7); ctx.fill(); ctx.fillStyle = "#f3eaff"; ctx.beginPath(); ctx.arc(x, y, r * .6, 0, 7); ctx.fill(); });
    const [lx, ly] = toScreen({ x: e.x + .5, y: e.y + .45 }); ctx.strokeStyle = "#c9a6ff88"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.arc(lx, ly, 2.2 * s, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  const shadowNow=projectedShots?.now??game.lastUpdateNow??0;
  const shadow=game.shadowCloneActive?.(shadowNow)&&game.shadowClone;
  const shadowCaptured=shadow&&!shadow.charging&&projectedShots?.captureActor?.({source:shadow,x:game.player.x+shadow.ox+.5,y:game.player.y+shadow.oy+.82,height:2,
    draw:(c,unit)=>{const left=Math.max(0,(shadow.until-shadowNow)/1000),quiet=game.presentation?.reduceMotion||game.presentation?.safeMode;c.save();c.globalAlpha=Math.min(1,left/1.5)*(.62+(quiet?0:.08*Math.sin(shadowNow/1000*6)));drawShadowBody(c,(game.player.x+shadow.ox+.5)*unit,(game.player.y+shadow.oy+.45)*unit,unit);c.restore();},
    decorate:(c,unit)=>{if(shadow.blockedUntil>shadowNow){c.save();c.globalAlpha=1;c.font=`bold ${Math.round(unit*.36)}px monospace`;c.textAlign='center';c.lineWidth=3;c.strokeStyle='#091018';c.strokeText('BLOCKED',(game.player.x+shadow.ox+.5)*unit,(game.player.y+shadow.oy-.25)*unit);c.fillStyle='#ff7a7a';c.fillText('BLOCKED',(game.player.x+shadow.ox+.5)*unit,(game.player.y+shadow.oy-.25)*unit);c.restore();}},
    sample:(now,quiet)=>{const attack=shadow.swingUntil>now&&shadow.swingDir,aim=!attack&&game.cloneCarbineGlow?.(now)/* CLONE_CARBINE: charging with her, it faces its aim */,d=attack?shadow.swingDir:aim?{x:aim.ax,y:aim.ay}:({up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}}[game.player.facing]);return {kind:'playerShadow',x:game.player.x+shadow.ox+.5,y:game.player.y+shadow.oy+.82,yaw:d?Math.atan2(d.y,d.x):undefined,shadow:true,alpha:Math.min(1,Math.max(0,(shadow.until-now)/1500))*(.62+(quiet?0:.08*Math.sin(now/1000*6))),pose:attack?'attack':undefined,amount:attack?1-Math.min(1,(shadow.swingUntil-now)/240):0};}});
  const sc = game.shadowCloneActive?.() && game.shadowClone;
  if (sc) {
    const [x, y] = toScreen({ x: game.player.x + sc.ox + .5, y: game.player.y + sc.oy + .45 }), left = Math.max(0, (sc.until - (game.lastUpdateNow || 0)) / 1000), a = Math.min(1, left / 1.5) * (.62 + .08 * Math.sin(t * 6));
    ctx.save(); ctx.globalAlpha = a;
    if (sc.charging) { // release 417: while the button is held, only a shadow travels the floor, inside the reach ring
      const [px, py] = toScreen({ x: game.player.x + .5, y: game.player.y + .45 }), R = SHADOW_CLONE.distance * s, pulse = .5 + .5 * Math.sin(t * 10);
      ctx.globalAlpha = .7; ctx.strokeStyle = "#b48cff"; ctx.lineWidth = 1.5; ctx.setLineDash([3, 6]); ctx.beginPath(); ctx.arc(px, py, R, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = .35; ctx.strokeStyle = "#7a5fc0"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py + s * .36); ctx.lineTo(x, y + s * .36); ctx.stroke();
      ctx.globalAlpha = .78; ctx.fillStyle = "#140a24"; ctx.beginPath(); ctx.ellipse(x, y + s * .3, s * .42, s * .17, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = .5 + .3 * pulse; ctx.strokeStyle = "#b48cff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y + s * .3, s * .48, s * .2, 0, 0, 7); ctx.stroke();
      ctx.restore();
    } else {
    ctx.fillStyle = "#00000055"; ctx.beginPath(); ctx.ellipse(x, y + s * .36, s * .3, s * .1, 0, 0, 7); ctx.fill();
    if(!shadowCaptured)drawShadowBody(ctx,x,y,s);
    ctx.strokeStyle = "#7a5fc0"; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(x, y, s * .45, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    if ((sc.swingUntil || 0) > (game.lastUpdateNow || 0) && sc.swingDir) { const ang = Math.atan2(sc.swingDir.y, sc.swingDir.x); ctx.strokeStyle = "#b48cffcc"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, s * .9, ang - .9, ang + .9); ctx.stroke(); }
    if (game.cloneAim) { ctx.globalAlpha = .5; ctx.strokeStyle = "#b48cff"; ctx.lineWidth = 1; ctx.setLineDash([2, 5]); const [px, py] = toScreen({ x: game.player.x + .5, y: game.player.y + .45 }); ctx.beginPath(); ctx.arc(px, py, 2 * s, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    if (!shadowCaptured && (sc.blockedUntil || 0) > (game.lastUpdateNow || 0)) { ctx.globalAlpha = 1; ctx.font = `bold ${Math.round(s * .36)}px monospace`; ctx.textAlign = "center"; ctx.lineWidth = 3; ctx.strokeStyle = "#091018"; ctx.strokeText("BLOCKED", x, y - s * .7); ctx.fillStyle = "#ff7a7a"; ctx.fillText("BLOCKED", x, y - s * .7); ctx.textAlign = "left"; }
    ctx.restore();}
  }}
  const target = game.lockedTarget?.(); // release 309: brackets on the locked target
  if (target && !target.gloomVeil) { // the lock holds on the Gloomvast through its Dark, but shows nothing: it must not give it away
    const [x, y] = toScreen({ x: target.x + .5, y: target.y + .45 }), r = Math.max(.6, (Number(target.bodyRadius) || .4) + .3, (Number(target.scale) || 1) * .45) * s, k = r * .45, t = performance.now() / 1000;
    ctx.strokeStyle = "#ff6a5a"; ctx.lineWidth = 2.5; ctx.globalAlpha = .75 + .25 * Math.sin(t * 5); ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(x + sx * r, y + sy * (r - k)); ctx.lineTo(x + sx * r, y + sy * r); ctx.lineTo(x + sx * (r - k), y + sy * r); }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (game.reticle?.life > 0) {
    const [x, y] = toScreen(game.reticle);
    ctx.globalAlpha = Math.min(1, game.reticle.life * 2);
    ctx.strokeStyle = "#d7c58b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, 7);
    ctx.moveTo(x - 18, y);
    ctx.lineTo(x - 7, y);
    ctx.moveTo(x + 7, y);
    ctx.lineTo(x + 18, y);
    ctx.moveTo(x, y - 18);
    ctx.lineTo(x, y - 7);
    ctx.moveTo(x, y + 7);
    ctx.lineTo(x, y + 18);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- the charge rings, last (charge-ring.ts)
// One fixed point and one fixed screen pair for the whole pass: the modules' ring draws destructure it at once (no allocation).
const RV = { w: 0, h: 0, s: 1, px: 0, py: 0 }, RV_OUT = [0, 0];
const ringToScreen = (q) => { RV_OUT[0] = RV.w / 2 + (q.x - RV.px) * RV.s; RV_OUT[1] = RV.h / 2 + (q.y - RV.py) * RV.s; return RV_OUT; };
// Moon Phase and the Greatbow: the tap's part, then the light, medium and full tiers on the shared ring; their perfect window opens
// with the full tier (moonbeam.ts moonbeamPerfect, greatbow.ts greatbowPerfect judge it the same way).
const MOON_RING = chargeRingSpec({ small: "#cfe0ff", medium: "#7fa6ff", full: "#f3f7ff", track: "#141a2e" });
const BOW_RING = chargeRingSpec({ small: "#e8d6a8", medium: "#d08a3a", full: "#ff5a3a", track: "#2a1c12" });
function tierRing(R, T, elapsed, end, table, widen) {
  const k = Math.max(.05, Math.min(1, T.full / table.full)), W = ladderWindow(T.full, T.full + end, k, widen);
  R.tap = T.light; R.small = T.medium; R.full = T.full; R.max = T.full + end; R.held = Math.max(0, elapsed - T.grace); R.lo = W.lo; R.hi = W.hi; R.flash = 0; return R;
}
export function drawMoonRing(ctx, game, toScreen, s, t) {
  const h = game?.moonbeam?.hold, T = h?.a?.times, p = game?.player; if (!T || !p || !(p.hp > 0) || !(h.elapsed > T.grace)) return;
  const [x, y] = toScreen(PLAYER_AT(p)), still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  ctx.save(); try { drawChargeRing(ctx, x, y, s * CHARGE_RING.look.radius, tierRing(MOON_RING, T, h.elapsed, T.safe, MOONBEAM.hold, windowOf(game)), still, t); } finally { ctx.restore(); }
}
export function drawBowRing(ctx, game, toScreen, s, t) {
  const h = game?.greatbow?.hold, T = h?.times, p = game?.player; if (!T || !p || !(p.hp > 0) || !(h.elapsed > T.grace)) return;
  const [x, y] = toScreen(PLAYER_AT(p)), still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  ctx.save(); try { drawChargeRing(ctx, x, y, s * CHARGE_RING.look.radius, tierRing(BOW_RING, T, h.elapsed, T.overdraw, GREATBOW.hold, windowOf(game)), still, t); } finally { ctx.restore(); }
}
const AT = { x: 0, y: 0 }, PLAYER_AT = (p) => { AT.x = p.x + .5; AT.y = p.y + .45; return AT; };
// Every charge ring, over every effect: the arts' ring, Mage Master's, Night Hawk's and Extinction's ladders, the Compass, the
// Orrery, Moon Phase and the Greatbow (each draws only while its own charge is held).
export function drawChargeRings(ctx, game, width, height) {
  const p = game?.player; if (!p) return;
  RV.w = width; RV.h = height; RV.s = Math.round(Math.max(28, Math.min(44, width / 12))); RV.px = p.x; RV.py = p.y;
  const s = RV.s, t = performance.now() / 1000;
  drawArtRing(ctx, game, ringToScreen, s, t); drawMageRing(ctx, game, ringToScreen, s, t); drawHawkRing(ctx, game, ringToScreen, s, t); drawExtinctionRing(ctx, game, ringToScreen, s, t);
  drawCompassRing(ctx, game, ringToScreen, s); drawOrreryRing(ctx, game, ringToScreen, s, t); drawMoonRing(ctx, game, ringToScreen, s, t); drawBowRing(ctx, game, ringToScreen, s, t); drawBladeRing(ctx, game, ringToScreen, s, t); drawRampartRing(ctx, game, ringToScreen, s, t); drawCenserRing(ctx, game, ringToScreen, s, t); drawClampRing(ctx, game, ringToScreen, s, t); drawKiRing(ctx, game, ringToScreen, s, t); drawMortarRing(ctx, game, ringToScreen, s, t); drawAsceticRing(ctx, game, ringToScreen, s, t); /* the charged Smite Pop (ascetic-headdress.ts) */
  drawPactOffering(ctx, game, ringToScreen, s, t, CHARGE_RING.look.radius); /* Burnt Offering: the Pact's banked strikes as gold pips on the ring, and the release's burst (brawler-spells.ts) */
}

// The Rite of Ascendancy (ascendancy.ts): a band of flame along the section's four edges while the rite burns. Only the flames on
// screen are drawn (at most a screen's width of them a side).
function drawRiteFire(ctx, toScreen, s, t) {
  const W = ctx.canvas?.width || 2000, H = ctx.canvas?.height || 2000;
  const flame = (x, y, i) => { const [px, py] = toScreen({ x, y }); if (px < -s || py < -s * 2 || px > W + s || py > H + s) return;
    const f = .7 + .3 * Math.sin(t * 9 + i * 1.7), h = s * (.9 + .5 * f);
    const g = ctx.createLinearGradient(px, py, px, py - h); g.addColorStop(0, "rgba(255,120,30,.9)"); g.addColorStop(.6, "rgba(255,190,70,.65)"); g.addColorStop(1, "rgba(255,240,170,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(px - s * .35, py); ctx.quadraticCurveTo(px - s * .2, py - h * .5, px + Math.sin(t * 5 + i) * s * .12, py - h); ctx.quadraticCurveTo(px + s * .2, py - h * .5, px + s * .35, py); ctx.closePath(); ctx.fill(); };
  ctx.save();
  for (let i = 0; i <= 32; i += .7) { flame(i, .4, i); flame(i, 31.9, i + 3); }
  for (let j = 0; j <= 32; j += .7) { flame(.2, j + .5, j + 7); flame(31.6, j + .5, j + 11); }
  ctx.restore();
}

// VIEWPORT CLOSED (Tim, 2026-11-04: "it should say VIEWPORT CLOSED, then the screen gets some static — not a lot, some — and
// slowly fades out to nothingness, into black. Then your character wakes up again at the last rest point."). Presentation
// only: the Game's recovery (resolveDeath) is unchanged and still runs once, after the short live beat of the fall
// (Game.deathBeat). From then the picture held on screen is a snapshot of the last frame, with words, light static, tear
// lines and a fade to black over it; the world is frozen until the re-opening at the rest point. Every timing is here.
export const VIEWPORT_CLOSED = Object.freeze({
  fall: .35,        // s: the live beat of the fall (Game.deathBeat), before the recovery runs
  wait: 1.5,        // s past the fall to wait for the recovery; then the sequence lets go (never stuck in black)
  close: 2.75,      // s after the recovery: the words, the static and the fade to black (about 3.1 s from death to black)
  textIn: .16,      // s: the words stutter on
  textOut: .7,      // s before black: the words go with the picture
  fadeFrom: .3,     // s after the recovery when the picture starts to go
  staticPeak: .2,   // the static's opacity at its height: some, not a lot
  staticRise: 2.2,  // s to reach it
  scanlines: .14,   // opacity of the scanlines over the closing picture
  hold: .4,         // s of black
  open: .8,         // s: the fade back in at the rest point
  openStatic: .16,  // static at the start of the re-opening, thinning to nothing
  slit: .3,         // share of the re-opening spent widening the picture from a line
  flickerHz: 16,    // noise frames and flicker ticks per second
  flickerDip: .13,  // share of flicker ticks on which the words dip
  tearHz: 7,        // tear lines re-roll per second
  tearChance: .5,   // chance a tear line shows on a tick
  color: "#cfe6dc", glow: "#5fbfae", // the words: the Corridor's pale lumen teal
  quality: Object.freeze({
    low: Object.freeze({ frames: 2, cols: 96, tears: 1, snapshot: .5, glow: false }),
    balanced: Object.freeze({ frames: 3, cols: 150, tears: 2, snapshot: .75, glow: true }),
    full: Object.freeze({ frames: 4, cols: 200, tears: 3, snapshot: 1, glow: true }),
  }),
});
// Stands in for the player's input while the sequence runs: nothing moves, nothing is pressed.
export const VIEWPORT_QUIET_INPUT = Object.freeze({ state: Object.freeze({ x: 0, y: 0 }), consume: () => false, held: () => false, reset() {} });
const vcClamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), vcEase = (v) => { v = vcClamp(v); return v * v * (3 - 2 * v); };
const vcHash = (n) => { let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
// seq: { t, c (s into the closing, null in the fall), frozen (s the world stood still), deaths, live, resolved, done }.
// live (a great beast is present, Game.fallen.live): the world keeps running and is drawn through the fall and the closing,
// the beast looming over the corpse; the recovery runs at black. Otherwise the recovery runs after the fall and the closing
// is drawn over a snapshot of the last frame, the world frozen.
export function viewportClosedStart(deaths = 0, resolved = false, live = false) { return { t: 0, c: resolved ? 0 : null, frozen: 0, deaths: Number(deaths) || 0, live: !!live && !resolved, resolved: !!resolved, done: false }; }
export function viewportClosedTotal() { const V = VIEWPORT_CLOSED; return V.close + V.hold + V.open; }
// What to show for a sequence: the phase, whether the world runs and is drawn, and the overlay's amounts.
export function viewportClosedStage(seq, reduceMotion = false) {
  const V = VIEWPORT_CLOSED, motion = !reduceMotion, out = { phase: "done", world: true, live: false, black: 0, text: 0, noise: 0, slit: 1, tears: false, flicker: false, scan: 0 };
  if (!seq || seq.done) return out;
  if (seq.c === null) { out.phase = "fall"; return out; }
  const pending = seq.live && !seq.resolved, c = pending ? Math.min(seq.c, V.close - 1e-6) : seq.c;
  if (c < V.close) {
    out.phase = "closing"; out.world = pending; out.live = pending;
    out.black = vcEase((c - V.fadeFrom) / (V.close - V.fadeFrom));
    out.text = vcClamp(c / V.textIn) * (1 - vcClamp((c - (V.close - V.textOut)) / V.textOut));
    out.noise = motion ? V.staticPeak * vcEase(c / V.staticRise) : 0;
    out.tears = motion; out.flicker = motion; out.scan = motion ? V.scanlines : 0;
    return out;
  }
  if (c < V.close + V.hold) { out.phase = "black"; out.world = false; out.black = 1; return out; }
  const o = (c - V.close - V.hold) / V.open;
  if (o < 1) { out.phase = "opening"; out.black = 1 - vcEase(o); out.noise = motion ? V.openStatic * (1 - o) : 0; out.slit = motion ? vcEase(o / V.slit) : 1; return out; }
  return out;
}
// The viewport opening again after a felling's capture scene (Tim, 2026-12-31: "it cuts back to the game with a viewport opens
// up, the opposite of the viewport closing"): the re-opening at the rest point on its own, over the live world: a moment of
// black, then the picture widening from a line as the static thins and the black lifts. Reduced Motion / Safe Mode: a plain
// fade from black. `t` is seconds since the scene ended.
export const VIEWPORT_REOPEN = Object.freeze({ hold: .15 });
export function viewportReopenStage(t, reduceMotion = false) {
  const V = VIEWPORT_CLOSED, motion = !reduceMotion, out = { phase: "done", world: true, live: false, black: 0, text: 0, noise: 0, slit: 1, tears: false, flicker: false, scan: 0 };
  t = Math.max(0, Number(t) || 0);
  if (t < VIEWPORT_REOPEN.hold) return { ...out, phase: "opening", black: 1, slit: motion ? 0 : 1, noise: motion ? V.openStatic : 0 };
  const o = (t - VIEWPORT_REOPEN.hold) / V.open; if (o >= 1) return out;
  return { ...out, phase: "opening", black: 1 - vcEase(o), noise: motion ? V.openStatic * (1 - o) : 0, slit: motion ? vcEase(o / V.slit) : 1 };
}
export const viewportReopenTotal = () => VIEWPORT_REOPEN.hold + VIEWPORT_CLOSED.open;
// One frame of bookkeeping. fallen: the Game holds the Wayfarer in the beat of the fall; deaths: save.worldFlags.deaths;
// known: the count when no sequence ran. Returns { seq, start, snap (take the snapshot now, before drawing), release (the
// world runs again: shift its clocks by seq.frozen), end }.
export function viewportClosedTick(seq, { dt = 0, fallen = false, live = false, deaths = 0, known = 0, reduceMotion = false } = {}) {
  const V = VIEWPORT_CLOSED, ev = { seq, start: false, snap: false, release: false, end: false };
  dt = Math.max(0, Math.min(.25, Number(dt) || 0));
  if (seq && seq.resolved && (fallen || deaths > seq.deaths)) seq = ev.seq = null; // felled again while re-opening: start over
  if (!seq) {
    if (fallen) { ev.seq = viewportClosedStart(deaths, false, live); ev.start = true; }
    else if (deaths > known) { ev.seq = viewportClosedStart(deaths, true); ev.start = ev.snap = true; }
    return ev;
  }
  const recovered = !fallen || deaths > seq.deaths;
  if (!seq.resolved) {
    seq.t += dt;
    if (seq.live) { // the world runs on until the recovery, which lands at black
      if (recovered) { seq.resolved = true; seq.deaths = deaths; seq.c = Math.max(seq.c ?? 0, V.close); }
      else if (seq.t >= V.fall) seq.c = seq.t - V.fall;
      if (!recovered && seq.t > V.fall + V.close + V.wait) seq.done = ev.end = true;
      return ev;
    }
    if (recovered) { seq.resolved = true; seq.c = 0; seq.deaths = deaths; ev.snap = true; }
    else if (seq.t > V.fall + V.wait) seq.done = ev.end = true;
    return ev;
  }
  const before = viewportClosedStage(seq, reduceMotion);
  seq.t += dt; seq.c += dt;
  if (!before.world) seq.frozen += dt;
  const after = viewportClosedStage(seq, reduceMotion);
  if (!before.world && after.world) ev.release = true;
  if (seq.c >= viewportClosedTotal()) seq.done = ev.end = true;
  return ev;
}
// The static: a few small noise frames drawn once (cols wide, the screen's aspect), upscaled and scrolled when drawn.
export function viewportNoiseFrames(makeCanvas, quality = "balanced", aspect = 1.4, seed = 0x51a7) { return staticFrames(makeCanvas, quality, aspect, seed, VIEWPORT_STATIC_TINT, null); }
const VIEWPORT_STATIC_TINT = Object.freeze([.9, 1, .97]); // the death static's grey-teal
// The one static generator (the death's Viewport Closed and the low-health edge share it): the same seeded grain, coloured by
// `tint` (r, g, b multipliers of the grain's value); `mask(x, y, cols, rows, f)` (0..1), when given, sets each grain's opacity.
function staticFrames(makeCanvas, quality, aspect, seed, tint, mask) {
  const q = VIEWPORT_CLOSED.quality[quality] || VIEWPORT_CLOSED.quality.balanced, cols = q.cols, rows = Math.max(8, Math.min(cols * 3, Math.round(cols * (Number(aspect) || 1.4)))), frames = [];
  const tr = tint[0], tg = tint[1], tb = tint[2];
  let s = seed >>> 0;
  for (let f = 0; f < q.frames; f++) {
    const c = makeCanvas(cols, rows), x = c.getContext("2d"), img = x.createImageData(cols, rows), d = img.data;
    for (let i = 0; i < d.length; i += 4) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const v = 34 + ((s >>> 24) * .8 | 0); d[i] = v * tr; d[i + 1] = v * tg; d[i + 2] = v * tb; d[i + 3] = mask ? 255 * mask((i >> 2) % cols, ((i >> 2) / cols) | 0, cols, rows, f) : 255; }
    x.putImageData(img, 0, 0); frames.push(c);
  }
  return frames;
}
// Draws the overlay for a stage. art: { snapshot (canvas or null), sw, sh (its size), noise (frames), scan (a CanvasPattern
// or null) }; t is the sequence's own clock (s). A fixed, small number of draws per frame; no per-pixel work.
export function drawViewportClosed(ctx, stage, w, h, t, art = {}, quality = "balanced") {
  if (!stage || stage.phase === "done" || stage.phase === "fall") return;
  const V = VIEWPORT_CLOSED, q = V.quality[quality] || V.quality.balanced, tick = Math.floor(t * V.flickerHz);
  ctx.save();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  const snap = art.snapshot; // for a live closing, the game's own canvas (tears are copied from it)
  if (!stage.world) { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h); }
  {
    if (snap && stage.black < 1) {
      const sw = art.sw || snap.width, sh = art.sh || snap.height;
      if (!stage.world) { ctx.imageSmoothingEnabled = true; ctx.drawImage(snap, 0, 0, sw, sh, 0, 0, w, h); }
      if (stage.tears) { const tt = Math.floor(t * V.tearHz);
        for (let i = 0; i < q.tears; i++) { const k = tt * 7 + i * 131; if (vcHash(k) > V.tearChance) continue;
          const y = vcHash(k + 1) * h, bh = Math.max(1, h * (.004 + .018 * vcHash(k + 2))), dx = (vcHash(k + 3) - .5) * w * .07;
          ctx.drawImage(snap, 0, y / h * sh, sw, Math.max(1, bh / h * sh), dx, y, w, bh);
          ctx.globalAlpha = .22; ctx.fillStyle = V.color; ctx.fillRect(0, y, w, 1); ctx.globalAlpha = 1; } }
    }
  }
  if (stage.black > 0) { ctx.globalAlpha = Math.min(1, stage.black); ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
  const frames = art.noise || [], noise = stage.noise * Math.sqrt(Math.max(0, 1 - stage.black));
  if (noise > .002 && frames.length) {
    const f = frames[tick % frames.length], off = vcHash(tick + 77) * h;
    ctx.imageSmoothingEnabled = false; ctx.globalAlpha = noise;
    ctx.drawImage(f, 0, -off, w, h); ctx.drawImage(f, 0, h - off, w, h);
    ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
  }
  if (stage.scan > 0 && art.scan && stage.black < 1) { ctx.globalAlpha = stage.scan * (1 - stage.black * .6); ctx.fillStyle = art.scan; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
  if (stage.slit < 1) { const band = Math.max(2, h * stage.slit), top = (h - band) / 2;
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, top); ctx.fillRect(0, top + band, w, h - top - band);
    ctx.globalAlpha = .55 * (1 - stage.slit); ctx.fillStyle = V.color; ctx.fillRect(0, top - 1, w, 2); ctx.fillRect(0, top + band - 1, w, 2); ctx.globalAlpha = 1; }
  if (stage.text > 0) {
    let a = stage.text;
    if (stage.flicker && (vcHash(tick + 9) < V.flickerDip || (stage.text < 1 && (tick & 1)))) a *= .45;
    const words = "VIEWPORT CLOSED", size = Math.round(Math.max(15, Math.min(30, w * .052))), adv = size * .78, total = adv * (words.length - 1) + size * .62, x0 = (w - total) / 2, y = h * .4; // above the fallen Wayfarer, who stays in view at the centre
    ctx.font = `600 ${size}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`; ctx.textBaseline = "middle"; ctx.textAlign = "left";
    ctx.globalAlpha = a; ctx.fillStyle = V.color;
    if (q.glow) { ctx.shadowColor = V.glow; ctx.shadowBlur = size * .5; }
    for (let i = 0; i < words.length; i++) if (words[i] !== " ") ctx.fillText(words[i], x0 + i * adv, y);
    ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
    ctx.globalAlpha = a * .5; ctx.fillRect(x0, y + size * .78, total, 1);
    if (!stage.flicker || (Math.floor(t * 2.5) & 1) === 0) { ctx.globalAlpha = a * .8; ctx.fillRect(x0 + total + size * .3, y - size * .4, size * .45, size * .8); } // the cursor
    if (art.scan) { ctx.globalAlpha = a * .5; ctx.fillStyle = art.scan; ctx.fillRect(x0 - 4, y - size * .7, total + size, size * 1.6); }
  }
  ctx.restore();
}

// LOW-HEALTH EDGE (Tim, 2026-11-18: "the screen should get a red tinge around the edges when you get to 30% health or below —
// the danger zone"; refined the same day: the Viewport Closed static, tinted red, creeping in only at the screen's edges).
// At `threshold` of maximum health or below (and still alive) a band of the death's own static (staticFrames, its seed and grain)
// stands at every edge, red (`tint`). `reach` is the band's depth as a share of the shorter screen side: `min` at the threshold,
// `max` near 0, in `steps` (the frames are re-made only when the step changes); `soft` is the share of the band over which it
// thins and `ragged` the jitter of its inner edge. `alpha` grows the same way. It flickers on the death static's own ticks
// (VIEWPORT_CLOSED.flickerHz: frame and mirroring re-picked; on `dip` of the ticks, rising with the danger, it dips to `dipTo`).
// Reduced Motion (and Safe Mode): the death sequence draws no static at all; a warning must not vanish, so the band holds one
// still frame at `still` of its alpha. While the fall cue (FALL_RESCUE.flash) shows, it yields: one red cue at a time.
export const LOW_HEALTH_EDGE = Object.freeze({
  threshold: .3,
  reach: Object.freeze({ min: .04, max: .14, fullAt: .5 }), // Tim 2026-11-18: a thin mist at 30% health; by 15% (level .5) it reaches just past the Oculus button's inner edge
  steps: 8,
  soft: .6,
  ragged: .3,
  alpha: Object.freeze({ min: .14, max: .32 }),
  tint: Object.freeze([1, .12, .1]),
  dip: Object.freeze({ min: .06, max: .24 }),
  dipTo: .45,
  still: .85,
  seed: 0x2ed9,
});
// 0 at the threshold, rising to 1 at no health; -1 above the threshold, or dead.
export function lowHealthEdgeLevel(hp, maxHp) {
  const v = Number(hp), max = Number(maxHp), T = LOW_HEALTH_EDGE.threshold;
  if (!(v > 0) || !(max > 0) || v / max > T + 1e-9) return -1;
  return vcClamp(1 - v / max / T);
}
// The band's depth (share of the shorter screen side) for a step 0..steps.
export function lowHealthEdgeReach(step) { const L = LOW_HEALTH_EDGE; return L.reach.min + (L.reach.max - L.reach.min) * vcClamp(step / (L.steps * (L.reach.fullAt || 1))); }
const LHE_STATE = { show: false, level: 0, step: 0, alpha: 0, pick: 0, flipX: false, flipY: false, still: false, tick: 0 };
// One frame's state, in a reused object (no allocation). fallCue: the fall's doom cue is drawn this frame.
export function lowHealthEdgeState(g, now, fallCue = false) {
  const L = LOW_HEALTH_EDGE, o = LHE_STATE, level = g?.fallen ? -1 : lowHealthEdgeLevel(g?.player?.hp, g?.save?.maxHp);
  o.show = level >= 0 && !fallCue; o.level = level < 0 ? 0 : level; o.step = Math.ceil(o.level * L.steps);
  o.still = !!(g?.presentation?.reduceMotion || g?.presentation?.safeMode);
  const clock = g?.paused && Number.isFinite(g.pauseStarted) ? g.pauseStarted : now, tick = o.still ? 0 : Math.floor((Number(clock) || 0) / 1000 * VIEWPORT_CLOSED.flickerHz);
  const base = L.alpha.min + (L.alpha.max - L.alpha.min) * o.level, dip = L.dip.min + (L.dip.max - L.dip.min) * o.level;
  o.tick = tick;
  if (o.still) { o.alpha = base * L.still; o.pick = 0; o.flipX = o.flipY = false; }
  else { o.alpha = vcHash(tick + 9) < dip ? base * L.dipTo : base; o.pick = vcHash(tick + 31); const fl = vcHash(tick + 53); o.flipX = fl >= .5; o.flipY = (fl * 4 | 0) % 2 === 1; }
  if (!o.show) o.alpha = 0;
  return o;
}
// The red edge frames for a band step: the death static's frames (same grain), masked to the edges with a ragged inner edge.
export function lowHealthEdgeFrames(makeCanvas, quality = "balanced", aspect = 1.4, step = 0) {
  const L = LOW_HEALTH_EDGE, reach = lowHealthEdgeReach(step), a = Number(aspect) || 1.4, short = Math.min(1, a);
  return staticFrames(makeCanvas, quality, a, L.seed, L.tint, (x, y, cols, rows, f) => {
    const dx = Math.min(x + .5, cols - x - .5) / cols, dy = Math.min(y + .5, rows - y - .5) / rows * a, t = 1 - Math.min(dx, dy) / short / reach;
    return vcClamp((t + (vcHash(x * 73856093 ^ y * 19349663 ^ f * 83492791) - .5) * L.ragged) / L.soft);
  });
}
// Draws the band: one drawImage of a small frame, nearest-neighbour, mirrored per tick. frames: lowHealthEdgeFrames.
export function drawLowHealthEdge(ctx, state, w, h, frames) {
  if (!state?.show || !(state.alpha > 0) || !frames?.length) return;
  const f = frames[Math.min(frames.length - 1, Math.floor(state.pick * frames.length))];
  ctx.save(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = Math.min(1, state.alpha); ctx.imageSmoothingEnabled = false;
  if (state.flipX || state.flipY) { ctx.translate(state.flipX ? w : 0, state.flipY ? h : 0); ctx.scale(state.flipX ? -1 : 1, state.flipY ? -1 : 1); }
  ctx.drawImage(f, 0, 0, w, h); ctx.restore();
}
