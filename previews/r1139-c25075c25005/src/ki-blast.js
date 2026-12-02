// The Ki Blast item (Tim, 2026-11-29: Ki Blast "becomes an item, like the Infector Mite"). The Iron Fists' Lattice art is the
// held Cyclone Heel now (weapon-arts.ts "ki-blast" keeps its id); the blast it fired is a carried, counted supply
// (save.consumables.kiBlast), used from a quick slot set to Item (A, B, C or D; the preset's item is chosen in Pack → Supplies,
// spell-slots.ts BUTTON_ITEMS). Each press fires one Ki Blast along the aim (the art's old shot, weapon-arts.ts kiShot and
// fireKiShot: it bursts on the first foe or wall) and spends one from the stack; a press inside `cooldown` s of the last is
// refused and spends nothing.
//
// Its damage is a melee blow that scales with Might, whatever is in hand (game.ts kiBlastPower): (`base` + the melee bonus read
// as Might, as the Iron Fists and the Verge Cleaver read it) x `share` x Might Mastery (brawler-spells.ts MIGHT_MASTERY) x every
// melee buff a punch takes (Ember Form's share, Shadow Boxing, Spellblade, armor's blow bonus, the melee glyphs' damage mod);
// it lands through game.ts artBlow, a melee source (hit-cast-passives.ts isMeleeSource: Arcane Edge, Pocket Time, Power Aegis,
// Ember Skin...). Focus and Finesse never raise it.
//
// Getting it: whoever has earned the Iron Fists' Lattice art (its progression row `field:ki-blast`, by either route) has the
// item unlocked and is given `grant` once (game.ts kiBlastGrant), so nobody who had Ki Blast loses it. More are forged in
// Pack → Supplies, Sela's forge work, from lumen dust only (`cost`), up to `cap` carried.
//
// Save (additive at schema 14, normalised by ensureKiBlast in freshSave and migrateSave): save.kiBlast = { v: 1, unlocked: bool,
// granted: bool }, and save.consumables.kiBlast (a whole number, absent until the first one). Unknown fields are kept. The
// cooldown is runtime only (game.kiBlastReadyAt, shifted by a pause); a shot in flight is runtime only (dropped on reload).
// A leaf (types.ts normalises the save from here): the shot itself is fired through game.kiShot (weapon-arts.ts fireKiShot).

export const KI_BLAST_ITEM = Object.freeze({
  v: 1, item: "kiBlast", name: "Ki Blast",
  text: "A sealed breath of ki. Release it and a blast of force flies from your hands along your aim and bursts on the first foe it meets. It hits as a melee blow that grows with Might, and every melee buff raises it.",
  cap: 99, // the most carried (as every supply)
  grant: 5, // given once, with the unlock
  cost: Object.freeze({ lumenDust: 2 }), makes: 1, // forged in Pack → Supplies
  base: 10, share: 24, // power: (base + the Might melee bonus) x share (then Might Mastery and the melee buffs): one blast is about a second of a matched Might build's damage
  cooldown: 2, // seconds between blasts
  say: Object.freeze({
    fired: (left) => `Ki Blast! (${left} left)`,
    none: "You have no Ki Blasts.",
    wait: "The ki is still gathering.",
    locked: "Earn the Iron Fists' Lattice art first: it teaches the Ki Blast.",
  }),
});

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const whole = (v) => Math.max(0, Math.min(KI_BLAST_ITEM.cap, Math.floor(Number(v) || 0)));
export const kiBlastsCarried = (save) => whole(save?.consumables?.[KI_BLAST_ITEM.item]);

// ---------------------------------------------------------------- the save
export function ensureKiBlast(save) {
  if (!plain(save)) return save;
  const r = plain(save.kiBlast) ? save.kiBlast : {};
  save.kiBlast = { ...r, v: KI_BLAST_ITEM.v, unlocked: r.unlocked === true, granted: r.granted === true };
  if (plain(save.consumables) && save.consumables[KI_BLAST_ITEM.item] !== undefined) save.consumables[KI_BLAST_ITEM.item] = kiBlastsCarried(save);
  return save;
}
export const kiBlastOpen = (save) => save?.kiBlast?.unlocked === true;
// The one-time unlock and stack for a journey that has earned the art (`earned`: its progression row owned). Returns how many
// were given (0 when already granted or not earned).
export function grantKiBlast(save, earned) {
  if (!earned || !plain(save)) return 0; ensureKiBlast(save); const k = save.kiBlast; if (k.granted) { k.unlocked = true; return 0; }
  const c = (save.consumables ||= {}), have = kiBlastsCarried(save), given = Math.min(KI_BLAST_ITEM.grant, KI_BLAST_ITEM.cap - have);
  c[KI_BLAST_ITEM.item] = have + given; k.unlocked = true; k.granted = true; return given;
}
export function forgeKiBlast(save) {
  const R = KI_BLAST_ITEM, m = (save.materials ||= {}), dust = Math.max(0, Number(m.lumenDust) || 0), have = kiBlastsCarried(save);
  if (!kiBlastOpen(save)) return { ok: false, message: R.say.locked };
  if (have >= R.cap) return { ok: false, message: `You carry as many Ki Blasts as you can (${R.cap}).` };
  if (dust < R.cost.lumenDust) return { ok: false, message: `A Ki Blast takes ${R.cost.lumenDust} lumen dust.` };
  m.lumenDust = dust - R.cost.lumenDust; (save.consumables ||= {})[R.item] = Math.min(R.cap, have + R.makes);
  return { ok: true, message: `You seal a Ki Blast (${kiBlastsCarried(save)} carried).` };
}

// ---------------------------------------------------------------- the press
// One press of a slot set to Item with the Ki Blast chosen (game.ts useConsumable). Fires along the aim (game.artAim: the lock,
// else auto aim, else the way she faces) with game.kiBlastPower(now).
export function fireKiBlast(game, now) {
  const save = game.save, have = kiBlastsCarried(save);
  if (!(have > 0)) return { ok: false, message: KI_BLAST_ITEM.say.none };
  if (now < (Number(game.kiBlastReadyAt) || 0)) return { ok: false, message: KI_BLAST_ITEM.say.wait };
  if (!(game.player?.hp > 0) || (typeof game.artBlocked === "function" && game.artBlocked(now))) return { ok: false, message: KI_BLAST_ITEM.say.wait };
  const power = Math.max(1, Number(game.kiBlastPower(now)) || 0), d = game.artAim(null);
  game.kiShot(power, d);
  save.consumables[KI_BLAST_ITEM.item] = have - 1; game.kiBlastReadyAt = now + KI_BLAST_ITEM.cooldown * 1000;
  return { ok: true, message: KI_BLAST_ITEM.say.fired(have - 1) };
}
