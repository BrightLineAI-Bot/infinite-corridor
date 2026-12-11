// The one-time cinder iron gift (Tim, 2026-12-11: "just give everybody 60,000 free cinder iron"): items.ts CINDER_GIFT,
// ensureCinderIronGift and giftCinderIron; Game.giftCinderIron, called by main.ts startGame only (never the Proving Ground).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { CINDER_GIFT, ensureCinderIronGift, giftCinderIron } from '../src/items.ts';

const clone = (v: any) => JSON.parse(JSON.stringify(v));

test('the gift record is normalised: 0 until given, any settled value kept', () => {
  assert.equal(CINDER_GIFT.amount, 60000);
  assert.equal(freshSave().cinderIronGift, 0);
  const old: any = freshSave(); delete old.cinderIronGift; assert.equal(migrateSave(clone(old)).cinderIronGift, 0);
  for (const kept of ['given', 'future', true, 2]) { const s: any = freshSave(); s.cinderIronGift = kept; assert.equal(migrateSave(clone(s)).cinderIronGift, kept); }
  const s: any = {}; assert.equal(ensureCinderIronGift(s), 0); assert.equal(ensureCinderIronGift(null as any), 0);
});

test('given once: adds 60,000 to what the journey holds, never again, and survives a reload', () => {
  const s: any = freshSave(); s.seed = 'CINDER-GIFT'; s.materials = { ...(s.materials || {}), cinderIron: 1234 };
  const g: any = new Game(s, 0); const r = g.giftCinderIron();
  assert.equal(r.given, true); assert.equal(s.materials.cinderIron, 61234); assert.equal(s.cinderIronGift, 'given');
  assert.match(g.message, /60,000 cinder iron/);
  assert.equal(s.narrative.journal.filter((j: any) => j.recordId === CINDER_GIFT.journal).length, 1);
  assert.equal(g.giftCinderIron(), null, 'not twice');
  const back: any = migrateSave(clone(s)); assert.equal(back.materials.cinderIron, 61234); assert.equal(back.cinderIronGift, 'given');
  assert.equal(new (Game as any)(back, 0).giftCinderIron(), null, 'not after a reload');
});

test('a journey with no materials record, or a damaged count, still gets exactly the gift', () => {
  const a: any = freshSave(); delete a.materials; assert.equal(giftCinderIron(a).given, true); assert.equal(a.materials.cinderIron, 60000);
  const b: any = freshSave(); b.materials = { cinderIron: 'junk', other: 3 }; giftCinderIron(b); assert.equal(b.materials.cinderIron, 60000); assert.equal(b.materials.other, 3);
});

test('only the production start gives it; the Proving Ground never calls it', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.match(main, /g\.giftCinderIron\(\)/);
  for (const f of ['proving-ground.ts', 'proving-ground-mobile.ts', 'proving-ground-labs.ts', 'proving-ground-fixtures.ts']) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /giftCinderIron/, f);
});
